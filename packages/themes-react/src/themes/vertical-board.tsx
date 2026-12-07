// Vertical Board — a full-bleed panel board for a phone or tablet propped up
// beside the court, which is how most club matches actually get a scoreboard
// (ROADMAP E1.38 kiosk mode). Portrait is the primary orientation, so the two
// sides stack as full-width panels; in landscape they become halves and the
// same board runs on a TV.
//
// The distinguishing move is that each side owns a *panel*, not a text block:
// its colour fills the whole area behind its score. The split-halves themes
// share one black field and mark sides with small colour accents, which works
// on a broadcast feed but loses at 20 metres in a bright hall. Filling the area
// means the side identity survives even when the digits are the only thing
// still legible.
//
// Serving side lifts its panel's fill; the other recedes. That single change —
// rather than a chip or a dot — is what a spectator reads from across the hall.

import type { CSSProperties } from 'react';
import { GameCells } from '../components/game-cells';
import { PenaltyCards } from '../components/penalty-cards';
import { PlayerNames } from '../components/player-names';
import { ServeMarker } from '../components/serve-marker';
import { SportIcon } from '../components/sport-icon';
import { bestOfLabel, SIDES, type SideView, teamColor } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

// Panel fill: the serving side reads brighter. A colour-mix on the team colour
// rather than two hardcoded values, so it tracks a palette change.
const panelStyle = (s: SideView): CSSProperties => ({
  background: s.isServing
    ? `linear-gradient(180deg, color-mix(in srgb, ${s.color} 34%, #07090c), color-mix(in srgb, ${s.color} 14%, #07090c))`
    : `linear-gradient(180deg, color-mix(in srgb, ${s.color} 10%, #07090c), #07090c)`,
});

export function VerticalBoard(props: ThemeProps) {
  const { state, config, teamNames, meta } = props;
  const t = useThemeState(props);
  const { status } = t;

  const headMeta = [
    meta?.sportLabel,
    config.gamesToWin === 1 ? `SINGLE ${t.unitWord}` : bestOfLabel(config),
    meta?.category,
    meta?.round,
    meta?.courtLabel,
  ]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden bg-[#07090c] font-sans text-white">
      {/* Slim header. On a propped tablet this is the strip nobody looks at, so
          it gets the least ink and the least height. */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-[clamp(10px,3vw,32px)] py-[clamp(5px,1.2vh,14px)] text-[clamp(9px,1.3vmin,13px)] font-bold tracking-[0.18em] text-white/55 uppercase">
        <span className="inline-flex min-w-0 items-center gap-2">
          <SportIcon
            sport={config.sport}
            className="shrink-0 text-[clamp(13px,2vmin,19px)]"
          />
          <span className="truncate">{headMeta}</span>
        </span>
        {state.matchOver ? (
          <span className="inline-flex shrink-0 items-center gap-2 text-white">
            FINAL
            {t.endReason && (
              <span className="text-[clamp(8px,1.1vmin,11px)] font-semibold text-white/50">
                · {t.endReason}
              </span>
            )}
          </span>
        ) : t.isLive ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-white/75">
            <span
              className="size-[clamp(5px,0.9vmin,9px)] rounded-full animate-pulse-soft"
              style={{ background: 'var(--color-live, #ff5347)' }}
            />
            LIVE
            {config.gamesToWin > 1 && (
              <span className="text-white/45">
                · {t.unitInitial}
                {state.games.length}
              </span>
            )}
          </span>
        ) : null}
      </div>

      {/* Panels: stacked in portrait, halved in landscape */}
      <div className="grid min-h-0 flex-1 portrait:grid-rows-2 landscape:grid-cols-2">
        {SIDES.map((side) => {
          const s = t.sides[side];
          // No SERVING caption: the brightened panel fill is this theme's serve
          // signal and the marker beside the name is the shared convention — a
          // word on top of both is the third redundant encoding of one fact.
          const caption = s.isMatchWinner
            ? 'WINNER'
            : s.isLastGameWinner
              ? t.wonLabel
              : null;
          const hasCards = s.cards.yellow + s.cards.red + s.cards.black > 0;
          return (
            <div
              key={side}
              className="relative flex min-h-0 min-w-0 flex-col justify-between px-[clamp(12px,3vw,40px)] py-[clamp(8px,2vh,28px)] transition-all duration-200 portrait:border-b portrait:border-white/10 portrait:last:border-b-0 landscape:border-r landscape:border-white/10 landscape:last:border-r-0"
              style={panelStyle(s)}
            >
              {/* Identity row: code plate + name. Fixed at the panel top so the
                  numeral below always occupies the same place on both panels. */}
              <div className="flex min-w-0 items-center gap-[clamp(6px,1.4vmin,16px)]">
                <span
                  className="score inline-flex shrink-0 items-center justify-center rounded-[clamp(3px,0.6vmin,6px)] px-[clamp(6px,1.3vmin,15px)] py-[clamp(2px,0.6vmin,7px)] text-[clamp(14px,2.4vmin,30px)] font-bold tracking-[0.05em] text-white uppercase"
                  style={{ background: s.color }}
                >
                  {s.code}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[clamp(14px,2.4vmin,32px)] leading-tight font-semibold tracking-tight uppercase">
                    <PlayerNames
                      players={s.players}
                      separatorClassName="mx-[0.4em] font-normal text-white/30"
                      tones={{
                        server: 'font-extrabold text-white',
                        partner: 'font-medium text-white/50',
                        idle: 'font-semibold text-white/90',
                      }}
                    />
                  </div>
                  {(s.isServing || caption || hasCards) && (
                    <div className="mt-[clamp(1px,0.4vh,4px)] flex items-center gap-[clamp(4px,1vmin,10px)] text-[clamp(8px,1.1vmin,12px)] font-bold tracking-[0.2em] text-white/75 uppercase">
                      {s.isServing && <ServeMarker color={s.color} size="md" />}
                      {caption && <span>{caption}</span>}
                      <PenaltyCards
                        cards={s.cards}
                        size="md"
                        className="shrink-0"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* The number. Sized off the smaller axis so it fills a portrait
                  panel and a landscape half equally hard. */}
              <div className="score flex min-h-0 flex-1 items-center justify-center leading-[0.82] tabular-nums portrait:text-[clamp(110px,min(26vh,54vw),340px)] landscape:text-[clamp(96px,min(46vh,26vw),300px)]">
                {s.score}
              </div>

              {/* Per-game history pinned to the panel foot, with the standing
                  number only when BO5+ makes it worth the space. */}
              <div className="flex items-center justify-between gap-3">
                {config.gamesToWin > 1 ? (
                  <GameCells
                    state={state}
                    side={side}
                    color={s.color}
                    size="lg"
                    includeCurrent={t.showsPointTier}
                  />
                ) : (
                  <span aria-hidden="true" />
                )}
                {t.withStanding && (
                  <span className="inline-flex shrink-0 items-baseline gap-[clamp(3px,0.8vmin,8px)]">
                    <span className="text-[clamp(8px,1.1vmin,12px)] font-bold tracking-[0.18em] text-white/45 uppercase">
                      Games
                    </span>
                    <span className="score text-[clamp(20px,3.4vmin,42px)] leading-none tabular-nums text-white">
                      {s.gamesWon}
                    </span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Status band across the full width, below both panels */}
      {status && !state.matchOver ? (
        <div
          className="flex shrink-0 items-center justify-center gap-[clamp(6px,1.5vmin,16px)] py-[clamp(4px,1vh,12px)] text-[clamp(10px,1.6vmin,17px)] font-bold tracking-[0.24em] text-white uppercase"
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
      ) : meta?.sponsorName || meta?.venue ? (
        <div className="flex shrink-0 items-center justify-center border-t border-white/10 py-[clamp(4px,1vh,12px)] text-[clamp(8px,1.1vmin,12px)] font-bold tracking-[0.2em] text-white/45 uppercase">
          {meta.sponsorName || meta.venue}
        </div>
      ) : null}
    </div>
  );
}
