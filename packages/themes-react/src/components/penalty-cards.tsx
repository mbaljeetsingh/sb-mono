// Shared penalty-card render. BWF Law 16:
//  - yellow = warning
//  - red    = fault (point awarded to opponent — engine handles)
//  - black  = disqualification (engine ends the match)
// One rectangle per card, shaped to read as a real penalty card. Themes pick a
// size token to match their density.

import { cx, range } from '../cx';
import type { Cards } from '../theme-state';

export type PenaltyCardsProps = {
  cards: Cards;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
};

const DIM = {
  xs: 'h-[10px] w-[7px]',
  sm: 'h-[12px] w-[8px]',
  md: 'h-[13px] w-[9px]',
} as const;

const KINDS = [
  {
    key: 'yellow',
    title: 'Yellow card',
    className:
      'inline-block rounded-[1px] bg-yellow-400 ring-1 ring-yellow-600/60',
  },
  {
    key: 'red',
    title: 'Red card',
    className: 'inline-block rounded-[1px] bg-red-600 ring-1 ring-red-900/60',
  },
  {
    key: 'black',
    title: 'Black card',
    className: 'inline-block rounded-[1px] bg-black ring-1 ring-neutral-300/40',
  },
] as const;

/** Renders nothing until a side has been carded. */
export function PenaltyCards({
  cards,
  size = 'sm',
  className,
}: PenaltyCardsProps) {
  if (!cards.yellow && !cards.red && !cards.black) return null;
  return (
    <span
      className={cx('inline-flex items-center gap-0.5 align-middle', className)}
    >
      {KINDS.flatMap((kind) =>
        range(cards[kind.key]).map((i) => (
          <span
            key={`${kind.key[0]}${i}`}
            className={cx(DIM[size], kind.className)}
            title={kind.title}
          />
        ))
      )}
    </span>
  );
}
