import { defineConfig } from 'void/config';

// The Cloudflare Worker that serves apps/web (TanStack Start). Pages render in
// the browser (src/start.ts); data, auth and realtime stay in Supabase.
// Deployed by .github/workflows/deploy-web.yml; a deploy from a dev machine
// would ship apps/web/.env's local values.
export default defineConfig({
  worker: {
    compatibility_date: '2026-03-24',
  },
  cloudflare: {
    name: 'scoreboard',
    // Cloudflare manages the DNS record and TLS for the custom domain.
    routes: [{ pattern: 'usescoreboard.app', custom_domain: true }],
    // Private: the ball tracking files, for admins (src/data/tracking-files.ts).
    // A bucket has to exist before the deploy that names it.
    r2_buckets: [{ binding: 'TRACKING', bucket_name: 'scoreboard-tracking' }],
  },
});
