// Chair, on a big screen: the board the watch link shows on a TV. Large
// flip cards either side of the game title, team names with game dots over them, the court underneath seen from
// the umpire's chair with the players on it, and the run of play along the
// bottom. Laid out on a 1280×720 stage that scales to fit the screen, so it
// reads the same on a TV, a laptop or a tablet.

import { type CSSProperties, useMemo } from 'react';
import { SportIcon } from '../../components/sport-icon';
import { runOfPlay } from '../../run-of-play';
import type { ThemeProps } from '../../types';
import { useThemeState } from '../../use-theme-state';
import { cardValue, earlierGames, endsOf, headline } from './chair-derive';
import { CHAIR, NUMERAL_FONT, teamInk, u } from './chair-palette';
import { FlipCard, FlipKeyframes } from './flip-card';
import { GameDots, ResultsLine } from './tv-parts';
import { RallyStrip } from './rally-strip';
import { TiltedCourt } from './tilted-court';

const STAGE = {
  '--u': 'min(calc(100cqw / 1280), calc(100cqh / 720))',
  width: u(1280),
  height: u(720),
} as CSSProperties;

/** Card centres, either side of the title. */
const CARD_X = [422, 858];

export function ChairTv(props: ThemeProps) {
  const { state, config, events, teamNames, players } = props;
  const t = useThemeState(props);
  const run = useMemo(
    () => (events ? runOfPlay(events, config) : null),
    [events, config]
  );
  const ends = endsOf(state);
  const { title, detail } = headline(t, state, config);
  const status = state.matchOver ? null : t.status;
  const statusSide = status?.side?.toLowerCase() as 'a' | 'b' | undefined;

  return (
    <div
      className="absolute inset-0 overflow-hidden font-sans"
      style={{
        containerType: 'size',
        color: CHAIR.text,
        background: `radial-gradient(60% 60% at 50% 70%, ${CHAIR.nightGlow} 0%, ${CHAIR.night} 75%)`,
      }}
    >
      <FlipKeyframes />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={STAGE}
      >
        {ends.map((side, i) => {
          const s = t.sides[side];
          const name = s.players.map((p) => p.name).join(' / ');
          return (
            <div
              key={side}
              className="absolute flex -translate-x-1/2 flex-col items-center"
              style={{ left: u(CARD_X[i]!), top: u(34), gap: u(23) }}
            >
              <span
                className="flex items-center font-bold whitespace-nowrap"
                style={{
                  color: teamInk(side),
                  fontSize: u(26),
                  height: u(34),
                  gap: u(6),
                  maxWidth: u(400),
                }}
              >
                {s.isServing && (
                  <SportIcon
                    sport={config.sport}
                    className="shrink-0 text-[1.04em]"
                  />
                )}
                <span className="truncate">{name}</span>
                <GameDots
                  won={s.gamesWon}
                  of={config.gamesToWin}
                  color={teamInk(side)}
                />
              </span>
              <FlipCard
                value={cardValue(t, state, config, side)}
                width={u(190)}
                height={u(176)}
                fontSize={u(config.scoring === 'tennis' ? 118 : 132)}
                radius={u(10)}
                rings={{
                  width: u(10),
                  height: u(18),
                  border: u(2.5),
                  top: u(-9),
                }}
                label={`${name}: ${s.score}`}
              />
            </div>
          );
        })}
        <div
          className="absolute flex -translate-x-1/2 flex-col items-center text-center"
          style={{ left: u(640), top: u(110), width: u(240), gap: u(10) }}
        >
          <span style={{ ...NUMERAL_FONT, fontSize: u(30) }}>{title}</span>
          <span
            style={{ fontSize: u(18), color: CHAIR.muted, fontWeight: 500 }}
          >
            {detail}
          </span>
          {status && (
            <span
              className="font-bold tracking-[0.14em] uppercase"
              style={{
                fontSize: u(14),
                padding: `${u(4)} ${u(12)}`,
                borderRadius: u(99),
                color: statusSide ? CHAIR.cardInk : CHAIR.text,
                background: statusSide
                  ? teamInk(statusSide)
                  : 'rgba(255,255,255,0.1)',
              }}
            >
              {status.label}
            </span>
          )}
        </div>
        <TiltedCourt
          sport={config.sport}
          state={state}
          teamNames={teamNames}
          players={players}
          nearSide={ends[0]}
          area={{ x: 210, y: 262, w: 860, h: 372 }}
        />
        <div
          className="absolute flex -translate-x-1/2 items-center"
          style={{ left: u(640), bottom: u(26), gap: u(14) }}
        >
          {run ? (
            <>
              <span style={{ fontSize: u(15), color: CHAIR.muted }}>
                Run of play
              </span>
              <RallyStrip
                run={run}
                width={500}
                height={30}
                maxStride={19.3}
                style={{ width: u(500), height: u(30) }}
              />
            </>
          ) : (
            <ResultsLine
              games={earlierGames(state, config)}
              ends={ends}
              label={config.scoring === 'tennis' ? 'Sets' : 'Games'}
            />
          )}
        </div>
      </div>
    </div>
  );
}
