import { cardsShown, type CardCounts, type PenaltyCard } from '@sb/engine';
import { View } from 'react-native';

// A side's penalty cards, one small card each, the native counterpart of
// @sb/themes-react's PenaltyCards (which draws DOM). Real card colours, not
// theme tokens: they mean the same on every court.

const FILL: Record<PenaltyCard, string> = {
  yellow: '#facc15',
  red: '#dc2626',
  black: '#000000',
};
// The black card needs a light edge to read on a dark court.
const EDGE: Record<PenaltyCard, string> = {
  yellow: 'rgba(202, 138, 4, 0.6)',
  red: 'rgba(127, 29, 29, 0.6)',
  black: 'rgba(212, 212, 212, 0.5)',
};
const LABEL: Record<PenaltyCard, string> = {
  yellow: 'yellow',
  red: 'red',
  black: 'black',
};

/** Each card's size and the gap between them, for callers that budget room. */
export const CARD = { width: 8, height: 11, gap: 3 } as const;

/** Renders nothing until the side has been carded. */
export function PenaltyCards({
  cards,
  isVertical = false,
}: {
  cards: CardCounts;
  /** Stacked top to bottom, for the court's side rails. */
  isVertical?: boolean;
}) {
  const shown = cardsShown(cards);
  if (!shown.length) return null;
  return (
    <View
      accessible
      accessibilityLabel={`Penalty cards: ${shown.map((c) => LABEL[c]).join(', ')}`}
      style={{ flexDirection: isVertical ? 'column' : 'row', gap: CARD.gap }}
    >
      {shown.map((card, i) => (
        <View
          // Index as key: the list only grows, in a fixed order
          key={i}
          style={{
            width: CARD.width,
            height: CARD.height,
            borderRadius: 1,
            borderWidth: 1,
            backgroundColor: FILL[card],
            borderColor: EDGE[card],
          }}
        />
      ))}
    </View>
  );
}

/** Height a vertical stack of these cards takes; 0 when there are none. */
export const penaltyCardsHeight = (cards: CardCounts): number => {
  const count = cardsShown(cards).length;
  return count ? count * CARD.height + (count - 1) * CARD.gap : 0;
};
