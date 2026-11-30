# @cloud-house/next-consent-analytics

Cookie consent and GA4 analytics for a Next.js 16 storefront of a Medusa 2 shop: the consent cookie (stored by an HTTP header for 12 months), Google Tag Manager with Consent Mode v2, vendor cookie cleanup when consent is withdrawn, GA4 ecommerce events and a headless React provider that decides when the banner shows and whether an event may be sent. The banner itself – look and texts – stays in the shop.

```sh
pnpm add @cloud-house/next-consent-analytics
```

Requires `@cloud-house:registry=https://npm.pkg.github.com` in `.npmrc`. Peers: `next ^16.3.3`, `react ^19`, `server-only`.

## Entries

| Entry | Where | What |
| --- | --- | --- |
| `@cloud-house/next-consent-analytics` | anywhere (no React, no `next/*` – Playwright tests can import it) | `createConsentAnalytics`, cookie, GTM, vendor cookies, GA4 events, types |
| `@cloud-house/next-consent-analytics/server` | server only | `createConsentServer(consent)` – container id, decision from the request, bootstrap script, decision write |
| `@cloud-house/next-consent-analytics/react` | client (`'use client'`) | `ConsentProvider`, `useConsent`, `TrackEvent`, `ListViewEvent` |

## Setup

One instance per shop, in a module without `next/*` (imported on the server and in the browser), e.g. `lib/consent/consent.ts`:

```ts
import { createConsentAnalytics } from '@cloud-house/next-consent-analytics'

export const consent = createConsentAnalytics({
  cookieName: 'moj_sklep_consent',
  logPrefix: '[Mój Sklep]',
})
```

| Option | Default | Meaning |
| --- | --- | --- |
| `cookieName` | required | strictly necessary cookie with the decision; never rename it in a running shop (everyone sees the banner again) |
| `version` | `1` | consent version – bump it for a new vendor or category; another version in the cookie = no decision |
| `maxAgeSeconds` | `31_536_000` | cookie lifetime (12 months) |
| `sentOrdersKey` | `consent_analytics_orders` | `localStorage` key of orders already sent as `purchase` (last 20) |
| `gtmFlag` | `__cloudHouseGtm` | `window` property marking the inserted container; a plain identifier |
| `currency` | `PLN` | currency of ecommerce events |
| `vendorCookies` | GA (`_ga`, `_ga_*`, `_gid`) / Ads + Meta (`_gcl_*`, `_gac_*`, `_fbp`, `_fbc`) | cookies removed per withdrawn category; replace one category or both |
| `logPrefix` | none | prefix of console messages |

Environment: `NEXT_PUBLIC_GTM_ID` (`GTM-XXXXXXX`). Without it (or with a wrong value) the shop has no banner, no tags and no events – only strictly necessary cookies.

## Server

```ts
// lib/consent/server.ts
import 'server-only'
import { createConsentServer } from '@cloud-house/next-consent-analytics/server'
import { consent } from './consent'

export const consentServer = createConsentServer(consent)
```

```ts
// lib/consent/actions.ts – the server action stays in the shop
'use server'
import { consentServer } from './server'

export async function saveConsent(input: unknown) {
  await consentServer.writeConsent(input)
}
```

```tsx
// app/(shop)/layout.tsx
const gtm = consentServer.gtmId()
const choice = gtm ? await consentServer.readConsent() : null
const bootstrap = consentServer.bootstrapScript(gtm, choice) // null without consent

return (
  <body>
    {bootstrap && <script dangerouslySetInnerHTML={{ __html: bootstrap }} />}
    <ShopConsentProvider gtmId={gtm} initial={choice} save={saveConsent}>
      {children}
    </ShopConsentProvider>
  </body>
)
```

## Client

A small client wrapper passes the instance and the shop's banner:

```tsx
'use client'
import { ConsentProvider } from '@cloud-house/next-consent-analytics/react'
import { consent } from '@/lib/consent/consent'
import { Banner } from './Banner'

export function ShopConsentProvider(props: {
  gtmId: string | null
  initial: { analytics: boolean; marketing: boolean } | null
  save(choice: { analytics: boolean; marketing: boolean }): Promise<void>
  children: React.ReactNode
}) {
  return <ConsentProvider consent={consent} banner={Banner} {...props} />
}
```

The banner gets `ConsentBannerProps`: `mode` (`banner` | `settings`), `current` (switch state when opened from the footer), `canClose`, `onSettings`, `onClose`, `onDecide(choice)`. Hints for its design (Polish data protection authority guidance): "Accept" and "Reject" equally prominent, no closing with Escape or a click outside without a decision, a footer link calling `useConsent().openSettings(trigger)` to change the decision later.

The provider:
- shows the banner until a decision is stored; after consent starts GTM (`consent default` → `consent update` → `gtm.js`), stores the decision with `save` (the browser writes the cookie if the action fails);
- on withdrawal sends `consent update`, writes the cookie at once, waits for `save` at most `saveTimeoutMs` (1.5 s), removes vendor cookies of the withdrawn categories and reloads (`onWithdraw`);
- moves focus back to the element that opened the settings or to `#tresc` (`mainContentId`).

## Events

```ts
consent.viewItem(item)                 // view_item
consent.addToCart(items) / consent.removeFromCart(items)
consent.viewCart(cart) / consent.beginCheckout(cart)
consent.addShippingInfo(cart, tier) / consent.addPaymentInfo(cart, paymentType)
consent.purchase(order)
consent.cartChanges(before, after, variantIds) // { added, removed } after a cart action
consent.safeEvent(() => build())       // null instead of an exception
analyticsItem({ id, name, brand?, category?, variant? }, price, quantity)
```

`cart` / `order` are `AnalyticsCart` / `AnalyticsOrder`; `CartView` and `OrderView` from `@cloud-house/next-commerce` fit as they are. Products and list cards are mapped by the shop with `analyticsItem` (`item_id` = Medusa variant id, like `g:id` in the Merchant feed).

```tsx
const { track } = useConsent()
track(consent.addToCart(items))            // only with consent: { ecommerce: null }, then the event
<TrackEvent event={consent.viewItem(item)} />          // once on page entry
<TrackEvent event={consent.purchase(order)} once={`order_${order.displayId}`} />
<ListViewEvent listId="/kurtki" listName="Kurtki" query={query} items={items} />
```

## Tests

The `.` entry is safe for Playwright: read the cookie name and `serializeConsent` from the shop's instance to start a test with a stored decision.
