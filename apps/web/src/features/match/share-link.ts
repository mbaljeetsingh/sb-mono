import { copyLink as copy, shareLink as share } from '@sb/app';
import { webPlatform } from '@/lib/platform';

/** The system share sheet where there is one (phones), else copy. */
export const shareLink = (url: string, title: string) =>
  share(webPlatform, url, title);

/** Copy a link, saying what was copied. */
export const copyLink = (url: string, what: string) =>
  copy(webPlatform, url, what);
