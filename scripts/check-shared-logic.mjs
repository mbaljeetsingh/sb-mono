#!/usr/bin/env node
// Fails when apps/web and apps/mobile hold a logic file at the same path:
// the sign of a copy that will drift. Logic belongs in a shared package
// (@sb/engine, @sb/sync, @sb/court, @sb/app); each app keeps its screens and
// the thin bindings to its platform. A same-path pair that is genuinely
// per-platform goes in ALLOWED, with the reason.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ALLOWED = new Map([
  // Each app binds the shared data calls to its own Supabase client.
  ['data/account.ts', 'binds @sb/sync to this app’s Supabase client'],
  ['data/profile.ts', 'binds @sb/sync to this app’s Supabase client'],
  ['data/matches.ts', 'binds @sb/sync to this app’s Supabase client'],
  [
    'data/supabase.ts',
    'the Supabase client, with this platform’s session storage',
  ],
  [
    'env.ts',
    'reads this bundler’s env (import.meta.env vs. process.env.EXPO_PUBLIC_*)',
  ],
  ['lib/utils.ts', 'cn for this app’s UI kit (shadcn vs. NativeWind tokens)'],
  ['data/sync.ts', 'creates the SyncClient with this platform’s storage'],
  ['data/query-client.ts', 'the app’s QueryClient, with its own focus source'],
  ['data/query-keys.ts', 'keys for the queries this app runs'],
  [
    'stores/auth.ts',
    'session wiring differs: cookies and tabs vs. secure storage',
  ],
  ['lib/platform.ts', 'the AppPlatform for this app'],
  ['features/match/share-link.ts', 'binds @sb/app links to this platform'],
]);

const roots = { web: 'apps/web/src', mobile: 'apps/mobile/src' };
const isLogic = (path) =>
  /\.tsx?$/.test(path) &&
  !/\.test\.tsx?$/.test(path) &&
  !path.endsWith('.tsx') && // components are per-platform by design
  !path.startsWith('components/ui/') &&
  !path.startsWith('app/') &&
  !path.startsWith('routes/');

function walk(dir, base = dir, out = new Set()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, base, out);
    else out.add(relative(base, path));
  }
  return out;
}

const web = walk(roots.web);
const pairs = [...walk(roots.mobile)].filter(
  (path) => web.has(path) && isLogic(path) && !ALLOWED.has(path)
);
const stale = [...ALLOWED.keys()].filter(
  (path) => !(web.has(path) && existsSync(join(roots.mobile, path)))
);
if (stale.length > 0) {
  console.error('Allowed pairs that no longer exist (drop them from ALLOWED):');
  for (const path of stale) console.error('  ' + path);
  process.exit(1);
}
if (pairs.length > 0) {
  console.error(
    'Logic files at the same path in both apps (move them to a shared package, or allow them with a reason in scripts/check-shared-logic.mjs):'
  );
  for (const path of pairs.sort((a, b) => a.localeCompare(b)))
    console.error('  ' + path);
  process.exit(1);
}
console.log('No duplicated logic files between apps/web and apps/mobile.');
