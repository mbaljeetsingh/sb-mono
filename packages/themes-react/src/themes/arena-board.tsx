// Arena Board — the fixed scoreboard bolted to the end wall of a sports hall,
// not a broadcast graphic. Row per team, columns for every quantity, framed
// digit windows. It is the layout an official scoring table uses, and it beats
// the split-halves boards (filmable, minimal-typographic) at one specific job:
// reading the *standing* of a long match from distance, because everything is
// in aligned columns instead of mirrored across a centre line.
//
// Distance legibility drives every decision:
//  - Digits sit in framed windows, so a number is findable before it's read.
//  - Columns are labelled once at the top, never per row.
//  - Only the live points column is oversized; the rest is deliberately smaller
//    so the hierarchy survives being squinted at from 30 metres.
//  - No blur, no gradient behind numerals, no animation except the serve lamp.
//    Camera-filmed boards (RECORDING-SETUPS tier 1a) lose thin, low-contrast
//    detail first, so contrast is spent on digits and nothing else.
//
// Fluid via clamp/vmin so the same board runs on a propped tablet and a wall TV.

import { CODE_W, PLATE_W, POINTS_TEXT_LG, POINTS_W_LG } from '../cell-metrics';
import { GameCells } from '../components/game-cells';
import { GamesWonPlate } from '../components/games-won-plate';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx, gridTracks } from '../cx';
import { formatLineOf, SIDES, teamColor } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

const GAP = 'gap-x-[clamp(8px,1.8vmin,26px)]';

export function ArenaBoard(props: ThemeProps) {
  const { state, config, teamNames, meta } = props;
  const t = useThemeState(props);
  const { status } = t;
  const withCells = config.gamesToWin > 1;

  const headMeta = [
    meta?.sportLabel,
    meta?.category,
    meta?.round,
    meta?.courtLabel,
  ]
    .filter(Boolean)
    .join('  ·  ');
  const formatLine = formatLineOf(config, '  ·  ').toUpperCase();

  // Shared column template — both rows and the header read from one source,
  // which is what keeps the digit windows in true vertical columns. Every track
  // after the name column is a fixed width, and the code plate is too. That is
  // what lets the label row — a separate grid, which sizes its own `auto`
  // tracks from its own content — land on the same column positions as the
  // team rows. With `auto` there, the labels drifted ~22px right of the columns
  // they named.
  const columns = gridTracks(
    'clamp(6px,1vmin,10px)', // team rail
    'auto', // code plate (fixed via CODE_W on the plate itself)
    'minmax(0,1fr)', // names — the only flexible track
    'auto', // per-game windows (fixed via CELL_W)
    t.withStanding && 'auto', // games won (fixed via PLATE_W)
    'auto' // live points (fixed via POINTS_W_LG)
  );

  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden bg-[#07090c] font-sans text-white">
      {/* Header band. Dark plate, single rule under it: the visual language of
          a hall board's title strip. */}
      <div className="shrink-0 border-b border-white/[0.09] bg-white/[0.03] px-[clamp(12px,2.5vw,44px)] py-[clamp(6px,1.4vh,16px)]">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex min-w-0 items-center gap-[clamp(6px,1.2vmin,12px)] text-[clamp(10px,1.5vmin,15px)] font-bold tracking-[0.2em] text-white/60 uppercase">
            <SportIcon
              sport={config.sport}
              className="shrink-0 text-[clamp(15px,2.2vmin,22px)]"
            />
            <span className="truncate">{headMeta || formatLine}</span>
          </span>
          {state.matchOver ? (
            <span className="inline-flex shrink-0 items-center gap-[clamp(5px,1vmin,10px)] text-[clamp(11px,1.7vmin,18px)] font-bold tracking-[0.22em] text-white">
              FINAL
              {t.endReason && (
                <span className="text-[clamp(9px,1.2vmin,12px)] font-semibold tracking-[0.14em] text-white/50 uppercase">
                  · {t.endReason}
                </span>
              )}
            </span>
          ) : t.isLive ? (
            <span className="inline-flex shrink-0 items-center gap-[clamp(5px,1vmin,10px)] text-[clamp(10px,1.5vmin,15px)] font-bold tracking-[0.2em] text-white/75">
              <span
                className="size-[clamp(6px,1vmin,10px)] rounded-full animate-pulse-soft"
                style={{ background: 'var(--color-live, #ff5347)' }}
              />
              LIVE
            </span>
          ) : null}
        </div>
      </div>

      {/* Labels + rows share one vertically-centred block. Keeping the label
          strip outside it left the captions pinned near the title band with a
          large gap before the rows they described. */}
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {/* Column labels. Written once, in the smallest type on the board — a
            hall board never repeats a label per row. */}
        <div
          className={cx(
            'grid shrink-0 items-end px-[clamp(12px,2.5vw,44px)] pb-[clamp(3px,0.8vh,8px)] text-[clamp(8px,1.1vmin,12px)] font-bold tracking-[0.18em] whitespace-nowrap text-white/35 uppercase',
            GAP
          )}
          style={{ gridTemplateColumns: columns }}
        >
          <span aria-hidden="true" />
          {/* Reserves the code-plate track so "Player" starts where the names do. */}
          <span className={CODE_W.lg} aria-hidden="true" />
          <span>Player</span>
          {/* Label mode of the same component the rows use, so the captions
              cannot drift out of alignment with their columns. */}
          {withCells ? (
            <GameCells
              state={state}
              side="a"
              color="transparent"
              size="lg"
              mode="labels"
            />
          ) : (
            <span aria-hidden="true" />
          )}
          {/* Widths come from the same constants the row cells use. A header in
              a separate grid can only stay aligned if every track after the 1fr
              name column matches exactly — see cell-metrics.ts. */}
          {t.withStanding && (
            <span
              className={cx(PLATE_W.lg, 'text-center')}
              style={{ whiteSpace: 'nowrap' }}
            >
              Games
            </span>
          )}
          <span
            className={cx(POINTS_W_LG, 'text-center')}
            style={{ whiteSpace: 'nowrap' }}
          >
            Points
          </span>
        </div>
        {SIDES.map((side) => {
          const s = t.sides[side];
          return (
            <div
              key={side}
              className={cx(
                'grid items-center border-t border-white/[0.07] px-[clamp(12px,2.5vw,44px)] py-[clamp(8px,2vh,26px)] last:border-b',
                GAP
              )}
              style={{
                gridTemplateColumns: columns,
                background: s.isServing
                  ? `linear-gradient(90deg, color-mix(in srgb, ${s.color} 16%, transparent), transparent 60%)`
                  : undefined,
              }}
            >
              {/* Rail: the full-height colour lane that makes a row scannable */}
              <span
                className="h-[clamp(34px,7vmin,80px)] self-center"
                style={{ background: s.color }}
              />

              <span
                className={cx(
                  'score inline-flex items-center justify-center rounded-[clamp(3px,0.6vmin,6px)] py-[clamp(2px,0.6vmin,7px)] text-[clamp(13px,2.4vmin,28px)] font-bold tracking-[0.05em] text-white uppercase',
                  CODE_W.lg
                )}
                style={{ background: s.color }}
              >
                {s.code}
              </span>

              {/* Names + state. The flexible column, so long doubles pairs never
                  push the digit windows out of alignment. */}
              <div className="flex min-w-0 flex-col gap-[clamp(2px,0.5vh,6px)]">
                <span className="truncate text-[clamp(14px,2.6vmin,34px)] leading-tight font-semibold tracking-tight uppercase">
                  <PlayerNames
                    players={s.players}
                    separatorClassName="mx-[0.4em] font-normal text-white/30"
                    tones={{
                      server: 'font-extrabold text-white',
                      partner: 'font-medium text-white/45',
                      idle: 'font-semibold text-white/85',
                    }}
                  />
                </span>
                <div className="flex items-center gap-[clamp(4px,1vmin,10px)] text-[clamp(8px,1.1vmin,12px)] font-bold tracking-[0.18em] uppercase">
                  {s.isServing && <ServeMarker color={s.color} size="md" />}
                  {s.isMatchWinner ? (
                    <span
                      className="rounded-[2px] px-[clamp(4px,0.9vmin,10px)] py-[1px] text-white"
                      style={{ background: s.color }}
                    >
                      WINNER
                    </span>
                  ) : s.isLastGameWinner ? (
                    <span
                      className="rounded-[2px] border px-[clamp(4px,0.9vmin,10px)] py-[1px]"
                      style={{ borderColor: s.color, color: s.color }}
                    >
                      {t.wonLabel}
                    </span>
                  ) : null}
                  <PenaltyCards
                    cards={s.cards}
                    size="md"
                    className="shrink-0"
                  />
                </div>
              </div>

              {withCells ? (
                <GameCells
                  state={state}
                  side={side}
                  color={s.color}
                  size="lg"
                />
              ) : (
                <span aria-hidden="true" />
              )}

              {t.withStanding && (
                <GamesWonPlate value={s.gamesWon} color={s.color} size="lg" />
              )}

              {/* Live points: the one oversized element on the board. Framed
                  like the game windows so it reads as the same family, just
                  louder. */}
              <span
                className={cx(
                  'score inline-flex items-center justify-center rounded-[clamp(4px,0.9vmin,10px)] leading-none tabular-nums text-white',
                  POINTS_W_LG,
                  POINTS_TEXT_LG,
                  !s.isServing && 'bg-white/[0.04]'
                )}
                style={{
                  background: s.isServing
                    ? `color-mix(in srgb, ${s.color} 26%, transparent)`
                    : undefined,
                }}
              >
                {s.score}
              </span>
            </div>
          );
        })}
      </div>

      {/* Status band. Full-width and loud: on a venue board the audience is not
          watching a commentator tell them it's match point. */}
      {status && !state.matchOver && (
        <div
          className="flex shrink-0 items-center justify-center gap-[clamp(6px,1.5vmin,16px)] py-[clamp(4px,1vh,12px)] text-[clamp(11px,1.7vmin,18px)] font-bold tracking-[0.24em] text-white uppercase"
          style={{
            background:
              status.tone === 'accent' && status.side
                ? teamColor(status.side)
                : status.tone === 'warn'
                  ? '#b45309'
                  : 'rgba(255,255,255,0.07)',
          }}
        >
          {status.label}
          {status.side && (
            <span className="font-semibold text-white/80">
              · {status.side === 'A' ? teamNames.a : teamNames.b}
            </span>
          )}
        </div>
      )}

      {/* Footer: format on the left, venue / sponsor on the right */}
      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-white/[0.09] bg-white/[0.02] px-[clamp(12px,2.5vw,44px)] py-[clamp(5px,1.2vh,14px)] text-[clamp(8px,1.1vmin,12px)] font-bold tracking-[0.18em] text-white/40 uppercase">
        <span className="truncate">{formatLine}</span>
        {meta?.sponsorName ? (
          <span className="shrink-0 truncate text-white/70">
            {meta.sponsorName}
          </span>
        ) : meta?.venue ? (
          <span className="shrink-0 truncate">{meta.venue}</span>
        ) : null}
      </div>
    </div>
  );
}
