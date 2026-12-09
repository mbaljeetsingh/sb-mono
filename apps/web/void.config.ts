import { defineConfig } from 'void/config';

// The Cloudflare Worker that serves apps/web (TanStack Start). Pages render in
// the browser (src/start.ts); data, auth and realtime stay in Supabase, so the
// Worker has no bindings. Deployed by .github/workflows/deploy-web.yml.
export default defineConfig({
  worker: {
    compatibility_date: '2026-03-24',
  },
  cloudflare: {
    name: 'scoreboard',
  },
});
