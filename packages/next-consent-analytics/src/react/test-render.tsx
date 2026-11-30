import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { vi } from 'vitest'
import type { ConsentChoice } from '../config'
import { createConsentAnalytics } from '../consent-analytics'
import { ConsentProvider, type ConsentProviderProps } from './ConsentProvider'
import type { ConsentBannerProps } from './types'

// Test helpers only – not exported from the package.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export const consent = createConsentAnalytics({
  cookieName: 'test_consent',
  sentOrdersKey: 'test_orders',
  gtmFlag: '__testGtm',
})

export const ALL: ConsentChoice = { analytics: true, marketing: true }
export const NONE: ConsentChoice = { analytics: false, marketing: false }

/** Minimal banner: one button per decision, mode in a data attribute. */
export function TestBanner({ mode, canClose, onDecide, onClose, onSettings }: ConsentBannerProps) {
  return (
    <section data-banner={mode}>
      <button type="button" data-action="accept" onClick={() => onDecide(ALL)}>
        accept
      </button>
      <button type="button" data-action="reject" onClick={() => onDecide(NONE)}>
        reject
      </button>
      <button
        type="button"
        data-action="analytics-only"
        onClick={() => onDecide({ analytics: true, marketing: false })}
      >
        analytics only
      </button>
      <button type="button" data-action="settings" onClick={onSettings}>
        settings
      </button>
      {canClose && (
        <button type="button" data-action="close" onClick={onClose}>
          close
        </button>
      )}
    </section>
  )
}

export async function render(ui: ReactNode) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  await act(async () => root.render(ui))
  return {
    host,
    rerender: (next: ReactNode) => act(async () => root.render(next)),
    unmount: async () => {
      await act(async () => root.unmount())
      host.remove()
    },
  }
}

export async function click(host: HTMLElement, selector: string) {
  const element = host.querySelector<HTMLElement>(selector)
  if (!element) throw new Error(`missing ${selector}`)
  await act(async () => element.click())
}

export function providerProps(
  over: Partial<Omit<ConsentProviderProps, 'children'>> = {},
): Omit<ConsentProviderProps, 'children'> {
  return {
    consent,
    banner: TestBanner,
    gtmId: 'GTM-TEST000',
    initial: null,
    save: vi.fn(async (_choice: ConsentChoice) => {}),
    gtm: { start: vi.fn(), update: vi.fn() },
    onWithdraw: vi.fn(),
    ...over,
  }
}

export function Provider({
  children,
  ...over
}: Partial<Omit<ConsentProviderProps, 'children'>> & { children?: ReactNode }) {
  return <ConsentProvider {...providerProps(over)}>{children}</ConsentProvider>
}

export const layer = () => (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? []
