import {
  type Clearance,
  type CourtLayout,
  type End,
  keepInside,
  numeralPx,
  type Placement,
  spotRect,
} from '@sb/court';
import { Text, View } from 'react-native';

import { type CourtPaint, rectStyle } from './court-paint';
import { NamePlate, ReceivingChip, ServingChip } from './name-plate';

// What sits on the painted court as views: the score either side of the net
// and the players' plates, placed in pixels from the view box.

export type ChipLabels = { serving: string; receiving: string };

export function CourtNumerals({
  layout,
  px,
  paint,
  scores,
  courtMinPx,
}: {
  layout: CourtLayout;
  px: number;
  paint: CourtPaint;
  scores: Record<End, string>;
  courtMinPx: number;
}) {
  return (
    <>
      {(['near', 'far'] as const).map((end) => {
        const rect = layout.numerals[end];
        const size = numeralPx(rect, px, scores[end], courtMinPx);
        return (
          <View
            key={end}
            pointerEvents="none"
            style={[
              rectStyle(rect, px),
              { alignItems: 'center', justifyContent: 'center' },
            ]}
          >
            <Text
              allowFontScaling={false}
              style={{
                color: paint.numeral,
                fontSize: size,
                lineHeight: size * 1.02,
                fontWeight: '800',
                letterSpacing: -0.04 * size,
                fontVariant: ['tabular-nums'],
                textShadowColor: 'rgba(0,0,0,0.18)',
                textShadowOffset: { width: 0, height: 2 },
                textShadowRadius: 0,
              }}
            >
              {scores[end]}
            </Text>
          </View>
        );
      })}
    </>
  );
}

export function CourtPlates({
  layout,
  sport,
  placements,
  paint,
  px,
  fontPx,
  clearance,
  chipLabels,
}: {
  layout: CourtLayout;
  sport: string;
  placements: Placement[];
  paint: CourtPaint;
  px: number;
  fontPx: number;
  clearance: Clearance;
  chipLabels: ChipLabels;
}) {
  return (
    <>
      {placements
        .filter((p) => p.name.trim())
        .map((p) => {
          const rect = keepInside(
            spotRect(layout, p.spot),
            clearance,
            layout.court
          );
          return (
            <View
              key={`${p.side}-${p.name}-${JSON.stringify(p.spot)}`}
              pointerEvents="none"
              style={[
                rectStyle(rect, px),
                {
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.3 * fontPx,
                },
              ]}
            >
              <NamePlate
                side={p.side}
                name={p.name}
                em={fontPx}
                maxWidth={Math.max(rect.w * px, 7 * fontPx)}
              />
              {p.role === 'server' ? (
                <ServingChip
                  sport={sport}
                  label={chipLabels.serving}
                  em={0.55 * fontPx}
                />
              ) : p.role === 'receiver' ? (
                <ReceivingChip
                  label={chipLabels.receiving}
                  color={paint.numeral}
                  em={0.55 * fontPx}
                />
              ) : null}
            </View>
          );
        })}
    </>
  );
}
