import { useCallback, useSyncExternalStore } from 'react';
import {
  courtOrientationFor,
  type LayoutMode,
  layoutModeFor,
} from '@/lib/layout-mode';

const FINE_POINTER = '(pointer: fine)';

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
 * 'compact-landscape', 'compact-portrait' or 'regular', plus the way the
 * court runs. Re-evaluates on resize, rotation and pointer changes (a
 * keyboard with a trackpad docked to an iPad).
 */
export function useLayoutMode(): {
  mode: LayoutMode;
  courtOrientation: 'portrait' | 'landscape';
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
  const [mode, courtOrientation] = value.split('|') as [
    LayoutMode,
    'portrait' | 'landscape',
  ];
  return { mode, courtOrientation };
}
