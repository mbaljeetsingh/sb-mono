// Score Bug — the stacked two-row corner bug every live sports feed uses.
// Deliberately small: 300px at 1080p, which is roughly what ESPN, Sky and Star
// Sports actually occupy. A corner bug earns its place by staying out of the
// way, so the design rule here is subtractive — no event line, no venue, no
// status wording, no player names.
//
// What survives the cut is exactly what a viewer joining mid-rally needs:
// which two sides, how the games have gone, and the live points. Codes instead
// of names is what buys the small footprint (see team-code.tsx) — truncating
// "Christinna Pedersen" to fit is what makes a small board look homemade.
//
// Top-left by default: score bugs live opposite the broadcaster's own logo
// corner, and it keeps the lower third free for the overlay themes.

import { GameCells } from '../components/game-cells';
import { PenaltyCards } from '../components/penalty-cards';
import { ServeMarker } from '../components/serve-marker';
import { cx } from '../cx';
import { SIDES, teamColor } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

export function ScoreBug(props: ThemeProps) {
  const { state } = props;
  const t = useThemeState(props);
  const { status } = t;

  return (
    <div className="absolute top-10 left-10 w-[300px] overflow-hidden rounded-[6px] bg-[#0a0d12] font-sans text-white shadow-[0_10px_30px_-8px_rgba(0,0,0,0.8)] ring-1 ring-white/[0.08]">
      {SIDES.map((side) => {
        const s = t.sides[side];
        return (
          <div
            key={side}
            className="grid items-center gap-x-2.5 border-t border-white/[0.06] pr-2.5 first:border-t-0"
            style={{
              gridTemplateColumns: `4px 44px minmax(0,1fr) ${t.withStanding ? 'auto ' : ''}34px`,
              background: s.isServing
                ? `linear-gradient(90deg, color-mix(in srgb, ${s.color} 22%, transparent), transparent 70%)`
                : undefined,
            }}
          >
            {/* Rail carries side identity, so nothing else has to */}
            <span
              className="h-full self-stretch"
              style={{ background: s.color }}
            />

            {/* The code is rendered bare rather than via <TeamCode> because a
                bug needs tighter metrics: no plate fill (the rail already colors
                the row) and a fixed 44px column so both codes align to the
                pixel. */}
            <span
              className={cx(
                'py-[9px] text-[15px] font-bold tracking-[0.04em] uppercase',
                s.isServing ? 'text-white' : 'text-white/75'
              )}
            >
              {s.code}
            </span>

            {/* Serve dot + history cells share the flexible middle. The dot sits
                left of the cells so it never moves as games accumulate. */}
            <span className="flex min-w-0 items-center gap-1.5">
              {s.isServing ? (
                <ServeMarker color={s.color} size="sm" />
              ) : (
                <span
                  className="inline-block size-[8px] shrink-0"
                  aria-hidden="true"
                />
              )}
              {/* Only completed games get cells here — the live number is right
                  beside them. `includeCurrent` is the whole mechanism; there is
                  deliberately no extra "do we have history yet" guard. One was
                  tried and was wrong: it assumed the last entry is always
                  in-progress, but between games the engine leaves the finished
                  game as the last entry until the next game's first point
                  lands, so the completed game's cell vanished for the whole
                  rest interval and then popped in. GameCells collapses to zero
                  width on its own when there is nothing to show. */}
              <GameCells
                state={state}
                side={side}
                color={s.color}
                size="sm"
                includeCurrent={t.showsPointTier}
              />
              <PenaltyCards cards={s.cards} size="xs" className="shrink-0" />
            </span>

            {t.withStanding && (
              <span
                className={cx(
                  'score text-[16px] leading-none tabular-nums',
                  s.gamesWon > 0 ? 'text-white/90' : 'text-white/35'
                )}
              >
                {s.gamesWon}
              </span>
            )}

            {/* Live points, hard right, fixed 34px so 9 → 10 doesn't shift the row */}
            <span
              className={cx(
                'score text-right text-[24px] leading-none tabular-nums',
                s.isMatchWinner ? 'text-white' : 'text-white/95'
              )}
            >
              {s.score}
            </span>
          </div>
        );
      })}

      {/* One-line footer, and only when there is something to say. FINAL wins,
          then GP/MP/pause. There is no room for a second line. */}
      {(state.matchOver || status) && (
        <div
          className="px-2.5 py-[4px] text-center text-[10px] font-bold tracking-[0.2em] text-white uppercase"
          style={{
            background: state.matchOver
              ? 'rgba(255,255,255,0.1)'
              : status?.tone === 'accent' && status.side
                ? teamColor(status.side)
                : status?.tone === 'warn'
                  ? 'rgba(180,83,9,0.95)'
                  : 'rgba(255,255,255,0.08)',
          }}
        >
          {state.matchOver ? 'FINAL' : status?.label}
        </div>
      )}
    </div>
  );
}
