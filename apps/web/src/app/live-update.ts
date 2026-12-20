import type { CapacitorUpdaterPlugin } from '@capgo/capacitor-updater';
import type { AnyRouter } from '@tanstack/react-router';
import {
  bundleToApply,
  liveUpdateManifestPath,
  liveUpdateManifestSchema,
  nativeStampSchema,
  shouldDownload,
  type LocalBundle,
  type NativeStamp,
} from '@/lib/live-update';
import { isNative, publicOrigin } from '@/lib/native';
import { useLiveUpdateStore } from '@/stores/live-update';
import { toast } from '@/components/ui/toast';
import { hideUpdateOnHiddenRoutes, offerUpdate } from './update-toast';

/**
 * Live updates in the Capacitor shell, the app's counterpart of the web's
 * service worker update (client-services.ts): a new web bundle reaches the
 * phone without a store release, as long as the native code is the same.
 *
 * The plugin (@capgo/capacitor-updater) runs in manual mode, with every
 * Capgo endpoint off (capacitor.config.ts): this code asks the app's own
 * origin for `/ota/{nativeVersion}.json` and downloads the zip it names.
 * Its own "apply on background" would reload a match the scorer stepped out
 * of to share a link, so a download only waits: it's applied on the next cold
 * start, behind the splash, or when the user taps Update now in the toast (never
 * offered on the court, overlays or render, as on the web).
 */

/** The downloaded bundle waiting for a cold start: the plugin's id, JSON. */
const WAITING_KEY = 'sb:live-update';
/** How often an open app asks again (and on every return to the foreground). */
const CHECK_MS = 30 * 60 * 1000;

// The module, never the plugin itself, crosses an `await`: Capacitor's plugin
// proxy answers to `then`, so resolving a promise with it never settles.
const loadUpdater = () => import('@capgo/capacitor-updater');

function readWaiting(): string | null {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(WAITING_KEY) ?? 'null'
    );
    return typeof value === 'string' ? value : null;
  } catch {
    return null;
  }
}

const setStatus = useLiveUpdateStore.getState().set;

function writeWaiting(id: string | null) {
  if (id) window.localStorage.setItem(WAITING_KEY, JSON.stringify(id));
  else window.localStorage.removeItem(WAITING_KEY);
}

/**
 * Called once the app has rendered, before the splash is hidden: tells the
 * plugin this bundle started (otherwise it rolls back to the last good one),
 * then switches to a bundle downloaded last time, if any. Resolves to true
 * when it is switching: the page is about to reload, so keep the splash up.
 */
export async function settleBundle(): Promise<boolean> {
  if (!isNative) return false;
  try {
    const { CapacitorUpdater: updater } = await loadUpdater();
    await updater.notifyAppReady();
    const [{ bundle }, { bundles }] = await Promise.all([
      updater.current(),
      updater.list(),
    ]);
    const waiting = readWaiting();
    const next = bundleToApply(waiting, bundle.id, bundles);
    if (waiting && !next) writeWaiting(null);
    if (!next) return false;
    // Reloads into the new bundle at the same path (keepUrlPathAfterReload).
    // The key stays until that bundle runs (cleared above on that launch),
    // so a switch that fails is tried again.
    await updater.set({ id: next });
    return true;
  } catch (error: unknown) {
    console.warn('live update:', error);
    return false;
  }
}

/** Ready while a downloaded bundle still waits to be applied, else current. */
function waitingStatus(runningId: string, bundles: readonly LocalBundle[]) {
  return bundleToApply(readWaiting(), runningId, bundles) ? 'ready' : 'current';
}

async function readStamp(): Promise<NativeStamp> {
  const response = await fetch('/native-build.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`stamp: ${response.status}`);
  return nativeStampSchema.parse(await response.json());
}

async function checkForUpdate(
  updater: CapacitorUpdaterPlugin,
  stamp: NativeStamp,
  router: AnyRouter
) {
  const url = publicOrigin() + liveUpdateManifestPath(stamp.nativeVersion);
  const response = await fetch(url, { cache: 'no-store' });
  // None published for this native version: a newer store build is needed.
  // A bundle downloaded earlier may still be waiting all the same.
  if (response.status === 404) {
    const [{ bundles }, { bundle: running }] = await Promise.all([
      updater.list(),
      updater.current(),
    ]);
    setStatus({ status: waitingStatus(running.id, bundles) });
    return;
  }
  if (!response.ok) throw new Error(`manifest: ${response.status}`);
  const latest = liveUpdateManifestSchema.parse(await response.json());
  const [{ bundles }, { bundle: running }] = await Promise.all([
    updater.list(),
    updater.current(),
  ]);
  // Already on the device (the key lost, say): make sure it is the one
  // waiting, so the next cold start still applies it.
  const onDevice = bundleToApply(
    bundles.find((bundle) => bundle.version === latest.id)?.id ?? null,
    running.id,
    bundles
  );
  if (onDevice) {
    writeWaiting(onDevice);
    setStatus({ status: 'ready' });
    return;
  }
  // The newest is running, or it failed here and this bundle stays.
  if (!shouldDownload(latest, stamp.bundleId, bundles)) {
    setStatus({ status: waitingStatus(running.id, bundles) });
    return;
  }

  const bundle = await updater.download({
    url: latest.url,
    version: latest.id,
    checksum: latest.checksum,
  });
  // A bundle downloaded earlier and never applied is superseded.
  const previous = readWaiting();
  writeWaiting(bundle.id);
  if (previous && previous !== bundle.id && previous !== running.id) {
    await updater.delete({ id: previous }).catch(() => undefined);
  }
  setStatus({ status: 'ready' });
  offerUpdate(router, () => void restartIntoUpdate());
}

/**
 * Switches to the downloaded update (the toast's and the More sheet's
 * Update now). The page reloads on the path it is on.
 */
export async function restartIntoUpdate() {
  const waiting = readWaiting();
  if (!isNative || !waiting) return;
  try {
    const { CapacitorUpdater: updater } = await loadUpdater();
    await updater.set({ id: waiting });
  } catch (error: unknown) {
    // The bundle stays waiting, so Update now can be tried again.
    console.warn('live update:', error);
    toast("Couldn't update. Try again.");
  }
}

/**
 * Asks for a newer bundle now, on every return to the foreground and every
 * half hour while open, when online. Resolves to the listeners' removal.
 */
export async function startLiveUpdates(
  router: AnyRouter,
  isOnline: () => boolean
): Promise<() => void> {
  const [{ CapacitorUpdater: updater }, stamp, { App }] = await Promise.all([
    loadUpdater(),
    readStamp(),
    import('@capacitor/app'),
  ]);
  setStatus({ bundleId: stamp.bundleId });
  let isChecking = false;
  const check = () => {
    if (isChecking || !isOnline()) return;
    isChecking = true;
    checkForUpdate(updater, stamp, router)
      .catch((error: unknown) => console.warn('live update:', error))
      .finally(() => {
        isChecking = false;
      });
  };
  const listener = await App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) check();
  });
  const interval = window.setInterval(check, CHECK_MS);
  const stopHiding = hideUpdateOnHiddenRoutes(router);
  check();
  return () => {
    window.clearInterval(interval);
    stopHiding();
    void listener.remove();
  };
}
