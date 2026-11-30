import { describe, expect, it } from 'vitest'
import { resolveConfig } from './config'
import { createCookie } from './cookie'

const NOW = new Date('2026-10-30T10:00:00Z')
const cookie = createCookie(resolveConfig({ cookieName: 'test_consent' }))

describe('consent cookie', () => {
  it('name from the config, version 1 and 12 months by default', () => {
    expect(cookie.name).toBe('test_consent')
    expect(cookie.version).toBe(1)
    expect(cookie.maxAge).toBe(31_536_000)
  })

  it('stores the version, both categories and the decision date', () => {
    expect(cookie.serialize({ analytics: true, marketing: false }, NOW)).toBe('1.1.0.20261030')
    expect(cookie.serialize({ analytics: false, marketing: true }, NOW)).toBe('1.0.1.20261030')
  })

  it('parse reverses serialize', () => {
    for (const choice of [
      { analytics: true, marketing: true },
      { analytics: false, marketing: false },
      { analytics: true, marketing: false },
    ]) {
      expect(cookie.parse(cookie.serialize(choice, NOW))).toEqual(choice)
    }
  })

  it('missing, other version or unreadable value = no decision (the banner comes back)', () => {
    for (const value of [
      undefined,
      null,
      '',
      'tak',
      '2.1.1.20261030',
      '0.1.1.20261030',
      '1.2.0.20261030',
      '1.1.0.2026',
      '1.1.0.20261030.x',
      ' 1.1.0.20261030',
    ]) {
      expect(cookie.parse(value), String(value)).toBeNull()
    }
  })

  it('a configured version writes and reads only its own version', () => {
    const v2 = createCookie(resolveConfig({ cookieName: 'test_consent', version: 2 }))
    expect(v2.parse('2.1.0.20261030')).toEqual({ analytics: true, marketing: false })
    expect(v2.parse('1.1.0.20261030')).toBeNull()
    expect(v2.serialize({ analytics: true, marketing: true }, NOW).startsWith('2.')).toBe(true)
  })

  it('document.cookie string: 12 months, whole domain, Lax, Secure only on request', () => {
    const plain = cookie.cookieString({ analytics: false, marketing: false }, NOW, false)
    expect(plain).toBe('test_consent=1.0.0.20261030; Max-Age=31536000; Path=/; SameSite=Lax')
    expect(cookie.cookieString({ analytics: true, marketing: true }, NOW, true)).toBe(
      'test_consent=1.1.1.20261030; Max-Age=31536000; Path=/; SameSite=Lax; Secure',
    )
  })

  it('maxAgeSeconds from the config', () => {
    const short = createCookie(resolveConfig({ cookieName: 'c', maxAgeSeconds: 60 }))
    expect(short.cookieString({ analytics: true, marketing: true }, NOW, false)).toContain(
      'Max-Age=60;',
    )
  })
})

describe('config', () => {
  it('defaults', () => {
    expect(resolveConfig({ cookieName: 'c' })).toEqual({
      cookieName: 'c',
      version: 1,
      maxAgeSeconds: 31_536_000,
      sentOrdersKey: 'consent_analytics_orders',
      gtmFlag: '__cloudHouseGtm',
      currency: 'PLN',
      vendorCookies: {
        analytics: /^(_ga|_ga_.+|_gid)$/,
        marketing: /^(_gcl_.+|_gac_.+|_fbp|_fbc)$/,
      },
      logPrefix: undefined,
    })
  })

  it('a vendor pattern can be replaced for one category only', () => {
    const config = resolveConfig({ cookieName: 'c', vendorCookies: { marketing: /^_ttp$/ } })
    expect(config.vendorCookies.marketing).toEqual(/^_ttp$/)
    expect(config.vendorCookies.analytics).toEqual(/^(_ga|_ga_.+|_gid)$/)
  })

  it('a version that is not a non-negative integer is rejected (the cookie could never be read back)', () => {
    for (const version of [1.5, -1, Number.NaN]) {
      expect(() => resolveConfig({ cookieName: 'c', version }), String(version)).toThrow(/version/)
    }
    expect(resolveConfig({ cookieName: 'c', version: 0 }).version).toBe(0)
  })

  it('a cookie name that is not a cookie token is rejected', () => {
    for (const cookieName of ['', 'a b', 'a;b', 'a=b', 'zgoda,x']) {
      expect(() => resolveConfig({ cookieName }), cookieName).toThrow(/cookieName/)
    }
    expect(resolveConfig({ cookieName: 'shop_consent-1' }).cookieName).toBe('shop_consent-1')
  })

  it('a window flag that is not a plain identifier is rejected', () => {
    expect(() => resolveConfig({ cookieName: 'c', gtmFlag: 'a-b' })).toThrow(/gtmFlag/)
  })
})
