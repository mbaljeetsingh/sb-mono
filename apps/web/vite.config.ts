import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite-plus';
import { voidPlugin } from 'void';
import { loadNativeEnv, nativeBundle } from './native-bundle';
import { serviceWorker } from './service-worker';

// Bumped by `pnpm release`, not per commit.
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

// `--mode native` builds the Capacitor shell's bundle (apps/mobile-native)
// against the production backend in native.env; `--mode native-dev` is the
// same bundle against .env (local Supabase) for a simulator loop. Both land in
// dist-native, so a web build can never be synced into the app.
const NATIVE_MODES = new Set(['native', 'native-dev']);

// The ball tracking model and ONNX Runtime, if they're on this machine
// (features/tracking/ball-finder.ts). For the dev server only: the model's authors
// don't say what its weights may be used for, so no build can track.
const TRACKING_FOLDER = fileURLToPath(
  new URL('../../.tmp/tracking/', import.meta.url)
);

export default defineConfig(({ command, mode }) => {
  const isNative = NATIVE_MODES.has(mode);
  if (isNative) {
    loadNativeEnv(
      fileURLToPath(new URL('./native.env', import.meta.url)),
      mode === 'native' ? undefined : ['VITE_PUBLIC_APP_URL']
    );
  }
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [
      // Void first: it supplies the Cloudflare runtime TanStack Start renders in.
      voidPlugin(),
      // spa: also prerender the document shell to /_shell.html, the service
      // worker's offline fallback (pages render in the browser; src/start.ts).
      // The web app manifest is public/manifest.webmanifest.
      tanstackStart({ spa: { enabled: true } }),
      react(),
      tailwindcss(),
      // No service worker in the app: every file is already in the binary.
      isNative ? nativeBundle(env.VITE_SUPABASE_URL ?? '') : serviceWorker(),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // Build-time constants: `if (isNative)` branches and the @capacitor/*
    // imports behind them drop out of the web bundle.
    define: {
      __APP_VERSION__: JSON.stringify(version),
      __NATIVE__: JSON.stringify(isNative),
      __TRACKING_URL__: JSON.stringify(
        command === 'serve' && existsSync(TRACKING_FOLDER)
          ? `/@fs${TRACKING_FOLDER}`
          : ''
      ),
    },
    // portless injects PORT and serves https://sb-web.localhost.
    server: { port: Number(process.env.PORT) || 3001 },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  };
});
