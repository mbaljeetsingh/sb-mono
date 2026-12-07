import type { SideId } from '@sb/engine';
import { PenaltyCards } from '@sb/themes-react';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import type { HalfView } from './court-cells';
import { GamePips, PointChip, ServePill } from './team-badges';

// Squash has no net: both players share one court, and the server may use
// either box, so no region of the court can be one player's tap zone. Each
// player gets a tap panel, and a to-scale WSF court (6.4 × 9.75m, front wall
// on top) sits between them showing which box is in use.

const SHORT_LINE = '56.3%'; // 5.49 of 9.75m
const BOX_WIDTH = '25%'; // 1.6 of 6.4m
const BOX_DEPTH = '16.4%'; // 1.6 of 9.75m

const color = (side: SideId) =>
  side === 'A' ? 'var(--color-team-a)' : 'var(--color-team-b)';

export function SquashCourt({
  views,
  servingSide,
  serverCourt,
  surfaceClass,
  onTap,
}: {
  /** Top to bottom; follows the visual ends swap. */
  views: [HalfView, HalfView];
  servingSide: SideId;
  serverCourt: 'left' | 'right';
  surfaceClass: string;
  onTap: (side: SideId) => void;
}) {
  const [first, second] = views;
  return (
    <div className="relative flex flex-1 flex-col gap-px bg-border">
      <SquashPanel view={first} serverCourt={serverCourt} onTap={onTap} />
      <div
        className="pointer-events-none flex shrink-0 justify-center bg-background py-2"
        aria-hidden="true"
      >
        <div
          className={cn(
            'relative aspect-[640/975] h-[clamp(9rem,30vh,17rem)] overflow-hidden rounded-[3px] border border-court-line',
            surfaceClass
          )}
        >
          <span className="absolute inset-x-0 top-0 flex h-[7%] items-center justify-center bg-foreground/15 text-[8px] font-bold tracking-[0.2em] text-fg-muted uppercase">
            Front wall
          </span>
          <span className="absolute inset-x-0 top-[7%] h-[1.5px] bg-court-line" />
          <span
            className="absolute inset-x-0 h-[1.5px] bg-court-line"
            style={{ top: SHORT_LINE }}
          />
          <span
            className="absolute bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-court-line"
            style={{ top: SHORT_LINE }}
          />
          {(['left', 'right'] as const).map((court) => (
            <span
              key={court}
              className="absolute border-[1.5px] border-court-line transition-colors duration-200"
              style={boxStyle(
                court,
                first.isMatchOver || court !== serverCourt ? null : servingSide
              )}
            />
          ))}
        </div>
      </div>
      <SquashPanel view={second} serverCourt={serverCourt} onTap={onTap} />
    </div>
  );
}

function boxStyle(
  court: 'left' | 'right',
  litBy: SideId | null
): CSSProperties {
  return {
    top: SHORT_LINE,
    height: BOX_DEPTH,
    width: BOX_WIDTH,
    [court]: 0,
    ...(litBy && {
      borderColor: color(litBy),
      backgroundColor: `color-mix(in oklab, ${color(litBy)} 28%, transparent)`,
    }),
  };
}

function SquashPanel({
  view,
  serverCourt,
  onTap,
}: {
  view: HalfView;
  serverCourt: 'left' | 'right';
  onTap: (side: SideId) => void;
}) {
  const ring = view.isGlowing
    ? `inset 0 0 0 3px ${color(view.side)}`
    : view.isLastWinner && !view.isServing && !view.isMatchOver
      ? `inset 0 0 0 2px ${color(view.side)}`
      : undefined;
  return (
    // A full-area tap zone with its own geometry, like TeamHalf's.
    <button
      type="button"
      disabled={view.isMatchOver}
      aria-label={`Score a point for ${view.name}`}
      className="relative flex min-h-0 flex-1 flex-col justify-between bg-background px-4 py-3 text-left transition-[box-shadow,background-color] duration-150 active:bg-foreground/10 disabled:cursor-not-allowed disabled:opacity-65"
      style={{ boxShadow: ring }}
      onClick={() => onTap(view.side)}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <PenaltyCards cards={view.cards} size="xs" />
          {view.chip && <PointChip side={view.side}>{view.chip}</PointChip>}
        </span>
        <GamePips
          side={view.side}
          won={view.gamesWon}
          total={view.totalSlots}
        />
      </span>
      <span className="flex items-end justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-[15px] font-semibold text-foreground">
            {view.name}
          </span>
          <span className="flex h-6 items-center">
            {view.isServing && (
              <ServePill side={view.side}>Serves · {serverCourt} box</ServePill>
            )}
          </span>
        </span>
        <span
          key={String(view.score)}
          className="score animate-in text-[clamp(44px,9vh,88px)] leading-none text-foreground tabular-nums duration-150 zoom-in-110"
        >
          {view.score}
        </span>
      </span>
    </button>
  );
}
