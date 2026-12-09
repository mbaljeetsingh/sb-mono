// Shared penalty-card render. BWF Law 16:
//  - yellow = warning
//  - red    = fault (point awarded to opponent — engine handles)
//  - black  = disqualification (engine ends the match)
// One rectangle per card, shaped to read as a real penalty card. Themes pick a
// size token to match their density.

import { cardsShown, type PenaltyCard } from '@sb/engine';
import { cx } from '../cx';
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

const KINDS: Record<PenaltyCard, { title: string; className: string }> = {
  yellow: {
    title: 'Yellow card',
    className:
      'inline-block rounded-[1px] bg-yellow-400 ring-1 ring-yellow-600/60',
  },
  red: {
    title: 'Red card',
    className: 'inline-block rounded-[1px] bg-red-600 ring-1 ring-red-900/60',
  },
  black: {
    title: 'Black card',
    className: 'inline-block rounded-[1px] bg-black ring-1 ring-neutral-300/40',
  },
};

/** Renders nothing until a side has been carded. */
export function PenaltyCards({
  cards,
  size = 'sm',
  className,
}: PenaltyCardsProps) {
  const shown = cardsShown(cards);
  if (!shown.length) return null;
  return (
    <span
      className={cx('inline-flex items-center gap-0.5 align-middle', className)}
    >
      {shown.map((card, i) => (
        <span
          // Index as key: the list only grows, in a fixed order
          key={i}
          className={cx(DIM[size], KINDS[card].className)}
          title={KINDS[card].title}
        />
      ))}
    </span>
  );
}
