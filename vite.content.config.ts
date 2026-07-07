import { resolve } from 'node:path'
import { defineConfig } from 'vite'

/**
 * Manifest-declared content scripts run as classic scripts. Build this entry
 * separately as one IIFE so Rollup cannot extract shared ES-module chunks.
 */
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(__dirname, 'dist/assets'),
    emptyOutDir: false,
    copyPublicDir: false,
    lib: {
      entry: resolve(__dirname, 'src/content/contentScript.ts'),
      formats: ['iife'],
      name: 'NudgeContentScript',
      fileName: () => 'contentScript.js',
    },
  },
})
