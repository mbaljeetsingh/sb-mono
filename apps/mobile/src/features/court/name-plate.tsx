import type { SideId } from '@sb/engine';
import { Text, View } from 'react-native';

import { SportIcon } from '@/components/sport-icon';
import { useColors } from '@/lib/theme';

// What stands on the court for a player: a dark plate with a team-colour bar
// (team colours straight on a mat measure 1.85–3.9:1; the plate keeps them
// legible on any floor), then a white Serving chip or a Receiving outline.
// Sizes scale with `em`, the plate's type size, which the court sets.

export function NamePlate({
  side,
  name,
  em,
  maxWidth,
}: {
  side: SideId;
  name: string;
  em: number;
  maxWidth: number;
}) {
  const c = useColors();
  return (
    <View
      style={{
        height: 1.7 * em,
        maxWidth,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 0.35 * em,
        borderRadius: 0.45 * em,
        backgroundColor: c.namePlate,
        paddingLeft: 0.35 * em,
        paddingRight: 0.55 * em,
      }}
    >
      <View
        style={{
          height: em,
          width: 0.25 * em,
          borderRadius: em,
          backgroundColor: side === 'A' ? c.teamAFill : c.teamBFill,
        }}
      />
      <Text
        numberOfLines={1}
        style={{
          flexShrink: 1,
          fontSize: em,
          fontWeight: '700',
          letterSpacing: -0.01 * em,
          color: c.namePlateForeground,
        }}
      >
        {name}
      </Text>
    </View>
  );
}

export function ServingChip({
  sport,
  label,
  em,
}: {
  sport: string;
  label: string;
  em: number;
}) {
  const c = useColors();
  return (
    <View
      style={{
        height: 2.2 * em,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 0.45 * em,
        borderRadius: 2 * em,
        backgroundColor: c.servingChip,
        paddingLeft: 0.6 * em,
        paddingRight: 0.85 * em,
      }}
    >
      <SportIcon
        sport={sport}
        size={1.3 * em}
        color={c.servingChipForeground}
      />
      <Text
        style={{
          fontSize: em,
          fontWeight: '700',
          color: c.servingChipForeground,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function ReceivingChip({
  label,
  color,
  em,
}: {
  label: string;
  color: string;
  em: number;
}) {
  return (
    <View
      style={{
        height: 2.2 * em,
        justifyContent: 'center',
        borderRadius: 2 * em,
        borderWidth: 1.5,
        borderColor: color,
        paddingHorizontal: 0.8 * em,
      }}
    >
      <Text style={{ fontSize: em, fontWeight: '700', color }}>{label}</Text>
    </View>
  );
}
