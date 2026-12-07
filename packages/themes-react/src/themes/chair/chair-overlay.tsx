// Chair, overlay: the flip-card score bug. Team names with the serve icon,
// the earlier games, the current score on flip cards, and the run of play
// under it. Sized for the 1920×1080 overlay frame; paints no page background,
// so OBS keys it over the camera.

import { useMemo } from 'react';
import { SportIcon } from '../../components/sport-icon';
import { runOfPlay } from '../../run-of-play';
import { SIDES } from '../../theme-state';
import type { ThemeProps } from '../../types';
import { useThemeState } from '../../use-theme-state';
import { cardValue, earlierGames } from './chair-derive';
import { CHAIR, NUMERAL_FONT, teamInk } from './chair-palette';
import { FlipCard, FlipKeyframes } from './flip-card';
import { RallyStrip } from './rally-strip';

const STRIP_W = 444;

export function ChairOverlay(props: ThemeProps) {
  const { state, config, events } = props;
  const t = useThemeState(props);
  const run = useMemo(
    () => (events ? runOfPlay(events, config) : null),
    [events, config]
  );
  const games = earlierGames(state, config);
  const columns = [
    '30px',
    'minmax(225px, max-content)',
    ...games.map(() => '42px'),
    '81px',
  ].join(' ');
  const footer = state.matchOver
    ? ['FINAL', t.endReason].filter(Boolean).join(' · ')
    : t.status?.label;
  const footerSide = state.matchOver
    ? null
    : (t.status?.side?.toLowerCase() as 'a' | 'b' | undefined);

  return (
    <div
      className="absolute top-[48px] left-[54px] flex flex-col gap-[6px] rounded-[21px] pt-[12px] pr-[21px] pb-[18px] pl-[12px] font-sans shadow-[0_9px_36px_rgba(0,0,0,0.4)]"
      style={{ background: CHAIR.bug, color: CHAIR.text }}
    >
      <FlipKeyframes />
      <div
        className="grid items-center gap-x-[18px] gap-y-[6px]"
        style={{ gridTemplateColumns: columns }}
      >
        {SIDES.map((side) => {
          const s = t.sides[side];
          const name = s.players.map((p) => p.name).join(' / ');
          return [
            <span
              key={`${side}-serve`}
              className="flex h-[72px] justify-center text-[25px]"
              style={{ color: teamInk(side) }}
            >
              {s.isServing && (
                <SportIcon sport={config.sport} className="self-center" />
              )}
            </span>,
            <span
              key={`${side}-name`}
              className="max-w-[420px] truncate text-[28.5px] font-bold"
              style={{ color: teamInk(side) }}
            >
              {name}
            </span>,
            ...games.map((g) => (
              <span
                key={`${side}-g${g.n}`}
                className="text-center text-[24px]"
                style={{
                  ...NUMERAL_FONT,
                  fontWeight: 600,
                  color:
                    g.isLive || g[side] > g[side === 'a' ? 'b' : 'a']
                      ? CHAIR.text
                      : CHAIR.muted,
                }}
              >
                {g[side]}
              </span>
            )),
            <FlipCard
              key={`${side}-card`}
              value={cardValue(t, state, config, side)}
              width="81px"
              height="66px"
              fontSize="47px"
              radius="10px"
              label={`${name}: ${s.score}`}
            />,
          ];
        })}
      </div>
      {run && (
        <div className="mt-[6px] pl-[18px]">
          <RallyStrip
            run={run}
            width={STRIP_W}
            height={24}
            maxStride={17.2}
            style={{ width: '100%', minWidth: STRIP_W, height: 24 }}
            isStretched
          />
        </div>
      )}
      {footer && (
        <div
          className="pl-[18px] text-[15px] font-bold tracking-[0.16em] uppercase"
          style={{ color: footerSide ? teamInk(footerSide) : CHAIR.muted }}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
