// The live update for installed apps (README › Live updates): builds the
// production native bundle, zips it and writes its manifest into
// apps/web/public/ota/, which the web deploy then serves from
// https://usescoreboard.app/ota/. Run by .github/workflows/deploy-web.yml
// before `void deploy`, so every web deploy is also an app update.
//
//   pnpm live-update:bundle            build, then pack
//   pnpm live-update:bundle --no-build pack the dist-native already built
//
// To try an update on the iOS simulator without deploying (README › Live
// updates), build the app and the update against a local origin and serve it:
//
//   pnpm live-update:bundle --origin http://127.0.0.1:8787 [--serve]
//
// (the app synced with LIVE_UPDATE_LOCAL=1, which allows an http download)
//
// --origin sets the app's public origin (where it looks for updates, and the
// origin of its share links) in place of native.env's; --serve then serves
// /ota/ there until stopped. Never deploy a bundle built with --origin.
//
// apps/web/public/ota/ is ignored by git: it is rebuilt on every deploy.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const shell = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(shell, '../..');
const web = join(repo, 'apps/web');
const bundleDir = join(web, 'dist-native');
const outDir = join(web, 'public/ota');

const args = process.argv.slice(2);
const originArg = args.includes('--origin')
  ? args[args.indexOf('--origin') + 1]
  : undefined;
if (args.includes('--origin') && !originArg?.startsWith('http')) {
  throw new Error('--origin needs a URL, e.g. http://127.0.0.1:8787');
}

if (!args.includes('--no-build')) {
  // native.env supplies the production backend; a stray VITE_* in the
  // environment would win over it, so none is passed on.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('VITE_'))
  );
  delete env.NATIVE_DEV;
  // A real environment variable wins over native.env (vite.config.ts).
  if (originArg) env.VITE_PUBLIC_APP_URL = originArg;
  execFileSync('pnpm', ['--filter', '@sb/web', 'build:native'], {
    cwd: repo,
    env,
    stdio: 'inherit',
  });
}

// The same refusals as the release builds' bundle checks
// (android/verify-native-bundle.gradle, the iOS build phase): only a
// production native build may reach phones.
const stampPath = join(bundleDir, 'native-build.json');
if (!existsSync(stampPath)) {
  throw new Error(`${bundleDir} is not a native build (no native-build.json)`);
}
const stamp = JSON.parse(readFileSync(stampPath, 'utf8'));
const { supabaseUrl, nativeVersion, bundleId } = stamp;
if (!nativeVersion || !bundleId) {
  throw new Error('native-build.json has no nativeVersion or bundleId');
}
if (
  !(supabaseUrl ?? '').startsWith('https://') ||
  /localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.|\.ngrok|\.local(:|\/|$)/.test(
    supabaseUrl
  )
) {
  throw new Error(`bundle points at a local backend (${supabaseUrl})`);
}

const origin = new URL(
  originArg ??
    /^VITE_PUBLIC_APP_URL=(.+)$/m
      .exec(readFileSync(join(web, 'native.env'), 'utf8'))?.[1]
      ?.trim() ??
    ''
).origin;

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const zipName = `${bundleId}.zip`;
const zipPath = join(outDir, zipName);
// index.html at the zip's root, as the plugin expects.
execFileSync('zip', ['-qrX', '-9', zipPath, '.'], { cwd: bundleDir });
const checksum = createHash('sha256')
  .update(readFileSync(zipPath))
  .digest('hex');

const manifest = { id: bundleId, url: `${origin}/ota/${zipName}`, checksum };
writeFileSync(
  join(outDir, `${nativeVersion}.json`),
  `${JSON.stringify(manifest)}\n`
);
console.log(`live update: ${nativeVersion} → ${bundleId} (${zipPath})`);

if (args.includes('--serve')) {
  const { port, hostname } = new URL(origin);
  const files = new Set([zipName, `${nativeVersion}.json`]);
  createServer((request, response) => {
    const name = /^\/ota\/([^/?]+)/.exec(request.url ?? '')?.[1];
    // The same headers as apps/web/public/_headers.
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Cache-Control', 'no-cache');
    if (!name || !files.has(name)) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader(
      'Content-Type',
      name.endsWith('.json') ? 'application/json' : 'application/zip'
    );
    response.end(readFileSync(join(outDir, name)));
    console.log(`served ${name}`);
  }).listen(Number(port) || 80, hostname, () =>
    console.log(`serving ${origin}/ota/ (Ctrl-C to stop)`)
  );
}
