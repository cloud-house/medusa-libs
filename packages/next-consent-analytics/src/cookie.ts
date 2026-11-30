import type { ConsentChoice, ResolvedConsentConfig } from './config'

// No imports from `next/*` – shop end-to-end tests read this module too.

const FORMAT = /^(\d+)\.([01])\.([01])\.(\d{8})$/

const day = (date: Date) => date.toISOString().slice(0, 10).replaceAll('-', '')
const flag = (value: boolean) => (value ? '1' : '0')

export interface ConsentCookie {
  name: string
  version: number
  /** Lifetime in seconds. */
  maxAge: number
  /** `<version>.<analytics>.<marketing>.<yyyymmdd>`, e.g. `1.1.0.20261030`. */
  serialize(choice: ConsentChoice, now: Date): string
  /** Decision from the cookie; missing, another version or unreadable – `null` (banner again). */
  parse(value: string | null | undefined): ConsentChoice | null
  /** Browser-side write – fallback when the server action fails (offline). */
  cookieString(choice: ConsentChoice, now: Date, secure: boolean): string
}

export function createCookie(config: ResolvedConsentConfig): ConsentCookie {
  const { cookieName: name, version, maxAgeSeconds: maxAge } = config
  const serialize = (choice: ConsentChoice, now: Date) =>
    `${version}.${flag(choice.analytics)}.${flag(choice.marketing)}.${day(now)}`
  return {
    name,
    version,
    maxAge,
    serialize,
    parse(value) {
      const match = value ? FORMAT.exec(value) : null
      if (!match || Number(match[1]) !== version) return null
      return { analytics: match[2] === '1', marketing: match[3] === '1' }
    },
    cookieString(choice, now, secure) {
      return [
        `${name}=${serialize(choice, now)}`,
        `Max-Age=${maxAge}`,
        'Path=/',
        'SameSite=Lax',
        ...(secure ? ['Secure'] : []),
      ].join('; ')
    },
  }
}
