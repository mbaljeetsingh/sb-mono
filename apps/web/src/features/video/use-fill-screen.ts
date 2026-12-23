import { type RefObject, useEffect, useState } from 'react';
import { useIsFullscreen } from '@/hooks/use-is-fullscreen';
import { isNative } from '@/lib/native';

/**
 * The whole screen for one element. An iPhone gives that to a bare video
 * only, which would lose the score drawn over it, and Android's app takes it
 * back at once, so there the element fills the page instead (`isFilled`
 * styles both).
 */
export function useFillScreen(ref: RefObject<HTMLElement | null>) {
  const isFullscreen = useIsFullscreen(ref);
  const [isPageFilled, setIsPageFilled] = useState(false);

  // Escape leaves it, as it does the full screen. It's also what Android's
  // Back button sends (app/native-shell.ts).
  useEffect(() => {
    if (!isPageFilled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsPageFilled(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPageFilled]);

  const toggle = () => {
    if (isPageFilled) setIsPageFilled(false);
    else if (isFullscreen) void document.exitFullscreen().catch(() => {});
    else if (isNative || !document.fullscreenEnabled) setIsPageFilled(true);
    else {
      void ref.current?.requestFullscreen().catch(() => setIsPageFilled(true));
    }
  };
  return { isFilled: isFullscreen || isPageFilled, isPageFilled, toggle };
}
