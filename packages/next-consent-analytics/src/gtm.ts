import type { ConsentChoice } from './config'

// No imports from `next/*` – shop end-to-end tests check the container id with this module.

export type ConsentValue = 'granted' | 'denied'

/** Window with the GTM data layer; the configured flag marks a container already inserted. */
export interface GtmWindow {
  dataLayer?: unknown[]
  [flag: string]: unknown
}

const GTM_ID = /^GTM-[A-Z0-9]+$/

/** Container id in the `GTM-XXXXXXX` format; anything else – `null` (shop without tags and banner). */
export function parseGtmId(value: string | undefined): string | null {
  return value && GTM_ID.test(value) ? value : null
}

export function gtmScriptUrl(id: string): string {
  return `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`
}

/** State before the decision (Consent Mode v2 basic mode): everything denied except security. */
export const CONSENT_DEFAULT: Record<string, ConsentValue> = {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  functionality_storage: 'denied',
  personalization_storage: 'denied',
  security_storage: 'granted',
}

const value = (granted: boolean): ConsentValue => (granted ? 'granted' : 'denied')

/** Banner categories → Google consent types. */
export function consentModeState(choice: ConsentChoice): Record<string, ConsentValue> {
  return {
    analytics_storage: value(choice.analytics),
    ad_storage: value(choice.marketing),
    ad_user_data: value(choice.marketing),
    ad_personalization: value(choice.marketing),
  }
}

const browserWindow = () => window as unknown as GtmWindow

function layerOf(win: GtmWindow): unknown[] {
  win.dataLayer = win.dataLayer ?? []
  return win.dataLayer
}

/** A gtag command – GTM recognises it only as an `arguments` object, not as an array. */
function gtag(win: GtmWindow, ...command: unknown[]) {
  const layer = layerOf(win)
  ;(function (..._command: unknown[]) {
    // biome-ignore lint/complexity/noArguments: GTM reads gtag commands only as an `arguments` object
    layer.push(arguments)
  })(...command)
}

function insertScript(src: string) {
  const script = document.createElement('script')
  script.async = true
  script.src = src
  document.head.appendChild(script)
}

export function pushToDataLayer(payload: object, win: GtmWindow = browserWindow()): void {
  layerOf(win).push(payload)
}

export function updateConsent(choice: ConsentChoice, win: GtmWindow = browserWindow()): void {
  gtag(win, 'consent', 'update', consentModeState(choice))
}

export interface StartGtmDeps {
  win?: GtmWindow
  insert?: (src: string) => void
}

/**
 * Consent during the visit: the container is already there – only `consent update`; it is not –
 * `default`, `update` and only then the container script (once per visit).
 */
export function startGtm(
  flag: string,
  id: string,
  choice: ConsentChoice,
  deps: StartGtmDeps = {},
): void {
  const win = deps.win ?? browserWindow()
  if (win[flag]) {
    updateConsent(choice, win)
    return
  }
  gtag(win, 'consent', 'default', CONSENT_DEFAULT)
  updateConsent(choice, win)
  layerOf(win).push({ 'gtm.start': Date.now(), event: 'gtm.js' })
  win[flag] = true
  ;(deps.insert ?? insertScript)(gtmScriptUrl(id))
}

/**
 * Inline script for the first HTML when consent is stored – what `startGtm` does, before the page
 * hydrates (GA4 and Ads also count visits that end before hydration). `flag` must be a plain
 * identifier (checked by `resolveConfig`).
 */
export function gtmBootstrapScript(flag: string, id: string, choice: ConsentChoice): string {
  if (!parseGtmId(id)) throw new Error(`Nieprawidłowy ID kontenera GTM: ${id}`)
  return [
    'window.dataLayer=window.dataLayer||[];',
    'function gtag(){window.dataLayer.push(arguments)}',
    `gtag('consent','default',${JSON.stringify(CONSENT_DEFAULT)});`,
    `gtag('consent','update',${JSON.stringify(consentModeState(choice))});`,
    "window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});",
    `window.${flag}=true;`,
    "var s=document.createElement('script');s.async=true;",
    `s.src=${JSON.stringify(gtmScriptUrl(id))};document.head.appendChild(s);`,
  ].join('')
}
