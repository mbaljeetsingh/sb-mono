import { useEffect, useRef } from 'react';
import { useVibrate } from '@/hooks/use-vibrate';

/** A soft buzz when the serve changes hands or courts, so the operator feels
 *  it without looking. Silent until the match has loaded. */
export function useServeHaptic(signature: string, isLoaded: boolean) {
  const { vibrate } = useVibrate();
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    if (isLoaded) vibrate(8);
  }, [signature, isLoaded, vibrate]);
}
