import { createContext, type ReactNode, useContext } from 'react';
import type { PrefStore } from './prefs';

// What the shared hooks need from the app they run in. The web passes
// localStorage, its toaster and navigator.vibrate; the Expo app passes MMKV,
// its toast and expo-haptics. Hooks never touch a platform API directly.

export type ToastKind = 'info' | 'success' | 'error';

/** point: a rally won; undo: undo and corrections; select: a serve or ends change. */
export type HapticKind = 'point' | 'undo' | 'select';

export type ShareResult = 'shared' | 'dismissed' | 'unavailable';

export interface AppPlatform {
  prefs: PrefStore;
  toast(kind: ToastKind, message: string): void;
  haptic(kind: HapticKind): void;
  /** The public web origin every shared link is built on: never the phone. */
  publicOrigin: string;
  copyText(text: string): Promise<boolean>;
  /** The system share sheet; 'unavailable' when there is none or it failed. */
  shareUrl(url: string, title: string): Promise<ShareResult>;
}

const PlatformContext = createContext<AppPlatform | null>(null);

export function PlatformProvider({
  platform,
  children,
}: {
  platform: AppPlatform;
  children: ReactNode;
}) {
  return (
    <PlatformContext.Provider value={platform}>
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform(): AppPlatform {
  const platform = useContext(PlatformContext);
  if (!platform)
    throw new Error('usePlatform must be used inside <PlatformProvider>');
  return platform;
}
