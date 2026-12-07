import { useLocalSearchParams } from 'expo-router';

import { ControlScreen } from '@/features/control/control-screen';

export default function ControlRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ControlScreen matchId={id} />;
}
