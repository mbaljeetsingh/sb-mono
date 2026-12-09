import { describe, expect, it } from 'vite-plus/test';
import { copyLink, shareLink } from './links';
import { createFakePlatform } from './testing';

describe('links', () => {
  it('copies when there is no share sheet', async () => {
    const { platform, copied, toasts } = createFakePlatform();
    await shareLink(platform, 'https://x/m/1', 'Match');
    expect(copied).toEqual(['https://x/m/1']);
    expect(toasts).toEqual([{ kind: 'success', message: 'Link copied' }]);
  });

  it('does nothing more when the sheet is dismissed', async () => {
    const { platform, copied } = createFakePlatform({
      shareUrl: async () => 'dismissed',
    });
    await shareLink(platform, 'https://x/m/1', 'Match');
    expect(copied).toEqual([]);
  });

  it('says how to copy by hand when sharing and copying both fail', async () => {
    const { platform, toasts } = createFakePlatform({
      copyText: async () => false,
    });
    await shareLink(platform, 'u', 'Match');
    expect(toasts[0]?.message).toBe(
      "Couldn't copy. Select the link and copy it."
    );
  });

  it('says when copying fails', async () => {
    const { platform, toasts } = createFakePlatform({
      copyText: async () => false,
    });
    await copyLink(platform, 'u', 'Watch link');
    expect(toasts).toEqual([
      { kind: 'error', message: "Couldn't copy the watch link" },
    ]);
  });
});
