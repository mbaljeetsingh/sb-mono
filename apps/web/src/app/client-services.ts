import { onlineManager } from '@tanstack/react-query';
import type { AnyRouter } from '@tanstack/react-router';
import { syncClient } from '@/data/sync';
import { initAnalytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { isNative } from '@/lib/native';
import { startLiveUpdates } from './live-update';
import { initNativeShell } from './native-shell';
import { offerUpdate } from './update-toast';

/**
 * Matches started offline and not sent yet (once now; the sync client sends
 * them again whenever the device comes back online), analytics and the
 * service worker (offline scoring; built by apps/web/service-worker.ts),
 * started by the root layout's effect. Returns
 * the cleanup: the router listeners and the worker's update listener.
 *
 * The Capacitor shell runs neither: its files are in the app binary (and
 * WKWebView can't register a worker on capacitor://), and the store privacy
 * answers say the app collects no analytics. It listens for deep links instead,
 * and takes new web bundles through live updates (live-update.ts).
 */
export function startClientServices(router: AnyRouter): () => void {
  const stops: Array<() => void> = [];
  let isStopped = false;
  const keep = (stop: (() => void) | undefined) => {
    if (!stop) return;
    if (isStopped) stop();
    else stops.push(stop);
  };

  // Queries pause offline (showing the device's copy) by the same signal
  // as sync: the Android WebView's navigator.onLine is wrong in aeroplane mode.
  const { connectivity } = syncClient;
  onlineManager.setEventListener((setOnline) => {
    setOnline(connectivity.isOnline());
    return connectivity.subscribe(setOnline);
  });

  syncClient
    .flushQueuedMatches()
    .catch((error: unknown) => console.warn('queued matches:', error));

  if (isNative) {
    initNativeShell(router)
      .then(keep)
      .catch((error: unknown) => console.warn('deep links:', error));
    startLiveUpdates(router, connectivity.isOnline)
      .then(keep)
      .catch((error: unknown) => console.warn('live update:', error));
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

/** How often an open tab asks whether a new deploy is out. */
const UPDATE_CHECK_MS = 30 * 60 * 1000;

/**
 * A new deploy's worker takes over at once (skipWaiting), but an open page is
 * never reloaded under its user: it offers a reload in a toast and otherwise
 * reloads onto the new files at its next in-app navigation, which might
 * otherwise ask for a file that deploy removed. Pages that hide the toast
 * (update-toast.ts) only take the navigation reload.
 *
 * The browser looks for a new worker only when a page loads, so an open tab
 * or an installed app brought back from the background asks again when it is
 * shown and every half hour.
 */
async function registerServiceWorker(router: AnyRouter) {
  const { Workbox } = await import('workbox-window');
  const worker = new Workbox('/sw.js');
  const container = navigator.serviceWorker;
  // A worker already installed means the next change of worker is an update,
  // even on a page a hard reload left uncontrolled. Only a change with none
  // before is the first install taking the page. The browser's own event, not
  // Workbox's: it also fires when another tab of the app found the update.
  const registration = await container.getRegistration();
  let hasWorker =
    container.controller !== null || Boolean(registration?.active);
  let isUpdated = false;
  const onControllerChange = () => {
    const isFirstInstall = !hasWorker;
    hasWorker = true;
    if (isFirstInstall || isUpdated) return;
    isUpdated = true;
    offerUpdate(router, () => window.location.reload());
  };
  container.addEventListener('controllerchange', onControllerChange);
  const unsubscribe = router.subscribe('onBeforeNavigate', ({ toLocation }) => {
    if (isUpdated) window.location.assign(toLocation.href);
  });

  const checkForUpdate = () => {
    if (isUpdated || !navigator.onLine) return;
    worker
      .update()
      .catch((error: unknown) => console.warn('service worker update:', error));
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  const interval = window.setInterval(checkForUpdate, UPDATE_CHECK_MS);

  const stop = () => {
    container.removeEventListener('controllerchange', onControllerChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.clearInterval(interval);
    unsubscribe();
  };
  try {
    await worker.register();
  } catch (error: unknown) {
    stop();
    throw error;
  }
  return stop;
}
