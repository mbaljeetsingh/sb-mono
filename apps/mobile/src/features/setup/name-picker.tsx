import { suggestNames } from '@sb/sync';
import { UserMinus, UserPlus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useColors } from '@/lib/theme';

// Where a tapped box asks for a name: a sheet with a name field over the
// recent players, filtered as you type. Return or "Use …" places the typed
// name; a recent name places itself; its × forgets it (Undo in a toast).

const fold = (s: string) => s.trim().toLowerCase();

export function NamePicker({
  isOpen,
  title,
  description,
  initialName,
  recentNames,
  exclude,
  onPick,
  onForget,
  onRemove,
  onClose,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  initialName: string;
  recentNames: string[];
  /** Names already on court; hidden from the list. */
  exclude: string[];
  onPick: (name: string) => void;
  onForget: (name: string) => void;
  /** Present when the box holds a player. */
  onRemove?: () => void;
  onClose: () => void;
}) {
  const c = useColors();
  const [query, setQuery] = useState(initialName);
  const typed = query.trim();
  // Renaming starts from the current name; the whole list shows until the
  // field is edited.
  const suggestions = suggestNames(
    recentNames,
    query === initialName ? '' : query,
    exclude
  );
  const isTypedListed = suggestions.some((n) => fold(n) === fold(typed));

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
    >
      <View className="h-12 flex-row items-center gap-2 rounded-2xl bg-secondary px-4">
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Player name"
          placeholderTextColor={c.mutedForeground}
          accessibilityLabel="Player name"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => typed && onPick(typed)}
          className="h-12 flex-1 text-[17px] text-foreground"
        />
      </View>
      <View>
        {typed && !isTypedListed && typed !== initialName ? (
          <Row onPress={() => onPick(typed)} label={`Use “${typed}”`}>
            <Icon as={UserPlus} size={18} />
          </Row>
        ) : null}
        {suggestions.length > 0 && (
          <Text className="px-1 pt-3 pb-1 text-sm font-semibold text-muted-foreground">
            Recent players
          </Text>
        )}
        {suggestions.map((name) => (
          <Row
            key={name}
            label={name}
            onPress={() => onPick(name)}
            onForget={() => onForget(name)}
          />
        ))}
      </View>
      {onRemove && (
        <Pressable
          accessibilityRole="button"
          onPress={onRemove}
          className="h-12 flex-row items-center gap-2 rounded-xl border-t border-border px-1 active:bg-accent"
        >
          <Icon as={UserMinus} size={18} className="text-destructive" />
          <Text className="font-medium text-destructive">
            Take {initialName} off court
          </Text>
        </Pressable>
      )}
    </Sheet>
  );
}

function Row({
  label,
  onPress,
  onForget,
  children,
}: {
  label: string;
  onPress: () => void;
  /** A recent name: the × that removes it from the list. */
  onForget?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <View className="min-h-12 flex-row items-center">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        className="min-h-12 flex-1 flex-row items-center gap-3 rounded-xl px-1 active:bg-accent"
      >
        {children}
        <Text numberOfLines={1} className="flex-1 text-[17px]">
          {label}
        </Text>
      </Pressable>
      {onForget && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label} from recent players`}
          onPress={onForget}
          hitSlop={4}
          className="size-12 items-center justify-center rounded-xl active:bg-accent"
        >
          <Icon as={X} size={18} className="text-muted-foreground" />
        </Pressable>
      )}
    </View>
  );
}
