// The flat court for Chair's TV board, in the court's own units
// (centimetres, from @sb/court), with the server's ring and the receiver's
// dashed ring painted on the floor. The parent tilts it.

import { type CourtLayout, type Rect, spotRect, type Spot } from '@sb/court';
import type { SideKey } from '../../types';
import { CHAIR, teamInk } from './chair-palette';

export type FloorRing = {
  spot: Spot;
  side: SideKey;
  role: 'server' | 'receiver';
};

const box = (r: Rect) => ({ x: r.x, y: r.y, width: r.w, height: r.h });
const centre = (r: Rect) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 });

export function CourtFloor({
  layout,
  px,
  rings,
}: {
  layout: CourtLayout;
  /** Stage pixels per court unit, so strokes keep a stage-pixel width. */
  px: number;
  rings: FloorRing[];
}) {
  const s = (stagePx: number) => stagePx / px;
  const { court, net } = layout;
  const apron = s(14);
  return (
    <svg
      viewBox={`0 0 ${layout.view.w} ${layout.view.h}`}
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <rect
        x={court.x - apron}
        y={court.y - apron}
        width={court.w + apron * 2}
        height={court.h + apron * 2}
        rx={s(4)}
        fill="rgba(255, 255, 255, 0.035)"
      />
      <rect {...box(court)} fill={CHAIR.mat} />
      {layout.tints.map((t) => (
        <rect
          key={`${t.x}-${t.y}`}
          {...box(t)}
          fill={CHAIR.line}
          fillOpacity={0.07}
        />
      ))}
      <g stroke={CHAIR.line} strokeWidth={s(3)} strokeLinecap="square">
        {layout.lines.map(({ from, to }) => (
          <line
            key={`${from.x},${from.y},${to.x},${to.y}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
          />
        ))}
      </g>
      {rings.map(({ spot, side, role }) => {
        const rect = spotRect(layout, spot);
        const r = Math.min(rect.w, rect.h) * 0.26;
        return (
          <circle
            key={role}
            {...centre(rect)}
            r={r}
            fill="none"
            stroke={role === 'server' ? teamInk(side) : CHAIR.line}
            strokeWidth={s(role === 'server' ? 2.6 : 2.2)}
            strokeDasharray={
              role === 'receiver' ? `${s(7)} ${s(5)}` : undefined
            }
          />
        );
      })}
      {net && (
        <g fill={CHAIR.line}>
          <line
            x1={net.line.from.x}
            y1={net.line.from.y}
            x2={net.line.to.x}
            y2={net.line.to.y}
            stroke={CHAIR.line}
            strokeWidth={s(6.5)}
            strokeDasharray={`${s(2.6)} ${s(1.6)}`}
          />
          {[net.line.from, net.line.to].map((p) => (
            <circle key={`${p.x},${p.y}`} cx={p.x} cy={p.y} r={s(7)} />
          ))}
        </g>
      )}
    </svg>
  );
}
