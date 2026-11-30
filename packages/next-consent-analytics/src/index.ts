export {
  type ConsentAnalyticsConfig,
  type ConsentChoice,
  DEFAULT_VENDOR_COOKIES,
  type ResolvedConsentConfig,
  resolveConfig,
  type VendorCategory,
  type VendorCookiePatterns,
} from './config'
export { type ConsentAnalytics, createConsentAnalytics } from './consent-analytics'
export { type ConsentCookie, createCookie } from './cookie'
export { analyticsItem, cartChanges, cartItems, lineItem, viewItemList } from './ecommerce'
export {
  CONSENT_DEFAULT,
  type ConsentValue,
  consentModeState,
  type GtmWindow,
  gtmBootstrapScript,
  gtmScriptUrl,
  parseGtmId,
  pushToDataLayer,
  type StartGtmDeps,
  startGtm,
  updateConsent,
} from './gtm'
export type {
  AnalyticsCart,
  AnalyticsItem,
  AnalyticsLine,
  AnalyticsLineGroup,
  AnalyticsOrder,
  EcommerceEvent,
} from './types'
export { clearVendorCookies, expiryStrings, vendorCookieNames } from './vendor-cookies'
