import type { AppPlatform } from '@sb/app';
import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

import { toast } from '@/components/toast';
import { env } from '@/env';
import { haptics } from './haptics';
import { prefStore } from './storage';

/** What @sb/app's shared hooks get from the phone: MMKV, the app's toast,
 *  expo-haptics, the clipboard and the system share sheet. Links are built on
 *  the public web origin, never the device. */
export const nativePlatform: AppPlatform = {
  prefs: prefStore,
  // One toast style on the phone: the kind only matters to the web's toaster.
  toast: (_kind, message) => toast(message),
  haptic: (kind) => haptics[kind](),
  publicOrigin: env.publicOrigin,
  copyText: async (text) => {
    try {
      await Clipboard.setStringAsync(text);
      return true;
    } catch (error: unknown) {
      console.warn('[share] copy', error);
      return false;
    }
  },
  shareUrl: async (url, title) => {
    try {
      // iOS shares a `url` as a link; Android only takes text.
      const result = await Share.share(
        Platform.OS === 'ios' ? { url, title } : { message: url, title }
      );
      return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
    } catch (error: unknown) {
      console.warn('[share]', error);
      return 'unavailable';
    }
  },
};
