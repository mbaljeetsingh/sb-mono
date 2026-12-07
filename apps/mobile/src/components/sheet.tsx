import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { setStatusBarStyle } from 'expo-status-bar';
import {
  Modal,
  Pressable,
  ScrollView,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

// A native page sheet over the screen (swipe down to close on iOS): the
// match sheet, the name picker, score correction. The court stays mounted
// underneath, as the web's drawers keep it in view.

export function Sheet({
  isOpen,
  onClose,
  title,
  description,
  children,
  isScrollable = true,
}: {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: string;
  children: ReactNode;
  isScrollable?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const header = (title || description) && (
    <View className="flex-row items-start gap-3 px-5 pt-5 pb-2">
      <View className="min-w-0 flex-1 gap-1">
        {typeof title === 'string' ? (
          <Text className="text-xl font-bold" accessibilityRole="header">
            {title}
          </Text>
        ) : (
          title
        )}
        {description ? (
          <Text className="text-[15px] text-muted-foreground">
            {description}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        className="size-11 items-center justify-center rounded-2xl bg-secondary active:opacity-80"
      >
        <Icon as={X} size={20} />
      </Pressable>
    </View>
  );
  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      // A page sheet leaves iOS on dark status-bar text when it closes.
      onDismiss={() => setStatusBarStyle(scheme === 'light' ? 'dark' : 'light')}
    >
      <View className="flex-1 bg-card">
        {header}
        {isScrollable ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            contentContainerClassName="gap-4 px-5 pt-2"
          >
            {children}
          </ScrollView>
        ) : (
          <View className="flex-1 px-5 pt-2">{children}</View>
        )}
      </View>
    </Modal>
  );
}
