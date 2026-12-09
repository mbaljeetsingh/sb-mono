import {
  arrowHead,
  type CourtLayout,
  type courtStrokes,
  type End,
  type Placement,
  type Segment,
  type ServeArrow,
  spotRect,
  insetRect,
  svgBox,
  svgPoints,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import type { SVGProps } from 'react';
import type { CourtPaint } from '@/lib/court-colors';

// The painted court, as one SVG in view-box units (centimetres). Stroke sizes
// arrive in pixels and are divided by the pixel scale here, so lines stay
// crisp at every court size instead of growing with it.

export type Strokes = ReturnType<typeof courtStrokes>;

const teamText = (side: SideId) =>
  side === 'A' ? 'var(--team-a-text)' : 'var(--team-b-text)';

function SegmentLine({
  seg,
  ...rest
}: { seg: Segment } & SVGProps<SVGLineElement>) {
  return (
    <line
      x1={seg.from.x}
      y1={seg.from.y}
      x2={seg.to.x}
      y2={seg.to.y}
      {...rest}
    />
  );
}

export function CourtDrawing({
  layout,
  paint,
  px,
  strokes,
  sideAt,
  placements,
  arrow,
}: {
  layout: CourtLayout;
  paint: CourtPaint;
  /** Pixels per view-box unit. */
  px: number;
  strokes: Strokes;
  sideAt: Record<End, SideId>;
  placements: Placement[];
  arrow: ServeArrow | null;
}) {
  const u = (pixels: number) => pixels / px;
  const { court, net, bands } = layout;
  const server = placements.find((p) => p.role === 'server');
  const receiver = placements.find((p) => p.role === 'receiver');
  const lit = server && spotRect(layout, server.spot);
  const outlined = receiver && insetRect(spotRect(layout, receiver.spot), u(6));
  return (
    <svg
      viewBox={`0 0 ${layout.view.w} ${layout.view.h}`}
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <rect {...svgBox(court)} fill={paint.mat} />
      {layout.tints.map((t) => (
        <rect
          key={`${t.x}-${t.y}`}
          {...svgBox(t)}
          fill={paint.line}
          fillOpacity={0.07}
        />
      ))}
      {lit && <rect {...svgBox(lit)} fill={paint.line} fillOpacity={0.11} />}
      {outlined && (
        <rect
          {...svgBox(outlined)}
          fill={paint.line}
          fillOpacity={0.05}
          stroke={paint.line}
          strokeOpacity={0.5}
          strokeWidth={u(1.5)}
          strokeDasharray={`${u(5)} ${u(4)}`}
        />
      )}
      <g
        stroke={paint.line}
        strokeWidth={u(strokes.line)}
        strokeLinecap="square"
      >
        {layout.lines.map((seg) => (
          <SegmentLine
            key={`${seg.from.x},${seg.from.y},${seg.to.x},${seg.to.y}`}
            seg={seg}
          />
        ))}
      </g>
      <rect
        {...svgBox(court)}
        fill="none"
        stroke={paint.edge}
        strokeWidth={u(strokes.line)}
      />
      {bands &&
        (['near', 'far'] as const).map((end) => (
          <rect
            key={end}
            {...svgBox(bands[end])}
            rx={Math.min(bands[end].w, bands[end].h) / 2}
            fill={teamText(sideAt[end])}
          />
        ))}
      {arrow && (
        <g fill={paint.line} stroke={paint.line} opacity={0.88}>
          {arrow.segments.map((seg) => (
            <SegmentLine
              key={`${seg.from.x},${seg.from.y}`}
              seg={seg}
              strokeWidth={u(strokes.arrow)}
              strokeLinecap="round"
              strokeDasharray={`${u(0.01)} ${u(strokes.arrow * 2.8)}`}
            />
          ))}
          <polygon
            points={svgPoints(
              arrowHead(arrow.tip, arrow.direction, u(strokes.arrow * 5.5))
            )}
            stroke="none"
          />
        </g>
      )}
      {net && (
        <g>
          <SegmentLine
            seg={net.line}
            stroke="var(--court-net-underlay)"
            strokeWidth={u(strokes.net * 1.7)}
          />
          <SegmentLine
            seg={net.line}
            stroke={paint.line}
            strokeWidth={u(strokes.net)}
            strokeDasharray={`${u(strokes.net * 0.7)} ${u(strokes.net * 0.43)}`}
          />
          {[net.line.from, net.line.to].map((p) => (
            <circle
              key={`${p.x},${p.y}`}
              cx={p.x}
              cy={p.y}
              r={u(strokes.net * 1.15)}
              fill="var(--court-net-post)"
            />
          ))}
        </g>
      )}
    </svg>
  );
}
