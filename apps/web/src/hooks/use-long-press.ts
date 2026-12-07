import { type PointerEvent, useEffect, useRef } from 'react';

const SLOP_PX = 10;

/**
 * Long-press on an element that keeps its ordinary click for the short tap.
 * The tap must stay a native click (keyboard-reachable, the browser's own tap
 * slop); call `consumeLongPress()` in onClick to ignore the click a browser
 * still delivers after a long press.
 */
export function useLongPress(onLongPress: () => void, delayMs = 400) {
  const callback = useRef(onLongPress);
  callback.current = onLongPress;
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
        }, delayMs);
      },
      onPointerMove(event: PointerEvent) {
        const start = origin.current;
        if (
          start &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP_PX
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
