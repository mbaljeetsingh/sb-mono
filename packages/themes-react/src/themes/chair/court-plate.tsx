// A player standing on the TV court: an upright name card on a stem, with
// its shadow on the floor. Placed by its foot, in stage units.

import { SportIcon } from '../../components/sport-icon';
import type { SideKey } from '../../types';
import { CHAIR, teamInk, u } from './chair-palette';

/** How much larger than the court's own perspective a plate is drawn, so a
 *  name reads from the sofa. */
export const PLATE_BOOST = 1.45;

export function CourtPlate({
  name,
  side,
  isServer,
  sport,
  at,
}: {
  name: string;
  side: SideKey;
  isServer: boolean;
  sport: string;
  at: { x: number; y: number; scale: number };
}) {
  return (
    <div
      className="absolute flex flex-col items-center"
      style={{
        left: u(at.x),
        top: u(at.y),
        transform: `translate(-50%, -100%) scale(${at.scale * PLATE_BOOST})`,
        transformOrigin: '50% 100%',
        fontSize: u(22),
      }}
    >
      <div
        className="flex max-w-[10em] items-center gap-[0.3em] font-bold leading-[1.2] whitespace-nowrap"
        style={{
          background: CHAIR.card,
          color: CHAIR.cardInk,
          borderRadius: u(8),
          borderTop: `${u(4)} solid ${teamInk(side)}`,
          padding: `${u(7)} ${u(14)} ${u(6)}`,
          boxShadow: `0 ${u(6)} ${u(14)} rgba(0,0,0,0.35)`,
        }}
      >
        {isServer && (
          <SportIcon sport={sport} className="shrink-0 text-[0.9em]" />
        )}
        <span className="truncate">{name}</span>
      </div>
      <div
        style={{
          width: u(2),
          height: u(14),
          background: 'rgba(241,238,230,0.55)',
        }}
      />
      <div
        className="rounded-[50%]"
        style={{
          width: u(34),
          height: u(10),
          marginTop: u(-5),
          background: 'rgba(0,0,0,0.35)',
        }}
      />
    </div>
  );
}
