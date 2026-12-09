import { copyLink as copy, shareLink as share } from '@sb/app';

import { nativePlatform } from '@/lib/platform';

// @sb/app's link rules bound to the phone, for callbacks outside a hook.

/** Copy a link, saying what was copied. */
export const copyLink = (url: string, what: string) =>
  copy(nativePlatform, url, what);

/** The system share sheet; copying if it can't open. */
export const shareLink = (url: string, title: string) =>
  share(nativePlatform, url, title);
