// Scorecard — scoreboard styled like a printed tournament program. Tabulates
// every game in a column-per-game grid (G1 / G2 / G3 / GAMES), with rows for
// each team. Reads like a paper scoresheet on the clubhouse TV.
//
// Calm + structured: no LIVE pulse, no animations. Active state surfaces as
// a small caption strip above the table.
//
// Sizing is fluid (clamp + vmin/vw/vh) so the table fits any viewport from a
// portrait phone to a wall TV without horizontal scroll.

import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { cx } from '../cx';
import { formatLineOf, type GameCell, SIDES } from '../theme-state';
import type { SideKey, ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

// Three tiers: live column in team colour (set inline), a game this side won in
// full black, a game they lost dimmed. Emphasising the winner per cell is what
// turns the grid from "numbers in boxes" into a readable scoresheet.
const cellTone = (cell: GameCell, side: SideKey) => {
  if (cell.isCurrent) return '';
  return cell.winner === side
    ? 'text-neutral-950 font-bold'
    : 'text-neutral-400';
};

export function Scorecard(props: ThemeProps) {
  const { state, config } = props;
  const t = useThemeState(props);
  const { status, cells } = t;

  // One column per game actually played (or in progress). No empty
  // placeholders — the layout grows as games roll in instead of pre-allocating
  // empty G3 slots. The trailing column is the games-won total, BO5+ only.
  // Score columns are fluid: ~52px on a phone, 90px on a TV.
  const gridTemplate = `minmax(0,1fr) repeat(${cells.length}, clamp(52px,10vw,90px))${
    t.withStanding ? ' clamp(56px,11vw,100px)' : ''
  }`;

  return (
    <div className="absolute inset-0 bg-stone-50 text-neutral-950 overflow-hidden font-sans">
      <div className="absolute inset-0 flex flex-col px-[clamp(14px,4vw,64px)] py-[clamp(12px,3vh,48px)]">
        {/* Header */}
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
            <span className="text-neutral-900 shrink-0">{status.label}</span>
          ) : t.isLive ? (
            <span className="shrink-0">
              {t.unitWord} {state.games.length} · LIVE
            </span>
          ) : null}
        </div>

        {/* Centered table */}
        <div className="my-auto min-h-0">
          {/* Column headers (G1 G2 ...). Hidden in single-game formats. */}
          {config.gamesToWin > 1 && (
            <div
              className="grid items-end gap-x-[clamp(8px,1.5vw,24px)] mb-2 pb-2 border-b border-neutral-300"
              style={{ gridTemplateColumns: gridTemplate }}
            >
              <div />
              {cells.map((c) => (
                <div
                  key={c.n}
                  className={cx(
                    'text-center text-[clamp(9px,1.2vmin,11px)] font-bold tracking-[0.16em] text-neutral-500 uppercase',
                    c.isCurrent && 'text-neutral-900'
                  )}
                >
                  G{c.n}
                </div>
              ))}
              {t.withStanding && (
                <div className="text-center text-[clamp(9px,1.2vmin,11px)] font-bold tracking-[0.16em] text-neutral-900 uppercase">
                  Games
                </div>
              )}
            </div>
          )}

          {/* Per-team rows */}
          {SIDES.map((side) => {
            const s = t.sides[side];
            // No SERVING caption — the marker next to the name carries it, the
            // way a printed scoresheet marks service with a tick, not a word.
            const caption = s.isMatchWinner
              ? 'WINNER'
              : s.isLastGameWinner
                ? t.wonLabel
                : null;
            return (
              <div
                key={side}
                className="grid items-center gap-x-[clamp(8px,1.5vw,24px)] py-[clamp(6px,1.5vh,16px)] border-b border-neutral-200 last:border-b-0"
                style={{ gridTemplateColumns: gridTemplate }}
              >
                {/* Name + side caption */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="size-2 rounded-sm shrink-0"
                      style={{ background: s.color }}
                    />
                    <span className="text-[clamp(15px,3vmin,28px)] leading-tight tracking-tight uppercase truncate min-w-0">
                      <PlayerNames
                        players={s.players}
                        separatorClassName="mx-1.5 text-neutral-400 font-normal"
                        tones={{
                          server: 'font-bold text-neutral-950',
                          partner: 'text-neutral-400 font-medium',
                          idle: 'text-neutral-900 font-semibold',
                        }}
                      />
                    </span>
                    {s.isServing && (
                      <ServeMarker
                        color={s.color}
                        size="sm"
                        animate={false}
                        className="shrink-0"
                      />
                    )}
                    {caption && (
                      <span
                        className="text-[clamp(8px,1.1vmin,10px)] font-bold tracking-[0.18em] uppercase shrink-0"
                        style={{ color: s.color }}
                      >
                        · {caption}
                      </span>
                    )}
                    <PenaltyCards
                      cards={s.cards}
                      size="sm"
                      className="shrink-0"
                    />
                  </div>
                </div>
                {/* Per-game scores */}
                {cells.map((c) => (
                  <div key={c.n} className="text-center">
                    <span
                      className={cx(
                        'score leading-none tabular-nums text-[clamp(24px,5vmin,44px)]',
                        cellTone(c, side)
                      )}
                      style={c.isCurrent ? { color: s.color } : undefined}
                    >
                      {c[side]}
                    </span>
                  </div>
                ))}
                {/* Games-won total (BO5+ only) */}
                {t.withStanding && (
                  <div className="text-center">
                    <span
                      className={cx(
                        'score inline-flex items-center justify-center rounded-[3px] px-[clamp(4px,1vmin,10px)] leading-none tabular-nums text-[clamp(24px,5vmin,44px)]',
                        s.gamesWon > 0
                          ? 'text-white'
                          : 'bg-neutral-200/80 text-neutral-400'
                      )}
                      style={
                        s.gamesWon > 0 ? { background: s.color } : undefined
                      }
                    >
                      {s.gamesWon}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-end gap-3 text-[clamp(9px,1.2vmin,11px)] text-neutral-500 tracking-[0.14em] font-semibold uppercase shrink-0">
          <span className="truncate">{formatLineOf(config)}</span>
          <span className="shrink-0">SCOREBOARD APP</span>
        </div>
      </div>
    </div>
  );
}
