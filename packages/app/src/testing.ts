import type { AppPlatform, HapticKind, ToastKind } from './platform';
import type { PrefStore } from './prefs';

/** A Map-backed PrefStore that notifies like the real ones. */
export function createMemoryPrefs(): PrefStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  const listeners = new Set<(key: string | null) => void>();
  const emit = (key: string) => {
    for (const listener of listeners) listener(key);
  };
  return {
    data,
    getString: (key) => data.get(key),
    set: (key, value) => {
      data.set(key, value);
      emit(key);
    },
    remove: (key) => {
      data.delete(key);
      emit(key);
    },
    getAllKeys: () => [...data.keys()],
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A platform that records what the hooks asked of it. */
export function createFakePlatform(overrides: Partial<AppPlatform> = {}) {
  const toasts: { kind: ToastKind; message: string }[] = [];
  const haptics: HapticKind[] = [];
  const copied: string[] = [];
  const platform: AppPlatform = {
    prefs: createMemoryPrefs(),
    toast: (kind, message) => void toasts.push({ kind, message }),
    haptic: (kind) => void haptics.push(kind),
    publicOrigin: 'https://scoreboard.test',
    copyText: async (text) => {
      copied.push(text);
      return true;
    },
    shareUrl: async () => 'unavailable',
    ...overrides,
  };
  return { platform, toasts, haptics, copied };
}
