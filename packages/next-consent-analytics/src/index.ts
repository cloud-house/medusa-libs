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
export { clearVendorCookies, expiryStrings, vendorCookieNames } from './vendor-cookies'
