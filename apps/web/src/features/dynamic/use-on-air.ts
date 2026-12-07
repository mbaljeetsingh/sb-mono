import { useEffect, useReducer } from 'react';
import { useBroadcast } from '@/features/broadcast/use-broadcast';
import { backOf, EMPTY_SLOTS, onAirReducer } from './on-air-slots';

export const FADE_MS = 320;

/**
 * The dynamic overlay's two buffers, driven by the live binding. A rebound
 * match is promoted only once its score, row and theme have loaded: earlier
 * would crossfade to 0–0, or re-layout into another theme, on air.
 */
export function useOnAir(boundMatchId: string | null, themeOverride?: string) {
  const [slots, dispatch] = useReducer(onAirReducer, EMPTY_SLOTS);
  const a = useBroadcast(slots.a, 'overlay', themeOverride);
  const b = useBroadcast(slots.b, 'overlay', themeOverride);

  // Render-phase updates, each guarded by the state it changes.
  if (boundMatchId !== slots.bound) {
    dispatch({ type: 'bind', matchId: boundMatchId });
  } else if (slots.pending && { a, b }[slots.pending].loaded) {
    dispatch({ type: 'promote' });
  }

  const isFading = slots[backOf(slots.front)] !== null && !slots.pending;
  useEffect(() => {
    if (!isFading) return;
    const timer = window.setTimeout(
      () => dispatch({ type: 'clear-back' }),
      FADE_MS
    );
    return () => window.clearTimeout(timer);
  }, [isFading]);

  return { slots, broadcasts: { a, b } };
}
