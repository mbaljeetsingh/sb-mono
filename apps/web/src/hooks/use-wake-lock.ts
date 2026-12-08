import { useEffect } from 'react';

/**
 * Keep the screen on while the calling component is mounted (the scorer's
 * phone on the court, the venue TV on the watch link) with the Screen Wake
 * Lock API, which fails in ways an operator notices. A request on mount can be
 * refused (iOS before 18.4 in home-screen apps, battery saver, no user
 * activation yet) and is never retried, and the lock is dropped whenever the
 * tab is hidden or a system sheet opens. So re-request on every way back: the
 * tab turning visible, and the next tap or key press. Scoring is tapping, so a
 * lost lock comes back on the next point.
 */
export function useWakeLock(enabled = true) {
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
