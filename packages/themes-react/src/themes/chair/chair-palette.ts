// Chair's own palette. Broadcast themes keep their colours whatever the app
// mode, so these are fixed values, not app tokens. Team colours still come
// from the host: the bright fills (`--color-team-*-fill`, the same in both
// modes and readable on the navy) with the classic team colour as fallback
// for hosts that only set `--color-team-a/b`.

import type { SideKey } from '../../types';

export const CHAIR = {
  /** Page and bug ink. */
  night: '#141A2E',
  nightGlow: '#26315A',
  bug: 'rgba(20, 26, 46, 0.9)',
  text: '#E8EBF5',
  muted: '#9AA3BF',
  /** The flip card's sheet, its ink and the sheet showing under it. */
  card: '#F1EEE6',
  cardInk: '#161B2C',
  cardUnder: '#CFCABD',
  /** The court on the TV board. */
  mat: '#2E3A5C',
  line: '#E6E9F2',
} as const;

export const teamInk = (side: SideKey): string =>
  side === 'a'
    ? 'var(--color-team-a-fill, var(--color-team-a))'
    : 'var(--color-team-b-fill, var(--color-team-b))';

/** A length in the TV board's design units: the board is laid out on a
 *  1280×720 stage and `--u` is one stage pixel at the screen's size. */
export const u = (n: number): string => `calc(var(--u) * ${n})`;

/** Numerals: Inter 800, tabular. */
export const NUMERAL_FONT = {
  fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
  fontWeight: 800,
  fontVariantNumeric: 'tabular-nums',
} as const;
