import type { AnalyticsCart, AnalyticsLine, AnalyticsOrder } from './types'

// Test data only – not exported from the package.

export const JACKET_VARIANT = 'variant_jacket_red_m'
export const HOOD_VARIANT = 'variant_hood_pro'
export const CAP_VARIANT = 'variant_cap'

export const jacketLine: AnalyticsLine = {
  id: 'line_jacket',
  variantId: JACKET_VARIANT,
  title: 'Kurtka Trail',
  variantLabel: 'Czerwony · M',
  brand: 'Marka Testowa',
  category: 'Kurtki',
  quantity: 1,
  total: 1899,
}
export const hoodUpgradeLine: AnalyticsLine = {
  id: 'line_hood',
  variantId: HOOD_VARIANT,
  title: 'Kaptur Pro',
  variantLabel: 'Regulowany 50–60 cm',
  brand: 'Marka Testowa',
  category: 'Dodatki',
  quantity: 1,
  total: 449.4,
}
export const capLine: AnalyticsLine = {
  id: 'line_cap',
  variantId: CAP_VARIANT,
  title: 'Czapka Float',
  variantLabel: 'L/XL',
  brand: null,
  category: null,
  quantity: 1,
  total: 224.1,
}

export const JACKET = {
  item_id: JACKET_VARIANT,
  item_name: 'Kurtka Trail',
  item_brand: 'Marka Testowa',
  item_category: 'Kurtki',
  item_variant: 'Czerwony · M',
  price: 1899,
  quantity: 1,
}
export const HOOD = {
  item_id: HOOD_VARIANT,
  item_name: 'Kaptur Pro',
  item_brand: 'Marka Testowa',
  item_category: 'Dodatki',
  item_variant: 'Regulowany 50–60 cm',
  price: 449.4,
  quantity: 1,
}
export const CAP = {
  item_id: CAP_VARIANT,
  item_name: 'Czapka Float',
  item_variant: 'L/XL',
  price: 224.1,
  quantity: 1,
}

/** Jacket with the hood upgrade, then the cap; `WIOSNA10` entered. */
export function testCart(
  lines: { line: AnalyticsLine; upgrades?: AnalyticsLine[] }[] = [
    { line: jacketLine, upgrades: [hoodUpgradeLine] },
    { line: capLine },
  ],
  codes = ['WIOSNA10'],
): AnalyticsCart {
  return { groups: lines.map((g) => ({ line: g.line, upgrades: g.upgrades ?? [] })), codes }
}

export function testOrder(over: Partial<AnalyticsOrder> = {}): AnalyticsOrder {
  return {
    displayId: 1001,
    total: 2547.4,
    shippingTotal: 0,
    taxTotal: 476.35,
    codes: [],
    groups: testCart().groups,
    ...over,
  }
}
