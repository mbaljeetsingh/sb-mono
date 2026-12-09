import { describe, expect, it } from 'vite-plus/test';
import { type MatchListRow, mergeMatchLists } from './matches';

describe('mergeMatchLists', () => {
  const row = (id: string, updated_at: string) =>
    ({ id, updated_at }) as MatchListRow;
  it('keeps each match once, newest first', () => {
    const merged = mergeMatchLists(
      [row('a', '2026-01-01'), row('b', '2026-03-01')],
      [row('b', '2026-03-01'), row('c', '2026-02-01')]
    );
    expect(merged.map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });
});
