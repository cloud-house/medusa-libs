import {
  type ConsentAnalyticsConfig,
  type ConsentChoice,
  type ResolvedConsentConfig,
  resolveConfig,
  type VendorCategory,
} from './config'
import { createCookie } from './cookie'
import { cartChanges, cartItems, createEvents, lineItem, viewItemList } from './ecommerce'
import { gtmBootstrapScript, type StartGtmDeps, startGtm } from './gtm'
import { clearVendorCookies } from './vendor-cookies'

/**
 * One shop's consent and analytics: cookie, GTM, vendor cookies and GA4 events bound to its
 * config. The config is plain values, so the shop keeps the instance in one module (no `next/*`)
 * imported on the server and in the browser.
 */
export function createConsentAnalytics(input: ConsentAnalyticsConfig) {
  const config: ResolvedConsentConfig = resolveConfig(input)
  const cookie = createCookie(config)
  return {
    config,
    cookieName: cookie.name,
    serializeConsent: cookie.serialize,
    parseConsent: cookie.parse,
    consentCookieString: cookie.cookieString,
    startGtm: (id: string, choice: ConsentChoice, deps?: StartGtmDeps) =>
      startGtm(config.gtmFlag, id, choice, deps),
    gtmBootstrapScript: (id: string, choice: ConsentChoice) =>
      gtmBootstrapScript(config.gtmFlag, id, choice),
    clearVendorCookies: (categories: VendorCategory[], doc?: Document, hostname?: string) =>
      clearVendorCookies(categories, config.vendorCookies, doc, hostname),
    lineItem,
    cartItems,
    viewItemList,
    cartChanges,
    ...createEvents(config),
  }
}

export type ConsentAnalytics = ReturnType<typeof createConsentAnalytics>
