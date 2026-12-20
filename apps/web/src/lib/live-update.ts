import { z } from 'zod';

/**
 * Live updates for the Capacitor shell: the decisions, free of the plugin
 * (app/live-update.ts runs them). A bundle is only offered to app builds with
 * the same native code, so the server keeps one manifest per native version.
 */

/** native-build.json, as apps/web/native-bundle.ts writes it into the bundle. */
export const nativeStampSchema = z.object({
  nativeVersion: z.string().min(1),
  bundleId: z.string().min(1),
});
export type NativeStamp = z.infer<typeof nativeStampSchema>;

/** The newest bundle for one native version (`/ota/{nativeVersion}.json`). */
export const liveUpdateManifestSchema = z.object({
  id: z.string().min(1),
  url: z.string().url(),
  /** sha256 of the zip, checked by the plugin before it unpacks. */
  checksum: z.string().regex(/^[0-9a-f]{64}$/),
});
export type LiveUpdateManifest = z.infer<typeof liveUpdateManifestSchema>;

export function liveUpdateManifestPath(nativeVersion: string): string {
  return `/ota/${encodeURIComponent(nativeVersion)}.json`;
}

/** A bundle the plugin holds on the device (its `list()`). */
export interface LocalBundle {
  /** The plugin's own id for the download. */
  id: string;
  /** Our bundle id: the manifest's `id`. */
  version: string;
  status: string;
}

/**
 * Whether the server's newest bundle is worth downloading: not the one
 * running, and not one already on the device. A bundle that failed (its
 * JavaScript never started, so the plugin rolled back) is never fetched again.
 */
export function shouldDownload(
  latest: LiveUpdateManifest,
  runningBundleId: string,
  local: readonly LocalBundle[]
): boolean {
  if (latest.id === runningBundleId) return false;
  return !local.some(
    (bundle) => bundle.version === latest.id && bundle.status !== 'deleted'
  );
}

/**
 * The downloaded bundle to switch to on a cold start, or null: the one
 * waiting, if it isn't already running and hasn't failed.
 */
export function bundleToApply(
  waitingId: string | null,
  currentId: string,
  local: readonly LocalBundle[]
): string | null {
  if (!waitingId || waitingId === currentId) return null;
  const waiting = local.find((bundle) => bundle.id === waitingId);
  return waiting &&
    (waiting.status === 'success' || waiting.status === 'pending')
    ? waiting.id
    : null;
}
