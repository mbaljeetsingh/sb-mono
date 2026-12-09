import { courtLayout, fitCourt } from '@sb/court';
import { halfOrder, type SideId } from '@sb/engine';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { penaltyCardsHeight } from '@/components/penalty-cards';
import { Court, type CourtProps } from '@/features/court/court';
import { RAIL, type RailInfo, TeamRail } from './team-rail';

// The court as the scoring surface: <Court> fills the box and its two halves
// take the taps, the team rails hug the drawing's sides, and the scorer-lock
// overlay sits over it all. `below` is laid out at the drawing's width, so
// Undo and Match line up under the court's two ends. Mirrors apps/web's
// scoring-court.tsx.

export type ScoringCourtModel = Omit<
  CourtProps,
  'orientation' | 'mode' | 'style'
>;

// Room kept each side of the court for its rails. A portrait court is
// width-bound on a phone, so its rails tuck into the net-post margin.
const PAD = { portrait: 36, landscape: 48 } as const;

// The cards' stack and the rail's gap above it (gap-3.5), taken from the
// name's length so a carded side's pips still fit.
const cardsRoom = (rail: RailInfo) => {
  const height = penaltyCardsHeight(rail.cards);
  return height ? height + 14 : 0;
};

export function ScoringCourt({
  court,
  orientation,
  rails,
  showPointInRail = false,
  overlay,
  below,
}: {
  court: ScoringCourtModel;
  orientation: 'portrait' | 'landscape';
  rails: Record<SideId, RailInfo>;
  showPointInRail?: boolean;
  overlay?: ReactNode;
  below?: ReactNode;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const layout = courtLayout(court.sport, court.isDoubles, orientation);
  const pad = PAD[orientation];
  const fit = fitCourt(layout.view, {
    width: size.width - 2 * pad,
    height: size.height,
  });
  // The halves split across the net, except squash's, which split its one
  // court left and right: top/bottom halves put both rails on the left.
  const isStacked = (orientation === 'portrait') !== layout.isSquash;
  const [first, second] = halfOrder(
    orientation,
    layout.isSquash,
    court.nearSide
  );
  // Rails hug the court's lines, not the drawing's edge, where the drawing
  // has net posts beside them.
  const inset =
    fit && orientation === 'portrait' && !layout.isSquash
      ? layout.margin.across * fit.px - 4
      : 0;
  const w = (fit?.width ?? 0) - 2 * inset;
  const h = fit?.height ?? 0;
  const left = size.width / 2 - w / 2 - RAIL;
  const top = size.height / 2 - h / 2;
  const railBox = (slot: 0 | 1) =>
    isStacked
      ? {
          left,
          width: RAIL,
          top: slot === 0 ? top : size.height / 2,
          height: h / 2,
        }
      : {
          left: slot === 0 ? left : size.width / 2 + w / 2,
          width: RAIL,
          top,
          height: h,
        };

  return (
    <View className="min-h-0 flex-1">
      <View
        className="relative min-h-0 flex-1"
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== size.width || height !== size.height)
            setSize({ width, height });
        }}
      >
        <Court
          {...court}
          orientation={orientation}
          mode="scoring"
          style={{ marginHorizontal: pad }}
        />
        {fit &&
          ([first, second] as const).map((side, i) => (
            <TeamRail
              key={side}
              rail={rails[side]}
              showPoint={showPointInRail}
              maxLength={
                (isStacked ? h / 2 : h) -
                24 -
                rails[side].gamesToWin * 16 -
                cardsRoom(rails[side])
              }
              style={railBox(i === 0 ? 0 : 1)}
            />
          ))}
        {overlay}
      </View>
      {below && (
        <View
          className="max-w-full self-center"
          style={{ width: fit?.width || undefined }}
        >
          {below}
        </View>
      )}
    </View>
  );
}
