// The run of play: one mark per rally, team A above the line and team B
// below, the newest at full strength, and a dotted mark where the interval
// fell. Drawn in its own units; the parent sets the rendered size.

import type { CSSProperties } from 'react';
import type { RunOfPlay } from '../../run-of-play';
import { teamInk } from './chair-palette';

export type RallyStripProps = {
  run: RunOfPlay;
  /** View box size, in the parent's design units. */
  width: number;
  height: number;
  /** Widest a mark's slot gets when there are few rallies. */
  maxStride: number;
  style?: CSSProperties;
  /** Fill the parent's width: the view box stretches across, lines keep
   *  their stroke. */
  isStretched?: boolean;
};

export function RallyStrip({
  run,
  width,
  height,
  maxStride,
  style,
  isStretched = false,
}: RallyStripProps) {
  const { marks, intervalAfter } = run;
  const stride = Math.min(maxStride, width / Math.max(1, marks.length));
  const base = height / 2;
  const markH = height * 0.4;
  const gap = Math.min(2, stride * 0.2);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={style}
      preserveAspectRatio={isStretched ? 'none' : undefined}
      className="block overflow-visible"
      role="img"
      aria-label={`Run of play: ${marks.length} rallies`}
    >
      <line
        x1={0}
        y1={base}
        x2={width}
        y2={base}
        stroke="rgba(232, 235, 245, 0.25)"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
      {marks.map((side, i) => (
        <rect
          // Marks only ever append or clear, so the index is their identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          key={i}
          x={i * stride}
          y={
            side === 'a' ? base - markH - height * 0.033 : base + height * 0.033
          }
          width={stride - gap}
          height={markH}
          rx={Math.min(1.5, stride / 6)}
          fill={teamInk(side)}
          opacity={i === marks.length - 1 ? 1 : 0.85}
        />
      ))}
      {intervalAfter !== null && (
        <line
          x1={intervalAfter * stride - gap / 2}
          y1={0}
          x2={intervalAfter * stride - gap / 2}
          y2={height}
          stroke="rgba(232, 235, 245, 0.5)"
          strokeWidth={1}
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
