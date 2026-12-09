import type { PenaltyCard } from './sheet-rules';

// What a side's penalty cards look like on the court and the overlays: one
// mark per card shown, mildest first (BWF Law 16: yellow warns, red gives
// the point away, black disqualifies). The counts are RacquetState.cards.

export type CardCounts = Record<PenaltyCard, number>;

const ORDER: readonly PenaltyCard[] = ['yellow', 'red', 'black'];

/** One entry per card shown, yellows then reds then black; empty until a
 *  side has been carded. */
export const cardsShown = (cards: CardCounts): PenaltyCard[] =>
  ORDER.flatMap((card) =>
    Array.from({ length: Math.max(0, cards[card]) }, () => card)
  );
