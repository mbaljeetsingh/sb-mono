import { readFileSync } from 'node:fs';
import { cp, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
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
 * without it, or one aimed at a local Supabase.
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
          filter: (path) => !/[\\/](sw\.js|_headers|\.well-known)$/.test(path),
        });
        await cp(join(from, '_shell.html'), join(to, 'index.html'));
        await rm(join(to, '_shell.html'));
        await writeFile(
          join(to, 'native-build.json'),
          JSON.stringify({ supabaseUrl })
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
