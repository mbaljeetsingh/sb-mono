import {
  arrowHead,
  type CourtLayout,
  type courtStrokes,
  type End,
  type Placement,
  type Point,
  type Rect,
  type ServeArrow,
  spotRect,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import Svg, {
  Circle,
  G,
  Line,
  Polygon,
  Rect as SvgRect,
} from 'react-native-svg';

import type { CourtPaint } from './court-paint';

// The painted court as one SVG in view-box units (centimetres), the same
// drawing as the web's court-drawing.tsx. Stroke sizes arrive in pixels and
// are divided by the pixel scale, so lines stay crisp at every court size.

type Strokes = ReturnType<typeof courtStrokes>;

const pts = (points: Point[]) => points.map((p) => `${p.x},${p.y}`).join(' ');
const box = (r: Rect) => ({ x: r.x, y: r.y, width: r.w, height: r.h });
const inset = (r: Rect, by: number): Rect => ({
  x: r.x + by,
  y: r.y + by,
  w: Math.max(0, r.w - 2 * by),
  h: Math.max(0, r.h - 2 * by),
});

export function CourtDrawing({
  layout,
  paint,
  px,
  width,
  height,
  strokes,
  sideAt,
  teamColor,
  placements,
  arrow,
}: {
  layout: CourtLayout;
  paint: CourtPaint;
  /** Pixels per view-box unit. */
  px: number;
  width: number;
  height: number;
  strokes: Strokes;
  sideAt: Record<End, SideId>;
  teamColor: Record<SideId, string>;
  placements: Placement[];
  arrow: ServeArrow | null;
}) {
  const u = (pixels: number) => pixels / px;
  const { court, net, bands } = layout;
  const server = placements.find((p) => p.role === 'server');
  const receiver = placements.find((p) => p.role === 'receiver');
  const lit = server && spotRect(layout, server.spot);
  const outlined = receiver && inset(spotRect(layout, receiver.spot), u(6));
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${layout.view.w} ${layout.view.h}`}
      style={{ position: 'absolute', left: 0, top: 0 }}
      accessible={false}
    >
      <SvgRect {...box(court)} fill={paint.mat} />
      {layout.tints.map((t) => (
        <SvgRect
          key={`${t.x}-${t.y}`}
          {...box(t)}
          fill={paint.line}
          fillOpacity={0.07}
        />
      ))}
      {lit && <SvgRect {...box(lit)} fill={paint.line} fillOpacity={0.11} />}
      {outlined && (
        <SvgRect
          {...box(outlined)}
          fill={paint.line}
          fillOpacity={0.05}
          stroke={paint.line}
          strokeOpacity={0.5}
          strokeWidth={u(1.5)}
          strokeDasharray={[u(5), u(4)]}
        />
      )}
      <G
        stroke={paint.line}
        strokeWidth={u(strokes.line)}
        strokeLinecap="square"
      >
        {layout.lines.map((seg) => (
          <Line
            key={`${seg.from.x},${seg.from.y},${seg.to.x},${seg.to.y}`}
            x1={seg.from.x}
            y1={seg.from.y}
            x2={seg.to.x}
            y2={seg.to.y}
          />
        ))}
      </G>
      <SvgRect
        {...box(court)}
        fill="none"
        stroke={paint.edge}
        strokeWidth={u(strokes.line)}
      />
      {bands &&
        (['near', 'far'] as const).map((end) => (
          <SvgRect
            key={end}
            {...box(bands[end])}
            rx={Math.min(bands[end].w, bands[end].h) / 2}
            fill={teamColor[sideAt[end]]}
          />
        ))}
      {arrow && (
        <G opacity={0.88}>
          {arrow.segments.map((seg) => (
            <Line
              key={`${seg.from.x},${seg.from.y}`}
              x1={seg.from.x}
              y1={seg.from.y}
              x2={seg.to.x}
              y2={seg.to.y}
              stroke={paint.line}
              strokeWidth={u(strokes.arrow)}
              strokeLinecap="round"
              strokeDasharray={[u(0.01), u(strokes.arrow * 2.8)]}
            />
          ))}
          <Polygon
            points={pts(
              arrowHead(arrow.tip, arrow.direction, u(strokes.arrow * 5.5))
            )}
            fill={paint.line}
          />
        </G>
      )}
      {net && (
        <G>
          <Line
            x1={net.line.from.x}
            y1={net.line.from.y}
            x2={net.line.to.x}
            y2={net.line.to.y}
            stroke={paint.netUnderlay}
            strokeWidth={u(strokes.net * 1.7)}
          />
          <Line
            x1={net.line.from.x}
            y1={net.line.from.y}
            x2={net.line.to.x}
            y2={net.line.to.y}
            stroke={paint.line}
            strokeWidth={u(strokes.net)}
            strokeDasharray={[u(strokes.net * 0.7), u(strokes.net * 0.43)]}
          />
          {[net.line.from, net.line.to].map((p) => (
            <Circle
              key={`${p.x},${p.y}`}
              cx={p.x}
              cy={p.y}
              r={u(strokes.net * 1.15)}
              fill={paint.netPost}
            />
          ))}
        </G>
      )}
    </Svg>
  );
}
