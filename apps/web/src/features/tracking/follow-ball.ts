// Follows the ball through a video with as few looks of the tracking model as
// it can: at a small window around where it should be next, and, when it isn't
// there, at the spots where something small moved (moving-spots.ts).

import type { PictureSize, Place } from './moving-spots';

export const WINDOW: PictureSize = { width: 128, height: 96 };
/** A window's top left corner in the picture. */
export type Corner = { left: number; top: number };
/** Where the model sees one, in pixels of the picture. */
export type Found = Place & { confidence: number };

/** Sure enough to go on following without looking elsewhere. */
const SURE = 0.5;
/** While there's nothing to follow, searches once in this many frames. */
const SEARCH_EVERY = 6;
/** Following something else (a second shuttle) ends here at the latest. */
const FOLLOW_AT_MOST = 45;
/** Most windows in one search; what moved most comes first. */
const MAX_WINDOWS = 6;
/** Frames in which it can't have gone far from where it was last seen. */
const STILL_NEAR = 12;
/** Found again, it's followed back over at most this many frames. */
export const LOOK_BACK = 10;
/** A spot this close to a window's edge gets its own window. */
const EDGE = 16;

const cornerAround = ({ x, y }: Place, size: PictureSize): Corner => {
  // Steps of 8: the model halves the picture three times.
  const fit = (middle: number, window: number, picture: number) =>
    Math.max(
      0,
      Math.min(picture - window, Math.round((middle - window / 2) / 8) * 8)
    );
  return {
    left: fit(x, WINDOW.width, size.width),
    top: fit(y, WINDOW.height, size.height),
  };
};

const isWellInside = ({ x, y }: Place, { left, top }: Corner): boolean =>
  x >= left + EDGE &&
  x < left + WINDOW.width - EDGE &&
  y >= top + EDGE &&
  y < top + WINDOW.height - EDGE;

/** Windows that together show every place, for as many as are allowed. */
export const windowsOn = (
  places: readonly Place[],
  size: PictureSize
): Corner[] => {
  const windows: Corner[] = [];
  for (const place of places) {
    if (windows.some((window) => isWellInside(place, window))) continue;
    windows.push(cornerAround(place, size));
    if (windows.length === MAX_WINDOWS) break;
  }
  return windows;
};

type Eyes = {
  /** What the model finds in these windows, surest first, in the picture this
   *  many frames ago. */
  look: (windows: Corner[], ago: number) => Promise<Found[]>;
  /** Where something small moved. */
  moving: () => Place[];
};
type SeenAgo = { ago: number; found: Found[] };
type Step = Place & { frame: number };

/** Where it should be in a frame, going by the last two times it was seen. */
const expectedIn = (frame: number, last: Step, before?: Step): Place => {
  if (!before || Math.abs(last.frame - before.frame) > 3) return last;
  const ahead = (frame - last.frame) / (last.frame - before.frame);
  return {
    x: last.x + (last.x - before.x) * ahead,
    y: last.y + (last.y - before.y) * ahead,
  };
};

/** Call the result once per frame, in order; it says where the ball may be
 *  now, and where it was in the frames before it was found again. */
export function createFollower(size: PictureSize) {
  let frame = -1;
  let searchedAt = -Infinity;
  let last: Step | undefined;
  let before: Step | undefined;

  /** From where it was just found, back to where it was last seen. */
  const followBack = async (
    from: Step,
    unseen: number,
    look: Eyes['look']
  ): Promise<SeenAgo[]> => {
    const back: SeenAgo[] = [];
    let [near, far]: [Step, Step | undefined] = [from, undefined];
    const most = Math.min(unseen, LOOK_BACK, from.frame);
    for (let ago = 1; ago <= most; ago++) {
      const place = expectedIn(from.frame - ago, near, far);
      const found = await look([cornerAround(place, size)], ago);
      const [best] = found;
      if (!best || best.confidence < SURE) break;
      back.push({ ago, found });
      [far, near] = [near, { x: best.x, y: best.y, frame: from.frame - ago }];
    }
    return back;
  };

  return async ({ look, moving }: Eyes): Promise<SeenAgo[]> => {
    frame += 1;
    const unseen = last ? frame - last.frame - 1 : Infinity;
    const seen = ([best]: Found[]): Step | null => {
      if (!best) return null;
      before = last;
      last = { x: best.x, y: best.y, frame };
      return last;
    };
    if (last && unseen <= 1 && frame - searchedAt < FOLLOW_AT_MOST) {
      const window = cornerAround(expectedIn(frame, last, before), size);
      const found = await look([window], 0);
      if (found[0] && found[0].confidence >= SURE) {
        seen(found);
        return [{ ago: 0, found }];
      }
    } else if (unseen > 1 && frame - searchedAt < SEARCH_EVERY) {
      return [];
    }
    searchedAt = frame;
    const places = [
      ...(last && unseen < STILL_NEAR ? [last] : []),
      ...moving(),
    ];
    if (places.length === 0) return [];
    const found = await look(windowsOn(places, size), 0);
    const now = seen(found);
    if (!now) return [];
    return [{ ago: 0, found }, ...(await followBack(now, unseen, look))];
  };
}
