import {
  type ComponentType,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { type ConsentChoice, label, type VendorCategory } from '../config'
import type { ConsentAnalytics } from '../consent-analytics'
import { pushToDataLayer, updateConsent } from '../gtm'
import type { EcommerceEvent } from '../types'
import type { ConsentBannerProps, ConsentContextValue } from './types'

const noop = () => {}

const FALLBACK: ConsentContextValue = {
  enabled: false,
  choice: null,
  consent: null,
  openSettings: noop,
  track: noop,
  trackOnce: noop,
}

const ConsentContext = createContext<ConsentContextValue | null>(null)

/** Orders already sent to analytics – the most recent 20. */
const SENT_LIMIT = 20

function sentOrders(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value.filter((entry) => typeof entry === 'string') : []
  } catch {
    return []
  }
}

function markSent(storageKey: string, key: string) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify([...sentOrders(storageKey), key].slice(-SENT_LIMIT)),
    )
  } catch {
    // Full or blocked storage – the event was sent anyway.
  }
}

const CATEGORIES: VendorCategory[] = ['analytics', 'marketing']

/** Categories the visitor had consented to and has now withdrawn. */
const withdrawn = (before: ConsentChoice | null, next: ConsentChoice) =>
  CATEGORIES.filter((category) => before?.[category] && !next[category])

type View = { mode: 'closed' } | { mode: 'banner' } | { mode: 'settings'; fromFooter: boolean }

export interface ConsentProviderProps {
  /** The shop's instance from `createConsentAnalytics`. */
  consent: ConsentAnalytics
  /** The shop's banner component. */
  banner: ComponentType<ConsentBannerProps>
  gtmId: string | null
  initial: ConsentChoice | null
  /** Server action storing the decision (`writeConsent`). */
  save(choice: ConsentChoice): Promise<void>
  /** Test double – the real GTM inserts a script from googletagmanager.com. */
  gtm?: { start(id: string, choice: ConsentChoice): void; update(choice: ConsentChoice): void }
  /** After a withdrawal – reloading removes the loaded tags. */
  onWithdraw?: () => void
  /** How long a withdrawal waits for the server action before the reload. */
  saveTimeoutMs?: number
  /** Element focused after the banner closes when nothing opened it. Default `tresc`. */
  mainContentId?: string
  children: ReactNode
}

/**
 * Cookie consent: the decision from the cookie read by the layout, the banner and settings,
 * GTM after consent and `track` for ecommerce events. The decision is stored by the server action
 * (`save`) – its failure does not block the shop, the browser writes the cookie then.
 */
export function ConsentProvider({
  consent,
  banner: Banner,
  gtmId,
  initial,
  save,
  gtm: gtmOverride,
  onWithdraw = () => window.location.reload(),
  saveTimeoutMs = 1500,
  mainContentId = 'tresc',
  children,
}: ConsentProviderProps) {
  const enabled = gtmId !== null
  const gtm = useMemo(
    () =>
      gtmOverride ?? {
        start: (id: string, choice: ConsentChoice) => consent.startGtm(id, choice),
        update: (choice: ConsentChoice) => updateConsent(choice),
      },
    [gtmOverride, consent],
  )
  // A layout re-render after the decision is stored brings a new `initial` – client state wins.
  const [choice, setChoice] = useState<ConsentChoice | null>(initial)
  const [view, setView] = useState<View>(initial ? { mode: 'closed' } : { mode: 'banner' })
  const trigger = useRef<HTMLElement | null>(null)
  const choiceRef = useRef(choice)
  useEffect(() => {
    choiceRef.current = choice
  }, [choice])

  const restoreFocus = useCallback(() => {
    const target = trigger.current ?? document.getElementById(mainContentId)
    trigger.current = null
    target?.focus({ preventScroll: true })
  }, [mainContentId])

  const writeCookie = useCallback(
    (next: ConsentChoice) => {
      // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in every shop browser
      document.cookie = consent.consentCookieString(
        next,
        new Date(),
        location.protocol === 'https:',
      )
    },
    [consent],
  )

  const persist = useCallback(
    (next: ConsentChoice) => save(next).catch(() => writeCookie(next)),
    [save, writeCookie],
  )

  const decide = useCallback(
    (next: ConsentChoice) => {
      const before = choiceRef.current
      choiceRef.current = next
      setChoice(next)
      setView({ mode: 'closed' })
      const categories = withdrawn(before, next)
      if (categories.length > 0) {
        gtm.update(next)
        // A reload would cut the action's response, so the decision goes to the browser cookie
        // first; the action (consent for the full lifetime also in Safari) gets a short limit.
        writeCookie(next)
        const saved = save(next).catch(() => {})
        const late = new Promise<void>((resolve) => setTimeout(resolve, saveTimeoutMs))
        void Promise.race([saved, late]).then(() => {
          consent.clearVendorCookies(categories)
          onWithdraw()
        })
        return
      }
      if (gtmId && (next.analytics || next.marketing)) gtm.start(gtmId, next)
      void persist(next)
      restoreFocus()
    },
    [consent, gtm, gtmId, onWithdraw, persist, restoreFocus, save, saveTimeoutMs, writeCookie],
  )

  const value = useMemo<ConsentContextValue>(() => {
    const allowed = () => {
      const current = choiceRef.current
      return enabled && Boolean(current && (current.analytics || current.marketing))
    }
    const track = (event: EcommerceEvent) => {
      if (!allowed()) return
      try {
        pushToDataLayer({ ecommerce: null })
        pushToDataLayer(event)
      } catch (error) {
        if (process.env.NODE_ENV !== 'production')
          console.error(label(consent.config, 'Zdarzenie:'), error)
      }
    }
    const storageKey = consent.config.sentOrdersKey
    return {
      enabled,
      choice,
      consent,
      openSettings: (from) => {
        trigger.current = from ?? null
        setView({ mode: 'settings', fromFooter: true })
      },
      track,
      trackOnce: (key, event) => {
        if (!allowed() || sentOrders(storageKey).includes(key)) return
        track(event)
        markSent(storageKey, key)
      },
    }
  }, [enabled, choice, consent])

  const visible = enabled && (choice === null || view.mode === 'settings')

  return (
    <ConsentContext.Provider value={value}>
      {children}
      {visible && (
        <Banner
          mode={view.mode === 'settings' ? 'settings' : 'banner'}
          current={view.mode === 'settings' && view.fromFooter ? choice : null}
          canClose={view.mode === 'settings' && view.fromFooter && choice !== null}
          onSettings={() => setView({ mode: 'settings', fromFooter: false })}
          onClose={() => {
            setView({ mode: 'closed' })
            restoreFocus()
          }}
          onDecide={decide}
        />
      )}
    </ConsentContext.Provider>
  )
}

export function useConsent(): ConsentContextValue {
  return useContext(ConsentContext) ?? FALLBACK
}
