import { useCallback } from 'react';

const isSupported = typeof navigator !== 'undefined' && 'vibrate' in navigator;

/** Haptic tap where the browser supports it (Android Chrome); a no-op elsewhere. */
export function useVibrate() {
  const vibrate = useCallback((pattern: number | number[] = 10) => {
    if (!isSupported) return false;
    try {
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }, []);
  return { isSupported, vibrate };
}
