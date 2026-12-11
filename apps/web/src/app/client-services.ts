import type { AnyRouter } from '@tanstack/react-router';
import { initAnalytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { isNative } from '@/lib/native';
import { initNativeShell } from './native-shell';

/**
 * Analytics and the service worker (offline scoring; built by
 * apps/web/service-worker.ts), started by the root layout's effect. Returns
 * the cleanup: the router listeners and the worker's update listener.
 *
 * The Capacitor shell runs neither: its files are in the app binary (and
 * WKWebView can't register a worker on capacitor://), and the store privacy
 * answers say the app collects no analytics. It listens for deep links instead.
 */
export function startClientServices(router: AnyRouter): () => void {
  const stops: Array<() => void> = [];
  let isStopped = false;
  const keep = (stop: (() => void) | undefined) => {
    if (!stop) return;
    if (isStopped) stop();
    else stops.push(stop);
  };

  if (isNative) {
    initNativeShell(router)
      .then(keep)
      .catch((error: unknown) => console.warn('deep links:', error));
    return () => {
      isStopped = true;
      for (const stop of stops.splice(0)) stop();
    };
  }

  initAnalytics(router)
    .then(keep)
    .catch((error: unknown) => console.warn('analytics:', error));
  if (env.isProd && 'serviceWorker' in navigator) {
    registerServiceWorker(router)
      .then(keep)
      .catch((error: unknown) => console.warn('service worker:', error));
  }

  return () => {
    isStopped = true;
    for (const stop of stops.splice(0)) stop();
  };
}

/**
 * A new deploy's worker takes over at once (skipWaiting), but an open page is
 * never reloaded under its user: an OBS overlay on air, a TV board or a court
 * mid-correction keep running. The page reloads onto the new files at its
 * next in-app navigation, which might otherwise ask for a file that deploy
 * removed.
 */
async function registerServiceWorker(router: AnyRouter) {
  const { Workbox } = await import('workbox-window');
  const worker = new Workbox('/sw.js');
  let isUpdated = false;
  const onControlling = (event: { isUpdate?: boolean }) => {
    if (event.isUpdate) isUpdated = true;
  };
  worker.addEventListener('controlling', onControlling);
  const unsubscribe = router.subscribe('onBeforeNavigate', ({ toLocation }) => {
    if (isUpdated) window.location.assign(toLocation.href);
  });
  await worker.register();
  return () => {
    worker.removeEventListener('controlling', onControlling);
    unsubscribe();
  };
}
