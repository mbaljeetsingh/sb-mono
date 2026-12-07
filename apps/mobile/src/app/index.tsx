import { useLocalSearchParams } from 'expo-router';

import { SetupScreen } from '@/features/setup/setup-screen';

export default function SetupRoute() {
  const { rematch } = useLocalSearchParams<{ rematch?: string }>();
  // Keyed so a rematch starts from a fresh court.
  return <SetupScreen key={rematch ?? 'new'} rematchId={rematch} />;
}
