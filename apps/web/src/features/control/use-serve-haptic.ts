import { usePlatform } from '@sb/app';
import { useEffect, useRef } from 'react';

/** A soft tick when the serve changes hands or courts, so the operator feels
 *  it without looking. Silent until the match has loaded. */
export function useServeHaptic(signature: string, isLoaded: boolean) {
  const { haptic } = usePlatform();
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    if (isLoaded) haptic('select');
  }, [signature, isLoaded, haptic]);
}
