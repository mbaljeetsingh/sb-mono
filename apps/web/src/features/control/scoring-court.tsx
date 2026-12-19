import { courtLayout, fitCourt } from '@sb/court';
import { type SideId, halfOrder } from '@sb/engine';
import type { ReactNode } from 'react';
import { Court, type CourtProps } from '@/features/court/court';
import { useElementSize } from '@/hooks/use-element-size';
import { cn } from '@/lib/utils';
import { type RailInfo, TeamRail } from './team-rail';

// The court as the scoring surface: <Court> fills the box and its two halves
// take the taps, the team rails hug the drawing's sides (unless the layout
// shows their read-outs elsewhere), and the scorer-lock overlay sits over it
// all.

export type ScoringCourtModel = Omit<
  CourtProps,
  'orientation' | 'mode' | 'className'
> & { sport: CourtProps['sport'] };

const RAIL = 40; // px wide
// Room kept each side of the court for its rails. A portrait court is
// width-bound on a phone, so its rails tuck into the net-post margin.
const PAD = { portrait: 36, landscape: 48 } as const;

export function ScoringCourt({
  court,
  orientation,
  rails,
  showPointInRail = false,
  hasKeycaps = false,
  hasRails = true,
  isNetOnSidelines = false,
  overlay,
  className,
}: {
  court: ScoringCourtModel;
  orientation: 'portrait' | 'landscape';
  rails: Record<SideId, RailInfo>;
  showPointInRail?: boolean;
  /** Desktop: F and J on the rails of the two halves they score. */
  hasKeycaps?: boolean;
  /** Off where the layout carries the rails' read-outs itself (a phone on
   *  its side): the court takes their room. */
  hasRails?: boolean;
  /** Net posts on the sidelines, so the drawing spends no height on them. */
  isNetOnSidelines?: boolean;
  overlay?: ReactNode;
  className?: string;
}) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const layout = courtLayout(court.sport, court.isDoubles, orientation, {
    isNetOnSidelines,
  });
  const pad = hasRails ? PAD[orientation] : 0;
  const fit = fitCourt(layout.view, { width: width - 2 * pad, height });
  // The halves split across the net, except squash's, which split its one
  // court left and right: top/bottom halves put both rails on the left.
  const isStacked = (orientation === 'portrait') !== layout.isSquash;
  const [first, second] = halfOrder(
    orientation,
    layout.isSquash,
    court.nearSide
  );
  // Rails hug the court's lines, not the drawing's edge, where the drawing
  // has net posts beside them.
  const inset =
    fit && orientation === 'portrait' && !layout.isSquash
      ? layout.margin.across * fit.px - 4
      : 0;
  const w = (fit?.width ?? 0) - 2 * inset;
  const h = fit?.height ?? 0;
  const railBox = (slot: 'first' | 'second') => {
    const left = `calc(50% - ${w / 2 + RAIL}px)`;
    if (isStacked) {
      return {
        left,
        width: RAIL,
        top: slot === 'first' ? `calc(50% - ${h / 2}px)` : '50%',
        height: h / 2,
      };
    }
    return {
      left: slot === 'first' ? left : `calc(50% + ${w / 2}px)`,
      width: RAIL,
      top: `calc(50% - ${h / 2}px)`,
      height: h,
    };
  };
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div ref={ref} className="relative min-h-0 flex-1">
        <Court
          {...court}
          orientation={orientation}
          mode="scoring"
          isNetOnSidelines={isNetOnSidelines}
          className={
            !hasRails
              ? undefined
              : orientation === 'portrait'
                ? 'px-9'
                : 'px-12'
          }
        />
        {fit &&
          hasRails &&
          ([first, second] as const).map((side, i) => (
            <TeamRail
              key={side}
              rail={rails[side]}
              showPoint={showPointInRail}
              keycap={hasKeycaps ? (i === 0 ? 'F' : 'J') : undefined}
              className="absolute"
              style={railBox(i === 0 ? 'first' : 'second')}
            />
          ))}
        {overlay}
      </div>
    </div>
  );
}
