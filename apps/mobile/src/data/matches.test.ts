import { describe, expect, it } from 'vite-plus/test';
import { type MatchListRow, mergeHistory, mergeMatchLists } from './matches';

const row = (id: string, updated_at: string) =>
  ({ id, updated_at }) as MatchListRow;

describe('mergeMatchLists', () => {
  it('keeps each match once, newest first', () => {
    const merged = mergeMatchLists(
      [row('a', '2026-01-01'), row('b', '2026-03-01')],
      [row('b', '2026-03-01'), row('c', '2026-02-01')]
    );
    expect(merged.map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('mergeHistory', () => {
  const device = [row('d1', '2026-05-01'), row('d2', '2026-01-01')];
  const pages = [[row('o1', '2026-06-01'), row('o2', '2026-04-01')]];

  it('holds back device matches older than the loaded pages while more are to come', () => {
    expect(mergeHistory(device, pages, true).map((r) => r.id)).toEqual([
      'o1',
      'd1',
      'o2',
    ]);
  });

  it('shows every device match once the account list is complete', () => {
    expect(mergeHistory(device, pages, false).map((r) => r.id)).toEqual([
      'o1',
      'd1',
      'o2',
      'd2',
    ]);
  });

  it('shows the device list alone when signed out', () => {
    expect(mergeHistory(device, [], false).map((r) => r.id)).toEqual([
      'd1',
      'd2',
    ]);
  });
});
