import { describe, expect, it } from 'vite-plus/test';
import { isKeptQuery } from './query-persist';
import { queryKeys } from './query-keys';

describe('isKeptQuery', () => {
  it('keeps what history, clubs and the profile show', () => {
    for (const key of [
      queryKeys.matches.owned('u1'),
      queryKeys.matches.device(),
      queryKeys.matches.summaries(['m1']),
      queryKeys.profile.all,
      queryKeys.clubs.detail('c1'),
      queryKeys.clubs.matches('c1'),
      queryKeys.clubs.latest('c1'),
      queryKeys.clubs.mine('u1'),
      queryKeys.clubs.run('u1'),
    ])
      expect(isKeptQuery(key), key.join('/')).toBe(true);
  });

  it("doesn't keep the owner's join key or one-off answers", () => {
    expect(isKeptQuery(queryKeys.clubs.joinKey('c1'))).toBe(false);
    expect(isKeptQuery(queryKeys.clubs.joinCheck('c1', 'k'))).toBe(false);
    expect(isKeptQuery(queryKeys.dynamicUrls.list('u1'))).toBe(false);
    expect(isKeptQuery(['something-else'])).toBe(false);
  });
});
