// Top Ribbon — full-width banner pinned to the top of the frame. Centred score
// in the middle, team blocks left/right. Brand-neutral (no amber/yellow); the
// only chrome is a single subtle bottom border.

import { GameCells } from '../components/game-cells';
import { GamesWonPlate } from '../components/games-won-plate';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx } from '../cx';
import { SIDES, teamColor } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

export function TopRibbon(props: ThemeProps) {
  const { state, config } = props;
  const t = useThemeState(props);
  const { status, sides } = t;

  return (
    <>
      {/* Main ribbon */}
      <div className="absolute top-0 inset-x-0 h-20 grid grid-cols-[1fr_auto_1fr] items-center px-8 border-b border-white/10 bg-[linear-gradient(180deg,#0a0a0a_0%,#171717_100%)] text-white font-sans">
        {/* Each team block: side A left-aligned, side B right-aligned with order swap */}
        {SIDES.map((side) => {
          const s = sides[side];
          return (
            <div
              key={side}
              className={cx(
                'flex items-center gap-3 min-w-0',
                side === 'b' && 'justify-start flex-row-reverse order-3'
              )}
            >
              <span
                className="w-1.5 h-11 shrink-0"
                style={{ background: s.color }}
              />
              <div className={cx('min-w-0', side === 'b' && 'text-right')}>
                <div className="text-[17px] font-semibold leading-tight uppercase truncate">
                  {/* Weight, not hue — the colour rule left of the name already
                      carries side identity. */}
                  <PlayerNames
                    players={s.players}
                    separatorClassName="mx-1 text-white/35 font-normal"
                    tones={{
                      server: 'font-bold text-white',
                      partner: 'text-white/55 font-medium',
                      idle: 'text-neutral-50 font-semibold',
                    }}
                  />
                </div>
              </div>
              {s.isServing && (
                <ServeMarker
                  color={s.color}
                  size="md"
                  variant="caret"
                  direction={side === 'a' ? 'right' : 'left'}
                />
              )}
              {/* Chip cycle: WINNER → GAME WON (serve is the caret above) */}
              {s.isMatchWinner ? (
                <span
                  className="shrink-0 text-[11px] font-bold tracking-[0.16em] text-white px-2 py-0.5 rounded-sm"
                  style={{ background: s.color }}
                >
                  WINNER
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
              <PenaltyCards cards={s.cards} size="sm" className="shrink-0" />
            </div>
          );
        })}

        {/* Center scoreline. Completed games read outward from the centre as
            boxed cells, mirrored either side of the live score — a ribbon has
            no room for a column layout, so the mirror is what keeps each side's
            history attached to that side. Fixed 66px live columns so the
            numbers stay put as the score crosses 10. */}
        <div className="flex items-center justify-center gap-3 order-2">
          {t.withStanding && (
            <GamesWonPlate
              value={sides.a.gamesWon}
              color={sides.a.color}
              size="sm"
            />
          )}
          <GameCells
            state={state}
            side="a"
            color={sides.a.color}
            size="sm"
            includeCurrent={t.showsPointTier}
          />
          <span className="score text-[50px] text-neutral-50 tabular-nums w-[66px] text-right">
            {sides.a.score}
          </span>
          <span className="text-xl text-neutral-600 font-medium">—</span>
          <span className="score text-[50px] text-neutral-50 tabular-nums w-[66px]">
            {sides.b.score}
          </span>
          <GameCells
            state={state}
            side="b"
            color={sides.b.color}
            size="sm"
            includeCurrent={t.showsPointTier}
          />
          {t.withStanding && (
            <GamesWonPlate
              value={sides.b.gamesWon}
              color={sides.b.color}
              size="sm"
            />
          )}
        </div>
      </div>

      {/* Sub-strip: meta on the left, status on the right. Dark + restrained,
          no tournament-branded accent. */}
      <div className="absolute top-20 inset-x-0 h-[28px] bg-neutral-900 text-neutral-300 flex items-center justify-between px-8 text-[13px] font-semibold tracking-[0.12em] uppercase border-b border-white/5">
        <span className="inline-flex items-center gap-2 min-w-0 flex-1">
          <SportIcon sport={config.sport} className="text-[15px] shrink-0" />
          <span className="truncate">{t.metaLine || '\u00A0'}</span>
        </span>
        {state.matchOver ? (
          <span className="inline-flex items-center gap-1.5 text-white tracking-[0.16em] font-bold shrink-0 ml-3">
            FINAL
            {t.endReason && (
              <span className="text-[11px] text-white/70">· {t.endReason}</span>
            )}
          </span>
        ) : status ? (
          <span
            className="inline-flex items-center gap-1.5 font-bold shrink-0 ml-3"
            style={
              status.tone === 'accent' && status.side
                ? { color: teamColor(status.side) }
                : undefined
            }
          >
            {status.label}
          </span>
        ) : t.isLive ? (
          <span className="inline-flex items-center gap-1.5 text-neutral-400 shrink-0 ml-3">
            <span className="size-1.5 rounded-full bg-white animate-pulse-soft" />
            LIVE · {t.unitWord} {state.games.length}
          </span>
        ) : null}
      </div>
    </>
  );
}
