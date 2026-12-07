import type { ThemeEntry, ThemeProps } from '@sb/themes-react';
import { cn } from 'cn';

// Themes are authored against a 1920×1080 frame (overlays position absolutely
// inside it), so the gallery renders that frame verbatim and scales it down —
// the same approach as the match hub's theme picker preview.
const SOURCE_W = 1920;
const SOURCE_H = 1080;

type ThemeFrameProps = {
  entry: ThemeEntry;
  props: ThemeProps;
  /** Rendered width in px; the frame scales to it. */
  width: number;
};

export function ThemeFrame({ entry, props, width }: ThemeFrameProps) {
  const Theme = entry.component;
  const scale = width / SOURCE_W;
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-md',
        // Overlays are transparent for OBS; show them over footage-like ink.
        entry.manifest.supports.includes('overlay')
          ? 'bg-[linear-gradient(135deg,#1f2937_0%,#0f172a_100%)]'
          : 'bg-black'
      )}
      style={{ width, height: (width * SOURCE_H) / SOURCE_W }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: SOURCE_W,
          height: SOURCE_H,
          transform: `scale(${scale})`,
        }}
      >
        <Theme {...props} />
      </div>
    </div>
  );
}
