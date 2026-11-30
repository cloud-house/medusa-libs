import { afterEach, describe, expect, it, vi } from 'vitest'

const jar = vi.hoisted(() => new Map<string, string>())
const set = vi.hoisted(() => vi.fn())

vi.mock('next/headers.js', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set,
  }),
}))

const { createConsentAnalytics } = await import('./consent-analytics')
const { createConsentServer } = await import('./server')

const consent = createConsentAnalytics({ cookieName: 'test_consent', logPrefix: '[Sklep]' })
const server = createConsentServer(consent)
const ALL = { analytics: true, marketing: true }
const NONE = { analytics: false, marketing: false }

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.useRealTimers()
  jar.clear()
  set.mockReset()
})

describe('gtmId', () => {
  it('no variable – no container', () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', '')
    expect(server.gtmId()).toBeNull()
  })

  it('a valid id (with whitespace from .env) – the id', () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', ' GTM-AB12CD3 ')
    expect(server.gtmId()).toBe('GTM-AB12CD3')
  })

  it('wrong format – no container and a warning naming the variable outside production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'UA-12345')
    expect(server.gtmId()).toBeNull()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('NEXT_PUBLIC_GTM_ID'))
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[Sklep\] /))
  })

  it('the warning about a wrong id once, not on every request', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'gtm-ab12')
    for (let request = 0; request < 3; request += 1) expect(server.gtmId()).toBeNull()
    expect(warn).toHaveBeenCalledOnce()
  })
})

describe('readConsent', () => {
  it('reads the decision from the cookie, unreadable = none', async () => {
    expect(await server.readConsent()).toBeNull()
    jar.set('test_consent', '1.1.0.20261030')
    expect(await server.readConsent()).toEqual({ analytics: true, marketing: false })
    jar.set('test_consent', 'tak')
    expect(await server.readConsent()).toBeNull()
  })
})

describe('bootstrapScript – no GTM script without consent', () => {
  it('no container, no decision or consent to nothing → null', () => {
    expect(server.bootstrapScript(null, ALL)).toBeNull()
    expect(server.bootstrapScript('GTM-X1', null)).toBeNull()
    expect(server.bootstrapScript('GTM-X1', NONE)).toBeNull()
  })

  it('a container id outside the format → null, not an exception (no 500 on every page)', () => {
    expect(server.bootstrapScript('gtm-typo', ALL)).toBeNull()
    expect(server.bootstrapScript("GTM-A');alert(1)//", ALL)).toBeNull()
  })

  it('consent to one category → the bootstrap script with the configured flag', () => {
    const script = server.bootstrapScript('GTM-X1', { analytics: false, marketing: true })
    expect(script).toBe(consent.gtmBootstrapScript('GTM-X1', { analytics: false, marketing: true }))
    expect(script).toContain('window.__cloudHouseGtm=true;')
  })
})

describe('writeConsent', () => {
  it('writes the decision as a header: 12 months, whole domain, Lax, readable by script', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-30T10:00:00Z') })
    await server.writeConsent({ analytics: true, marketing: false })
    expect(set).toHaveBeenCalledExactlyOnceWith('test_consent', '1.1.0.20261030', {
      maxAge: 31_536_000,
      path: '/',
      sameSite: 'lax',
      secure: false,
      httpOnly: false,
    })
  })

  it('Secure in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    await server.writeConsent({ analytics: false, marketing: false })
    expect(set.mock.calls[0]?.[2]).toMatchObject({ secure: true })
  })

  it('anything but two booleans – writes nothing', async () => {
    for (const input of [null, {}, { analytics: 'tak', marketing: false }, { analytics: true }]) {
      await server.writeConsent(input)
    }
    expect(set).not.toHaveBeenCalled()
  })
})
