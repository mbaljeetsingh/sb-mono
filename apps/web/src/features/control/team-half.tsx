import { PenaltyCards } from '@sb/themes-react';
import { useElementSize } from '@/hooks/use-element-size';
import type { SportId } from '@/lib/sports';
import { cn } from '@/lib/utils';
import type { HalfView } from './court-cells';
import { halfGeometry, type Orientation, scoreFontPx } from './court-geometry';
import { GamePips, PointChip, ServePill } from './team-badges';

// One team's half, drawn as the sport's real playing surface. The whole half
// is one tap target; the service courts are non-interactive zones on it.

export function TeamHalf({
  view,
  sport,
  orientation,
  surfaceClass,
  onTap,
}: {
  view: HalfView;
  sport: SportId;
  orientation: Orientation;
  surfaceClass: string;
  onTap: () => void;
}) {
  const geo = halfGeometry(sport, orientation);
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const fontPx = scoreFontPx(width, height, geo.isStacked);
  const isA = view.side === 'A';
  const teamColor = isA ? 'var(--color-team-a)' : 'var(--color-team-b)';
  const ring = view.isGlowing
    ? `inset 0 0 0 3px ${teamColor}`
    : view.isLastWinner && !view.isServing && !view.isMatchOver
      ? `inset 0 0 0 2px ${teamColor}`
      : undefined;

  return (
    <div
      ref={ref}
      className={cn(
        'relative flex flex-1 overflow-hidden bg-background transition-shadow duration-200',
        view.isGlowing && (isA ? 'animate-glow-a' : 'animate-glow-b')
      )}
      style={{ boxShadow: ring }}
    >
      <span
        className={cn(
          'pointer-events-none absolute rounded-[2px]',
          surfaceClass
        )}
        style={geo.mat}
      />
      {/* A full-area tap zone with custom geometry: the sanctioned raw button. */}
      <button
        type="button"
        disabled={view.isMatchOver}
        aria-label={`Score a point for ${view.name}`}
        className="absolute inset-0 z-0 transition-colors duration-150 active:bg-foreground/10 disabled:cursor-not-allowed disabled:opacity-65"
        onClick={onTap}
      />
      <span
        className="pointer-events-none absolute z-1 rounded-[2px] border-court-line"
        style={geo.boundary}
      />
      {view.isServing && (
        <>
          <span
            className="pointer-events-none absolute z-1 rounded-[2px] opacity-60 dark:mix-blend-screen"
            style={{
              ...geo.mat,
              background: `linear-gradient(${geo.servingGlowDirection}, var(--team-${isA ? 'a' : 'b'}-glow) 0%, transparent 38%)`,
            }}
          />
          <span
            className={cn(
              'pointer-events-none absolute z-2 rounded-full',
              isA ? 'bg-team-a' : 'bg-team-b'
            )}
            style={geo.servingBar}
          />
        </>
      )}
      {geo.lines.map(({ key, style }) => (
        <span
          key={key}
          className="pointer-events-none absolute z-1 bg-court-line"
          style={style}
        />
      ))}

      <div
        className={cn(
          'pointer-events-none relative z-10 flex flex-1',
          geo.isStacked
            ? orientation === 'bottom'
              ? 'flex-col-reverse'
              : 'flex-col'
            : orientation === 'right'
              ? 'flex-row-reverse'
              : 'flex-row'
        )}
      >
        <div
          className={cn(
            'flex shrink-0 justify-between gap-2 px-3 py-2',
            geo.isStacked ? 'items-start' : 'flex-col items-center'
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <PenaltyCards cards={view.cards} size="xs" />
            {view.chip && <PointChip side={view.side}>{view.chip}</PointChip>}
          </span>
          <GamePips
            side={view.side}
            won={view.gamesWon}
            total={view.totalSlots}
          />
        </div>

        <div
          className="absolute inset-0 flex items-center justify-center px-3"
          style={geo.scoreBand}
        >
          <span
            key={String(view.score)}
            className="score animate-in leading-none text-foreground tabular-nums duration-150 zoom-in-110"
            style={{ fontSize: fontPx ?? 'clamp(40px, 8.5vh, 80px)' }}
          >
            {view.score}
          </span>
          {view.setGames !== null && (
            <span
              className="score ml-2 self-center leading-none text-fg-muted tabular-nums"
              style={{
                fontSize: fontPx ? Math.round(fontPx * 0.42) : '0.42em',
              }}
            >
              {view.setGames}
            </span>
          )}
        </div>

        <div
          className={cn('absolute inset-0 flex', geo.zoneFlow)}
          style={geo.zonesBand}
        >
          {view.cells.map((cell) => (
            <div
              key={cell.court}
              className="relative flex flex-1 flex-col items-center justify-center px-2"
            >
              <span className="flex h-6 max-w-full items-center">
                {cell.label && (
                  <span className="truncate text-[15px] leading-tight font-semibold text-foreground">
                    {cell.label}
                  </span>
                )}
              </span>
              <span className="flex h-7 items-center">
                {cell.isServer && (
                  <ServePill side={view.side}>
                    Serves
                    {view.serverNumber && (
                      <span className="opacity-80">· {view.serverNumber}</span>
                    )}
                  </ServePill>
                )}
                {cell.isReceiver && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-foreground/30 px-2 py-0.5 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                    Receives
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
