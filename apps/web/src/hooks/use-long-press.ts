import { type PointerEvent, useEffect, useRef } from 'react';
import { POINTER_SLOP_PX } from '@/lib/recent-players';

/**
 * Pointer handlers that call `onLongPress` after a still hold. Moving past
 * the slop (a pan) cancels it. Short taps stay ordinary clicks, so keyboard
 * activation keeps working; swallowing the click that follows a long-press is
 * the caller's job.
 */
export function useLongPress(
  onLongPress: () => void,
  { delay = 400, slop = POINTER_SLOP_PX } = {}
) {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const cancel = () => {
    window.clearTimeout(timer.current);
    origin.current = null;
  };

  return {
    onPointerDown: (event: PointerEvent) => {
      cancel();
      origin.current = { x: event.clientX, y: event.clientY };
      timer.current = window.setTimeout(() => {
        origin.current = null;
        onLongPress();
      }, delay);
    },
    onPointerMove: (event: PointerEvent) => {
      const start = origin.current;
      if (
        start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > slop
      ) {
        cancel();
      }
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
  };
}
