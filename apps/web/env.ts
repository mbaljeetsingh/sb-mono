/**
 * The variables this app expects, read by Void (void/env). All are VITE_
 * client values: compiled into the browser bundle, never secrets.
 *
 * Local development: put them in apps/web/.env (the values `pnpm supabase:start`
 * prints; the local publishable key is well known):
 *   VITE_SUPABASE_URL=http://127.0.0.1:54421
 *   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH
 *   VITE_POSTHOG_KEY=
 * The Capacitor shell's build reads native.env instead (vite.config.ts).
 * A build reads apps/web/.env too (shell values win), so deploy from CI
 * (.github/workflows/deploy-web.yml), which has no .env: a build on a dev
 * machine would point production at local Supabase.
 * src/env.ts stays the app's only reader of import.meta.env.
 */
import { defineEnv, string, url } from 'void/env';

export default defineEnv({
  VITE_SUPABASE_URL: url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: string(),
  VITE_POSTHOG_KEY: string().optional(),
  // The Capacitor shell only (native.env): the origin for URLs that leave the phone.
  VITE_PUBLIC_APP_URL: url().optional(),
});
