/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

// `--mode native` builds the Capacitor shell bundle (apps/mobile-native) with
// the production backend from .env.native; `--mode native-dev` is the same
// shell against .env (local Supabase) for an on-device dev loop. Shell builds
// go to dist-native, so a web build can never be synced into the app.
const NATIVE_MODES = new Set(['native', 'native-dev']);

/** native-build.json: capacitor.config.ts, the Gradle task and the Xcode
 *  phase refuse a bundle without it, or one aimed at a local backend. */
const nativeStamp = (supabaseUrl: string): Plugin => ({
  name: 'sb-native-stamp',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'native-build.json',
      source: JSON.stringify({ supabaseUrl }),
    });
  },
});

export default defineConfig(({ mode }) => {
  const isNative = NATIVE_MODES.has(mode);
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [
      // The router plugin must run before the React plugin.
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      tailwindcss(),
      // No service worker in the shell: every asset is already in the binary,
      // and WKWebView refuses SW registration on capacitor:// anyway.
      ...(isNative
        ? [nativeStamp(env.VITE_SUPABASE_URL ?? '')]
        : [VitePWA(pwaOptions)]),
    ],
    build: { outDir: isNative ? 'dist-native' : 'dist' },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // Build-target constants, not runtime checks: `if (__NATIVE__)` branches and
    // the @capacitor/* imports behind them drop out of the web bundle.
    define: {
      __APP_VERSION__: JSON.stringify(version),
      __NATIVE__: JSON.stringify(isNative),
    },
    // portless injects PORT and serves https://sb-web.localhost.
    server: { port: Number(process.env.PORT) || 3001 },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  };
});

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
