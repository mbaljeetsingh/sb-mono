// The court under Chair's TV score: drawn to scale from @sb/court, tilted
// back as if seen from the umpire's chair, with the players standing on it as
// upright plates and a dashed shuttle arc from server to receiver.

import {
  type CourtNames,
  courtLayout,
  isCourtSport,
  placements,
  spotRect,
} from '@sb/court';
import type { RacquetState } from '@sb/engine';
import { partnersOf } from '../../theme-state';
import type { Players, SideKey } from '../../types';
import { CHAIR, u } from './chair-palette';
import { CourtFloor, type FloorRing } from './court-floor';
import { CourtPlate, PLATE_BOOST } from './court-plate';
import { project, type Tilt } from './court-projection';

const TILT: Tilt = { angle: 48, perspective: 1600 };

export type StageBox = { x: number; y: number; w: number; h: number };

const keyOf = (side: 'A' | 'B'): SideKey => (side === 'A' ? 'a' : 'b');

/** Player names by engine slot, from `players` or a joined team name. */
function courtNames(
  teamNames: { a: string; b: string },
  players: Players | undefined
): CourtNames {
  const [a1 = '', a2 = ''] = partnersOf('a', teamNames, players);
  const [b1 = '', b2 = ''] = partnersOf('b', teamNames, players);
  return {
    teamNames: {
      a: a1 && !a2 ? a1 : teamNames.a,
      b: b1 && !b2 ? b1 : teamNames.b,
    },
    playerNames: { a1, a2, b1, b2 },
  };
}

export function TiltedCourt({
  sport,
  state,
  teamNames,
  players,
  nearSide,
  area,
}: {
  sport: string;
  state: RacquetState;
  teamNames: { a: string; b: string };
  players?: Players;
  nearSide: SideKey;
  /** Where the court may sit, in stage units. */
  area: StageBox;
}) {
  if (!isCourtSport(sport)) return null;
  const isDoubles = state.doubles;
  const layout = courtLayout(sport, isDoubles, 'landscape');
  const px = Math.min(area.w / layout.view.w, area.h / layout.view.h);
  const w = layout.view.w * px;
  const h = layout.view.h * px;
  const box = {
    x: area.x + (area.w - w) / 2,
    y: area.y + (area.h - h) / 2,
    w,
    h,
  };

  const isLive = !state.matchOver && !state.betweenGames;
  const people = placements(
    state,
    courtNames(teamNames, players),
    isDoubles,
    layout.isSquash,
    nearSide === 'a' ? 'A' : 'B'
  ).map((p) => {
    const r = spotRect(layout, p.spot);
    const at = project(
      { x: (r.x + r.w / 2) * px, y: (r.y + r.h / 2) * px },
      box,
      TILT
    );
    return { ...p, side: keyOf(p.side), at };
  });
  const rings: FloorRing[] = isLive
    ? people.flatMap((p) =>
        p.role ? [{ spot: p.spot, side: p.side, role: p.role }] : []
      )
    : [];
  const server = people.find((p) => p.role === 'server');
  const receiver = people.find((p) => p.role === 'receiver');
  const lift = (p: typeof server, by: number) =>
    p && { x: p.at.x, y: p.at.y - by * p.at.scale * PLATE_BOOST };
  const from = lift(server, 40);
  const to = lift(receiver, 34);
  const bend = from && to ? Math.max(24, Math.abs(to.x - from.x) * 0.07) : 0;

  return (
    <>
      <div
        className="absolute"
        style={{
          left: u(box.x),
          top: u(box.y),
          width: u(w),
          height: u(h),
          transform: `perspective(${u(TILT.perspective)}) rotateX(${TILT.angle}deg)`,
          transformOrigin: '50% 50%',
        }}
      >
        <CourtFloor layout={layout} px={px} rings={rings} />
      </div>
      {isLive && from && to && (
        <svg
          viewBox="0 0 1280 720"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden="true"
        >
          <path
            d={`M${from.x} ${from.y} Q ${(from.x + to.x) / 2} ${Math.min(from.y, to.y) - bend} ${to.x} ${to.y}`}
            fill="none"
            stroke={CHAIR.card}
            strokeWidth={2}
            strokeDasharray="5 5"
            opacity={0.8}
          />
          <circle cx={to.x} cy={to.y} r={3.5} fill={CHAIR.card} />
        </svg>
      )}
      {[...people]
        .sort((a, b) => a.at.y - b.at.y)
        .map((p) => (
          <CourtPlate
            key={`${p.side}-${p.spot.court}-${p.name}`}
            name={p.name}
            side={p.side}
            isServer={isLive && p.role === 'server'}
            sport={sport}
            at={p.at}
          />
        ))}
    </>
  );
}
