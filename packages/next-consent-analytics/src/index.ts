export {
  type ConsentAnalyticsConfig,
  type ConsentChoice,
  DEFAULT_VENDOR_COOKIES,
  type ResolvedConsentConfig,
  type VendorCategory,
  type VendorCookiePatterns,
} from './config'
export { type ConsentAnalytics, createConsentAnalytics } from './consent-analytics'
export { analyticsItem, cartChanges, cartItems, lineItem, viewItemList } from './ecommerce'
export {
  CONSENT_DEFAULT,
  type ConsentValue,
  consentModeState,
  type GtmWindow,
  gtmScriptUrl,
  parseGtmId,
  pushToDataLayer,
  type StartGtmDeps,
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
export { expiryStrings, vendorCookieNames } from './vendor-cookies'
