import type { ConsentChoice } from '../config'
import type { ConsentAnalytics } from '../consent-analytics'
import type { EcommerceEvent } from '../types'

/**
 * Props the shop's banner component gets. The provider decides when the banner is shown; the shop
 * decides how it looks. Legal hints for the shop's banner: "Accept" and "Reject" equally
 * prominent, no closing with Escape or a click outside without a decision.
 */
export interface ConsentBannerProps {
  /** `banner` – first visit; `settings` – categories expanded. */
  mode: 'banner' | 'settings'
  /** Switch state when opened from the footer link; from the banner – everything off. */
  current: ConsentChoice | null
  /** Only for settings opened from the footer with a decision already stored. */
  canClose: boolean
  onSettings(): void
  onClose(): void
  onDecide(choice: ConsentChoice): void
}

export interface ConsentContextValue {
  /** `false` without a container id and outside the provider – no banner, link or events. */
  enabled: boolean
  choice: ConsentChoice | null
  /** The shop's instance; `null` outside the provider. */
  consent: ConsentAnalytics | null
  openSettings(trigger?: HTMLElement | null): void
  track(event: EcommerceEvent): void
  /** Like `track`, but once per key in this browser (a purchase – once per order). */
  trackOnce(key: string, event: EcommerceEvent): void
}
