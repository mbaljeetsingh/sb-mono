import { courtPaintTokens, type CourtSport } from '@sb/court';

import { useColors } from '@/lib/theme';
import type { Palette } from '@/theme/colors';

// The mat and everything painted on it, as colour values: @sb/court names
// the tokens, the generated palette holds them (the same theme.css values
// the web reads as CSS variables). Mats don't change with the mode; only the
// net's underlay and the light floor's edge do.

export type CourtPaint = {
  mat: string;
  line: string;
  numeral: string;
  edge: string;
  netUnderlay: string;
  netPost: string;
};

const camel = (token: string) =>
  token.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

export const tokenColor = (palette: Palette, token: string): string =>
  (palette as Record<string, string>)[camel(token)] ?? 'transparent';

export function useCourtPaint(
  sport: CourtSport,
  colorId: string | undefined
): CourtPaint {
  const palette = useColors();
  const tokens = courtPaintTokens(sport, colorId);
  return {
    mat: tokenColor(palette, tokens.mat),
    line: tokenColor(palette, tokens.line),
    numeral: tokenColor(palette, tokens.numeral),
    edge: tokens.edge ? tokenColor(palette, tokens.edge) : 'transparent',
    netUnderlay: palette.courtNetUnderlay,
    netPost: palette.courtNetPost,
  };
}

/** A view-space rect in pixels, for absolutely placed views over the SVG. */
export const rectStyle = (
  r: { x: number; y: number; w: number; h: number },
  px: number
) => ({
  position: 'absolute' as const,
  left: r.x * px,
  top: r.y * px,
  width: r.w * px,
  height: r.h * px,
});
