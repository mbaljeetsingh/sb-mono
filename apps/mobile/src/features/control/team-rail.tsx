import type { RacquetState, SideId } from '@sb/engine';
import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { PenaltyCards } from '@/components/penalty-cards';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// The rail beside a team's end of the court: its name, read bottom to top,
// the games it has won as pips, any penalty cards and, in tennis and padel,
// its games in the set. Decoration over the tap zones, so touches pass
// through.

export type RailInfo = {
  side: SideId;
  name: string;
  gamesWon: number;
  gamesToWin: number;
  cards: RacquetState['cards']['a'];
  /** Games in the current set; tennis scoring only. */
  setGames: number | null;
  /** "Game point", "Match point"… while this team holds one. */
  point: string | null;
};

export const RAIL = 40;

export function TeamRail({
  rail,
  showPoint = false,
  maxLength = 240,
  style,
}: {
  rail: RailInfo;
  /** Carry the game-point flag here (compact portrait has no room above). */
  showPoint?: boolean;
  /** Longest the turned name may run, so it leaves room for the pips. */
  maxLength?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const isA = rail.side === 'A';
  const hasPoint = showPoint && !!rail.point;
  const tone = isA ? 'text-team-a-text' : 'text-team-b-text';
  const label = hasPoint ? `${rail.point}, ${rail.name}` : rail.name;
  return (
    <View
      pointerEvents="none"
      className="absolute items-center justify-center gap-3.5"
      style={style}
    >
      <VerticalLabel
        label={label}
        className={cn(
          'text-sm font-bold',
          hasPoint
            ? isA
              ? 'text-team-a-fill-foreground'
              : 'text-team-b-fill-foreground'
            : tone
        )}
        pill={hasPoint ? (isA ? 'bg-team-a-fill' : 'bg-team-b-fill') : null}
        maxLength={maxLength}
      />
      {rail.setGames !== null && (
        <Text
          className={cn(
            'text-lg leading-none font-extrabold tabular-nums',
            tone
          )}
        >
          {rail.setGames}
        </Text>
      )}
      <View className="gap-1.5">
        {Array.from({ length: rail.gamesToWin }, (_, i) => (
          <View
            // Index as key: the n-th pip is the n-th game won
            key={i}
            className={cn(
              'size-2.5 rounded-full border-2',
              isA ? 'border-team-a-text' : 'border-team-b-text',
              i < rail.gamesWon && (isA ? 'bg-team-a-text' : 'bg-team-b-text')
            )}
          />
        ))}
      </View>
      <PenaltyCards cards={rail.cards} isVertical />
    </View>
  );
}

/** Text turned to read bottom to top. RN rotates after layout, so the label
 *  is measured flat, off to the side, and its box sized to the turned text. */
function VerticalLabel({
  label,
  className,
  pill,
  maxLength,
}: {
  label: string;
  className: string;
  pill: string | null;
  maxLength: number;
}) {
  const [natural, setNatural] = useState(0);
  const pad = pill ? 43 : 0;
  const length = Math.min(natural + pad, maxLength);
  const thick = pill ? 26 : 20;
  return (
    <View style={{ width: RAIL, height: length }}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', width: 2000, opacity: 0 }}
      >
        <Text
          className={className}
          style={{ alignSelf: 'flex-start' }}
          onLayout={(e) => setNatural(Math.ceil(e.nativeEvent.layout.width))}
        >
          {label}
        </Text>
      </View>
      {natural > 0 && (
        <View
          className={cn(
            'flex-row items-center justify-center gap-1.5',
            pill && 'rounded-full px-3',
            pill
          )}
          style={{
            position: 'absolute',
            width: length,
            height: thick,
            left: (RAIL - length) / 2,
            top: (length - thick) / 2,
            transform: [{ rotate: '-90deg' }],
          }}
        >
          {pill && <Icon as={Flag} size={13} className={className} />}
          <Text numberOfLines={1} className={cn('shrink', className)}>
            {label}
          </Text>
        </View>
      )}
    </View>
  );
}
