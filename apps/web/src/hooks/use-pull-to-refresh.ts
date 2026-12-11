import { type RefObject, useEffect, useEffectEvent, useState } from 'react';
import {
  isPullGesture,
  pullDistance,
  shouldRefresh,
} from '@/lib/pull-to-refresh';

export type PullToRefresh = {
  /** How far the indicator is pulled down, in px. */
  distance: number;
  /** A finger is pulling: the indicator follows it without easing. */
  isPulling: boolean;
  isRefreshing: boolean;
};

/**
 * Pull-to-refresh on a scroll container, for touch: dragging down while it is
 * scrolled to the top pulls, and letting go far enough runs `onRefresh` until
 * its promise settles. Mouse and trackpad never trigger it.
 */
export function usePullToRefresh(
  scrollRef: RefObject<HTMLElement | null>,
  onRefresh: () => Promise<unknown>
): PullToRefresh {
  const [distance, setDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const release = useEffectEvent((pulled: number) => {
    if (isRefreshing || !shouldRefresh(pulled)) return;
    setIsRefreshing(true);
    void onRefresh()
      .catch((error: unknown) => console.warn('Refresh failed', error))
      .finally(() => setIsRefreshing(false));
  });

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    let start: { x: number; y: number } | null = null;
    let isPullActive = false;
    let pulled = 0;

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      start =
        touch && event.touches.length === 1 && element.scrollTop <= 0
          ? { x: touch.clientX, y: touch.clientY }
          : null;
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!isPullActive) {
        // Scrolling or swiping instead: let it be until the next touch.
        if (!isPullGesture(dx, dy)) {
          start = null;
          return;
        }
        isPullActive = true;
        setIsPulling(true);
      }
      if (dy <= 0) {
        // Back above where it began: the rest of the gesture scrolls the list.
        start = null;
        isPullActive = false;
        pulled = 0;
        setIsPulling(false);
        setDistance(0);
        return;
      }
      // Keep the page (and iOS's bounce) still while the indicator moves.
      if (event.cancelable) event.preventDefault();
      pulled = pullDistance(dy);
      setDistance(pulled);
    };
    const onEnd = () => {
      if (isPullActive) release(pulled);
      start = null;
      isPullActive = false;
      pulled = 0;
      setIsPulling(false);
      setDistance(0);
    };

    element.addEventListener('touchstart', onStart, { passive: true });
    element.addEventListener('touchmove', onMove, { passive: false });
    element.addEventListener('touchend', onEnd);
    element.addEventListener('touchcancel', onEnd);
    return () => {
      element.removeEventListener('touchstart', onStart);
      element.removeEventListener('touchmove', onMove);
      element.removeEventListener('touchend', onEnd);
      element.removeEventListener('touchcancel', onEnd);
    };
  }, [scrollRef]);

  return { distance, isPulling, isRefreshing };
}
