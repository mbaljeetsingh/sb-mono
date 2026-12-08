import { type RacquetState, serveSentence } from '@sb/engine';
import type { CourtSport } from '@sb/court';
import { View } from 'react-native';

import { SportIcon } from '@/components/sport-icon';
import { Text } from '@/components/ui/text';
import { Court } from '@/features/court/court';
import { useColors } from '@/lib/theme';
import type { MatchView } from './use-match-view';

/** A small court with who serves to whom, and the sentence that says it.
 *  Its tap zones are for scoring, and this screen only watches, so it takes
 *  no touches. */
export function ViewerCourt({
  view,
  state,
}: {
  view: MatchView;
  state: RacquetState;
}) {
  const colors = useColors();
  const { sport, who, row } = view;
  return (
    <View className="gap-3">
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="h-56"
      >
        <Court
          sport={sport as CourtSport}
          isDoubles={row.meta.isDoubles}
          orientation="landscape"
          nearSide="A"
          mode="scoring"
          seat={state}
          names={{
            teamNames: { a: who.team('A'), b: who.team('B') },
            playerNames: row.names.players,
          }}
          colorId={view.colorId}
        />
      </View>
      <View className="flex-row items-center gap-2">
        <SportIcon sport={sport} size={20} color={colors.foreground} />
        <Text className="flex-1 text-[17px]">
          {serveSentence(state, sport, who)}
        </Text>
      </View>
    </View>
  );
}
