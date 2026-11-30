import { defineConfig } from 'vitest/config'

// Default environment is node; React tests opt in with `// @vitest-environment happy-dom`.
export default defineConfig({
  test: { alias: { 'server-only': new URL('./test/server-only.ts', import.meta.url).pathname } },
})
