// Filmable — default scoreboard. Split-halves layout with massive numerals,
// designed to be read across the venue and to be filmed by a camera at the
// back of the hall. The hardest constraint is contrast at distance, so the
// active server is marked with a glyph beside the name and the name itself goes
// to the heaviest weight — hue is left alone, because tinting the one name you
// most need to read spends contrast to repeat what the team badge already says.
//
// Sizing is fluid (clamp + vmin/vh/vw) and the layout reflows to stacked rows
// in portrait so the same theme reads well on phone, tablet, TV, and stream.

import { GameCells } from '../components/game-cells';
import { GamesWonPlate } from '../components/games-won-plate';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx } from '../cx';
import {
  bestOfLabel,
  formatLineOf,
  SIDES,
  type StatusPill,
  teamColor,
} from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

const statusGlyph = (tone: StatusPill['tone']) =>
  tone === 'accent' ? '⚡' : tone === 'warn' ? '⏸' : '·';

export function Filmable(props: ThemeProps) {
  const { state, config, meta } = props;
  const t = useThemeState(props);
  const { status } = t;

  const topMeta = [
    meta?.sportLabel,
    bestOfLabel(config),
    meta?.category,
    meta?.round,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="absolute inset-0 bg-black text-neutral-50 overflow-hidden flex flex-col">
      {/* Top meta strip */}
      <div className="shrink-0 flex justify-between items-center gap-3 px-[clamp(12px,3vw,36px)] pt-[clamp(8px,2.5vh,24px)]">
        <div className="inline-flex items-center gap-2 text-[clamp(10px,1.4vmin,13px)] tracking-[0.1em] font-bold text-neutral-400 uppercase min-w-0">
          <SportIcon
            sport={config.sport}
            className="text-[clamp(14px,2vmin,18px)] text-neutral-300 shrink-0"
          />
          <span className="truncate">{topMeta}</span>
        </div>
        {state.matchOver ? (
          <span className="inline-flex items-center gap-2 text-[clamp(11px,1.6vmin,16px)] font-bold tracking-[0.18em] text-neutral-200 shrink-0">
            FINAL
            {t.endReason && (
              <span className="text-[clamp(9px,1.2vmin,11px)] font-semibold tracking-[0.14em] text-neutral-400 uppercase">
                · {t.endReason}
              </span>
            )}
          </span>
        ) : t.isLive ? (
          <span className="inline-flex items-center gap-2 text-[clamp(10px,1.4vmin,13px)] font-bold tracking-[0.16em] text-neutral-200 shrink-0">
            <span className="size-2 rounded-full bg-white animate-pulse-soft" />
            LIVE
            {config.gamesToWin > 1 && (
              <span className="text-neutral-500 font-semibold">
                · {t.unitInitial}
                {state.games.length}
              </span>
            )}
          </span>
        ) : null}
      </div>

      {/* Big scoreboard: split-halves in landscape, stacked rows in portrait. */}
      <div className="flex-1 min-h-0 grid items-center gap-[clamp(8px,2vmin,36px)] px-[clamp(12px,3vw,36px)] py-[clamp(8px,2vh,16px)] landscape:grid-cols-[1fr_auto_1fr] portrait:grid-rows-[1fr_auto_1fr] portrait:justify-items-center">
        {SIDES.map((side) => {
          const s = t.sides[side];
          return (
            <div
              key={side}
              className={cx(
                'rounded-xl transition-all duration-200 p-[clamp(4px,1vmin,12px)] min-w-0 min-h-0 portrait:text-center',
                side === 'a'
                  ? 'text-left order-1'
                  : 'text-left landscape:text-right order-3'
              )}
              style={
                s.isServing
                  ? {
                      background: `linear-gradient(${side === 'a' ? '90deg' : '270deg'}, color-mix(in srgb, ${s.color} 12%, transparent), transparent 80%)`,
                    }
                  : undefined
              }
            >
              {/* Chip row. flex-row-reverse on side B (landscape only) so the
                  team badge always sits closest to the score column. Portrait
                  centers the chips. */}
              <div
                className={cx(
                  'flex gap-2 mb-1.5 items-center flex-wrap portrait:justify-center',
                  side === 'b' && 'landscape:flex-row-reverse'
                )}
              >
                {/* Singles: the TEAM badge is noise next to the player's own
                    name, so it only shows in doubles. */}
                {t.isDoubles && (
                  <span
                    className="px-2 py-0.5 rounded text-white text-[clamp(8px,1.1vmin,10px)] font-bold tracking-[0.1em]"
                    style={{ background: s.color }}
                  >
                    {side === 'a' ? 'TEAM A' : 'TEAM B'}
                  </span>
                )}
                {s.isMatchWinner ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-white text-[clamp(9px,1.3vmin,12px)] font-bold tracking-[0.16em]"
                    style={{ background: s.color }}
                  >
                    ★ WINNER
                  </span>
                ) : s.isLastGameWinner ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[clamp(9px,1.3vmin,12px)] font-bold tracking-[0.16em] border"
                    style={{
                      borderColor: s.color,
                      color: s.color,
                      background: `color-mix(in srgb, ${s.color} 12%, transparent)`,
                    }}
                  >
                    {t.wonLabel}
                  </span>
                ) : null}
                <PenaltyCards cards={s.cards} size="sm" />
              </div>
              {/* Serve marker sits inline with the name, not in the chip row
                  above. In singles there is no TEAM badge, so a marker up there
                  rendered as a single dot floating over empty space. */}
              <div
                className={cx(
                  'flex items-center gap-[clamp(4px,1vmin,10px)] portrait:justify-center',
                  side === 'b' && 'landscape:flex-row-reverse'
                )}
              >
                <div className="text-[clamp(13px,2.2vmin,28px)] font-semibold leading-snug uppercase min-w-0">
                  <PlayerNames
                    players={s.players}
                    separatorClassName="mx-1.5 text-neutral-600 font-normal"
                    tones={{
                      server: 'font-extrabold text-white',
                      partner: 'text-neutral-400 font-medium',
                      idle: 'text-neutral-50 font-semibold',
                    }}
                  />
                </div>
                {s.isServing && <ServeMarker color={s.color} size="md" />}
              </div>
              {meta?.venue && (
                <div className="text-[clamp(9px,1.1vmin,11px)] tracking-[0.1em] text-neutral-500 font-medium mt-0.5 uppercase">
                  {meta.venue}
                </div>
              )}
              <div className="score leading-[0.9] mt-1 text-[clamp(72px,min(24vh,30vw),200px)] portrait:text-[clamp(96px,min(28vh,38vw),260px)]">
                {s.score}
              </div>
              {/* Completed games as boxed cells, directly under this side's
                  numeral, so each side's history sits under its own score.
                  Cells keep left-to-right game order on BOTH sides (G1 first)
                  with the standing plate last: mirroring the row for side B put
                  its plate before its cells and reversed the reading order
                  against side A. Only the block's alignment mirrors. */}
              {config.gamesToWin > 1 && (
                <div
                  className={cx(
                    'mt-[clamp(4px,1.2vh,14px)] flex items-center gap-[clamp(4px,1vmin,10px)] portrait:justify-center',
                    side === 'b' && 'landscape:justify-end'
                  )}
                >
                  <GameCells
                    state={state}
                    side={side}
                    color={s.color}
                    size="md"
                    includeCurrent={t.showsPointTier}
                  />
                  {t.withStanding && (
                    <GamesWonPlate
                      value={s.gamesWon}
                      color={s.color}
                      size="md"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Divider: "vs" text in landscape, thin rule in portrait. One grid
            child either way so the 3-row/col template stays clean. */}
        <div className="order-2 text-center text-neutral-700 font-semibold font-mono text-[clamp(16px,3vmin,32px)] portrait:flex portrait:items-center portrait:justify-center portrait:w-full">
          <span className="portrait:hidden">vs</span>
          <span
            className="hidden portrait:block h-px w-1/3 bg-neutral-800"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Status flash bar (sits just above the bottom strip). */}
      {status && !state.matchOver && (
        <div
          className="shrink-0 text-white text-[clamp(10px,1.4vmin,13px)] font-bold tracking-[0.18em] flex items-center justify-center gap-3 py-[clamp(3px,0.8vh,6px)]"
          style={
            status.tone === 'accent' && status.side
              ? {
                  background: `linear-gradient(90deg, ${teamColor(status.side)}, color-mix(in srgb, ${teamColor(status.side)} 80%, black))`,
                }
              : status.tone === 'warn'
                ? { background: 'linear-gradient(90deg, #f59e0b, #b45309)' }
                : { background: '#27272a' }
          }
        >
          {`${statusGlyph(status.tone)} ${status.label}`}
          {status.side && <span>· TEAM {status.side}</span>}
        </div>
      )}

      {/* Bottom strip: format on the left, sponsor or wordmark on the right.
          Always renders so the layout has a stable base line. */}
      <div className="shrink-0 bg-neutral-950 border-t border-neutral-900 px-[clamp(12px,3vw,36px)] py-[clamp(6px,1.5vh,18px)] flex items-center justify-between gap-3">
        <span className="text-[clamp(9px,1.2vmin,11px)] text-neutral-500 tracking-[0.14em] font-semibold uppercase truncate">
          {formatLineOf(config)}
        </span>
        {meta?.sponsorName ? (
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <span className="text-[clamp(8px,1vmin,9px)] text-neutral-600 tracking-[0.1em] font-semibold uppercase">
              POWERED BY
            </span>
            <span className="text-[clamp(12px,1.8vmin,18px)] font-bold tracking-[0.04em] truncate">
              {meta.sponsorName}
            </span>
          </div>
        ) : (
          <span className="shrink-0 text-[clamp(9px,1.2vmin,11px)] text-neutral-500 tracking-[0.14em] font-semibold uppercase">
            SCOREBOARD APP
          </span>
        )}
      </div>
    </div>
  );
}
