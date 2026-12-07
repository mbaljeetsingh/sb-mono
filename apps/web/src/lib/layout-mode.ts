// Which layout a screen gets, from the viewport and the pointer, never from
// a device name. The rules overlap, so order matters: desktop first, then
// compact landscape, compact portrait, and regular (tablet) last. A short
// desktop window (1200×450 with a mouse) is compact landscape; an iPad in
// narrow Split View is compact portrait.

export type LayoutMode =
  'desktop' | 'compact-landscape' | 'compact-portrait' | 'regular';

export type Viewport = {
  width: number;
  height: number;
  isFinePointer: boolean;
};

export const DESKTOP_MIN = { width: 1024, height: 600 };
export const COMPACT_MAX_HEIGHT = 500;
export const COMPACT_MAX_WIDTH = 600;

export function layoutModeFor({
  width,
  height,
  isFinePointer,
}: Viewport): LayoutMode {
  if (
    isFinePointer &&
    width >= DESKTOP_MIN.width &&
    height >= DESKTOP_MIN.height
  ) {
    return 'desktop';
  }
  if (height < COMPACT_MAX_HEIGHT) return 'compact-landscape';
  if (width < COMPACT_MAX_WIDTH && height > width) return 'compact-portrait';
  return 'regular';
}

/** The court runs top to bottom only in compact portrait, and on a regular
 *  screen held taller than wide (an iPad in portrait). */
export function courtOrientationFor(
  mode: LayoutMode,
  { width, height }: Pick<Viewport, 'width' | 'height'>
): 'portrait' | 'landscape' {
  if (mode === 'compact-portrait') return 'portrait';
  if (mode === 'regular' && height > width) return 'portrait';
  return 'landscape';
}
