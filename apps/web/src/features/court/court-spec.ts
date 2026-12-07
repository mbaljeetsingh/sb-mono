import type { SportId } from '@/lib/sports';
import type { CourtSide, Rect, Segment } from './court-types';

// Each sport's court to scale, in centimetres, from its governing body's
// rules. Drawn in portrait: x runs across the court (0 → width), y along it
// (0 → length) with the net at length / 2. The far team plays the top half,
// the near team the bottom.

export type CourtSpec = {
  width: number;
  length: number;
  /** Net posts stand this far outside the sidelines; null = no net (squash). */
  netOverhang: number | null;
  /** Numerals are painted from the net out to this distance, each side, and
   *  the serve arrow breaks around them. Squash: the front court's depth. */
  numeralDepth: number;
  lines: Segment[];
  /** Areas painted a shade lighter: the pickleball kitchen. */
  tints: Rect[];
  /** Service court for the NEAR team's right court; every other station is a
   *  mirror of it. Squash uses `squashStation` instead. */
  station: Rect;
};

const seg = (x1: number, y1: number, x2: number, y2: number): Segment => ({
  from: { x: x1, y: y1 },
  to: { x: x2, y: y2 },
});

/** Outline plus every line parallel to the net at these distances from it,
 *  both halves, between x0 and x1. */
const frame = (w: number, l: number): Segment[] => [
  seg(0, 0, w, 0),
  seg(w, 0, w, l),
  seg(w, l, 0, l),
  seg(0, l, 0, 0),
];
const acrossBoth = (l: number, fromNet: number, x0: number, x1: number) => [
  seg(x0, l / 2 - fromNet, x1, l / 2 - fromNet),
  seg(x0, l / 2 + fromNet, x1, l / 2 + fromNet),
];
const alongBoth = (x: number, l: number, from: number, to: number) => [
  seg(x, l / 2 - to, x, l / 2 - from),
  seg(x, l / 2 + from, x, l / 2 + to),
];
const sidelines = (w: number, l: number, inset: number) => [
  seg(inset, 0, inset, l),
  seg(w - inset, 0, w - inset, l),
];

// BWF Law 1: 13.40 × 6.10 m, singles sidelines 0.46 m in, short service line
// 1.98 m from the net, doubles long service line 0.76 m inside the back line.
function badminton(isDoubles: boolean): CourtSpec {
  const [w, l, half] = [610, 1340, 670];
  return {
    width: w,
    length: l,
    netOverhang: 30,
    numeralDepth: 198,
    lines: [
      ...frame(w, l),
      ...sidelines(w, l, 46),
      ...acrossBoth(l, 198, 0, w),
      ...acrossBoth(l, half - 76, 0, w),
      ...alongBoth(w / 2, l, 198, half),
    ],
    tints: [],
    station: isDoubles
      ? { x: w / 2, y: half + 198, w: w / 2, h: half - 198 - 76 }
      : { x: w / 2, y: half + 198, w: w / 2 - 46, h: half - 198 },
  };
}

// ITF: 23.77 × 10.97 m, singles court 8.23 m wide, service line 6.40 m from
// the net, net posts 0.914 m outside the doubles sideline. Players serve and
// receive from behind the service line, so the stations are the backcourt.
function tennis(isDoubles: boolean): CourtSpec {
  const [w, l, half, alley] = [1097, 2377, 1188.5, 137];
  return {
    width: w,
    length: l,
    netOverhang: 91.4,
    numeralDepth: 640,
    lines: [
      ...frame(w, l),
      ...sidelines(w, l, alley),
      ...acrossBoth(l, 640, alley, w - alley),
      seg(w / 2, half - 640, w / 2, half + 640),
      seg(w / 2, 0, w / 2, 10),
      seg(w / 2, l - 10, w / 2, l),
    ],
    tints: [],
    station: {
      x: w / 2,
      y: half + 640,
      w: w / 2 - (isDoubles ? 0 : alley),
      h: half - 640,
    },
  };
}

// FIP: 20 × 10 m inside the walls, service line 6.95 m from the net, the
// centre service line running from the net to it.
function padel(): CourtSpec {
  const [w, l, half] = [1000, 2000, 1000];
  return {
    width: w,
    length: l,
    netOverhang: 0,
    numeralDepth: 695,
    lines: [
      ...frame(w, l),
      ...acrossBoth(l, 695, 0, w),
      ...alongBoth(w / 2, l, 0, 695),
    ],
    tints: [],
    station: { x: w / 2, y: half + 695, w: w / 2, h: half - 695 },
  };
}

// USAP: 44 × 20 ft (13.41 × 6.10 m), non-volley zone (the kitchen) 7 ft
// (2.13 m) each side of the net, centre line from the kitchen to the baseline.
function pickleball(): CourtSpec {
  const [w, l, half, kitchen] = [610, 1341, 670.5, 213];
  return {
    width: w,
    length: l,
    netOverhang: 30,
    numeralDepth: kitchen,
    lines: [
      ...frame(w, l),
      ...acrossBoth(l, kitchen, 0, w),
      ...alongBoth(w / 2, l, kitchen, half),
    ],
    tints: [{ x: 0, y: half - kitchen, w, h: kitchen * 2 }],
    station: { x: w / 2, y: half + kitchen, w: w / 2, h: half - kitchen },
  };
}

// ITTF: a 2.74 × 1.525 m table, 2 cm edge lines, the 3 mm doubles centre
// line, and a net overhanging each side by 15.25 cm. No service courts: the
// numerals take the inner 40% of each half and players the outer part.
function tableTennis(): CourtSpec {
  const [w, l, half] = [152.5, 274, 137];
  const depth = 55;
  return {
    width: w,
    length: l,
    netOverhang: 15.25,
    numeralDepth: depth,
    lines: [...frame(w, l), seg(w / 2, 0, w / 2, l)],
    tints: [],
    station: { x: w / 2, y: half + depth, w: w / 2, h: half - depth },
  };
}

// WSF singles court: 9.75 × 6.40 m with the front wall at the top, short line
// 5.49 m from it, half-court line behind it, and 1.6 m service boxes.
const SQUASH = { w: 640, l: 975, shortLine: 549, box: 160 };
function squash(): CourtSpec {
  const { w, l, shortLine, box } = SQUASH;
  return {
    width: w,
    length: l,
    netOverhang: null,
    numeralDepth: shortLine,
    lines: [
      ...frame(w, l),
      seg(0, shortLine, w, shortLine),
      seg(w / 2, shortLine, w / 2, l),
      seg(box, shortLine, box, shortLine + box),
      seg(0, shortLine + box, box, shortLine + box),
      seg(w - box, shortLine, w - box, shortLine + box),
      seg(w - box, shortLine + box, w, shortLine + box),
    ],
    tints: [],
    station: { x: w - box, y: shortLine, w: box, h: box },
  };
}

export function courtSpec(sport: SportId, isDoubles: boolean): CourtSpec {
  switch (sport) {
    case 'badminton':
      return badminton(isDoubles);
    case 'tennis':
      return tennis(isDoubles);
    case 'padel':
      return padel();
    case 'pickleball':
      return pickleball();
    case 'table-tennis':
      return tableTennis();
    case 'squash':
      return squash();
  }
}

/** Squash stations: the server's box, or the back quarter the receiver
 *  stands in. Facing the front wall, right is screen-right in portrait. */
export function squashStation(area: 'box' | 'back', court: CourtSide): Rect {
  const { w, l, shortLine, box } = SQUASH;
  if (area === 'box') {
    return { x: court === 'right' ? w - box : 0, y: shortLine, w: box, h: box };
  }
  const y = shortLine + box;
  return { x: court === 'right' ? w / 2 : 0, y, w: w / 2, h: l - y };
}
