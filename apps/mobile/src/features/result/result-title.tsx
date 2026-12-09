import { endReasonText, type RacquetState, winVerb } from '@sb/engine';
import { Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { MatchView } from '@/features/viewer/use-match-view';

/** "Arjun / Ravi win", the format, and how it ended if not on points. */
export function ResultTitle({
  view,
  state,
}: {
  view: MatchView;
  state: RacquetState;
}) {
  const { who } = view;
  const winner = state.winner;
  const ended = endReasonText(state, who.team);
  const reason = ended ? ` ${ended}` : '';
  return (
    <View className="gap-1">
      <Text
        accessibilityRole="header"
        className="text-[34px] leading-[40px] font-bold tracking-tight"
      >
        {winner ? (
          <>
            <RNText
              className={
                winner === 'A' ? 'text-team-a-text' : 'text-team-b-text'
              }
            >
              {who.team(winner)}
            </RNText>
            {` ${winVerb(who.team(winner))}`}
          </>
        ) : (
          'Match over'
        )}
      </Text>
      <Text className="text-[17px] text-muted-foreground">
        {view.description}
        {reason}
        {view.courtLabel ? ` ${view.courtLabel}.` : ''}
      </Text>
    </View>
  );
}
