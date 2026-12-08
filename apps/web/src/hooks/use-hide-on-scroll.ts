import { useEffect, useRef, useState } from 'react';
import {
  type ScrollTracker,
  settle,
  startTracking,
  trackScroll,
} from '@/lib/hide-on-scroll';

/**
 * Whether scroll-away chrome should be tucked away: true while the window
 * scrolls down, false on the way back up or near the top. A new `resetKey`
 * (the route) shows it and ignores the restored scroll position.
 */
export function useHideOnScroll(resetKey: string): boolean {
  const [isHidden, setIsHidden] = useState(false);
  const [shownKey, setShownKey] = useState(resetKey);
  const tracker = useRef<ScrollTracker | null>(null);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setIsHidden(false);
  }

  useEffect(() => {
    void resetKey; // Re-runs on every new key; the value itself is not needed.
    tracker.current = tracker.current
      ? settle(tracker.current, Date.now())
      : startTracking(window.scrollY, Date.now());
  }, [resetKey]);

  useEffect(() => {
    const onScroll = () => {
      const current =
        tracker.current ?? startTracking(window.scrollY, Date.now());
      tracker.current = trackScroll(current, window.scrollY, Date.now());
      setIsHidden(tracker.current.isHidden);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return isHidden;
}
