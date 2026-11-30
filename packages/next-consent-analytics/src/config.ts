/** Consent categories a shop asks about; everything else is strictly necessary. */
export interface ConsentChoice {
  analytics: boolean
  marketing: boolean
}

export type VendorCategory = 'analytics' | 'marketing'

/** Vendor cookie names per consent category, removed when that consent is withdrawn. */
export type VendorCookiePatterns = Record<VendorCategory, RegExp>

/**
 * Google Analytics (`_ga`, `_ga_<id>`, `_gid`) is analytics; Google Ads (`_gcl_*`, `_gac_*` – GA4
 * linked with Ads) and Meta (`_fbp`, `_fbc`) are marketing.
 */
export const DEFAULT_VENDOR_COOKIES: VendorCookiePatterns = {
  analytics: /^(_ga|_ga_.+|_gid)$/,
  marketing: /^(_gcl_.+|_gac_.+|_fbp|_fbc)$/,
}

export interface ConsentAnalyticsConfig {
  /** Name of the strictly necessary cookie holding the visitor's decision. */
  cookieName: string
  /**
   * Consent version. Bump it for a new vendor or category: a cookie with another version means
   * "no decision", so every visitor sees the banner again. Default `1`.
   */
  version?: number
  /** Cookie lifetime in seconds. Default 12 months (`31_536_000`). */
  maxAgeSeconds?: number
  /** `localStorage` key with orders already sent to analytics. */
  sentOrdersKey?: string
  /** `window` property marking that the GTM container is already on the page. */
  gtmFlag?: string
  /** Currency of ecommerce events. Default `PLN`. */
  currency?: string
  /** Vendor cookie patterns; a category left out keeps the default. */
  vendorCookies?: Partial<VendorCookiePatterns>
  /** Prefix of console messages, e.g. `[Shop]`. */
  logPrefix?: string
}

export interface ResolvedConsentConfig {
  cookieName: string
  version: number
  maxAgeSeconds: number
  sentOrdersKey: string
  gtmFlag: string
  currency: string
  vendorCookies: VendorCookiePatterns
  logPrefix: string | undefined
}

/** The flag is written into the inline GTM script, so it must be a plain identifier. */
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

/** RFC 6265 cookie-name token: no spaces, separators or control characters. */
const COOKIE_TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/

export function resolveConfig(config: ConsentAnalyticsConfig): ResolvedConsentConfig {
  if (!COOKIE_TOKEN.test(config.cookieName)) {
    throw new Error(
      `cookieName must be a cookie token (no spaces or ;,=), got: ${config.cookieName}`,
    )
  }
  const version = config.version ?? 1
  // The cookie format stores the version as digits; anything else could never be read back and
  // every visitor would see the banner on every page.
  if (!Number.isSafeInteger(version) || version < 0) {
    throw new Error(`version must be a non-negative integer, got: ${version}`)
  }
  const gtmFlag = config.gtmFlag ?? '__cloudHouseGtm'
  if (!IDENTIFIER.test(gtmFlag)) {
    throw new Error(`gtmFlag must be a plain JavaScript identifier, got: ${gtmFlag}`)
  }
  return {
    cookieName: config.cookieName,
    version,
    maxAgeSeconds: config.maxAgeSeconds ?? 31_536_000,
    sentOrdersKey: config.sentOrdersKey ?? 'consent_analytics_orders',
    gtmFlag,
    currency: config.currency ?? 'PLN',
    vendorCookies: { ...DEFAULT_VENDOR_COOKIES, ...config.vendorCookies },
    logPrefix: config.logPrefix,
  }
}

/** Console message with the configured prefix. */
export const label = (config: Pick<ResolvedConsentConfig, 'logPrefix'>, text: string) =>
  config.logPrefix ? `${config.logPrefix} ${text}` : text
