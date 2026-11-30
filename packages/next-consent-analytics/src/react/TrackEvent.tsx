import { useEffect, useRef } from 'react'
import type { EcommerceEvent } from '../types'
import { useConsent } from './ConsentProvider'

/**
 * An event on page entry – once (a ref guards against the StrictMode double effect and a
 * re-render after the decision is stored). Without consent at entry the event is dropped.
 * `once` – once per key in this browser (a purchase).
 */
export function TrackEvent({ event, once }: { event: EcommerceEvent | null; once?: string }) {
  const { track, trackOnce } = useConsent()
  const sent = useRef(false)
  useEffect(() => {
    if (sent.current || !event) return
    sent.current = true
    if (once) trackOnce(once, event)
    else track(event)
  }, [event, once, track, trackOnce])
  return null
}
