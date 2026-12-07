/**
 * Join class names, dropping falsy entries. Deliberately not tailwind-merge:
 * the themes were authored against plain concatenation (Vue's `:class`), and a
 * merger would silently drop the later of two conflicting utilities.
 */
export const cx = (...parts: (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(' ');

/** A CSS grid track list, skipping tracks a format doesn't draw. */
export const gridTracks = (
  ...tracks: (string | false | null | undefined)[]
): string => tracks.filter(Boolean).join(' ');

/** `[1, 2, …, n]` — for rendering one element per counted thing. */
export const range = (n: number): number[] =>
  Array.from({ length: n }, (_, i) => i + 1);
