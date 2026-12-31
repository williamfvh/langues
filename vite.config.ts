import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './', // chemins relatifs : marche à la racine comme dans un sous-dossier
  build: { outDir: 'docs' }, // dossier servi par GitHub Pages
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Polices comprises, pour rester belle hors ligne. Seul l'alphabet latin sert ici.
      workbox: { importScripts: ['rappel-sw.js'], globPatterns: ['**/*.{js,css,html}', '**/*-latin-wght-normal*.woff2'] },
      manifest: {
        name: 'Langues', short_name: 'Langues', description: "Suivi personnel d'anglais et d'espagnol", lang: 'fr',
        start_url: './', scope: './', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: ['fake-indexeddb/auto'] },
})
