import { useWindowDimensions } from 'react-native';

// One scoring layout that adapts to the window, by the web's rules
// (apps/web/src/lib/layout-mode.ts): compact landscape under 500 pt tall,
// compact portrait under 600 pt wide and taller than wide, else regular,
// which the app draws as a roomier portrait.

export type LayoutMode = 'compact-portrait' | 'compact-landscape' | 'regular';

export const layoutModeFor = (width: number, height: number): LayoutMode => {
  if (height < 500 && width > height) return 'compact-landscape';
  if (width < 600 && height >= width) return 'compact-portrait';
  return width > height ? 'compact-landscape' : 'regular';
};

export function useLayoutMode() {
  const { width, height } = useWindowDimensions();
  const mode = layoutModeFor(width, height);
  return {
    mode,
    orientation:
      mode === 'compact-landscape'
        ? ('landscape' as const)
        : ('portrait' as const),
  };
}
