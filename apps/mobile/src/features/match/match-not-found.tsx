import { router } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** A match id that doesn't exist, or a match its owner deleted. */
export function MatchNotFound({ isDeleted }: { isDeleted: boolean }) {
  return (
    <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-background px-8">
      <View className="size-14 items-center justify-center rounded-2xl bg-secondary">
        <Icon as={SearchX} size={28} />
      </View>
      <Text
        className="text-center text-2xl font-bold"
        accessibilityRole="header"
      >
        {isDeleted ? 'This match was deleted' : 'Match not found'}
      </Text>
      <Text className="text-center text-[15px] text-muted-foreground">
        {isDeleted
          ? 'Its owner removed it, with its score and links.'
          : 'Check the link, or start a new match.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/')}
        className="h-13 items-center justify-center rounded-2xl bg-primary px-6 active:opacity-90"
      >
        <Text className="text-base font-semibold text-primary-foreground">
          New match
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
