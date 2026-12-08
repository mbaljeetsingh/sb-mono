import { POINTER_SLOP_PX } from '@sb/sync';
import { type PointerEvent, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Long-press on an element that keeps its ordinary click for the short tap
 * (keyboard-reachable, the browser's own tap slop). Moving past the slop (a
 * pan) cancels the press; it shares POINTER_SLOP_PX with the chip row's
 * drag-to-pan so a pan never both swallows a tap and fires a removal. Call
 * `consumeLongPress()` in onClick to ignore the click a browser still
 * delivers after a long press.
 */
export function useLongPress(
  onLongPress: () => void,
  { delay = 400, slop = POINTER_SLOP_PX } = {}
) {
  const callback = useRef(onLongPress);
  useLayoutEffect(() => {
    callback.current = onLongPress;
  });
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const hasFired = useRef(false);

  const cancel = () => {
    window.clearTimeout(timer.current);
    origin.current = null;
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    handlers: {
      onPointerDown(event: PointerEvent) {
        cancel();
        hasFired.current = false;
        origin.current = { x: event.clientX, y: event.clientY };
        timer.current = window.setTimeout(() => {
          hasFired.current = true;
          origin.current = null;
          callback.current();
        }, delay);
      },
      onPointerMove(event: PointerEvent) {
        const start = origin.current;
        if (
          start &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) > slop
        )
          cancel();
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
    },
    consumeLongPress() {
      const fired = hasFired.current;
      hasFired.current = false;
      return fired;
    },
  };
}
