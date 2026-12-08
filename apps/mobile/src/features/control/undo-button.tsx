import { Undo2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// Undo always says what it undoes, so a point given to the wrong team is
// caught before the next rally. Long-press opens score correction.

export function UndoButton({
  summary,
  onUndo,
  onCorrect,
  className,
}: {
  /** "Point to Arjun / Ravi, 14–12"; null when there is nothing to undo. */
  summary: string | null;
  onUndo: () => void;
  onCorrect: () => void;
  className?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        summary ? `Undo. ${summary}` : 'Undo. Nothing to undo yet'
      }
      accessibilityHint="Long-press to correct the score."
      accessibilityState={{ disabled: !summary }}
      onPress={() => summary && onUndo()}
      onLongPress={onCorrect}
      delayLongPress={450}
      className={cn(
        'h-14 min-w-0 flex-row items-center gap-2.5 rounded-2xl bg-foreground pr-3 pl-3.5 active:opacity-90',
        !summary && 'opacity-60',
        className
      )}
    >
      <Icon as={Undo2} size={20} className="text-background" />
      <View className="min-w-0 flex-1">
        <Text className="text-base leading-tight font-bold text-background">
          Undo
        </Text>
        <Text
          numberOfLines={1}
          className="text-xs font-medium text-background opacity-70"
        >
          {summary ?? 'Nothing to undo yet'}
        </Text>
      </View>
    </Pressable>
  );
}
