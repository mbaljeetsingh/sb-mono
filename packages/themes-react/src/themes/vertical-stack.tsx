// Vertical Stack — overlay sized for portrait streams (TikTok, Reels, IG Live).
// Pinned to the bottom-center, ~440px wide stack of two team blocks. Designed
// to hug the bottom safe area without covering player faces in the middle of
// the frame.

import { GameCells } from '../components/game-cells';
import { GamesWonPlate } from '../components/games-won-plate';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx, gridTracks } from '../cx';
import { SIDES } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

export function VerticalStack(props: ThemeProps) {
  const { state, config } = props;
  const t = useThemeState(props);
  const { status } = t;

  // Shared across both rows so the two live numerals sit in one column.
  const columns = gridTracks(
    '6px',
    'minmax(0,1fr)',
    'auto',
    t.withStanding && 'auto',
    '58px'
  );

  return (
    <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-[440px] rounded-2xl overflow-hidden border border-white/10 bg-neutral-950 text-white font-sans shadow-[0_20px_60px_-20px_rgba(0,0,0,0.7)]">
      {/* Top meta strip */}
      <div className="px-5 py-2.5 flex items-center justify-between border-b border-white/5 text-[12px] font-semibold tracking-[0.14em] uppercase text-neutral-400">
        {/* Meta is the flex item that gives way; live/game stays full. */}
        <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
          <SportIcon sport={config.sport} className="text-[14px] shrink-0" />
          <span className="truncate">{t.metaLine || '\u00A0'}</span>
        </span>
        {/* Status priority: match-over wins, then any active pause/GP/MP,
            falling back to the LIVE pulse. Pause states (timeout, suspended)
            take the warn tone so a portrait stream viewer sees the interruption
            without checking the broadcast. */}
        {state.matchOver ? (
          <span className="inline-flex items-center gap-1.5 text-white/90 tracking-[0.16em] shrink-0 ml-2">
            FINAL
            {t.endReason && (
              <span className="text-[11px] text-white/60">· {t.endReason}</span>
            )}
          </span>
        ) : status ? (
          <span
            className={cx(
              'inline-flex items-center gap-1.5 shrink-0 ml-2',
              status.tone === 'warn'
                ? 'text-amber-300'
                : status.tone === 'accent'
                  ? 'text-white'
                  : 'text-white/70'
            )}
          >
            <span className="size-1.5 rounded-full bg-current animate-pulse-soft" />
            {status.label}
            {status.side && (
              <span className="text-white/60">· {status.side}</span>
            )}
          </span>
        ) : t.isLive ? (
          <span className="inline-flex items-center gap-1.5 text-white/80 shrink-0 ml-2">
            <span className="size-1.5 rounded-full bg-white animate-pulse-soft" />
            LIVE
            {config.gamesToWin > 1 && (
              <span className="text-white/50 font-semibold">
                · {t.unitInitial}
                {state.games.length}
              </span>
            )}
          </span>
        ) : null}
      </div>

      {/* Stacked team blocks */}
      <div className="divide-y divide-white/5">
        {SIDES.map((side) => {
          const s = t.sides[side];
          return (
            <div
              key={side}
              className="grid gap-x-3 items-center pr-5"
              style={{
                gridTemplateColumns: columns,
                background: s.isServing
                  ? `linear-gradient(90deg, color-mix(in srgb, ${s.color} 18%, transparent), transparent 80%)`
                  : undefined,
              }}
            >
              <div
                className="h-full self-stretch"
                style={{ background: s.color }}
              />
              <div className="py-3.5 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate text-[17px] tracking-tight">
                    {/* Weight, not hue: the rail already says which side. */}
                    <PlayerNames
                      players={s.players}
                      separatorClassName="mx-1 text-white/35"
                      tones={{
                        server: 'font-bold text-white',
                        partner: 'text-white/55 font-medium',
                        idle: 'text-white font-semibold',
                      }}
                    />
                  </span>
                  {s.isServing && <ServeMarker color={s.color} size="sm" />}
                  {s.isMatchWinner ? (
                    <span
                      className="shrink-0 text-[10px] font-bold tracking-[0.16em] text-white px-1.5 py-0.5 rounded-sm"
                      style={{ background: s.color }}
                    >
                      WINNER
                    </span>
                  ) : s.isLastGameWinner ? (
                    <span
                      className="shrink-0 text-[10px] font-bold tracking-[0.14em] text-white/85 px-1.5 py-0.5 rounded-sm border"
                      style={{
                        borderColor: s.color,
                        background: `color-mix(in srgb, ${s.color} 18%, transparent)`,
                      }}
                    >
                      {t.wonLabel}
                    </span>
                  ) : null}
                  <PenaltyCards
                    cards={s.cards}
                    size="xs"
                    className="shrink-0"
                  />
                </div>
              </div>
              <GameCells
                state={state}
                side={side}
                color={s.color}
                size="sm"
                includeCurrent={t.showsPointTier}
              />
              {t.withStanding && (
                <GamesWonPlate value={s.gamesWon} color={s.color} size="sm" />
              )}
              <div className="score text-[44px] leading-none text-white tabular-nums text-right">
                {s.score}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
