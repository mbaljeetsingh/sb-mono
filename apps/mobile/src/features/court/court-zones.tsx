import {
  type CourtLayout,
  type CourtSide,
  type CourtZone,
  endOf,
  scoringZone,
  spotRect,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useColors } from '@/lib/theme';
import { rectStyle } from './court-paint';

// The court's tap zones, over the drawing. Full-area zones with their own
// geometry are the sanctioned exception to "primitives over raw views".

type ZoneProps = {
  layout: CourtLayout;
  nearSide: SideId;
  teamNames: Record<SideId, string>;
  isDisabled: boolean;
  onZone?: (zone: CourtZone) => void;
  zoneLabel?: (zone: CourtZone) => string;
};

/** Scoring: each half of the area around the court awards its team the
 *  rally, so a tap beside the court still counts. */
export function HalfZones({
  layout,
  nearSide,
  teamNames,
  isDisabled,
  onZone,
  zoneLabel,
}: ZoneProps) {
  return (
    <>
      {(['A', 'B'] as const).map((side) => {
        const zone = scoringZone(layout, endOf(side, nearSide));
        return (
          <Pressable
            key={side}
            accessibilityRole="button"
            accessibilityLabel={
              zoneLabel?.({ kind: 'half', side }) ??
              `Rally to ${teamNames[side]}`
            }
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onZone?.({ kind: 'half', side })}
            style={({ pressed }) => ({
              position: 'absolute',
              left: `${zone.x * 100}%`,
              top: `${zone.y * 100}%`,
              width: `${zone.w * 100}%`,
              height: `${zone.h * 100}%`,
              backgroundColor: pressed ? 'rgba(127,127,127,0.08)' : undefined,
            })}
          />
        );
      })}
    </>
  );
}

const sameZone = (a: CourtZone | null | undefined, b: CourtZone) =>
  !!a && JSON.stringify(a) === JSON.stringify(b);

/** Setup: one button per service court. `renderBox` draws into a court (an
 *  Add prompt) under its button. */
export function BoxZones({
  layout,
  px,
  nearSide,
  teamNames,
  isDisabled,
  onZone,
  zoneLabel,
  selectedZone,
  renderBox,
}: ZoneProps & {
  px: number;
  selectedZone?: CourtZone | null;
  renderBox?: (zone: CourtZone) => ReactNode;
}) {
  const c = useColors();
  return (
    <>
      {(['A', 'B'] as const).flatMap((side) =>
        (['right', 'left'] as CourtSide[]).map((court) => {
          const zone: CourtZone = { kind: 'box', side, court };
          const rect = spotRect(layout, {
            kind: 'court',
            end: endOf(side, nearSide),
            court,
          });
          const isSelected = sameZone(selectedZone, zone);
          return (
            <View key={`${side}-${court}`} style={rectStyle(rect, px)}>
              {renderBox?.(zone)}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  zoneLabel?.(zone) ?? `${teamNames[side]}, ${court} court`
                }
                accessibilityState={{ selected: isSelected }}
                disabled={isDisabled}
                onPress={() => onZone?.(zone)}
                style={({ pressed }) => ({
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 6,
                  backgroundColor: pressed
                    ? 'rgba(255,255,255,0.06)'
                    : undefined,
                  borderWidth: isSelected ? 3 : 0,
                  borderColor: side === 'A' ? c.teamAFill : c.teamBFill,
                })}
              />
            </View>
          );
        })
      )}
    </>
  );
}
