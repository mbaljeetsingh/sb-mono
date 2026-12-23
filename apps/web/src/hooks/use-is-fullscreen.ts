import { type RefObject, useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
};

/** Whether this has the whole screen or, without a ref, anything on the page. */
export function useIsFullscreen(ref?: RefObject<Element | null>) {
  return useSyncExternalStore(
    subscribe,
    () => {
      const element = document.fullscreenElement ?? null;
      return element !== null && (!ref || element === ref.current);
    },
    () => false
  );
}
