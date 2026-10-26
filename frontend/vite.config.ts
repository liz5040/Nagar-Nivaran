import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg', 'hero.png'],
      manifest: {
        name: 'Nagar Nivaran - Civic Infrastructure Reporting',
        short_name: 'Nagar Nivaran',
        description: 'AI-assisted civic infrastructure monitoring and report management system.',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}']
      }
    })
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:8080',
      '/uploads': 'http://localhost:8080',
      '/health': 'http://localhost:8080',
      '/locate': 'http://localhost:8003',
      '/snap-road': 'http://localhost:8003',
      '/context': 'http://localhost:8003',
      '/match': 'http://localhost:8003',
      '/hotspots': 'http://localhost:8003',
      '/detect': 'http://localhost:8001',
      '/verify-repair': 'http://localhost:8001',
      '/route': 'http://localhost:8000',
    }
  }
})