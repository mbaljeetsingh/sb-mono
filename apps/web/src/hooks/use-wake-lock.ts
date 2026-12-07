import { useEffect } from 'react';
import { isNative } from '@/lib/native';

/**
 * Keep the screen on while the calling component is mounted: the scorer's
 * phone on /control, the courtside tablet on /scoreboard.
 */
export const useWakeLock: (enabled?: boolean) => void = isNative
  ? useNativeKeepAwake
  : useScreenWakeLock;

/**
 * Native shell: the OS idle-timer flag (`isIdleTimerDisabled` on iOS,
 * `FLAG_KEEP_SCREEN_ON` on Android). It holds until released.
 */
function useNativeKeepAwake(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    // Both sides await an import, so a screen left before the first import
    // resolves would otherwise release first and then hold the screen on
    // app-wide.
    let isActive = true;
    void import('@capacitor-community/keep-awake')
      .then(({ KeepAwake }) => (isActive ? KeepAwake.keepAwake() : undefined))
      .catch((error: unknown) => console.warn('keep-awake:', error));
    return () => {
      isActive = false;
      void import('@capacitor-community/keep-awake')
        .then(({ KeepAwake }) => KeepAwake.allowSleep())
        .catch(() => {
          // Plugin absent: nothing was held.
        });
    };
  }, [enabled]);
}

/**
 * Web: the Screen Wake Lock API, which fails in ways an operator notices. A
 * request on mount can be refused (iOS before 18.4 in home-screen apps,
 * battery saver, no user activation yet) and is never retried, and the lock is
 * dropped whenever the tab is hidden or a system sheet opens. So re-request on
 * every way back: the tab turning visible, and the next tap or key press.
 * Scoring is tapping, so a lost lock comes back on the next point.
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
