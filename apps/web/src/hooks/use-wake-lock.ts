import { useEffect } from 'react';
import { isNative } from '@/lib/native';

/**
 * Keep the screen on while the calling component is mounted: the scorer's
 * phone on the court, the venue TV on the watch link.
 */
export const useWakeLock: (enabled?: boolean) => void = isNative
  ? useNativeKeepAwake
  : useScreenWakeLock;

/**
 * Capacitor shell: the OS idle-timer flag (`isIdleTimerDisabled` on iOS,
 * `FLAG_KEEP_SCREEN_ON` on Android). The flag is app-wide, so it is
 * counted: on while any screen holds it, off when the last one lets go.
 * Every change sets the flag from the count at the time it runs, one after
 * another, so a screen swapped for another can't leave it off (or on). The
 * flag is set again each time the app comes back to the foreground: iOS can
 * drop it while the app is in the background, and the scorer's phone would
 * then sleep mid-match.
 */
let nativeHolders = 0;
let nativeQueue: Promise<void> = Promise.resolve();
let isResumeWatched = false;

function applyNativeKeepAwake() {
  nativeQueue = nativeQueue
    .then(async () => {
      const { KeepAwake } = await import('@capacitor-community/keep-awake');
      await (nativeHolders > 0
        ? KeepAwake.keepAwake()
        : KeepAwake.allowSleep());
    })
    .catch((error: unknown) => console.warn('keep-awake:', error));
}

function watchNativeResume() {
  if (isResumeWatched) return;
  isResumeWatched = true;
  import('@capacitor/app')
    .then(({ App }) =>
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive && nativeHolders > 0) applyNativeKeepAwake();
      })
    )
    .catch((error: unknown) => console.warn('keep-awake:', error));
}

function useNativeKeepAwake(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    watchNativeResume();
    nativeHolders += 1;
    if (nativeHolders === 1) applyNativeKeepAwake();
    return () => {
      nativeHolders -= 1;
      if (nativeHolders === 0) applyNativeKeepAwake();
    };
  }, [enabled]);
}

/**
 * Web: the Screen Wake Lock API, which fails in ways an operator notices. A request on mount can be
 * refused (iOS before 18.4 in home-screen apps, battery saver, no user
 * activation yet) and is never retried, and the lock is dropped whenever the
 * tab is hidden or a system sheet opens. So re-request on every way back: the
 * tab turning visible, and the next tap or key press. Scoring is tapping, so a
 * lost lock comes back on the next point.
 */
function useScreenWakeLock(enabled = true) {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let isRequesting = false;
    let isDisposed = false;

    const acquire = async () => {
      if (sentinel && !sentinel.released) return;
      if (isRequesting || document.visibilityState !== 'visible') return;
      isRequesting = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (isDisposed) void next.release();
        else sentinel = next;
      } catch {
        // Refused; the next tap or visibility change tries again.
      } finally {
        isRequesting = false;
      }
    };

    const onEvent = () => void acquire();
    void acquire();
    document.addEventListener('visibilitychange', onEvent);
    // Capture phase: score cells and sheets may stop propagation.
    document.addEventListener('pointerdown', onEvent, {
      capture: true,
      passive: true,
    });
    document.addEventListener('keydown', onEvent, { capture: true });
    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', onEvent);
      document.removeEventListener('pointerdown', onEvent, { capture: true });
      document.removeEventListener('keydown', onEvent, { capture: true });
      void sentinel?.release().catch(() => {});
    };
  }, [enabled]);
}
