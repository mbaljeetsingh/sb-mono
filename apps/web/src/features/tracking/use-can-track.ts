import { useEffect, useState } from 'react';
import { isNative } from '@/lib/native';
import { useAuthStore } from '@/stores/auth';

/** Not a phone or tablet: on an iPhone the page went down as soon as tracking
 *  started, most likely out of memory (#105). */
const isComputer = () =>
  !isNative && window.matchMedia('(pointer: fine)').matches;

/** For admins (data/tracking-files.ts), on a computer with a graphics chip to
 *  run it on: a browser can have WebGPU without one. */
export function useCanTrack(): boolean {
  const isAdmin = useAuthStore((s) => s.role === 'admin');
  const [hasChip, setHasChip] = useState(false);
  useEffect(() => {
    if (!isComputer() || !navigator.gpu) return;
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
