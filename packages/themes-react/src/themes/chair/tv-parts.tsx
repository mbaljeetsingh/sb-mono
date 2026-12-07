// Small pieces of Chair's TV board.

import type { SideKey } from '../../types';
import type { GameResult } from './chair-derive';
import { CHAIR, NUMERAL_FONT, u } from './chair-palette';

/** One dot per game needed to win the match, filled for each game won. A
 *  single-game match has nothing to count. */
export function GameDots({
  won,
  of,
  color,
}: {
  won: number;
  of: number;
  color: string;
}) {
  if (of < 2) return null;
  return (
    <span
      className="inline-flex shrink-0"
      style={{ gap: u(5), marginLeft: u(4) }}
      role="img"
      aria-label={`${won} of ${of}`}
    >
      {Array.from({ length: of }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: dots are positional
          key={i}
          className="rounded-full"
          style={{
            width: u(16),
            height: u(16),
            border: `${u(2)} solid ${color}`,
            background: i < won ? color : 'transparent',
          }}
        />
      ))}
    </span>
  );
}

/** The games so far, in board order: where tennis and padel (whose cards
 *  hold the point score) and hosts without the event log show the match
 *  instead of the run of play. */
export function ResultsLine({
  games,
  ends,
  label,
}: {
  games: GameResult[];
  ends: [SideKey, SideKey];
  label: string;
}) {
  if (games.length === 0) return null;
  return (
    <>
      <span style={{ fontSize: u(15), color: CHAIR.muted }}>{label}</span>
      {games.map((g) => (
        <span
          key={g.n}
          style={{
            ...NUMERAL_FONT,
            fontWeight: 700,
            fontSize: u(20),
            padding: `${u(3)} ${u(12)}`,
            borderRadius: u(8),
            color: g.isLive ? CHAIR.cardInk : CHAIR.text,
            background: g.isLive ? CHAIR.card : 'rgba(255,255,255,0.07)',
          }}
        >
          {g[ends[0]]}–{g[ends[1]]}
        </span>
      ))}
    </>
  );
}
