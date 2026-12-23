import type { HapticKind } from '@sb/app';
import type { Connectivity } from '@sb/sync';
import type { AnyRouter } from '@tanstack/react-router';
import { setSessionRefresh } from '@/data/session';
import { deepLinkRoute, isNative } from '@/lib/native';

/**
 * Capacitor shell glue (apps/mobile-native); every function is a no-op on the
 * web, and the `@capacitor/*` imports drop out of the web bundle.
 *
 * Deep links: a match link tapped in Messages, Mail or a QR scan opens the
 * installed app and arrives as `appUrlOpen`. Registered when the app starts,
 * so a cold-start link isn't missed; `getLaunchUrl()` backs that up, and
 * `lastUrl` stops a second navigation to a link already taken.
 *
 * Android's back button closes what covers the page first, then goes back,
 * and on the first screen leaves the app in the background rather than
 * closing it mid-match. Coming back to the foreground restarts the session's
 * token refresh. Resolves to the listeners' removal.
 */
export async function initNativeShell(
  router: AnyRouter
): Promise<(() => void) | undefined> {
  if (!isNative) return undefined;

  // A safety net: NativeShellEffects hides the splash once the app has
  // rendered, but an error screen renders without it.
  const splashFallback = setTimeout(() => void hideSplashScreen(), 4000);
  void clearNativeExports();

  let lastUrl = '';
  const open = (url: string | undefined) => {
    const route = url ? deepLinkRoute(url) : null;
    if (!url || !route) return;
    lastUrl = url;
    void router.navigate({ href: route });
  };

  const { App } = await import('@capacitor/app');
  const listeners = await Promise.all([
    App.addListener('appUrlOpen', ({ url }) => open(url)),
    App.addListener('backButton', ({ canGoBack }) => {
      // Sheets, dialogs, drawers and a video that fills the page close on
      // Escape.
      if (document.querySelector('[aria-modal="true"], [data-page-filled]')) {
        (document.activeElement ?? document.body).dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
        );
      } else if (canGoBack) {
        window.history.back();
      } else {
        void App.minimizeApp();
      }
    }),
    App.addListener('appStateChange', ({ isActive }) =>
      setSessionRefresh(isActive)
    ),
  ]);
  const launch = (await App.getLaunchUrl())?.url;
  if (launch !== lastUrl) open(launch);
  return () => {
    clearTimeout(splashFallback);
    for (const listener of listeners) void listener.remove();
  };
}

/**
 * Connectivity from the OS. The Android WebView reports `navigator.onLine`
 * as true in aeroplane mode, so the sync pill would say online and a match
 * reopened offline would wait out network retries. Starts on first use, never
 * at import (the document shell is prerendered on the server).
 */
export function createNativeConnectivity(): Connectivity {
  let isOnline = true;
  let isStarted = false;
  const listeners = new Set<(isOnline: boolean) => void>();
  const set = (next: boolean) => {
    if (next === isOnline) return;
    isOnline = next;
    for (const listener of listeners) listener(next);
  };
  const start = () => {
    if (isStarted || typeof window === 'undefined') return;
    isStarted = true;
    isOnline = navigator.onLine;
    import('@capacitor/network')
      .then(async ({ Network }) => {
        await Network.addListener('networkStatusChange', (status) =>
          set(status.connected)
        );
        set((await Network.getStatus()).connected);
      })
      .catch((error: unknown) => console.warn('network:', error));
  };
  return {
    isOnline: () => {
      start();
      return isOnline;
    },
    subscribe(listener) {
      start();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The system share sheet (Android's WebView has no `navigator.share`). */
export async function nativeShareUrl(url: string, title: string) {
  const { Share } = await import('@capacitor/share');
  try {
    await Share.share({ url, title });
    return 'shared' as const;
  } catch (error: unknown) {
    // Capacitor rejects with "Share canceled" when the sheet is dismissed.
    return /cancel/i.test(String(error))
      ? ('dismissed' as const)
      : ('unavailable' as const);
  }
}

/** Where the share sheet's copies are, in the app's cache. */
const EXPORTS = 'exports';
/** Another app may take this long to read one, sending it on. */
const EXPORT_LIFE_MS = 60 * 60_000;
// Bytes per base64 chunk: a multiple of 3, so chunks encode without padding.
const FILE_CHUNK = 3 * 1024 * 1024;

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(
        typeof reader.result === 'string'
          ? (reader.result.split(',')[1] ?? '')
          : ''
      );
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(blob);
  });

/**
 * Writes a video the app made to its cache, for the share sheet to take. In
 * chunks, so a long one never sits in memory as one base64 string. Aborting
 * `signal` makes this throw.
 */
export async function nativeWriteExport(
  blob: Blob,
  filename: string,
  signal: AbortSignal
): Promise<string> {
  const { Directory, Filesystem } = await import('@capacitor/filesystem');
  const file = {
    path: `${EXPORTS}/${filename}`,
    directory: Directory.Cache,
  };
  try {
    let start = 0;
    do {
      const data = await toBase64(blob.slice(start, start + FILE_CHUNK));
      signal.throwIfAborted();
      if (start === 0) {
        await Filesystem.writeFile({ ...file, data, recursive: true });
      } else {
        await Filesystem.appendFile({ ...file, data });
      }
      start += FILE_CHUNK;
    } while (start < blob.size);
    signal.throwIfAborted();
  } catch (error: unknown) {
    // Half a match is gigabytes too.
    await Filesystem.deleteFile(file).catch(() => {});
    throw error;
  }
  return (await Filesystem.getUri(file)).uri;
}

/** Those files in the system share sheet, where "Save Video" puts them in
 *  Photos. False when it's closed without choosing. */
export async function nativeShareFiles(files: string[]): Promise<boolean> {
  const { Share } = await import('@capacitor/share');
  try {
    await Share.share({ files });
    return true;
  } catch (error: unknown) {
    if (/cancel/i.test(String(error))) return false;
    throw error;
  }
}

/** Deletes what `nativeWriteExport` wrote, which can be gigabytes: all but
 *  the last hour's, which may still be read. */
export async function clearNativeExports() {
  try {
    const { Directory, Filesystem } = await import('@capacitor/filesystem');
    const directory = Directory.Cache;
    const { files } = await Filesystem.readdir({ path: EXPORTS, directory });
    for (const { name, mtime } of files) {
      if (Date.now() - mtime < EXPORT_LIFE_MS) continue;
      await Filesystem.deleteFile({ path: `${EXPORTS}/${name}`, directory });
    }
  } catch {
    // None were made.
  }
}

/**
 * capacitor.config.ts sets `launchAutoHide: false`: the WebView has nothing
 * to paint until the bundle mounts, and a fixed timer would drop a slow cold
 * start onto a blank page. Call once the app has rendered.
 */
export async function hideSplashScreen() {
  if (!isNative) return;
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch {
    // Plugin absent: launchAutoHide only applies where it exists.
  }
}

/**
 * The WebView runs edge to edge, so status-bar icons sit on the app's own
 * background and must follow the painted theme, including the light theme
 * the broadcast surfaces force.
 */
export async function setSystemBarsTheme(theme: 'light' | 'dark') {
  if (!isNative) return;
  try {
    const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
    // Dark style means light icons, for a dark background.
    await SystemBars.setStyle({
      style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    });
  } catch (error: unknown) {
    console.warn('system bars:', error);
  }
}

/**
 * The Taptic Engine and Android's vibrator: WKWebView has no
 * `navigator.vibrate`, so the shell's taps go through the plugin.
 */
export function nativeHaptic(kind: HapticKind) {
  void import('@capacitor/haptics')
    .then(({ Haptics, ImpactStyle }) =>
      kind === 'select'
        ? Haptics.selectionChanged()
        : Haptics.impact({
            style: kind === 'undo' ? ImpactStyle.Medium : ImpactStyle.Light,
          })
    )
    .catch(() => {
      // No haptics on this device: never worth a toast.
    });
}
