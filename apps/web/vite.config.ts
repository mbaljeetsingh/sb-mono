import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';
import { voidPlugin } from 'void';
import { serviceWorker } from './service-worker';

// Bumped by `pnpm release`, not per commit.
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

export default defineConfig({
  plugins: [
    // Void first: it supplies the Cloudflare runtime TanStack Start renders in.
    voidPlugin(),
    // spa: also prerender the document shell to /_shell.html, the service
    // worker's offline fallback (pages render in the browser; src/start.ts).
    // The web app manifest is public/manifest.webmanifest.
    tanstackStart({ spa: { enabled: true } }),
    react(),
    tailwindcss(),
    serviceWorker(),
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
