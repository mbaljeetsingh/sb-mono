// Tour Card — lower-third built to world-tour broadcast convention. This is the
// layout a badminton or tennis feed actually uses, and it differs from a
// generic "score panel" in four specific ways:
//
//  1. Hard edges, flat fill, no blur. Broadcast graphics are keyed over live
//     video and composited at 1080p; a translucent blur costs legibility and
//     encodes whatever happens to be behind it. Solid ink survives any footage.
//  2. Every column is fixed-width. Name column truncates, score columns never
//     move. A board whose numbers shift as the score crosses 10 reads as
//     amateur immediately, and it's the most common mistake.
//  3. Three tiers of score emphasis — completed games dimmed, current game in
//     team color, standing (BO5+) separate. See game-cells.tsx.
//  4. The server is a dot, not the word SERVE.
//
// Layout: [color rail][code][name + cards][game cells][standing][live score]
// The rail and the code plate are what give each side a fixed identity, so the
// eye tracks rows rather than re-reading names.

import { GameCells } from '../components/game-cells';
import { GamesWonPlate } from '../components/games-won-plate';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { TeamCode } from '../components/team-code';
import { gridTracks } from '../cx';
import { SIDES, teamColor } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

export function TourCard(props: ThemeProps) {
  const { state, config, teamNames } = props;
  const t = useThemeState(props);
  const { status } = t;

  // In a single-game match the cell row degenerates to one cell holding the
  // live score — the same number already set in big numerals two columns
  // right. There is no history to tabulate, so the column is dropped from the
  // template AND the row together (both read this flag, so the track count and
  // the child count can never disagree).
  const withCells = config.gamesToWin > 1;

  // One template for both rows — the thing that keeps the cells in a true
  // vertical column instead of two independently-sized rows.
  const columns = gridTracks(
    '6px', // team rail
    'auto', // code plate
    'minmax(0,1fr)', // name — the only column allowed to shrink
    withCells && 'auto', // game cells (BO3+)
    t.withStanding && 'auto', // standing (BO5+)
    '92px' // live score
  );

  return (
    <div className="absolute bottom-12 left-12 w-[780px] overflow-hidden rounded-[8px] border border-white/[0.07] bg-[#0b0e14] font-sans text-white shadow-[0_28px_70px_-24px_rgba(0,0,0,0.85)]">
      {/* Event strip. Broadcast puts the competition line above the scores and
          keeps it quiet — it's context, read once, not something to track. */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-white/[0.03] px-5 py-2.5">
        <span className="inline-flex min-w-0 flex-1 items-center gap-2 text-[13px] font-bold tracking-[0.16em] text-white/55 uppercase">
          <SportIcon sport={config.sport} className="shrink-0 text-[16px]" />
          <span className="truncate">{t.metaLine || '\u00A0'}</span>
        </span>
        {state.matchOver ? (
          <span className="ml-2 inline-flex shrink-0 items-center gap-2 text-[13px] font-bold tracking-[0.18em] text-white">
            {config.gamesToWin > 1 ? 'FINAL' : t.unitWord}
            {t.endReason && (
              <span className="text-[11px] font-semibold tracking-[0.12em] text-white/55 uppercase">
                · {t.endReason}
              </span>
            )}
          </span>
        ) : t.isLive ? (
          <span className="ml-2 inline-flex shrink-0 items-center gap-1.5 text-[13px] font-bold tracking-[0.16em] text-white/80">
            <span
              className="size-2 rounded-full animate-pulse-soft"
              style={{ background: 'var(--color-live, #ff5347)' }}
            />
            LIVE
            {config.gamesToWin > 1 && (
              <span className="font-semibold text-white/45">
                · {t.unitInitial}
                {state.games.length}
              </span>
            )}
          </span>
        ) : null}
      </div>

      {/* No G1/G2/G3 column header here, deliberately. A tour lower third
          labels nothing: the cells are self-evident in context, the strip costs
          vertical space this format doesn't have, and a header in its own grid
          cannot share `auto` track sizes with the rows below it (see
          cell-metrics.ts). The labelled-column treatment belongs on
          arena-board, where the board *is* a table. */}

      {/* Team rows */}
      <div>
        {SIDES.map((side) => {
          const s = t.sides[side];
          return (
            <div
              key={side}
              className="grid items-center gap-x-4 border-t border-white/[0.05] pr-5 first:border-t-0"
              style={{
                gridTemplateColumns: columns,
                // A flat left-anchored wash, not a full-row tint: it marks the
                // serving row without lifting that row's contrast above the other.
                background: s.isServing
                  ? `linear-gradient(90deg, color-mix(in srgb, ${s.color} 20%, transparent), transparent 55%)`
                  : undefined,
              }}
            >
              {/* Team rail: full-bleed, so the two rows read as two lanes */}
              <div
                className="h-full self-stretch"
                style={{ background: s.color }}
              />

              <div className="py-2.5">
                <TeamCode
                  name={s.leadName}
                  code={s.codeOverride}
                  color={s.color}
                  size="md"
                />
              </div>

              {/* Name column. The one flexible column, so it absorbs long names
                  instead of pushing the score columns around. */}
              <div className="flex min-w-0 items-center gap-2.5 py-2.5">
                <span className="min-w-0 truncate text-[21px] leading-tight font-semibold tracking-tight">
                  <PlayerNames
                    players={s.players}
                    separatorClassName="mx-1 font-normal text-white/30"
                    tones={{
                      server: 'font-bold text-white',
                      partner: 'font-medium text-white/50',
                      idle: 'font-semibold text-white/90',
                    }}
                  />
                </span>
                {s.isServing ? (
                  <ServeMarker color={s.color} size="md" />
                ) : s.isMatchWinner ? (
                  <span
                    className="shrink-0 rounded-[3px] px-2 py-0.5 text-[11px] font-bold tracking-[0.16em] text-white"
                    style={{ background: s.color }}
                  >
                    WINNER
                  </span>
                ) : s.isLastGameWinner ? (
                  <span
                    className="shrink-0 rounded-[3px] border px-2 py-0.5 text-[11px] font-bold tracking-[0.14em] text-white/85"
                    style={{
                      borderColor: s.color,
                      background: `color-mix(in srgb, ${s.color} 16%, transparent)`,
                    }}
                  >
                    {t.wonLabel}
                  </span>
                ) : null}
                <PenaltyCards cards={s.cards} size="sm" className="shrink-0" />
              </div>

              {/* Completed + current games as boxed cells */}
              {withCells && (
                <GameCells
                  state={state}
                  side={side}
                  color={s.color}
                  size="md"
                />
              )}

              {t.withStanding && (
                <GamesWonPlate value={s.gamesWon} color={s.color} size="md" />
              )}

              {/* Live score. Widest type on the card, hard right, fixed column. */}
              <span className="score text-right text-[48px] leading-none text-white tabular-nums">
                {s.score}
              </span>
            </div>
          );
        })}
      </div>

      {/* Status bar. Only drawn when something is actually happening, so its
          appearance is itself the signal. */}
      {status && (
        <div
          className="flex items-center gap-2 px-5 py-2"
          style={
            status.tone === 'accent' && status.side
              ? {
                  background: `linear-gradient(90deg, ${teamColor(status.side)}, color-mix(in srgb, ${teamColor(status.side)} 25%, transparent) 70%)`,
                }
              : status.tone === 'warn'
                ? { background: 'rgba(180,83,9,0.9)' }
                : { background: 'rgba(255,255,255,0.06)' }
          }
        >
          <span className="text-[13px] font-bold tracking-[0.2em] text-white">
            {status.label}
          </span>
          {status.side && (
            <span className="truncate text-[13px] font-semibold tracking-[0.12em] text-white/80">
              · {status.side === 'A' ? teamNames.a : teamNames.b}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
