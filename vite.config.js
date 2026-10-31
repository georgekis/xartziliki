import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Χαρτζιλίκι',
        short_name: 'Χαρτζιλίκι',
        description: 'Καταγραφή χρημάτων για τα παιδιά, με φωνητικές εντολές',
        lang: 'el',
        start_url: '/',
        display: 'standalone',
        background_color: '#f9f9f7',
        theme_color: '#2a78d6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        // Τα δεδομένα έρχονται πάντα φρέσκα από το Supabase· αποθηκεύεται μόνο η εφαρμογή.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
      },
    }),
  ],
  test: { environment: 'node' },
})
