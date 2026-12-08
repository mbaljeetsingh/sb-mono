import type { CourtLayout } from './court-layout';
import type { Rect } from './court-types';

// Pixel sizes for the court once its box is measured. The court scales with
// the screen but its strokes, chips and type mustn't scale linearly with it:
// a 2 px line on a phone is right, a 9 px line on a desktop is not.

export type CourtScale = {
  /** Pixels per view-box unit. */
  px: number;
  width: number;
  height: number;
};

/** The largest court that fits the box, keeping the view box's shape. */
export function fitCourt(
  view: CourtLayout['view'],
  box: { width: number; height: number }
): CourtScale | null {
  if (box.width <= 0 || box.height <= 0) return null;
  const px = Math.min(box.width / view.w, box.height / view.h);
  return { px, width: view.w * px, height: view.h * px };
}

const clamp = (min: number, value: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Painted line width in px, from the court's shorter drawn side. */
export const linePx = (courtMinPx: number) =>
  clamp(1.5, courtMinPx * 0.0075, 3);

/** Stroke widths in px: painted lines, the net, the dotted serve arrow. */
export const courtStrokes = (courtMinPx: number) => ({
  line: linePx(courtMinPx),
  net: clamp(3, courtMinPx * 0.016, 6),
  arrow: clamp(2, courtMinPx * 0.009, 3.5),
});

/** Name-plate type size in px. 20 px on a 260 px wide phone court. */
export const namePx = (courtMinPx: number) => clamp(14, courtMinPx * 0.075, 24);

/** Half the size of a name plate with its chip under it, in view units:
 *  about 4.4 × 3.2 em of the plate's type. */
export const plateClearance = (fontPx: number, px: number) => ({
  halfW: (2.2 * fontPx) / px,
  halfH: (1.65 * fontPx) / px,
});

// Score digits in the court font run about 0.62 em wide, and their glyphs
// stand about 0.74 em tall above the baseline.
const DIGIT_WIDTH = 0.62;
const DIGIT_HEIGHT = 0.74;

/** Score type size in px that fits `label` inside one end's score area,
 *  with a margin either side, and no taller than 42% of the court's shorter
 *  side: tennis and padel paint their score over deep service boxes, which
 *  would otherwise get numerals twice badminton's. */
export function numeralPx(
  rect: Rect,
  px: number,
  label: string,
  courtMinPx: number
): number {
  const chars = Math.max(2, label.length);
  const byWidth = (rect.w * px * 0.84) / (chars * DIGIT_WIDTH);
  const byHeight = (rect.h * px * 0.92) / DIGIT_HEIGHT;
  const cap = courtMinPx * 0.42;
  return Math.max(12, Math.floor(Math.min(byWidth, byHeight, cap)));
}
