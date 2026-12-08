import { X } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef } from 'react';
import { setStatusBarStyle } from 'expo-status-bar';
import {
  Modal,
  Platform,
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

// A page sheet pushes the screen back onto a black backdrop, so the status
// bar needs light text while any sheet is up, in light mode too. Counted, as
// sheets nest (the match sheet opens the QR and settings sheets).
let openSheets = 0;
const fitStatusBar = (scheme: string | null | undefined) =>
  setStatusBarStyle(
    openSheets > 0 || scheme !== 'light' ? 'light' : 'dark',
    true
  );

export function Sheet({
  isOpen,
  onClose,
  title,
  description,
  children,
  isScrollable = true,
  onClosed,
}: {
  isOpen: boolean;
  onClose: () => void;
  /** Once the sheet is fully gone: the moment another sheet can open in its
   *  place (iOS can't present one while the last is still sliding away). */
  onClosed?: () => void;
  title?: ReactNode;
  description?: string;
  children: ReactNode;
  isScrollable?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  useEffect(() => {
    if (!isOpen) return;
    openSheets += 1;
    fitStatusBar(scheme);
    return () => {
      openSheets -= 1;
      fitStatusBar(scheme);
    };
  }, [isOpen, scheme]);
  // Android has no dismiss event, and its dialogs don't need to wait.
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current && !isOpen && Platform.OS !== 'ios') onClosed?.();
    wasOpen.current = isOpen;
  }, [isOpen, onClosed]);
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
      // iOS resets the status bar as a page sheet finishes closing.
      onDismiss={() => {
        fitStatusBar(scheme);
        onClosed?.();
      }}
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
