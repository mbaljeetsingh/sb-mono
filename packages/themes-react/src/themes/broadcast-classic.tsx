// Broadcast Classic — default overlay. Modern dark-glass lower-third.
// Brand-neutral by design; tournament-branded variants ship as paid packs.
//
// Surfaces: name (with active-server emphasis in doubles), boxed per-game
// cells, games-won standing in BO5+, current game in big numerals, serve
// marker, penalty card glyphs, and a context status pill (GP / MP / timeout /
// interval / suspension).

import { GameCells } from '../components/game-cells';
import { GamesWonPlate } from '../components/games-won-plate';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx, gridTracks } from '../cx';
import { SIDES, teamColor } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

export function BroadcastClassic(props: ThemeProps) {
  const { state, config, teamNames } = props;
  const t = useThemeState(props);
  const { status } = t;

  // Single-game formats get no per-game cells: with the live game excluded
  // from GameCells, a BO1's cell column is empty all match and then — at FINAL
  // — prints the one finished game right next to the same score in big
  // numerals.
  const withGameCells = config.gamesToWin > 1;

  // One template for both rows, so the score columns form true vertical
  // columns. Each row sizing its own `auto` columns from its own content let
  // the two big numerals sit at different x positions.
  const columns = gridTracks(
    '5px',
    'minmax(0,1fr)',
    withGameCells && 'auto',
    t.withStanding && 'auto',
    '74px'
  );

  return (
    <div className="absolute left-12 bottom-12 w-[620px] rounded-xl overflow-hidden border border-white/10 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] bg-neutral-950 font-sans">
      {/* Meta strip */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-white/5">
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold tracking-[0.14em] uppercase text-neutral-400 min-w-0 flex-1">
          <SportIcon sport={config.sport} className="text-[17px] shrink-0" />
          <span className="truncate">{t.metaLine || '\u00A0'}</span>
        </span>
        {state.matchOver ? (
          <span className="text-[13px] font-bold tracking-[0.14em] text-white/90 shrink-0 ml-2">
            {config.gamesToWin > 1 ? 'FINAL' : t.unitWord}
          </span>
        ) : t.isLive ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold tracking-[0.14em] text-white/80 shrink-0 ml-2">
            <span className="size-2 rounded-full bg-white animate-pulse-soft" />
            LIVE
            {config.gamesToWin > 1 && (
              <span className="text-white/55 font-semibold">
                · {t.unitWord} {state.games.length}
              </span>
            )}
          </span>
        ) : null}
      </div>

      {/* Team rows */}
      <div className="divide-y divide-white/5">
        {SIDES.map((side) => {
          const s = t.sides[side];
          return (
            <div
              key={side}
              className="grid gap-x-4 items-center pr-6 transition-colors duration-200"
              style={{
                gridTemplateColumns: columns,
                background: s.isServing
                  ? `linear-gradient(90deg, color-mix(in srgb, ${s.color} 14%, transparent), transparent 70%)`
                  : undefined,
              }}
            >
              {/* Team color bar */}
              <div
                className="h-full self-stretch"
                style={{ background: s.color }}
              />

              {/* Name + serve marker / result chip + cards */}
              <div className="py-3.5 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="truncate text-[19px] font-semibold tracking-tight text-white">
                    <PlayerNames
                      players={s.players}
                      separatorClassName="mx-1 text-white/40 font-normal"
                      tones={{
                        server: 'font-bold text-white',
                        partner: 'text-white/55 font-medium',
                        idle: 'text-white font-semibold',
                      }}
                    />
                  </span>
                  {s.isServing ? (
                    <ServeMarker color={s.color} size="md" />
                  ) : s.isMatchWinner ? (
                    <span
                      className="shrink-0 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-white px-2 py-0.5 rounded-sm"
                      style={{ background: s.color }}
                    >
                      WINNER
                      {t.endReason && (
                        <span className="text-[10px] font-semibold tracking-[0.12em] text-white/80 uppercase">
                          · {t.endReason}
                        </span>
                      )}
                    </span>
                  ) : s.isLastGameWinner ? (
                    <span
                      className="shrink-0 text-[11px] font-bold tracking-[0.14em] text-white/85 px-2 py-0.5 rounded-sm border"
                      style={{
                        borderColor: s.color,
                        background: `color-mix(in srgb, ${s.color} 18%, transparent)`,
                      }}
                    >
                      {t.wonLabel}
                    </span>
                  ) : null}
                  <PenaltyCards cards={s.cards} size="sm" />
                </div>
              </div>

              {/* Completed games as boxed cells. The live game is excluded: it's
                  in big numerals two columns right, and printing it twice made
                  the panel read as two different scores. */}
              {withGameCells && (
                <GameCells
                  state={state}
                  side={side}
                  color={s.color}
                  size="sm"
                  includeCurrent={t.showsPointTier}
                />
              )}

              {t.withStanding && (
                <GamesWonPlate value={s.gamesWon} color={s.color} size="sm" />
              )}

              {/* Current game */}
              <span className="score text-[44px] leading-none text-white text-right">
                {s.score}
              </span>
            </div>
          );
        })}
      </div>

      {/* Status pill */}
      {status && (
        <div
          className={cx(
            'px-6 py-2 border-t border-white/5 flex items-center gap-2',
            (status.tone === 'muted' || status.tone === 'warn') && 'bg-white/5'
          )}
          style={
            status.tone === 'accent' && status.side
              ? {
                  background: `linear-gradient(90deg, ${teamColor(status.side)}, transparent)`,
                }
              : undefined
          }
        >
          <span className="text-[13px] font-bold tracking-[0.18em] text-white">
            {status.label}
          </span>
          {status.side && (
            <span className="text-[13px] font-semibold tracking-[0.14em] text-white/75">
              · {status.side === 'A' ? teamNames.a : teamNames.b}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
