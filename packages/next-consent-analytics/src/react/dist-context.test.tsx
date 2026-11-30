// @vitest-environment happy-dom
import { existsSync } from 'node:fs'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'

// happy-dom replaces `import.meta.url`; vitest runs in the package directory.
const root = `${process.cwd()}/`
const built = existsSync(`${root}dist/react.js`)

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Needs `pnpm build` first (CI builds before tests).
describe.skipIf(!built)('built React entry', () => {
  it('ConsentProvider and useConsent from dist/react.js share one context', async () => {
    const { ConsentProvider, useConsent } = await import(`${root}dist/react.js`)
    const { createConsentAnalytics } = await import(`${root}dist/index.js`)
    let enabled: boolean | null = null
    function Child() {
      enabled = useConsent().enabled
      return null
    }
    const host = document.createElement('div')
    const reactRoot = createRoot(host)
    await act(async () =>
      reactRoot.render(
        createElement(
          ConsentProvider,
          {
            consent: createConsentAnalytics({ cookieName: 'c' }),
            banner: () => null,
            gtmId: 'GTM-TEST000',
            initial: null,
            save: async () => {},
          },
          createElement(Child),
        ),
      ),
    )
    expect(enabled).toBe(true)
    await act(async () => reactRoot.unmount())
  })
})
