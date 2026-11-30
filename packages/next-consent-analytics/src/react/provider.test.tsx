// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConsentProvider, useConsent } from './ConsentProvider'
import {
  ALL,
  click,
  consent,
  layer,
  NONE,
  Provider,
  providerProps,
  render,
  TestBanner,
} from './test-render'

const EVENT = { event: 'view_cart', ecommerce: { currency: 'PLN', value: 10, items: [] } }

function Probe() {
  const { enabled, choice, track, trackOnce, openSettings } = useConsent()
  return (
    <>
      <output data-enabled={String(enabled)} data-choice={JSON.stringify(choice)} />
      <button type="button" data-action="track" onClick={() => track(EVENT)}>
        track
      </button>
      <button type="button" data-action="once" onClick={() => trackOnce('order_1', EVENT)}>
        once
      </button>
      <button
        type="button"
        data-action="open"
        onClick={(event) => openSettings(event.currentTarget)}
      >
        open
      </button>
    </>
  )
}

const clearCookies = () => {
  for (const name of ['test_consent', '_ga', '_fbp']) {
    // biome-ignore lint/suspicious/noDocumentCookie: test cleanup
    document.cookie = `${name}=; Max-Age=0; Path=/`
  }
}

beforeEach(() => {
  ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = []
  localStorage.clear()
  clearCookies()
  document.body.innerHTML = ''
})
afterEach(() => {
  vi.useRealTimers()
  clearCookies()
})

describe('banner visibility', () => {
  it('no decision → banner in banner mode', async () => {
    const { host } = await render(<Provider />)
    expect(host.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('banner')
  })

  it('no container id → no banner and the consent is disabled', async () => {
    const { host } = await render(
      <Provider gtmId={null}>
        <Probe />
      </Provider>,
    )
    expect(host.querySelector('[data-banner]')).toBeNull()
    expect(host.querySelector('output')?.getAttribute('data-enabled')).toBe('false')
  })

  it('a stored decision → no banner until settings are opened; close keeps the decision', async () => {
    const save = vi.fn(async () => {})
    const { host } = await render(
      <Provider initial={ALL} save={save}>
        <Probe />
      </Provider>,
    )
    expect(host.querySelector('[data-banner]')).toBeNull()
    await click(host, '[data-action="open"]')
    expect(host.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('settings')
    await click(host, '[data-action="close"]')
    expect(host.querySelector('[data-banner]')).toBeNull()
    expect(save).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(host.querySelector('[data-action="open"]'))
  })

  it('settings from the banner have no close button (no decision is not consent)', async () => {
    const { host } = await render(<Provider />)
    await click(host, '[data-action="settings"]')
    expect(host.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('settings')
    expect(host.querySelector('[data-action="close"]')).toBeNull()
  })
})

describe('decision', () => {
  it('accept → GTM start, save, banner gone, focus on the main content', async () => {
    const props = providerProps()
    const { host } = await render(
      <ConsentProvider {...props}>
        <main id="tresc" tabIndex={-1} />
      </ConsentProvider>,
    )
    await click(host, '[data-action="accept"]')
    expect(props.gtm?.start).toHaveBeenCalledExactlyOnceWith('GTM-TEST000', ALL)
    expect(props.save).toHaveBeenCalledExactlyOnceWith(ALL)
    expect(host.querySelector('[data-banner]')).toBeNull()
    expect(document.activeElement?.id).toBe('tresc')
  })

  it('mainContentId: focus goes to the configured element', async () => {
    const { host } = await render(
      <Provider mainContentId="main">
        <main id="main" tabIndex={-1} />
      </Provider>,
    )
    await click(host, '[data-action="accept"]')
    expect(document.activeElement?.id).toBe('main')
  })

  it('reject → no GTM, save of the refusal', async () => {
    const props = providerProps()
    const { host } = await render(<ConsentProvider {...props}>{null}</ConsentProvider>)
    await click(host, '[data-action="reject"]')
    expect(props.gtm?.start).not.toHaveBeenCalled()
    expect(props.save).toHaveBeenCalledExactlyOnceWith(NONE)
  })

  it('a failed save writes the cookie from the browser', async () => {
    const save = vi.fn(async () => {
      throw new Error('offline')
    })
    const { host } = await render(<Provider save={save} />)
    await click(host, '[data-action="analytics-only"]')
    await vi.waitFor(() => expect(document.cookie).toMatch(/test_consent=1\.1\.0\.\d{8}/))
  })

  it('without the gtm prop the instance starts the real container once', async () => {
    const win = window as unknown as Record<string, unknown>
    delete win.__testGtm
    const { gtm: _ignored, ...props } = providerProps()
    const { host } = await render(<ConsentProvider {...props}>{null}</ConsentProvider>)
    await click(host, '[data-action="accept"]')
    expect(win.__testGtm).toBe(true)
    expect(document.head.querySelectorAll('script[src*="googletagmanager"]')).toHaveLength(1)
    delete win.__testGtm
  })
})

describe('withdrawal', () => {
  it('update with refusal, browser cookie at once, vendor cookies of withdrawn categories cleared, reload after save', async () => {
    // biome-ignore lint/suspicious/noDocumentCookie: vendor cookies before withdrawal
    document.cookie = '_ga=GA1.1.1.1; Path=/'
    // biome-ignore lint/suspicious/noDocumentCookie: as above
    document.cookie = '_fbp=fb.1.1.1; Path=/'
    let finish: () => void = () => {}
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const props = providerProps({ initial: ALL, save })
    const { host } = await render(
      <ConsentProvider {...props}>
        <Probe />
      </ConsentProvider>,
    )
    await click(host, '[data-action="open"]')
    await click(host, '[data-action="analytics-only"]')
    expect(props.gtm?.update).toHaveBeenCalledWith({ analytics: true, marketing: false })
    expect(props.gtm?.start).not.toHaveBeenCalled()
    expect(document.cookie).toMatch(/test_consent=1\.1\.0\.\d{8}/)
    expect(props.onWithdraw).not.toHaveBeenCalled()
    await act(async () => finish())
    await vi.waitFor(() => expect(props.onWithdraw).toHaveBeenCalledOnce())
    expect(document.cookie).toContain('_ga=GA1.1.1.1')
    expect(document.cookie).not.toContain('_fbp=')
  })

  it('a server action without an answer does not hold the reload past saveTimeoutMs', async () => {
    vi.useFakeTimers()
    const props = providerProps({
      initial: ALL,
      save: vi.fn(() => new Promise<void>(() => {})),
      saveTimeoutMs: 1500,
    })
    const { host } = await render(
      <ConsentProvider {...props}>
        <Probe />
      </ConsentProvider>,
    )
    await click(host, '[data-action="open"]')
    await click(host, '[data-action="reject"]')
    await act(async () => vi.advanceTimersByTime(1499))
    expect(props.onWithdraw).not.toHaveBeenCalled()
    await act(async () => vi.advanceTimersByTime(1))
    expect(props.onWithdraw).toHaveBeenCalledOnce()
  })
})

describe('events only with consent', () => {
  it('no consent → nothing reaches the data layer', async () => {
    const { host } = await render(
      <Provider initial={NONE}>
        <Probe />
      </Provider>,
    )
    await click(host, '[data-action="track"]')
    expect(layer()).toEqual([])
  })

  it('no decision yet → nothing reaches the data layer', async () => {
    const { host } = await render(
      <Provider>
        <Probe />
      </Provider>,
    )
    await click(host, '[data-action="track"]')
    expect(layer()).toEqual([])
  })

  it('with consent: { ecommerce: null } first, then the event', async () => {
    const { host } = await render(
      <Provider initial={{ analytics: true, marketing: false }}>
        <Probe />
      </Provider>,
    )
    await click(host, '[data-action="track"]')
    expect(layer()).toEqual([{ ecommerce: null }, EVENT])
  })

  it('trackOnce sends the event once per key', async () => {
    const { host } = await render(
      <Provider initial={{ analytics: false, marketing: true }}>
        <Probe />
      </Provider>,
    )
    await click(host, '[data-action="once"]')
    await click(host, '[data-action="once"]')
    expect(layer().filter((entry) => entry === EVENT)).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem('test_orders') ?? '[]')).toEqual(['order_1'])
  })

  it('trackOnce keeps the 20 most recent keys', async () => {
    function Many() {
      const { trackOnce } = useConsent()
      return (
        <button
          type="button"
          data-action="many"
          onClick={() => {
            for (let n = 1; n <= 21; n += 1) trackOnce(`order_${n}`, EVENT)
          }}
        >
          many
        </button>
      )
    }
    const { host } = await render(
      <Provider initial={ALL}>
        <Many />
      </Provider>,
    )
    await click(host, '[data-action="many"]')
    const keys = JSON.parse(localStorage.getItem('test_orders') ?? '[]')
    expect(keys).toHaveLength(20)
    expect(keys[0]).toBe('order_2')
    expect(keys.at(-1)).toBe('order_21')
  })

  it('unreadable stored keys → the event is still sent, no exception', async () => {
    localStorage.setItem('test_orders', '{bad')
    const { host } = await render(
      <Provider initial={ALL}>
        <Probe />
      </Provider>,
    )
    await click(host, '[data-action="once"]')
    expect(layer()).toEqual([{ ecommerce: null }, EVENT])
  })

  it('useConsent outside the provider → disabled and track does nothing', async () => {
    const { host } = await render(<Probe />)
    expect(host.querySelector('output')?.getAttribute('data-enabled')).toBe('false')
    await click(host, '[data-action="track"]')
    expect(layer()).toEqual([])
  })
})

describe('banner component contract', () => {
  it('the banner gets the current choice only when opened from settings', async () => {
    const seen: unknown[] = []
    function Spy(props: Parameters<typeof TestBanner>[0]) {
      seen.push(props.current)
      return <TestBanner {...props} />
    }
    const { host } = await render(
      <Provider initial={ALL} banner={Spy}>
        <Probe />
      </Provider>,
    )
    await click(host, '[data-action="open"]')
    expect(seen.at(-1)).toEqual(ALL)
    expect(consent.config.sentOrdersKey).toBe('test_orders')
  })
})
