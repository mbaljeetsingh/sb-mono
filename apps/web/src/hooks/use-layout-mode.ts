import { useCallback, useSyncExternalStore } from 'react';
import { useLocalStorage } from '@/hooks/use-local-storage';
import {
  type CourtView,
  courtOrientationFor,
  isCourtView,
  type LayoutMode,
  layoutModeFor,
  seatedOrientation,
} from '@sb/app';

type Orientation = 'portrait' | 'landscape';

const FINE_POINTER = '(pointer: fine)';

const isStoredView = (v: unknown): v is CourtView | null =>
  v === null || isCourtView(v);

const snapshot = () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const mode = layoutModeFor({
    width,
    height,
    isFinePointer: window.matchMedia(FINE_POINTER).matches,
  });
  return `${mode}|${courtOrientationFor(mode, { width, height })}`;
};

/**
 * The layout for this viewport (see lib/layout-mode): 'desktop',
 * 'compact-landscape', 'compact-portrait' or 'regular', the way the screen
 * runs, and the way the court runs on it. Re-evaluates on resize, rotation
 * and pointer changes (a keyboard with a trackpad docked to an iPad).
 *
 * A desktop can't be turned in the hand, so it gets `turnCourt`: the
 * scorer's seat (`sb:court-view`, per device) decides whether its court runs
 * left to right or top to bottom. Call it once per screen and pass it down,
 * so the drawing and the F / J keys agree.
 */
export function useLayoutMode(): {
  mode: LayoutMode;
  screenOrientation: Orientation;
  courtOrientation: Orientation;
  turnCourt?: () => void;
} {
  const subscribe = useCallback((onChange: () => void) => {
    const pointer = window.matchMedia(FINE_POINTER);
    window.addEventListener('resize', onChange);
    pointer.addEventListener('change', onChange);
    return () => {
      window.removeEventListener('resize', onChange);
      pointer.removeEventListener('change', onChange);
    };
  }, []);
  const value = useSyncExternalStore(
    subscribe,
    snapshot,
    () => 'regular|landscape'
  );
  const [view, setView] = useLocalStorage<CourtView | null>(
    'sb:court-view',
    null,
    isStoredView
  );
  const [mode, screenOrientation] = value.split('|') as [
    LayoutMode,
    Orientation,
  ];
  const courtOrientation = seatedOrientation(mode, screenOrientation, view);
  return {
    mode,
    screenOrientation,
    courtOrientation,
    turnCourt:
      mode === 'desktop'
        ? () => setView(courtOrientation === 'portrait' ? 'side' : 'end')
        : undefined,
  };
}

/** A phone-sized layout, either way up: dialogs become bottom sheets. */
export function useIsCompact(): boolean {
  const { mode } = useLayoutMode();
  return mode === 'compact-portrait' || mode === 'compact-landscape';
}
