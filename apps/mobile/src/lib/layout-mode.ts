import { nativeLayoutFor, type NativeLayoutMode } from '@sb/app';
import { useWindowDimensions } from 'react-native';

// One scoring layout that adapts to the window, by the web's rules
// (@sb/app's nativeLayoutFor).

export type LayoutMode = NativeLayoutMode;

export function useLayoutMode() {
  const { width, height } = useWindowDimensions();
  const mode = nativeLayoutFor(width, height);
  return {
    mode,
    orientation:
      mode === 'compact-landscape'
        ? ('landscape' as const)
        : ('portrait' as const),
  };
}
