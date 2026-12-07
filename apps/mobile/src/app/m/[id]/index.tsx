import { useLocalSearchParams } from 'expo-router';

import { MatchScreen } from '@/features/match/match-screen';

export default function MatchRoute() {
  const { id, wt, score } = useLocalSearchParams<{
    id: string;
    wt?: string;
    score?: string;
  }>();
  return (
    <MatchScreen
      matchId={id}
      writeToken={wt}
      isScoreRequested={score === '1'}
    />
  );
}
