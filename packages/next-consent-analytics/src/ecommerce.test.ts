import { describe, expect, it, vi } from 'vitest'
import { createConsentAnalytics } from './consent-analytics'
import { analyticsItem } from './ecommerce'
import {
  CAP,
  CAP_VARIANT,
  capLine,
  HOOD,
  HOOD_VARIANT,
  hoodUpgradeLine,
  JACKET,
  JACKET_VARIANT,
  jacketLine,
  testCart,
  testOrder,
} from './test-data'

const ca = createConsentAnalytics({ cookieName: 'test_consent', logPrefix: '[Sklep]' })

describe('event items', () => {
  it('analyticsItem: fields without a value are left out', () => {
    expect(
      analyticsItem({ id: 'v1', name: 'Kurtka', brand: 'Marka', category: 'Kurtki' }, 1899, 1),
    ).toEqual({
      item_id: 'v1',
      item_name: 'Kurtka',
      item_brand: 'Marka',
      item_category: 'Kurtki',
      price: 1899,
      quantity: 1,
    })
    expect(
      analyticsItem({ id: 'v2', name: 'K', brand: null, category: '', variant: null }, 5, 2),
    ).toEqual({
      item_id: 'v2',
      item_name: 'K',
      price: 5,
      quantity: 2,
    })
  })

  it('cart: main line and upgrade as separate items, unit price after discounts', () => {
    expect(ca.cartItems(testCart())).toEqual([JACKET, HOOD, CAP])
  })

  it('unit price rounded to the grosz', () => {
    const line = { ...capLine, quantity: 3, total: 100 }
    expect(ca.lineItem(line).price).toBe(33.33)
    expect(ca.lineItem(line, 1).quantity).toBe(1)
  })
})

describe('events', () => {
  it('view_item_list: list and items, no value', () => {
    const items = [{ ...JACKET, index: 0 }]
    expect(ca.viewItemList('/kurtki', 'Kurtki', items)).toEqual({
      event: 'view_item_list',
      ecommerce: { item_list_id: '/kurtki', item_list_name: 'Kurtki', items },
    })
  })

  it('view_item, add_to_cart, remove_from_cart: currency and value from the items', () => {
    expect(ca.viewItem(JACKET)).toEqual({
      event: 'view_item',
      ecommerce: { currency: 'PLN', value: 1899, items: [JACKET] },
    })
    expect(ca.addToCart([JACKET, HOOD])).toEqual({
      event: 'add_to_cart',
      ecommerce: { currency: 'PLN', value: 2348.4, items: [JACKET, HOOD] },
    })
    expect(ca.removeFromCart([{ ...CAP, quantity: 2 }]).ecommerce.value).toBe(448.2)
  })

  it('cart and checkout: view_cart, begin_checkout with the coupon, shipping and payment', () => {
    const cart = testCart()
    expect(ca.viewCart(cart)).toEqual({
      event: 'view_cart',
      ecommerce: { currency: 'PLN', value: 2572.5, items: [JACKET, HOOD, CAP] },
    })
    expect(ca.beginCheckout(cart).ecommerce).toMatchObject({ value: 2572.5, coupon: 'WIOSNA10' })
    expect(ca.addShippingInfo(cart, 'Kurier')).toMatchObject({
      event: 'add_shipping_info',
      ecommerce: { shipping_tier: 'Kurier', value: 2572.5, coupon: 'WIOSNA10' },
    })
    expect(ca.addPaymentInfo(cart, 'Karta')).toMatchObject({
      event: 'add_payment_info',
      ecommerce: { payment_type: 'Karta' },
    })
    expect(ca.beginCheckout(testCart(undefined, [])).ecommerce).not.toHaveProperty('coupon')
  })

  it('key order of the ecommerce object stays as before', () => {
    expect(Object.keys(ca.addShippingInfo(testCart(), 'Kurier').ecommerce)).toEqual([
      'currency',
      'value',
      'coupon',
      'shipping_tier',
      'items',
    ])
  })

  it('purchase: order number, total, shipping, VAT, coupon only with codes', () => {
    const event = ca.purchase(testOrder({ codes: ['LATO10'] }))
    expect(event).toEqual({
      event: 'purchase',
      ecommerce: {
        transaction_id: '1001',
        currency: 'PLN',
        value: 2547.4,
        shipping: 0,
        tax: 476.35,
        coupon: 'LATO10',
        items: [JACKET, HOOD, CAP],
      },
    })
    expect(ca.purchase(testOrder()).ecommerce).not.toHaveProperty('coupon')
  })

  it('purchase: amounts rounded to the grosz (VAT computed with fractions)', () => {
    const order = testOrder({
      total: 315.990000001,
      shippingTotal: 16.989999,
      taxTotal: 59.087560975609755,
    })
    expect(ca.purchase(order).ecommerce).toMatchObject({
      value: 315.99,
      shipping: 16.99,
      tax: 59.09,
    })
  })

  it('currency from the config', () => {
    const eur = createConsentAnalytics({ cookieName: 'c', currency: 'EUR' })
    expect(eur.viewCart(testCart()).ecommerce.currency).toBe('EUR')
    expect(eur.purchase(testOrder()).ecommerce.currency).toBe('EUR')
  })
})

describe('cartChanges – what a cart action changed', () => {
  const jacket2 = { ...jacketLine, quantity: 2, total: 3798 }

  it('+1 piece of an existing line → add_to_cart with one piece', () => {
    const after = testCart([{ line: jacket2, upgrades: [hoodUpgradeLine] }, { line: capLine }])
    expect(ca.cartChanges(testCart(), after, new Set([JACKET_VARIANT]))).toEqual({
      added: [JACKET],
      removed: [],
    })
  })

  it('first item with an upgrade into an empty cart → both items', () => {
    expect(ca.cartChanges(null, testCart(), new Set([JACKET_VARIANT, HOOD_VARIANT])).added).toEqual(
      [JACKET, HOOD],
    )
  })

  it('removing an item with its upgrade → remove_from_cart with prices from before', () => {
    const after = testCart([{ line: capLine }])
    expect(ca.cartChanges(testCart(), after, new Set([JACKET_VARIANT, HOOD_VARIANT]))).toEqual({
      added: [],
      removed: [JACKET, HOOD],
    })
  })

  it('a change of a line outside the action → nothing', () => {
    const after = testCart([
      { line: jacketLine, upgrades: [hoodUpgradeLine] },
      { line: { ...capLine, quantity: 2 } },
    ])
    expect(ca.cartChanges(testCart(), after, new Set([JACKET_VARIANT]))).toEqual({
      added: [],
      removed: [],
    })
  })

  it('removing the last line (an empty cart is null) → remove_from_cart', () => {
    const before = testCart([{ line: capLine }])
    expect(ca.cartChanges(before, null, new Set([CAP_VARIANT]))).toEqual({
      added: [],
      removed: [CAP],
    })
  })
})

describe('safeEvent', () => {
  it('an error while building an event does not break the page – no event and a log', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(
      ca.safeEvent(() => {
        throw new Error('no variant')
      }),
    ).toBeNull()
    expect(error).toHaveBeenCalledWith('[Sklep] Zdarzenie analityki:', expect.any(Error))
    error.mockRestore()
    expect(ca.safeEvent(() => ca.viewItem(JACKET))?.event).toBe('view_item')
  })

  it('without a log prefix the message has none', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    createConsentAnalytics({ cookieName: 'c' }).safeEvent(() => {
      throw new Error('x')
    })
    expect(error).toHaveBeenCalledWith('Zdarzenie analityki:', expect.any(Error))
    error.mockRestore()
  })

  it('no log in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(
      ca.safeEvent(() => {
        throw new Error('x')
      }),
    ).toBeNull()
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
    vi.unstubAllEnvs()
  })
})
