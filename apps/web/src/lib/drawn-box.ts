export type Box = { x: number; y: number; width: number; height: number };

/** The smallest box around everything drawn on a transparent canvas, or null
 *  for a blank one. `pixels` has one number per pixel, row by row. */
export const drawnBox = (pixels: Uint32Array, width: number): Box | null => {
  let left = width;
  let right = -1;
  let top = -1;
  let bottom = -1;
  for (let y = 0; y * width < pixels.length; y += 1) {
    const start = y * width;
    const row = pixels.subarray(start, start + width);
    const first = row.findIndex((p) => p !== 0);
    if (first === -1) continue;
    if (top === -1) top = y;
    bottom = y;
    left = Math.min(left, first);
    right = Math.max(
      right,
      row.findLastIndex((p) => p !== 0)
    );
  }
  if (top === -1) return null;
  return {
    x: left,
    y: top,
    width: right - left + 1,
    height: bottom - top + 1,
  };
};
