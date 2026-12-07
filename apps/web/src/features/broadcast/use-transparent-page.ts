import { useEffect } from 'react';

/**
 * Clear the page background while mounted: overlays are OBS browser sources
 * and must composite over the video (rule in index.css).
 */
export function useTransparentPage() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('transparent-page');
    return () => root.classList.remove('transparent-page');
  }, []);
}
