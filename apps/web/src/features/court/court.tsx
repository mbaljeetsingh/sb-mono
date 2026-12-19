import {
  courtLayout,
  type CourtLayout,
  type CourtMode,
  type CourtNames,
  type CourtOrientation,
  type CourtSeat,
  courtStrokes,
  type CourtZone,
  type End,
  fitCourt,
  namePx,
  placements,
  plateClearance,
  serveArrow,
  spotRect,
  unionRect,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import { type ReactNode, useMemo } from 'react';
import { useElementSize } from '@/hooks/use-element-size';
import { courtPaint } from '@/lib/court-colors';
import type { SportId } from '@sb/sync';
import { cn } from '@/lib/utils';
import { CourtDrawing } from './court-drawing';
import { type ChipLabels, CourtNumerals, CourtPlates } from './court-marks';
import { BoxZones, HalfZones } from './court-zones';

// The Floor court: a top-down court drawn to scale, the score painted either
// side of the net, players on their service courts, and the whole court as
// the input surface. It fills its parent and centres the largest court that
// fits; scoring zones cover the parent's halves, so a tap beside the court
// still counts.

export type CourtProps = {
  sport: SportId;
  isDoubles: boolean;
  orientation: CourtOrientation;
  /** The team drawn at the near end: bottom in portrait, left in landscape.
   *  Swap it when ends change; the bands and zones follow. */
  nearSide: SideId;
  mode: CourtMode;
  /** The engine's seat (RacquetState fits as is); `openingSeat` in setup.
   *  null draws no players. */
  seat: CourtSeat | null;
  names: CourtNames;
  /** Score labels as displayed (`scoreLabel`); omitted in setup. */
  scores?: { a: string | number; b: string | number };
  /** Stored `sb:court-color` variant id for this sport. */
  colorId?: string;
  /** Defaults to on while scoring. */
  showServeArrow?: boolean;
  /** Pauses taps and dims the court, e.g. after a game-ending rally. */
  isPaused?: boolean;
  /** Net posts on the sidelines, not past them: a phone on its side. */
  isNetOnSidelines?: boolean;
  selectedZone?: CourtZone | null;
  chipLabels?: Partial<ChipLabels>;
  onZone?: (zone: CourtZone) => void;
  /** Setup: content drawn into a service court, over its button. */
  renderBox?: (zone: CourtZone) => ReactNode;
  /** Accessible name of a tap zone; defaults to "Rally to {team}" (halves)
   *  and "{team}, {court} court" (service courts). */
  zoneLabel?: (zone: CourtZone) => string;
  className?: string;
};

const SCORING_CHIPS: ChipLabels = {
  serving: 'Serving',
  receiving: 'Receiving',
};
const SETUP_CHIPS: ChipLabels = {
  serving: 'Serves first',
  receiving: 'Receives',
};
const other = (side: SideId): SideId => (side === 'A' ? 'B' : 'A');

export function Court({
  sport,
  isDoubles,
  orientation,
  nearSide,
  mode,
  seat,
  names,
  scores,
  colorId,
  showServeArrow = mode === 'scoring',
  isPaused = false,
  isNetOnSidelines = false,
  selectedZone,
  chipLabels,
  onZone,
  renderBox,
  zoneLabel,
  className,
}: CourtProps) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const layout = useMemo(
    () => courtLayout(sport, isDoubles, orientation, { isNetOnSidelines }),
    [sport, isDoubles, orientation, isNetOnSidelines]
  );
  const paint = courtPaint(sport, colorId);
  const fit = fitCourt(layout.view, { width, height });
  const sideAt: Record<End, SideId> = { near: nearSide, far: other(nearSide) };
  const people = seat
    ? placements(seat, names, isDoubles, layout.isSquash, nearSide)
    : [];
  const fontPx = fit ? namePx(courtMinPx(layout, fit.px)) : 0;
  const clearance = fit
    ? plateClearance(fontPx, fit.px)
    : { halfW: 0, halfH: 0 };
  const server = people.find((p) => p.role === 'server');
  const receiver = people.find((p) => p.role === 'receiver');
  const arrow =
    fit && showServeArrow && server && receiver
      ? serveArrow(
          spotRect(layout, server.spot),
          spotRect(layout, receiver.spot),
          unionRect(layout.numerals.near, layout.numerals.far),
          clearance
        )
      : null;
  const teamNames = { A: names.teamNames.a, B: names.teamNames.b };
  const zoneProps = {
    layout,
    nearSide,
    teamNames,
    isDisabled: isPaused,
    onZone,
    zoneLabel,
  };
  const isBoxSetup = mode === 'setup' && !layout.isSquash;
  const labels = {
    ...(mode === 'setup' ? SETUP_CHIPS : SCORING_CHIPS),
    ...chipLabels,
  };

  return (
    <div
      ref={ref}
      className={cn('relative size-full min-h-0 min-w-0', className)}
    >
      {fit && (
        <div
          className={cn(
            'absolute inset-0 m-auto transition-opacity duration-200',
            isPaused && 'opacity-45'
          )}
          style={{ width: fit.width, height: fit.height }}
        >
          <CourtDrawing
            layout={layout}
            paint={paint}
            px={fit.px}
            strokes={courtStrokes(courtMinPx(layout, fit.px))}
            sideAt={sideAt}
            placements={people}
            arrow={arrow}
          />
          {scores && (
            <CourtNumerals
              layout={layout}
              px={fit.px}
              paint={paint}
              courtMinPx={courtMinPx(layout, fit.px)}
              scores={{
                near: String(scores[nearSide === 'A' ? 'a' : 'b']),
                far: String(scores[nearSide === 'A' ? 'b' : 'a']),
              }}
            />
          )}
          <CourtPlates
            layout={layout}
            sport={sport}
            placements={people}
            paint={paint}
            fontPx={fontPx}
            clearance={clearance}
            chipLabels={labels}
          />
          {isBoxSetup && (
            <BoxZones
              {...zoneProps}
              selectedZone={selectedZone}
              renderBox={renderBox}
            />
          )}
        </div>
      )}
      {!isBoxSetup && <HalfZones {...zoneProps} />}
    </div>
  );
}

const courtMinPx = (layout: CourtLayout, px: number) =>
  Math.min(layout.court.w, layout.court.h) * px;
