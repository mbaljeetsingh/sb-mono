import type { ReactNode } from 'react';
import { useElementSize } from '@/hooks/use-element-size';

const FRAME_W = 1920;
const FRAME_H = 1080;

/**
 * Overlay themes are laid out in px against OBS's 1920×1080 browser source.
 * Scale that frame to the viewport so a 1280×720 source or a tablet shows the
 * same proportions. Off 16:9 the frame grows on the long axis instead of
 * letterboxing, so edge-anchored themes stay on the real edges.
 */
export function OverlayStage({ children }: { children: ReactNode }) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const scale = Math.min(width / FRAME_W, height / FRAME_H);
  return (
    <div className="fixed inset-0 overflow-hidden p-safe font-sans">
      <div ref={ref} className="relative size-full">
        {scale > 0 && (
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: width / scale,
              height: height / scale,
              transform: `scale(${scale})`,
            }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
