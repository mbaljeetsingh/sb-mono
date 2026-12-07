import type { RacquetState } from '@sb/engine';
import { Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { MatchView } from '@/features/viewer/use-match-view';

const REASONS = {
  walkover: 'walkover',
  retirement: 'retired',
  default: 'disqualified',
} as const;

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
  const loser = winner === 'A' ? 'B' : 'A';
  const reason =
    state.endReason && state.endReason !== 'normal'
      ? state.endReason === 'walkover'
        ? ' By walkover.'
        : ` ${who.team(loser)} ${REASONS[state.endReason]}.`
      : '';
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
            {who.team(winner).includes('/') ? ' win' : ' wins'}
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
