import { useLayoutEffect } from 'react';

/**
 * Clear the page background while mounted: overlays are OBS browser sources
 * and must composite over the video (rule in index.css; lib/theme-script.ts sets the
 * class before the first paint).
 */
export function useTransparentPage() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add('transparent-page');
    return () => root.classList.remove('transparent-page');
  }, []);
}
