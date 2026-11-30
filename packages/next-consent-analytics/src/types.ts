/** GA4 ecommerce event for the GTM data layer. */
export interface EcommerceEvent {
  event: string
  ecommerce: Record<string, unknown>
}

/**
 * GA4 event item. `item_id` = Medusa variant id, like `g:id` in a Merchant Center feed – Google
 * Ads dynamic remarketing joins on it. Fields without a value are left out (not `null`).
 */
export interface AnalyticsItem {
  item_id: string
  item_name: string
  item_brand?: string
  item_category?: string
  item_variant?: string
  price: number
  quantity: number
  index?: number
}

/** Cart or order line; `CartLineView` from `@cloud-house/next-commerce` fits as is. */
export interface AnalyticsLine {
  id: string
  variantId: string
  title: string
  variantLabel: string | null
  brand: string | null
  category: string | null
  quantity: number
  /** Gross after discounts. */
  total: number
}

export interface AnalyticsLineGroup {
  line: AnalyticsLine
  upgrades: AnalyticsLine[]
}

/** `CartView` from `@cloud-house/next-commerce` fits as is. */
export interface AnalyticsCart {
  groups: AnalyticsLineGroup[]
  /** Promotion codes entered by the customer. */
  codes: string[]
}

/** `OrderView` from `@cloud-house/next-commerce` fits as is. */
export interface AnalyticsOrder {
  /** Order number shown to the customer. */
  displayId: number | string
  total: number
  shippingTotal: number
  taxTotal: number
  codes: string[]
  groups: AnalyticsLineGroup[]
}
