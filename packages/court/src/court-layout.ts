import { type CourtSpec, courtSpec, squashStation } from './court-spec';
import type {
  CourtOrientation,
  CourtSport,
  End,
  Point,
  Rect,
  Segment,
  Spot,
} from './court-types';

// The court in view space: one SVG view box, in centimetres, holding the
// court, the net posts past its sidelines and the team bands behind its back
// lines. Portrait keeps the spec's axes; landscape turns the court a quarter
// clockwise, so the near (bottom) team ends up on the left and each team's
// right court stays on its own right: screen-right for the near team in
// portrait, screen-bottom for the near team in landscape.

export type CourtLayout = {
  orientation: CourtOrientation;
  isSquash: boolean;
  view: { w: number; h: number };
  court: Rect;
  lines: Segment[];
  tints: Rect[];
  net: { line: Segment; postRadius: number } | null;
  /** The band behind each end's back line, in that team's colour. */
  bands: Record<End, Rect> | null;
  /** Where each end's score is painted. Squash: the two halves of the front
   *  court. */
  numerals: Record<End, Rect>;
  spec: CourtSpec;
  margin: { across: number; along: number };
};

const BAND_GAP = 0.0105; // of the court's length: 6 px on a 360 px phone
const BAND_THICKNESS = 0.009; // 5 px there
const POST_RADIUS = 0.018; // of the court's width

/** `isNetOnSidelines`: the posts stand on the sidelines instead of past
 *  them, so the drawing spends no room across the court on the net (a phone
 *  on its side, where height is short). */
export function courtLayout(
  sport: CourtSport,
  isDoubles: boolean,
  orientation: CourtOrientation,
  { isNetOnSidelines = false }: { isNetOnSidelines?: boolean } = {}
): CourtLayout {
  const spec = courtSpec(sport, isDoubles);
  const { width: w, length: l } = spec;
  const isSquash = spec.netOverhang === null;
  const postRadius = POST_RADIUS * w;
  const overhang = isNetOnSidelines ? 0 : (spec.netOverhang ?? 0);
  const margin = {
    across: isSquash ? 0.02 * w : overhang + postRadius * 1.6,
    along: isSquash ? 0.01 * l : (BAND_GAP + BAND_THICKNESS) * l + 0.004 * l,
  };
  const base = { orientation, spec, margin };
  const span = { w: w + 2 * margin.across, l: l + 2 * margin.along };
  const view =
    orientation === 'portrait'
      ? { w: span.w, h: span.l }
      : { w: span.l, h: span.w };
  const r = (rect: Rect) => mapRect(base, rect);
  const s = (seg: Segment): Segment => ({
    from: mapPoint(base, seg.from),
    to: mapPoint(base, seg.to),
  });

  const half = l / 2;
  const depth = spec.numeralDepth;
  const numerals: Record<End, Rect> = isSquash
    ? {
        near: r({ x: 0, y: 0, w: w / 2, h: depth }),
        far: r({ x: w / 2, y: 0, w: w / 2, h: depth }),
      }
    : {
        near: r({ x: 0, y: half, w, h: depth }),
        far: r({ x: 0, y: half - depth, w, h: depth }),
      };
  const gap = BAND_GAP * l;
  const thick = BAND_THICKNESS * l;
  return {
    orientation,
    isSquash,
    view,
    court: r({ x: 0, y: 0, w, h: l }),
    lines: spec.lines.map(s),
    tints: spec.tints.map(r),
    net: isSquash
      ? null
      : {
          line: s({
            from: { x: -overhang, y: half },
            to: { x: w + overhang, y: half },
          }),
          postRadius,
        },
    bands: isSquash
      ? null
      : {
          near: r({ x: 0, y: l + gap, w, h: thick }),
          far: r({ x: 0, y: -gap - thick, w, h: thick }),
        },
    numerals,
    spec,
    margin,
  };
}

type Mapping = Pick<CourtLayout, 'orientation' | 'spec' | 'margin'>;

export function mapPoint(m: Mapping, p: Point): Point {
  if (m.orientation === 'portrait') {
    return { x: p.x + m.margin.across, y: p.y + m.margin.along };
  }
  return { x: m.spec.length - p.y + m.margin.along, y: p.x + m.margin.across };
}

export function mapRect(m: Mapping, rect: Rect): Rect {
  const a = mapPoint(m, { x: rect.x, y: rect.y });
  const b = mapPoint(m, { x: rect.x + rect.w, y: rect.y + rect.h });
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
  };
}

/** The rect a player stands in, in view space. */
export function spotRect(layout: CourtLayout, spot: Spot): Rect {
  if (spot.kind === 'squash') {
    return mapRect(layout, squashStation(spot.area, spot.court));
  }
  const { width: w, length: l, station } = layout.spec;
  const mirrorX = spot.court === 'left';
  const mirrorY = spot.end === 'far';
  // The far team faces the other way, so its right court is mirrored twice.
  const flipX = mirrorX !== mirrorY;
  return mapRect(layout, {
    x: flipX ? w - station.x - station.w : station.x,
    y: mirrorY ? l - station.y - station.h : station.y,
    w: station.w,
    h: station.h,
  });
}

/** Each end's scoring tap zone as fractions of the area around the court:
 *  a whole half, split where the net (or squash's half-court line) is. */
export function scoringZone(layout: CourtLayout, end: End): Rect {
  const splitsAcross = (layout.orientation === 'portrait') !== layout.isSquash;
  const first = layout.orientation === 'portrait' ? 'far' : 'near';
  const isFirst = layout.isSquash ? end === 'near' : end === first;
  const offset = isFirst ? 0 : 0.5;
  return splitsAcross
    ? { x: 0, y: offset, w: 1, h: 0.5 }
    : { x: offset, y: 0, w: 0.5, h: 1 };
}

/** A view-space rect as CSS percentages of the view box. */
export function percentOf(view: CourtLayout['view'], rect: Rect) {
  return {
    left: `${(rect.x / view.w) * 100}%`,
    top: `${(rect.y / view.h) * 100}%`,
    width: `${(rect.w / view.w) * 100}%`,
    height: `${(rect.h / view.h) * 100}%`,
  };
}
