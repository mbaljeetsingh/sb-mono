import { useLocalSearchParams } from 'expo-router';

import { MatchScreen } from '@/features/match/match-screen';

export default function MatchRoute() {
  const { id, wt } = useLocalSearchParams<{ id: string; wt?: string }>();
  return <MatchScreen matchId={id} writeToken={wt} />;
}
