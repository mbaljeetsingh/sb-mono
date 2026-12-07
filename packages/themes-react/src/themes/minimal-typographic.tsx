// Minimal Typographic — light, editorial scoreboard. Cream paper, generous
// whitespace, big condensed numerals. Built for a clubhouse TV / lounge
// display where the vibe is "tournament program page" rather than broadcast.
//
// Calm by design: no LIVE pulse, no animations. Status (GAME WON / WINNER)
// lives as a small caption under the score; the server is a still dot.
//
// Sizing is fluid (clamp + vmin/vh/vw) and the layout reflows to stacked rows
// in portrait so the same theme reads well on phone, tablet, TV, and stream.

import { GameCells } from '../components/game-cells';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx } from '../cx';
import { formatLineOf, SIDES, type SideView } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

export function MinimalTypographic(props: ThemeProps) {
  const { state, config } = props;
  const t = useThemeState(props);
  const { status } = t;

  // No SERVING caption — the marker beside it says that, and the word crowded
  // a layout whose whole argument is restraint.
  const captionOf = (s: SideView) =>
    s.isMatchWinner ? 'WINNER' : s.isLastGameWinner ? t.wonLabel : null;

  return (
    <div className="absolute inset-0 bg-stone-50 text-neutral-950 overflow-hidden">
      <div className="absolute inset-0 flex flex-col px-[clamp(16px,4vw,60px)] py-[clamp(12px,3vh,40px)]">
        {/* Top label */}
        <div className="flex items-start justify-between gap-3 text-[clamp(9px,1.2vmin,11px)] font-bold tracking-[0.16em] text-neutral-600 uppercase shrink-0">
          <span className="inline-flex items-center gap-2 min-w-0">
            <SportIcon
              sport={config.sport}
              className="text-[clamp(14px,2vmin,18px)] text-neutral-700 shrink-0"
            />
            <span className="truncate">{t.metaLine}</span>
          </span>
          {state.matchOver ? (
            <span className="inline-flex items-center gap-2 text-neutral-900 shrink-0">
              FINAL
              {t.endReason && (
                <span className="text-[clamp(8px,1vmin,10px)] text-neutral-500">
                  · {t.endReason}
                </span>
              )}
            </span>
          ) : status ? (
            <span
              className={cx(
                'shrink-0',
                status.tone === 'warn'
                  ? 'text-amber-700'
                  : status.tone === 'accent'
                    ? 'text-neutral-900'
                    : 'text-neutral-500'
              )}
            >
              {status.label}{' '}
              {status.side && (
                <span className="text-neutral-500">· TEAM {status.side}</span>
              )}
            </span>
          ) : (
            <span className="shrink-0">
              {t.unitWord} {state.games.length}
            </span>
          )}
        </div>

        {/* Center grid: side-by-side in landscape, stacked in portrait. */}
        <div className="flex-1 min-h-0 grid items-center gap-[clamp(8px,3vmin,60px)] landscape:grid-cols-[1fr_auto_1fr] portrait:grid-rows-[1fr_auto_1fr] portrait:justify-items-center">
          {SIDES.map((side) => {
            const s = t.sides[side];
            const caption = captionOf(s);
            return (
              <div
                key={side}
                className={cx(
                  'min-w-0 min-h-0 portrait:text-center',
                  side === 'a' ? 'order-1' : 'landscape:text-right order-3'
                )}
              >
                <div className="text-[clamp(11px,1.6vmin,14px)] font-semibold text-neutral-600 tracking-wide mb-1 uppercase truncate">
                  <PlayerNames
                    players={s.players}
                    separatorClassName="mx-1.5 text-neutral-400 font-normal"
                    tones={{
                      server: 'font-bold text-neutral-950',
                      partner: 'text-neutral-400 font-medium',
                      idle: 'text-neutral-700 font-semibold',
                    }}
                  />
                </div>
                <div className="score leading-[0.85] text-[clamp(96px,min(34vh,40vw),260px)] portrait:text-[clamp(120px,min(34vh,52vw),320px)]">
                  {s.score}
                </div>
                {/* Completed games as light-tone cells, plus the serve marker
                    and any GAME WON / WINNER caption. No flex-row-reverse on
                    side B: the block is inline-flex inside a right-aligned
                    column, so it already sits right, and reversing it would put
                    the standing number before G1 and flip this side's reading
                    order against the other. Only alignment mirrors. */}
                <div
                  className="inline-flex items-center gap-[clamp(4px,1vmin,10px)] mt-[clamp(6px,1.5vh,16px)] text-[clamp(9px,1.2vmin,11px)] font-bold tracking-[0.18em] uppercase"
                  style={{ color: s.color }}
                >
                  {s.isServing && (
                    <ServeMarker color={s.color} size="sm" animate={false} />
                  )}
                  {config.gamesToWin > 1 && (
                    <GameCells
                      state={state}
                      side={side}
                      color={s.color}
                      size="sm"
                      tone="light"
                      includeCurrent={t.showsPointTier}
                    />
                  )}
                  {t.withStanding && (
                    <span className="score text-[clamp(13px,1.8vmin,18px)] tabular-nums text-neutral-900">
                      {s.gamesWon}
                    </span>
                  )}
                  {caption && <span>{caption}</span>}
                  <PenaltyCards cards={s.cards} size="sm" />
                </div>
              </div>
            );
          })}

          {/* Divider: em-dash between halves in landscape; a thin rule between
              stacked blocks in portrait. */}
          <div className="order-2 text-[clamp(16px,3vmin,32px)] text-neutral-400 font-normal text-center portrait:flex portrait:items-center portrait:justify-center portrait:w-full">
            <span className="portrait:hidden">—</span>
            <span
              className="hidden portrait:block h-px w-1/3 bg-neutral-300"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Bottom row */}
        <div className="flex justify-between items-end gap-3 text-[clamp(9px,1.2vmin,12px)] text-neutral-500 tracking-[0.1em] font-semibold uppercase shrink-0">
          <span className="truncate">{formatLineOf(config)}</span>
          <span className="shrink-0">SCOREBOARD APP</span>
        </div>
      </div>
    </div>
  );
}
