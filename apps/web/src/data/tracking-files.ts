import { createIdbStore } from '@sb/sync/idb';
import { downloadPacked } from '@/lib/download-packed';
import { publicOrigin } from '@/lib/native';
import { supabase } from './supabase';

// The model that finds the ball and the runtime it runs in (features/tracking).
// They are in a private R2 bucket, for admins (routes/api/tracking), and in
// neither the repo nor a build: the model's authors don't say what its weights
// may be used for. A device downloads them once and keeps them. A dev server
// has a bucket of its own (.void), empty until they're put in it.

/** The folder in the bucket. Other files go in another folder, never over
 *  these: a device could end up with some of each. */
const VERSION = 'v1';
/** All of them, packed with `gzip -9 -n`. */
const DOWNLOAD_BYTES = 28_149_309;
export const TRACKING_DOWNLOAD = `${Math.round(DOWNLOAD_BYTES / 1e6)} MB`;

const FILES = {
  model: ['shuttle.onnx', 'application/octet-stream'],
  runtime: ['ort.webgpu.min.mjs', 'text/javascript'],
  loader: ['ort-wasm-simd-threaded.asyncify.mjs', 'text/javascript'],
  wasm: ['ort-wasm-simd-threaded.asyncify.wasm', 'application/wasm'],
} as const;

export type TrackingFiles = Record<keyof typeof FILES, Blob>;

const store = createIdbStore('sb-tracking-files');
const STORE_KEY = `sb:tracking-files:${VERSION}`;

/** The ones on this device, or null: also when the browser has lost what was
 *  in them, so that they're downloaded again. */
export async function keptTrackingFiles(): Promise<TrackingFiles | null> {
  try {
    const files = await store.get<TrackingFiles>(STORE_KEY);
    if (!files) return null;
    // Reading the last byte is enough to tell, and quick.
    const names = Object.keys(FILES) as (keyof TrackingFiles)[];
    await Promise.all(names.map((name) => files[name].slice(-1).arrayBuffer()));
    return files;
  } catch (error: unknown) {
    console.warn('[tracking] read files', error);
    return null;
  }
}

async function keep(files: TrackingFiles) {
  try {
    // An older version first: there may be no room for both.
    for (const key of await store.keys()) await store.del(key);
    await store.set(STORE_KEY, files);
  } catch (error: unknown) {
    // Good for now, and downloaded again the next time.
    console.warn('[tracking] keep files', error);
  }
}

/** Downloads them and keeps them on this device. */
export async function downloadTrackingFiles(
  signal: AbortSignal,
  onProgress: (share: number) => void
): Promise<TrackingFiles> {
  const { data } = await supabase.auth.getSession();
  let bytes = 0;
  const download = (file: keyof TrackingFiles) => {
    const [name, type] = FILES[file];
    return downloadPacked(
      `${publicOrigin()}/api/tracking/${VERSION}/${name}.gz`,
      {
        type,
        headers: { Authorization: `Bearer ${data.session?.access_token}` },
        signal,
        onBytes: (count) => {
          bytes += count;
          onProgress(bytes / DOWNLOAD_BYTES);
        },
      }
    );
  };
  const [model, runtime, loader, wasm] = await Promise.all([
    download('model'),
    download('runtime'),
    download('loader'),
    download('wasm'),
  ]);
  const files = { model, runtime, loader, wasm };
  await keep(files);
  return files;
}
