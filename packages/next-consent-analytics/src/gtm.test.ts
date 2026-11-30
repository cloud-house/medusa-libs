import { describe, expect, it, vi } from 'vitest'
import {
  CONSENT_DEFAULT,
  consentModeState,
  type GtmWindow,
  gtmBootstrapScript,
  gtmScriptUrl,
  parseGtmId,
  pushToDataLayer,
  startGtm,
  updateConsent,
} from './gtm'

const isArguments = (value: unknown) =>
  Object.prototype.toString.call(value) === '[object Arguments]'
const asArray = (value: unknown) =>
  isArguments(value) ? Array.from(value as ArrayLike<unknown>) : value

const FLAG = '__testGtm'
const ALL = { analytics: true, marketing: true }
const ANALYTICS = { analytics: true, marketing: false }

describe('GTM container id', () => {
  it('accepts only GTM- with capitals and digits', () => {
    expect(parseGtmId('GTM-AB12CD3')).toBe('GTM-AB12CD3')
    for (const value of [
      undefined,
      '',
      'gtm-ab12',
      'GTM-',
      'UA-123',
      "GTM-ABC');alert(1)//",
      'GTM-ab1',
    ]) {
      expect(parseGtmId(value), String(value)).toBeNull()
    }
  })

  it('container script URL', () => {
    expect(gtmScriptUrl('GTM-AB12CD3')).toBe(
      'https://www.googletagmanager.com/gtm.js?id=GTM-AB12CD3',
    )
  })
})

describe('Consent Mode v2', () => {
  it('by default everything denied except security', () => {
    expect(CONSENT_DEFAULT).toEqual({
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'denied',
      personalization_storage: 'denied',
      security_storage: 'granted',
    })
  })

  it('analytics → analytics_storage, marketing → the three ad consents', () => {
    expect(consentModeState(ANALYTICS)).toEqual({
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    expect(consentModeState({ analytics: false, marketing: true })).toEqual({
      analytics_storage: 'denied',
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
    })
  })
})

describe('startGtm', () => {
  it('consent default and update first (as arguments), then gtm.js – once per visit', () => {
    const win: GtmWindow = {}
    const insert = vi.fn()
    startGtm(FLAG, 'GTM-AB12CD3', ANALYTICS, { win, insert })

    const layer = win.dataLayer ?? []
    expect(isArguments(layer[0])).toBe(true)
    expect(asArray(layer[0])).toEqual(['consent', 'default', CONSENT_DEFAULT])
    expect(isArguments(layer[1])).toBe(true)
    expect(asArray(layer[1])).toEqual(['consent', 'update', consentModeState(ANALYTICS)])
    expect(layer[2]).toMatchObject({ event: 'gtm.js', 'gtm.start': expect.any(Number) })
    expect(insert).toHaveBeenCalledExactlyOnceWith(
      'https://www.googletagmanager.com/gtm.js?id=GTM-AB12CD3',
    )
    expect(win[FLAG]).toBe(true)

    startGtm(FLAG, 'GTM-AB12CD3', ALL, { win, insert })
    expect(layer).toHaveLength(4)
    expect(asArray(layer[3])).toEqual(['consent', 'update', consentModeState(ALL)])
    expect(insert).toHaveBeenCalledTimes(1)
  })

  it('updateConsent appends only update, pushToDataLayer – an object', () => {
    const win: GtmWindow = {}
    updateConsent({ analytics: false, marketing: false }, win)
    pushToDataLayer({ event: 'view_cart' }, win)
    expect(asArray(win.dataLayer?.[0])).toEqual([
      'consent',
      'update',
      consentModeState({ analytics: false, marketing: false }),
    ])
    expect(win.dataLayer?.[1]).toEqual({ event: 'view_cart' })
  })
})

describe('bootstrap script in the first HTML', () => {
  it('does what startGtm does and inserts one container script', () => {
    const win: GtmWindow = {}
    const inserted: { async?: boolean; src?: string }[] = []
    const doc = {
      createElement: () => ({}) as { async?: boolean; src?: string },
      head: { appendChild: (element: { async?: boolean; src?: string }) => inserted.push(element) },
    }
    new Function('window', 'document', gtmBootstrapScript(FLAG, 'GTM-AB12CD3', ANALYTICS))(win, doc)

    const layer = win.dataLayer ?? []
    expect(isArguments(layer[0])).toBe(true)
    expect(asArray(layer[0])).toEqual(['consent', 'default', CONSENT_DEFAULT])
    expect(asArray(layer[1])).toEqual(['consent', 'update', consentModeState(ANALYTICS)])
    expect(layer[2]).toMatchObject({ event: 'gtm.js' })
    expect(win[FLAG]).toBe(true)
    expect(inserted).toEqual([
      { async: true, src: 'https://www.googletagmanager.com/gtm.js?id=GTM-AB12CD3' },
    ])
  })

  it('an id outside the format never reaches the script', () => {
    expect(() => gtmBootstrapScript(FLAG, "GTM-A');alert(1)//", ALL)).toThrow()
  })
})

describe('window flag', () => {
  it('another flag on the same window is another container', () => {
    const win: GtmWindow = {}
    const insert = vi.fn()
    startGtm('__a', 'GTM-AB12CD3', ALL, { win, insert })
    startGtm('__b', 'GTM-AB12CD3', ALL, { win, insert })
    expect(insert).toHaveBeenCalledTimes(2)
    expect(win.__a).toBe(true)
    expect(win.__b).toBe(true)
  })

  it('the bootstrap script sets the configured flag', () => {
    expect(gtmBootstrapScript(FLAG, 'GTM-AB12CD3', ALL)).toContain('window.__testGtm=true;')
  })
})
