/**
 * The value when it is an `http(s)` link a browser can open, else `null`. The Medusa admin sends
 * `#` for a link the operator left empty, and a href must never take `javascript:` or the like.
 * (Same rule as `httpUrl` of `@cloud-house/medusa-furgonetka`; copied so this plugin does not
 * depend on a carrier plugin.)
 */
export function httpUrl(value: string | null | undefined): string | null {
  const url = value?.trim()
  if (!url) return null
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol) ? url : null
  } catch {
    return null
  }
}
