import type { RacquetState, SideId } from '@sb/engine';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';

// Timeouts and suspensions pause scoring, so they say so above the court.
// (Another scorer can call them from the web's events sheet.)
export function PauseBanner({
  timeout,
  isSuspended,
  name,
  onEndTimeout,
}: {
  timeout: RacquetState['timeout'];
  isSuspended: boolean;
  name: (side: SideId) => string;
  onEndTimeout: () => void;
}) {
  return (
    <>
      {timeout && (
        <View className="flex-row items-center justify-between bg-warning-soft px-4 py-1.5">
          <Text className="text-xs font-bold tracking-wider text-warning uppercase">
            Timeout · {name(timeout.side)} · {timeout.kind}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onEndTimeout}
            hitSlop={8}
          >
            <Text className="text-xs font-bold text-warning underline">
              End
            </Text>
          </Pressable>
        </View>
      )}
      {isSuspended && (
        <View className="bg-danger-soft px-4 py-2">
          <Text className="text-xs font-bold tracking-wider text-danger uppercase">
            Match suspended
          </Text>
        </View>
      )}
    </>
  );
}
