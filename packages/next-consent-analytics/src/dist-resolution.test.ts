import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('..', import.meta.url).pathname
const built = existsSync(`${root}dist/server.js`)
const read = (file: string) => readFileSync(`${root}${file}`, 'utf8')

const probe = (entry: string, require = false) =>
  execFileSync(
    process.execPath,
    require
      ? ['-e', `console.log(Object.keys(require(${JSON.stringify(entry)})).sort().join(','))`]
      : [
          '--input-type=module',
          '-e',
          `const m = await import(${JSON.stringify(entry)}); console.log(Object.keys(m).sort().join(','))`,
        ],
    { cwd: root, encoding: 'utf8' },
  ).trim()

// Needs `pnpm build` first (CI builds before tests).
describe.skipIf(!built)('built dist', () => {
  it('the server entry imports next/headers with an extension that Node ESM resolves', () => {
    for (const file of ['dist/server.js', 'dist/server.cjs']) {
      const specifiers = [...read(file).matchAll(/['"](next\/[^'"]+)['"]/g)].map((m) => m[1])
      expect(specifiers).toEqual(['next/headers.js'])
    }
  })

  it("'use client' only in the React entry", () => {
    for (const file of ['dist/react.js', 'dist/react.cjs']) {
      expect(read(file).startsWith("'use client'"), file).toBe(true)
    }
    for (const file of ['dist/index.js', 'dist/index.cjs', 'dist/server.js', 'dist/server.cjs']) {
      expect(read(file), file).not.toMatch(/^['"]use client['"]/)
    }
  })

  it('the server entry loads server-only', () => {
    for (const file of ['dist/server.js', 'dist/server.cjs'])
      expect(read(file)).toMatch(/server-only/)
  })

  it('the index entry (read by shop end-to-end tests) has no React, next/* or server-only', () => {
    for (const file of ['dist/index.js', 'dist/index.cjs']) {
      expect(read(file), file).not.toMatch(/server-only|next\/|from ['"]react|require\(['"]react/)
    }
  })

  it('the index entry loads in Node ESM and CJS with the expected exports', () => {
    for (const keys of [probe('./dist/index.js'), probe('./dist/index.cjs', true)]) {
      expect(keys).toContain('createConsentAnalytics')
      expect(keys).toContain('parseGtmId')
      expect(keys).toContain('analyticsItem')
    }
  })

  it('config-dependent functions are only on the instance, not exported from the index', () => {
    for (const keys of [probe('./dist/index.js'), probe('./dist/index.cjs', true)]) {
      for (const name of [
        'resolveConfig',
        'createCookie',
        'startGtm',
        'gtmBootstrapScript',
        'clearVendorCookies',
      ]) {
        expect(keys.split(','), name).not.toContain(name)
      }
    }
  })

  it('the React entry loads in Node ESM and CJS with the expected exports', () => {
    for (const keys of [probe('./dist/react.js'), probe('./dist/react.cjs', true)]) {
      expect(keys).toBe('ConsentProvider,ListViewEvent,TrackEvent,useConsent')
    }
  })
})
