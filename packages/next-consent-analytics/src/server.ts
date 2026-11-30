import 'server-only'
import { cookies } from 'next/headers.js'
import { type ConsentChoice, label } from './config'
import type { ConsentAnalytics } from './consent-analytics'
import { parseGtmId } from './gtm'

/**
 * Server side of consent: GTM container id from `NEXT_PUBLIC_GTM_ID`, the visitor's decision from
 * the request cookie, the bootstrap script for the first HTML and the decision write for a server
 * action. The action itself (`'use server'`) stays in the shop and calls `writeConsent`.
 */
export function createConsentServer(consent: ConsentAnalytics) {
  /** A wrong value already warned about – the layout asks for the id on every request. */
  let warnedAbout: string | null = null

  /** Container id; without the variable the shop has no banner and no tags. */
  function gtmId(): string | null {
    const raw = process.env.NEXT_PUBLIC_GTM_ID?.trim()
    const id = parseGtmId(raw)
    if (raw && !id && raw !== warnedAbout && process.env.NODE_ENV !== 'production') {
      warnedAbout = raw
      console.warn(
        label(
          consent.config,
          `NEXT_PUBLIC_GTM_ID="${raw}" nie ma formatu GTM-XXXXXXX – sklep działa bez banera i tagów.`,
        ),
      )
    }
    return id
  }

  /** The visitor's decision from the cookie – the shop layout reads it on every request. */
  async function readConsent(): Promise<ConsentChoice | null> {
    return consent.parseConsent((await cookies()).get(consent.cookieName)?.value)
  }

  /**
   * Inline GTM script for the first HTML, or `null` without a valid container id, a decision or
   * consent to any category – no GTM script without consent, and never an exception.
   */
  function bootstrapScript(gtm: string | null, choice: ConsentChoice | null): string | null {
    if (!gtm || !parseGtmId(gtm) || !choice) return null
    if (!(choice.analytics || choice.marketing)) return null
    return consent.gtmBootstrapScript(gtm, choice)
  }

  /**
   * Stores the banner decision as an HTTP header – Safari cuts cookies set by script to 7 days,
   * and consent is valid for the configured lifetime. No server-side register.
   */
  async function writeConsent(input: unknown): Promise<void> {
    const choice = input as { analytics?: unknown; marketing?: unknown } | null
    if (typeof choice?.analytics !== 'boolean' || typeof choice.marketing !== 'boolean') return
    ;(await cookies()).set(
      consent.cookieName,
      consent.serializeConsent(
        { analytics: choice.analytics, marketing: choice.marketing },
        new Date(),
      ),
      {
        maxAge: consent.config.maxAgeSeconds,
        path: '/',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        httpOnly: false,
      },
    )
  }

  return { gtmId, readConsent, bootstrapScript, writeConsent }
}

export type ConsentServer = ReturnType<typeof createConsentServer>
