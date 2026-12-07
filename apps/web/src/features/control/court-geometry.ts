import type { CSSProperties } from 'react';
import type { SportId } from '@/lib/sports';

// Painted markings and content bands for one team's half, as inline styles.
// `orientation` is the screen edge the team occupies; the net is always on the
// inner edge, so every line is placed relative to the net or the outer edge.

export type Orientation = 'top' | 'bottom' | 'left' | 'right';
type Edge = Orientation;

const MAT_INSET = '6px';
const LINE = '1.5px';

type Geometry = {
  /** Line parallel to the net (short service / kitchen / service line). */
  serviceLineFromNet: string | null;
  centreLine: { fromNet: string; fromOuter: string } | null;
  sidelineInset: string | null;
  longServiceFromOuter: string | null;
};

const NONE: Geometry = {
  serviceLineFromNet: null,
  centreLine: null,
  sidelineInset: null,
  longServiceFromOuter: null,
};

// Fractions of a half from each governing body's court dimensions.
const GEOMETRY: Record<SportId, Geometry> = {
  // BWF: short service 1.98 of 6.7m, tramlines 0.46 of 6.1m, doubles long
  // service 0.76m from the back.
  badminton: {
    serviceLineFromNet: '30%',
    centreLine: { fromNet: '30%', fromOuter: MAT_INSET },
    sidelineInset: '7.5%',
    longServiceFromOuter: '13%',
  },
  // ITF: service line 6.4 of 11.89m; singles sidelines 1.37 of 10.97m.
  tennis: {
    ...NONE,
    serviceLineFromNet: '54%',
    centreLine: { fromNet: '0px', fromOuter: '46%' },
    sidelineInset: '12.5%',
  },
  // USAP: kitchen line 2.13 of 6.7m.
  pickleball: {
    ...NONE,
    serviceLineFromNet: '32%',
    centreLine: { fromNet: '32%', fromOuter: MAT_INSET },
  },
  'table-tennis': {
    ...NONE,
    centreLine: { fromNet: '0px', fromOuter: MAT_INSET },
  },
  // FIP: service line 6.95m from the net on a 10m half.
  padel: {
    ...NONE,
    serviceLineFromNet: '69.5%',
    centreLine: { fromNet: '0px', fromOuter: '30.5%' },
  },
  // Drawn by SquashCourt instead: no net, no halves.
  squash: NONE,
};

const NET_EDGE: Record<Orientation, Edge> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

const BORDER: Record<Edge, keyof CSSProperties> = {
  top: 'borderTopWidth',
  bottom: 'borderBottomWidth',
  left: 'borderLeftWidth',
  right: 'borderRightWidth',
};

/** Right service court on the correct screen side: the top team is seen from
 *  its own end, so its zones read reversed. */
const ZONE_FLOW: Record<Orientation, string> = {
  top: 'flex-row-reverse',
  bottom: 'flex-row',
  left: 'flex-col',
  right: 'flex-col-reverse',
};

export function halfGeometry(sport: SportId, orientation: Orientation) {
  const g = GEOMETRY[sport];
  const net = NET_EDGE[orientation];
  const outer = orientation;
  const isStacked = orientation === 'top' || orientation === 'bottom';
  const across = isStacked
    ? { left: MAT_INSET, right: MAT_INSET }
    : { top: MAT_INSET, bottom: MAT_INSET };
  const parallel = (edge: Edge, inset: string): CSSProperties => ({
    ...across,
    [isStacked ? 'height' : 'width']: LINE,
    [edge]: inset,
  });
  const mat: CSSProperties = {
    top: MAT_INSET,
    right: MAT_INSET,
    bottom: MAT_INSET,
    left: MAT_INSET,
    [net]: '0px',
  };

  const lines: { key: string; style: CSSProperties }[] = [];
  if (g.serviceLineFromNet)
    lines.push({ key: 'service', style: parallel(net, g.serviceLineFromNet) });
  if (g.longServiceFromOuter)
    lines.push({
      key: 'long-service',
      style: parallel(outer, g.longServiceFromOuter),
    });
  if (g.centreLine) {
    lines.push({
      key: 'centre',
      style: {
        [isStacked ? 'left' : 'top']: '50%',
        [isStacked ? 'width' : 'height']: LINE,
        [outer]: g.centreLine.fromOuter,
        [net]: g.centreLine.fromNet,
      },
    });
  }
  if (g.sidelineInset) {
    const [a, b] = isStacked ? ['left', 'right'] : ['top', 'bottom'];
    for (const side of [a, b]) {
      lines.push({
        key: `sideline-${side}`,
        style: {
          [outer]: MAT_INSET,
          [net]: '0px',
          [isStacked ? 'width' : 'height']: LINE,
          [side as string]: g.sidelineInset,
        },
      });
    }
  }

  // Content sits in the back court: the score clear of the service box (the
  // real line for padel's deep one), names on a band nearer the net.
  const pct = g.serviceLineFromNet
    ? Number.parseFloat(g.serviceLineFromNet)
    : Number.NaN;
  const hasLine = g.serviceLineFromNet !== null;
  const scoreInset = pct > 55 ? g.serviceLineFromNet! : hasLine ? '55%' : '60%';

  return {
    isStacked,
    zoneFlow: ZONE_FLOW[orientation],
    mat,
    boundary: { ...mat, borderWidth: LINE, [BORDER[net]]: '0px' },
    lines,
    servingBar: {
      ...across,
      [isStacked ? 'height' : 'width']: '5px',
      [outer]: MAT_INSET,
    } as CSSProperties,
    servingGlowDirection: `to ${net}`,
    scoreBand: { [net]: scoreInset } as CSSProperties,
    zonesBand: {
      [outer]: hasLine ? '42%' : '36%',
      [net]: hasLine ? '30%' : '45%',
    } as CSSProperties,
  };
}

const SCORE_MIN_PX = 40;
const SCORE_MAX_PX = 128;
const NET_AXIS_FRACTION = 0.45;

/** Score size from the half's own box: half the band's height, and room for
 *  two monospace digits across it. Null until measured. */
export function scoreFontPx(
  width: number,
  height: number,
  isStacked: boolean
): number | null {
  if (!width || !height) return null;
  const bandWidth = isStacked ? width : width * NET_AXIS_FRACTION;
  const bandHeight = isStacked ? height * NET_AXIS_FRACTION : height;
  const size = Math.min(bandHeight * 0.5, bandWidth / 1.6);
  return Math.round(Math.min(SCORE_MAX_PX, Math.max(SCORE_MIN_PX, size)));
}
