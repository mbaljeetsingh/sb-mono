import { useMatchRow } from '@sb/sync/react';
import { Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TeamsHeading } from '@/components/teams-heading';
import { Text } from '@/components/ui/text';

/** Stand-in for the read-only viewer: the teams and "Score on this device". */
export function ScoreHere({
  matchId,
  onScoreHere,
}: {
  matchId: string;
  onScoreHere?: () => void;
}) {
  const { names } = useMatchRow(matchId);
  return (
    <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-background px-8">
      <TeamsHeading
        a={names.teamNames.a || 'Team A'}
        b={names.teamNames.b || 'Team B'}
        className="text-2xl"
      />
      {onScoreHere && (
        <Pressable
          accessibilityRole="button"
          onPress={onScoreHere}
          className="h-13 items-center justify-center rounded-2xl bg-secondary px-6 active:opacity-80"
        >
          <Text className="text-base font-semibold">Score on this device</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}
