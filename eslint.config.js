const js = require('@eslint/js')
const tseslint = require('typescript-eslint')
const hooks = require('eslint-plugin-react-hooks')
const refresh = require('eslint-plugin-react-refresh').default
const globals = require('globals')
const { defineConfig, globalIgnores } = require('eslint/config')
module.exports = defineConfig([
  globalIgnores(['**/dist/**']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ['apps/client/src/**/*.{ts,tsx}'],
    extends: [hooks.configs.flat.recommended, refresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['tests/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/e2e/remount.mjs'],
    languageOptions: { globals: globals.browser },
  },
])
