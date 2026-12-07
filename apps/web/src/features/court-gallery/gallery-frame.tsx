import type { SideId } from '@sb/engine';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Court } from '@/features/court/court';
import { type CourtNames, openingSeat } from '@/features/court/court-seat';
import type { CourtMode, CourtZone } from '@/features/court/court-types';
import { GamePointPill } from '@/features/court/game-point-pill';
import type { LayoutMode } from '@/lib/layout-mode';
import type { SportId } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { courtSample, type Moment } from './court-samples';

// One screen-sized frame: the page chrome reduced to a header and the court,
// padded the way each layout leaves room for its rails and bars. The screen
// agents own the real chrome; this shows the base inside it.

export type FrameScene = {
  sport: SportId;
  isDoubles: boolean;
  mode: CourtMode;
  moment: Moment;
  isSwapped: boolean;
};

const COURT_AREA: Record<LayoutMode, string> = {
  // Rails beside the court and Undo / Match under it.
  'compact-portrait': 'px-12 pt-2 pb-20',
  // Rails either side, clear of a 62 px island inset on both.
  'compact-landscape': 'px-[max(5rem,env(safe-area-inset-left))] pt-1 pb-16',
  regular: 'px-14 pt-4 pb-48',
  // The console: court and sheet left, a 360 px stream column right.
  desktop: 'pl-16 pr-[26rem] pt-6 pb-56',
};

export function GalleryFrame({
  scene,
  layoutMode,
  orientation,
  scheme,
  size,
}: {
  scene: FrameScene;
  layoutMode: LayoutMode;
  orientation: 'portrait' | 'landscape';
  scheme: 'dark' | 'light';
  /** Fixed frame size; omitted fills the viewport. */
  size?: { width: number; height: number };
}) {
  const [tapped, setTapped] = useState<CourtZone | null>(null);
  const { sport, isDoubles, mode, moment, isSwapped } = scene;
  const sample = courtSample(sport, isDoubles, moment);
  const isSetup = mode === 'setup';
  const nearSide: SideId = isSwapped ? 'B' : 'A';
  const pointSide = gamePointSide(sample.state.gamePoint);
  return (
    <div
      className={cn(
        scheme,
        'relative flex flex-col overflow-hidden bg-background text-foreground',
        size ? 'shrink-0 rounded-xl ring-1 ring-border' : 'fixed inset-0'
      )}
      style={size}
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-safe-or-4 pt-safe">
        <span className="font-semibold">
          {isSetup ? 'New match' : 'Game 2'}
        </span>
        {!isSetup && pointSide && (
          <GamePointPill side={pointSide}>
            Game point, {sample.names.teamNames[pointSide === 'A' ? 'a' : 'b']}
          </GamePointPill>
        )}
      </header>
      <div className={cn('min-h-0 flex-1', COURT_AREA[layoutMode])}>
        <Court
          sport={sport}
          isDoubles={isDoubles}
          orientation={orientation}
          nearSide={nearSide}
          mode={mode}
          seat={isSetup ? openingSeat('A') : sample.state}
          names={isSetup ? setupNames(isDoubles) : sample.names}
          scores={isSetup ? undefined : sample.scores}
          selectedZone={isSetup ? tapped : null}
          onZone={setTapped}
          renderBox={(zone) => <EmptyBox zone={zone} isDoubles={isDoubles} />}
        />
      </div>
      <p className="absolute inset-x-0 bottom-0 truncate px-4 pb-safe-or-3 text-sm text-muted-foreground">
        {layoutMode}, {orientation}
        {tapped && `. Tapped: ${zoneLabel(tapped, sample.names.teamNames)}`}
      </p>
    </div>
  );
}

/** Setup with one court still empty: Dev's partner is yet to be named. */
const setupNames = (isDoubles: boolean): CourtNames => ({
  teamNames: isDoubles
    ? { a: 'Arjun / Ravi', b: 'Dev' }
    : { a: 'Arjun', b: 'Dev' },
  playerNames: { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: '' },
});

/** Setup's prompt in an empty service court, drawn through `renderBox`. */
function EmptyBox({
  zone,
  isDoubles,
}: {
  zone: CourtZone;
  isDoubles: boolean;
}) {
  const isEmpty =
    isDoubles &&
    zone.kind === 'box' &&
    zone.side === 'B' &&
    zone.court === 'left';
  if (!isEmpty) return null;
  return (
    <span className="pointer-events-none absolute inset-[6%] flex flex-col items-center justify-center gap-1 rounded-md border-[1.5px] border-dashed border-white/50 text-sm font-semibold text-white">
      <Plus className="size-5" aria-hidden="true" />
      Add
    </span>
  );
}

function gamePointSide(gamePoint: { a: boolean; b: boolean }): SideId | null {
  if (gamePoint.a) return 'A';
  if (gamePoint.b) return 'B';
  return null;
}

function zoneLabel(zone: CourtZone, teams: { a: string; b: string }) {
  const team = zone.side === 'A' ? teams.a : teams.b;
  return zone.kind === 'half'
    ? `rally to ${team}`
    : `${team}, ${zone.court} court`;
}
