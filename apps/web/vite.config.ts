import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';
import { VitePWA } from 'vite-plugin-pwa';

// Bumped by `pnpm release`, not per commit.
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

const pwaOptions = {
  registerType: 'autoUpdate',
  includeAssets: ['favicon.png', 'apple-touch-icon.png', 'icon.svg'],
  manifest: {
    name: 'Scoreboard',
    short_name: 'Scoreboard',
    description: 'Live scorecards for racquet sports.',
    theme_color: '#0d1b4a',
    background_color: '#ffffff',
    display: 'standalone',
    orientation: 'any',
    id: '/',
    start_url: '/',
    categories: ['sports', 'productivity'],
    icons: [
      {
        src: '/pwa-64x64.png',
        sizes: '64x64',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/maskable-icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  },
  workbox: {
    navigateFallback: '/index.html',
    globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
  },
} satisfies Parameters<typeof VitePWA>[0];

export default defineConfig({
  plugins: [
    // The router plugin must run before the React plugin.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    VitePWA(pwaOptions),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: { __APP_VERSION__: JSON.stringify(version) },
  // portless injects PORT and serves https://sb-web.localhost.
  server: { port: Number(process.env.PORT) || 3001 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
