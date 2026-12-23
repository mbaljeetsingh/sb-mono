import { useEffect, useRef } from 'react';

/** For what takes the place of a button just pressed: takes the focus that
 *  went with the button, so a screen reader reads on from here. */
export function useRescuedFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (document.activeElement === document.body) {
      ref.current?.focus({ preventScroll: true });
    }
  }, []);
  return ref;
}
