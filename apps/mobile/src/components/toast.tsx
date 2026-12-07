import { useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';

// A small toast: one message at a time, at the foot of the screen, with an
// optional action (Undo). The web uses sonner; native has no equivalent
// without a dependency, and this is all the app needs.

type ToastAction = { label: string; onPress: () => void };
type Toast = { id: number; message: string; action?: ToastAction };

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

const dismiss = () => {
  current = null;
  emit();
};

export function toast(message: string, action?: ToastAction) {
  clearTimeout(timer);
  current = { id: ++seq, message, action };
  emit();
  timer = setTimeout(dismiss, action ? 5000 : 2600);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function Toaster() {
  const shown = useSyncExternalStore(subscribe, () => current);
  const insets = useSafeAreaInsets();
  if (!shown) return null;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 items-center px-4"
      style={{ bottom: insets.bottom + 84 }}
    >
      <View
        accessibilityLiveRegion="polite"
        className="max-w-md flex-row items-center gap-3 rounded-2xl border border-border bg-popover py-3 pr-2 pl-4 shadow-lg"
      >
        <Text className="shrink text-sm font-medium">{shown.message}</Text>
        {shown.action && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              shown.action?.onPress();
              dismiss();
            }}
            className="rounded-lg px-3 py-1.5 active:bg-accent"
          >
            <Text className="text-sm font-bold text-primary">
              {shown.action.label}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
