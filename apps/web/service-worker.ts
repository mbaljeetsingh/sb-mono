import { isAbsolute, join } from 'node:path';
import type { Plugin } from 'vite-plus';
import { generateSW } from 'workbox-build';

/**
 * The service worker that keeps scoring working when the venue's network
 * drops: it precaches the app and serves /_shell.html (Start's prerendered
 * document shell) for any page opened offline. Generated once the whole build,
 * prerender included, is done, so the shell is in the precache.
 * Registered by src/lib/client-services.ts.
 */
export function serviceWorker(): Plugin {
  return {
    name: 'sb:service-worker',
    apply: 'build',
    // After TanStack Start's post-build step (its prerender writes the shell).
    enforce: 'post',
    buildApp: {
      order: 'post',
      async handler(builder) {
        const client = builder.environments.client;
        if (!client) throw new Error('service worker: no client build');
        const { root, build } = client.config;
        const dir = isAbsolute(build.outDir)
          ? build.outDir
          : join(root, build.outDir);
        const { count, size, warnings } = await generateSW({
          globDirectory: dir,
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          // The ball tracker needs files of its own, which only admins get
          // (src/data/tracking-files.ts).
          globIgnores: ['sw.js', 'assets/ball-tracker.worker-*.js'],
          swDest: join(dir, 'sw.js'),
          navigateFallback: '/_shell.html',
          // A new deploy takes over open tabs at once (they offer a reload;
          // client-services.ts). Points are in IndexedDB, so none are lost.
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          // Hashed file names already change with their content.
          dontCacheBustURLsMatching: /^assets\//,
          inlineWorkboxRuntime: true,
          sourcemap: false,
        });
        for (const warning of warnings) builder.config.logger.warn(warning);
        builder.config.logger.info(
          `service worker: ${count} files precached (${Math.round(size / 1024)} kB) in ${dir}`
        );
      },
    },
  };
}
