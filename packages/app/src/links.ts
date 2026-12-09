import type { AppPlatform } from './platform';

/** Copy a link, saying what was copied. */
export async function copyLink(
  platform: AppPlatform,
  url: string,
  what: string
): Promise<void> {
  if (await platform.copyText(url).catch(() => false))
    platform.toast('success', `${what} copied`);
  else platform.toast('error', `Couldn't copy the ${what.toLowerCase()}`);
}

/** The system share sheet where there is one, else copy. Dismissing the
 *  sheet does nothing; when copying fails too, say how to do it by hand. */
export async function shareLink(
  platform: AppPlatform,
  url: string,
  title: string
): Promise<void> {
  const result = await platform
    .shareUrl(url, title)
    .catch(() => 'unavailable' as const);
  if (result !== 'unavailable') return;
  if (await platform.copyText(url).catch(() => false))
    platform.toast('success', 'Link copied');
  else platform.toast('error', "Couldn't copy. Select the link and copy it.");
}
