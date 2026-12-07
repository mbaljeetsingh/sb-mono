import type { SideId } from '@sb/engine';
import type { ReactNode } from 'react';
import { courtAspectClass, type SportId } from '@/lib/sports';
import { cn } from '@/lib/utils';
import type { HalfView } from './court-cells';
import type { Orientation } from './court-geometry';
import { SquashCourt } from './squash-court';
import { TeamHalf } from './team-half';
import type { ControlLayout } from './use-control-prefs';

export const orientationOf = (
  layout: ControlLayout,
  order: [SideId, SideId],
  side: SideId
): Orientation => {
  const isFirst = order[0] === side;
  if (layout === 'sideBySide') return isFirst ? 'left' : 'right';
  return isFirst ? 'top' : 'bottom';
};

// The court: two halves split by a net (the frame's foreground showing through
// the gap), or squash's shared court. Stacked courts keep the sport's real
// proportions from sm up; side-by-side fills the card for the umpire's chair.
export function CourtFrame({
  sport,
  layout,
  order,
  views,
  surfaceClass,
  servingSide,
  serverCourt,
  onTap,
  overlay,
}: {
  sport: SportId;
  layout: ControlLayout;
  order: [SideId, SideId];
  views: Record<SideId, HalfView>;
  surfaceClass: string;
  servingSide: SideId;
  serverCourt: 'left' | 'right';
  onTap: (side: SideId) => void;
  overlay: ReactNode;
}) {
  const isSquash = sport === 'squash';
  const isSideBySide = layout === 'sideBySide';
  return (
    <div className="m-2 flex min-h-0 flex-1 justify-center">
      <div
        className={cn(
          'relative flex h-full w-full gap-1 overflow-hidden rounded-lg bg-foreground/50',
          isSquash
            ? 'flex-col sm:max-w-md'
            : isSideBySide
              ? 'flex-row'
              : [
                  'flex-col sm:w-auto sm:max-w-full sm:min-w-[20rem]',
                  courtAspectClass[sport],
                ]
        )}
      >
        {isSquash ? (
          <SquashCourt
            views={[views[order[0]], views[order[1]]]}
            servingSide={servingSide}
            serverCourt={serverCourt}
            surfaceClass={surfaceClass}
            onTap={onTap}
          />
        ) : (
          order.map((side) => (
            <TeamHalf
              key={side}
              view={views[side]}
              sport={sport}
              orientation={orientationOf(layout, order, side)}
              surfaceClass={surfaceClass}
              onTap={() => onTap(side)}
            />
          ))
        )}
        {overlay}
      </div>
    </div>
  );
}
