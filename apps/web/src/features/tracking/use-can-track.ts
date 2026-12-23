import { useEffect, useState } from 'react';
import { useAuthStore } from '@/stores/auth';

/** For admins (data/tracking-files.ts), with a graphics chip to run it on: a
 *  browser can have WebGPU without one, as in an iPhone simulator. */
export function useCanTrack(): boolean {
  const isAdmin = useAuthStore((s) => s.role === 'admin');
  const [hasChip, setHasChip] = useState(false);
  useEffect(() => {
    if (!navigator.gpu) return;
    let isGone = false;
    navigator.gpu.requestAdapter().then(
      (adapter) => {
        if (!isGone) setHasChip(adapter !== null);
      },
      (error: unknown) => console.warn('[tracking]', error)
    );
    return () => {
      isGone = true;
    };
  }, []);
  return isAdmin && hasChip;
}
