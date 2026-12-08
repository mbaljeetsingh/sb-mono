import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

import { toast } from '@/components/toast';

/** Copy a link, saying what was copied. */
export async function copyLink(url: string, what: string) {
  try {
    await Clipboard.setStringAsync(url);
    toast(`${what} copied`);
  } catch (error: unknown) {
    console.warn('[share] copy', error);
    toast(`Couldn't copy the ${what.toLowerCase()}`);
  }
}

/** The system share sheet; copying if it can't open. iOS shares a `url`
 *  as a link; Android only takes text. */
export async function shareLink(url: string, title: string) {
  try {
    await Share.share(
      Platform.OS === 'ios' ? { url, title } : { message: url, title }
    );
  } catch (error: unknown) {
    console.warn('[share]', error);
    await copyLink(url, 'Link');
  }
}
