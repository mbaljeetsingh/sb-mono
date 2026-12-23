// Where to look for the ball in a picture filmed from one place: small things
// that are new against the still background and moved since a moment ago.
// Players are far bigger. The tracking model then looks at these spots alone,
// which costs a fraction of a look at the whole picture.

/** Red, green, blue and an unused byte per pixel, row by row. */
export type Pixels = Uint8ClampedArray | Uint8Array;
export type PictureSize = { width: number; height: number };
export type Place = { x: number; y: number };

const CELL = 8;
/** Differences below these are noise from the camera and the compression. */
const MIN_NEW = 22;
const MIN_MOVED = 14;
/** Changed pixels that make a cell count. */
const MIN_PIXELS = 2;
/** The longest streak a fast one leaves, in cells. */
const MAX_CELLS = 7;
/** Four players on a court change a tenth of the picture at most, a camera held
 *  by hand a third of it. */
const MAX_CHANGED = 0.2;

/** How much two pixels differ, in the colour where they differ most. */
const difference = (a: Pixels, b: Pixels, at: number): number =>
  Math.max(
    Math.abs(a[at]! - b[at]!),
    Math.abs(a[at + 1]! - b[at + 1]!),
    Math.abs(a[at + 2]! - b[at + 2]!)
  );

/** The middles of the small things that moved, the brightest first. Null when
 *  nearly everything did: the camera moved. */
export const movingSpots = (
  picture: Pixels,
  before: Pixels,
  background: Pixels,
  { width, height }: PictureSize
): Place[] | null => {
  const columns = Math.floor(width / CELL);
  const rows = Math.floor(height / CELL);
  const changed = new Uint8Array(columns * rows);
  const strength = new Uint32Array(columns * rows);
  for (let y = 0; y < rows * CELL; y++) {
    const row = ((y / CELL) | 0) * columns;
    for (let x = 0; x < columns * CELL; x++) {
      const at = (y * width + x) * 4;
      const isNew = difference(picture, background, at);
      if (isNew < MIN_NEW || difference(picture, before, at) < MIN_MOVED) {
        continue;
      }
      const cell = row + ((x / CELL) | 0);
      changed[cell]!++;
      strength[cell]! += isNew;
    }
  }

  const isLeft = (cell: number) => changed[cell]! >= MIN_PIXELS;
  const count = changed.filter((pixels) => pixels >= MIN_PIXELS).length;
  if (count > changed.length * MAX_CHANGED) return null;

  const spots: (Place & { strength: number })[] = [];
  for (let start = 0; start < changed.length; start++) {
    if (!isLeft(start)) continue;
    // One thing: this cell and every changed one touching it.
    const cells = [start];
    changed[start] = 0;
    for (const cell of cells) {
      const column = cell % columns;
      const row = (cell / columns) | 0;
      for (
        let r = Math.max(0, row - 1);
        r <= Math.min(rows - 1, row + 1);
        r++
      ) {
        for (
          let c = Math.max(0, column - 1);
          c <= Math.min(columns - 1, column + 1);
          c++
        ) {
          const next = r * columns + c;
          if (!isLeft(next)) continue;
          changed[next] = 0;
          cells.push(next);
        }
      }
    }
    const across = cells.map((cell) => cell % columns);
    const down = cells.map((cell) => (cell / columns) | 0);
    const [left, right] = [Math.min(...across), Math.max(...across)];
    const [top, bottom] = [Math.min(...down), Math.max(...down)];
    if (right - left >= MAX_CELLS || bottom - top >= MAX_CELLS) continue;
    spots.push({
      x: ((left + right + 1) / 2) * CELL,
      y: ((top + bottom + 1) / 2) * CELL,
      strength: cells.reduce((total, cell) => total + strength[cell]!, 0),
    });
  }
  return spots
    .sort((a, b) => b.strength - a.strength)
    .map(({ x, y }) => ({ x, y }));
};

/** The usual value of every pixel: what is there when nobody is in the way. */
export const backgroundOf = (pictures: readonly Pixels[]): Uint8Array => {
  const [first] = pictures;
  if (!first) throw new Error('No pictures to take the background from.');
  const background = new Uint8Array(first.length);
  const values = new Uint8Array(pictures.length);
  const middle = pictures.length >> 1;
  for (let at = 0; at < background.length; at++) {
    for (let i = 0; i < pictures.length; i++) values[i] = pictures[i]![at]!;
    values.sort();
    background[at] =
      pictures.length % 2 === 1
        ? values[middle]!
        : (values[middle - 1]! + values[middle]!) / 2;
  }
  return background;
};
