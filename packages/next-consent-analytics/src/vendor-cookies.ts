import { DEFAULT_VENDOR_COOKIES, type VendorCategory, type VendorCookiePatterns } from './config'

export function vendorCookieNames(
  cookieHeader: string,
  categories: VendorCategory[],
  patterns: VendorCookiePatterns = DEFAULT_VENDOR_COOKIES,
): string[] {
  return cookieHeader
    .split(';')
    .map((part) => part.split('=')[0]?.trim() ?? '')
    .filter((name) => categories.some((category) => patterns[category].test(name)))
}

/**
 * `document.cookie` entries expiring a cookie. Tags usually write them on the parent domain
 * (`.shop.com` from `www.shop.com`), so every domain with at least two labels is tried.
 */
export function expiryStrings(name: string, hostname: string): string[] {
  const expired = `${name}=; Max-Age=0; Path=/`
  const labels = hostname.split('.')
  if (labels.length === 1) return [expired, `${expired}; Domain=${hostname}`]
  const domains = labels
    .slice(0, -1)
    .map((_, index) => labels.slice(index).join('.'))
    .flatMap((domain) => [domain, `.${domain}`])
  return [expired, ...domains.map((domain) => `${expired}; Domain=${domain}`)]
}

/**
 * Consent withdrawal: removes, on the shop's domain, the vendor cookies of the withdrawn
 * categories – withdrawing marketing only keeps the GA4 client id.
 */
export function clearVendorCookies(
  categories: VendorCategory[],
  patterns: VendorCookiePatterns = DEFAULT_VENDOR_COOKIES,
  doc: Document = document,
  hostname: string = location.hostname,
): void {
  for (const name of vendorCookieNames(doc.cookie, categories, patterns)) {
    for (const entry of expiryStrings(name, hostname)) doc.cookie = entry
  }
}
