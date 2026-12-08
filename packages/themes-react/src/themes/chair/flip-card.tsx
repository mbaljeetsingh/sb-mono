// A ring-bound flip card, like the hand-turned scoreboard on a club hall's
// umpire chair. A new value flips in from the hinge; prefers-reduced-motion
// swaps the flip for a plain change.

import type { CSSProperties } from 'react';
import { CHAIR, NUMERAL_FONT } from './chair-palette';

const KEYFRAMES = `
@keyframes sb-chair-flip {
  from { transform: perspective(40em) rotateX(-88deg); opacity: 0.35; }
  to { transform: none; opacity: 1; }
}
.sb-chair-flip {
  display: inline-block;
  transform-origin: 50% 50%;
  animation: sb-chair-flip 380ms cubic-bezier(0.2, 0.7, 0.3, 1) both;
}
@media (prefers-reduced-motion: reduce) {
  .sb-chair-flip { animation: none; }
}`;

/** The flip keyframes, once per document (React hoists and dedupes it). */
export function FlipKeyframes() {
  return (
    <style href="sb-chair-flip" precedence="default">
      {KEYFRAMES}
    </style>
  );
}

export type FlipCardProps = {
  value: string;
  /** Lengths, so a card can be sized in px or in the board's stage units. */
  width: string;
  height: string;
  fontSize: string;
  radius: string;
  /** Rings (and the sheet showing underneath) for the large cards; the bug's
   *  small cards are a single plate. */
  rings?: { width: string; height: string; border: string; top: string };
  label?: string;
};

export function FlipCard({
  value,
  width,
  height,
  fontSize,
  radius,
  rings,
  label,
}: FlipCardProps) {
  const card: CSSProperties = {
    width,
    height,
    fontSize,
    borderRadius: radius,
    background: CHAIR.card,
    color: CHAIR.cardInk,
    boxShadow: rings
      ? '0 0.07em 0.17em rgba(0,0,0,0.4), inset 0 -2px 0 rgba(0,0,0,0.08)'
      : '0 0.09em 0.25em rgba(0,0,0,0.35)',
    ...NUMERAL_FONT,
  };
  return (
    <span
      className="relative isolate flex shrink-0 items-center justify-center leading-none tracking-[-0.04em]"
      style={card}
      role="img"
      aria-label={label ?? value}
    >
      {rings && (
        <span
          className="absolute -z-10"
          style={{
            left: '2%',
            right: '2%',
            bottom: '-3.4%',
            height: '5%',
            borderRadius: `0 0 ${radius} ${radius}`,
            background: CHAIR.cardUnder,
          }}
        />
      )}
      {rings &&
        ['25%', '75%'].map((left) => (
          <span
            key={left}
            className="absolute -translate-x-1/2"
            style={{
              left,
              top: rings.top,
              width: rings.width,
              height: rings.height,
              borderRadius: rings.width,
              border: `${rings.border} solid ${CHAIR.muted}`,
            }}
          />
        ))}
      <span key={value} className="sb-chair-flip relative top-[0.015em]">
        {value}
      </span>
      <span
        className="absolute inset-x-0 top-1/2 h-[max(1.5px,0.012em)] -translate-y-1/2"
        style={{ background: 'rgba(22, 27, 44, 0.26)' }}
      />
    </span>
  );
}
