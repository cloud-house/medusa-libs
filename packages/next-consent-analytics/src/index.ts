export {
  type ConsentAnalyticsConfig,
  type ConsentChoice,
  DEFAULT_VENDOR_COOKIES,
  type ResolvedConsentConfig,
  resolveConfig,
  type VendorCategory,
  type VendorCookiePatterns,
} from './config'
export { type ConsentCookie, createCookie } from './cookie'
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
export { clearVendorCookies, expiryStrings, vendorCookieNames } from './vendor-cookies'
