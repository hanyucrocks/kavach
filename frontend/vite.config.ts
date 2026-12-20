import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const root = import.meta.dirname

export default defineConfig(({ mode }) => {
  // Dev only: with VITE_API_PROXY set, the dev server forwards /api/* to the deployed API, so a
  // phone on the Wi-Fi calls the API from the dev server's own origin and needs no CORS entry.
  // Pair it with VITE_API_URL=/api (frontend/.env.example).
  const apiProxy = loadEnv(mode, root).VITE_API_PROXY

  return {
    plugins: [
      react(),
      tailwindcss(),
      // HTTPS on the dev server so a phone on the same Wi-Fi can open the camera.
      basicSsl(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'Kavach · ASHA',
          short_name: 'Kavach',
          description: "A winter shield for children and elders, run from the ASHA worker's phone.",
          lang: 'hi',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#26140f',
          theme_color: '#26140f',
          icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
        },
        workbox: {
          // Precache the app shell, fonts and the emergency screen so they work offline.
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          // Hindi + English only: skip font subsets a low-end phone would download for nothing.
          // The landing page isn't part of the phone app either: leave it out of the precache.
          globIgnores: [
            '**/*-{latin-ext,vietnamese}-*.woff2',
            'landing/**',
            'assets/landing-*',
            'assets/three*', 'assets/RoundedBoxGeometry-*', 'assets/BufferGeometryUtils-*',
            'assets/anek-*-wdth-*',
          ],
          // ...and never answer /landing/ with the cached ASHA app: it always comes from the network.
          navigateFallbackDenylist: [/^\/landing(\/|$)/],
        },
      }),
    ],
    resolve: {
      alias: { '@': path.resolve(root, './src') },
    },
    server: {
      host: true,
      // The app bundles the triage rules and helpline numbers from the backend (one file each for server and phone).
      fs: { allow: [root, path.resolve(root, '../backend/functions/visits'), path.resolve(root, '../backend/functions/emergency')] },
      proxy: apiProxy
        ? { '/api': { target: apiProxy, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') } }
        : undefined,
    },
    build: {
      rollupOptions: {
        input: {
          asha: path.resolve(root, 'index.html'),
          cho: path.resolve(root, 'cho/index.html'),
          // Landing page at /landing/ (PLAN-CHANGES row 44). Routes for the app are unchanged.
          landing: path.resolve(root, 'landing/index.html'),
        },
      },
    },
  }
})
