import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import type { Plugin } from 'vite-plus';

/**
 * The Capacitor shell's bundle (apps/mobile-native), for `--mode native`
 * builds. Copies the client build to dist-native, with Start's prerendered
 * document shell as index.html (Capacitor serves it for every path, as the
 * Worker does for the web), and without the service worker or Cloudflare's
 * header rules, which mean nothing inside the app.
 *
 * native-build.json records the backend the bundle points at:
 * capacitor.config.ts, the Gradle task and the Xcode phase refuse a bundle
 * without it, or one aimed at a local Supabase. It also names the native code
 * the bundle needs and the bundle itself, for live updates
 * (src/app/live-update.ts): a bundle only goes to app builds with the same
 * `nativeVersion`.
 */
export function nativeBundle(supabaseUrl: string): Plugin {
  return {
    name: 'sb:native-bundle',
    apply: 'build',
    enforce: 'post',
    buildApp: {
      order: 'post',
      async handler(builder) {
        const client = builder.environments.client;
        if (!client) throw new Error('native bundle: no client build');
        const { root, build } = client.config;
        const from = isAbsolute(build.outDir)
          ? build.outDir
          : join(root, build.outDir);
        const to = join(root, 'dist-native');
        await rm(to, { recursive: true, force: true });
        await cp(from, to, {
          recursive: true,
          filter: (path) =>
            !/[\\/](sw\.js|_headers|\.well-known|ota)$/.test(path),
        });
        await cp(join(from, '_shell.html'), join(to, 'index.html'));
        await rm(join(to, '_shell.html'));
        await writeFile(
          join(to, 'native-build.json'),
          JSON.stringify({
            supabaseUrl,
            nativeVersion: nativeVersion(join(root, '../mobile-native')),
            bundleId: await hashDir(to),
          })
        );
        builder.config.logger.info(`native bundle: ${to}`);
      },
    },
  };
}

/**
 * The store build's backend (native.env) into this build's environment, where
 * Void and Vite both read it. A variable already set in the shell wins, so CI
 * or a staging build can override any of them. `only` limits it to those
 * names (the local build takes just the public URL, for links that leave the
 * phone).
 */
export function loadNativeEnv(path: string, only?: readonly string[]) {
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (
      match?.[1] &&
      (!only || only.includes(match[1])) &&
      process.env[match[1]] === undefined
    ) {
      process.env[match[1]] = match[2];
    }
  }
}

/**
 * The shell's native code, as a short hash: the installed version of every
 * dependency of apps/mobile-native (Capacitor and each plugin). A live update
 * built against other native code could call a plugin the phone doesn't
 * have, so a change here needs a store release. Same lockfile, same hash.
 */
export function nativeVersion(shellDir: string): string {
  const { dependencies = {} } = JSON.parse(
    readFileSync(join(shellDir, 'package.json'), 'utf8')
  ) as { dependencies?: Record<string, string> };
  const installed = Object.keys(dependencies)
    .sort()
    .map((name) => {
      const { version } = JSON.parse(
        readFileSync(
          join(shellDir, 'node_modules', name, 'package.json'),
          'utf8'
        )
      ) as { version: string };
      return `${name}@${version}`;
    });
  return createHash('sha256')
    .update(installed.join('\n'))
    .digest('hex')
    .slice(0, 16);
}

/** The bundle's content, as a short hash: an unchanged build keeps its id. */
async function hashDir(dir: string): Promise<string> {
  const files = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(relative(dir, file)).update('\0');
    hash.update(await readFile(file)).update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}
