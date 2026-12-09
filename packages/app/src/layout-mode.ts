// Which layout a screen gets, on the web and in the Expo app, from the viewport and the pointer, never from
// a device name. The rules overlap, so order matters: desktop first, then
// compact landscape, compact portrait, and regular (tablet) last. A short
// desktop window (1200×450 with a mouse) is compact landscape; an iPad in
// narrow Split View is compact portrait.

export type LayoutMode =
  | 'desktop'
  | 'compact-landscape'
  | 'compact-portrait'
  | 'regular';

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

/** Where a desktop scorer sits: beside the net (the court runs left to
 *  right) or behind a baseline (top to bottom). Phones and tablets are
 *  turned in the hand instead, so they ignore it. */
export type CourtView = 'side' | 'end';

export const isCourtView = (v: unknown): v is CourtView =>
  v === 'side' || v === 'end';

/** The court's orientation once the desktop scorer's seat is applied. */
export function seatedOrientation(
  mode: LayoutMode,
  auto: 'portrait' | 'landscape',
  view: CourtView | null
): 'portrait' | 'landscape' {
  return mode === 'desktop' && view === 'end' ? 'portrait' : auto;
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

/** The Expo app's layouts: no desktop, and no wide tablet layout yet. */
export type NativeLayoutMode = Exclude<LayoutMode, 'desktop'>;

/**
 * The app's layout from its window, by the web's thresholds but always by
 * the window's shape: a phone or tablet is held, so wider than tall is
 * landscape and taller than wide is portrait, whatever the size. A short
 * portrait window (split screen) stays portrait, where the web would call
 * it compact landscape. Regular is the app's roomier portrait (an iPad held
 * upright); an iPad on its side gets the landscape court.
 */
export function nativeLayoutFor(
  width: number,
  height: number
): NativeLayoutMode {
  if (width > height) return 'compact-landscape';
  return width < COMPACT_MAX_WIDTH ? 'compact-portrait' : 'regular';
}
