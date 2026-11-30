import { label, type ResolvedConsentConfig } from './config'
import type {
  AnalyticsCart,
  AnalyticsItem,
  AnalyticsLine,
  AnalyticsLineGroup,
  AnalyticsOrder,
  EcommerceEvent,
} from './types'

const round = (value: number) => Math.round(value * 100) / 100

/** Event item from plain fields; fields without a value are left out. */
export function analyticsItem(
  fields: {
    id: string
    name: string
    brand?: string | null
    category?: string | null
    variant?: string | null
  },
  price: number,
  quantity: number,
): AnalyticsItem {
  return {
    item_id: fields.id,
    item_name: fields.name,
    ...(fields.brand ? { item_brand: fields.brand } : {}),
    ...(fields.category ? { item_category: fields.category } : {}),
    ...(fields.variant ? { item_variant: fields.variant } : {}),
    price,
    quantity,
  }
}

const value = (items: AnalyticsItem[]) =>
  round(items.reduce((sum, entry) => sum + entry.price * entry.quantity, 0))

/** Cart or order line; unit price after discounts. */
export function lineItem(line: AnalyticsLine, quantity = line.quantity): AnalyticsItem {
  return analyticsItem(
    {
      id: line.variantId,
      name: line.title,
      brand: line.brand,
      category: line.category,
      variant: line.variantLabel,
    },
    round(line.total / line.quantity),
    quantity,
  )
}

const lines = (groups: AnalyticsLineGroup[]) => groups.flatMap((g) => [g.line, ...g.upgrades])

/** Main lines and upgrades as separate items. */
export function cartItems(cart: AnalyticsCart): AnalyticsItem[] {
  return lines(cart.groups).map((line) => lineItem(line))
}

const coupon = (codes: string[]) => (codes.length ? { coupon: codes.join(',') } : {})

/** GA4 has no value for a list – only the list and the items. */
export function viewItemList(
  listId: string,
  listName: string,
  items: AnalyticsItem[],
): EcommerceEvent {
  return {
    event: 'view_item_list',
    ecommerce: { item_list_id: listId, item_list_name: listName, items },
  }
}

/**
 * What a cart action changed: a line's quantity went up → added (price from the cart after the
 * action), down or gone → removed (price from before). Only lines with this action's variants.
 * An empty cart is `null` (last line removed).
 */
export function cartChanges(
  before: AnalyticsCart | null,
  after: AnalyticsCart | null,
  variants: ReadonlySet<string>,
): { added: AnalyticsItem[]; removed: AnalyticsItem[] } {
  const touched = (line: AnalyticsLine) => variants.has(line.variantId)
  const previous = new Map(lines(before?.groups ?? []).map((line) => [line.id, line]))
  const next = new Map(lines(after?.groups ?? []).map((line) => [line.id, line]))
  const added = [...next.values()].filter(touched).flatMap((line) => {
    const delta = line.quantity - (previous.get(line.id)?.quantity ?? 0)
    return delta > 0 ? [lineItem(line, delta)] : []
  })
  const removed = [...previous.values()].filter(touched).flatMap((line) => {
    const delta = line.quantity - (next.get(line.id)?.quantity ?? 0)
    return delta > 0 ? [lineItem(line, delta)] : []
  })
  return { added, removed }
}

/** Event builders bound to the configured currency and log prefix. */
export function createEvents(config: ResolvedConsentConfig) {
  const withValue = (
    event: string,
    items: AnalyticsItem[],
    extra: Record<string, unknown> = {},
  ): EcommerceEvent => ({
    event,
    ecommerce: { currency: config.currency, value: value(items), ...extra, items },
  })

  return {
    viewItem: (entry: AnalyticsItem): EcommerceEvent => withValue('view_item', [entry]),
    addToCart: (items: AnalyticsItem[]): EcommerceEvent => withValue('add_to_cart', items),
    removeFromCart: (items: AnalyticsItem[]): EcommerceEvent =>
      withValue('remove_from_cart', items),
    viewCart: (cart: AnalyticsCart): EcommerceEvent => withValue('view_cart', cartItems(cart)),
    beginCheckout: (cart: AnalyticsCart): EcommerceEvent =>
      withValue('begin_checkout', cartItems(cart), coupon(cart.codes)),
    addShippingInfo: (cart: AnalyticsCart, tier: string): EcommerceEvent =>
      withValue('add_shipping_info', cartItems(cart), {
        ...coupon(cart.codes),
        shipping_tier: tier,
      }),
    addPaymentInfo: (cart: AnalyticsCart, paymentType: string): EcommerceEvent =>
      withValue('add_payment_info', cartItems(cart), {
        ...coupon(cart.codes),
        payment_type: paymentType,
      }),
    /** Purchase: order number shown to the customer, total, shipping and VAT from Medusa. */
    purchase: (order: AnalyticsOrder): EcommerceEvent => ({
      event: 'purchase',
      ecommerce: {
        transaction_id: String(order.displayId),
        currency: config.currency,
        value: round(order.total),
        shipping: round(order.shippingTotal),
        tax: round(order.taxTotal),
        ...coupon(order.codes),
        items: lines(order.groups).map((line) => lineItem(line)),
      },
    }),
    /**
     * Building an event (or its items) must not break the page – an error skips the event (log
     * outside production).
     */
    safeEvent<T = EcommerceEvent>(build: () => T): T | null {
      try {
        return build()
      } catch (error) {
        if (process.env.NODE_ENV !== 'production')
          console.error(label(config, 'Zdarzenie analityki:'), error)
        return null
      }
    },
  }
}
