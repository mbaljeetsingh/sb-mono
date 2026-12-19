import { describe, expect, it } from 'vite-plus/test';
import {
  historyOwnerFilter,
  type MatchListRow,
  mergeHistory,
  mergeMatchLists,
} from './history';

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

describe('historyOwnerFilter', () => {
  const runs = (clubId: string) => ({ clubId, playerId: null });
  const plays = (clubId: string, playerId: string) => ({ clubId, playerId });
  const named = (p: string) =>
    ['a1', 'a2', 'b1', 'b2']
      .map((s) => `club_players->>${s}.eq.${p}`)
      .join(',');

  it('is the owner alone without memberships', () => {
    expect(historyOwnerFilter('u1', [])).toBeNull();
  });

  it('adds every match of the clubs it runs, each once', () => {
    expect(historyOwnerFilter('u1', [runs('C2'), runs('C1'), runs('C2')])).toBe(
      'owner_id.eq.u1,club_id.in.(C1,C2)'
    );
  });

  it("adds a player's own matches only, by their name's id", () => {
    expect(historyOwnerFilter('u1', [plays('C1', 'p_raj')])).toBe(
      `owner_id.eq.u1,and(club_id.eq.C1,or(${named('p_raj')}))`
    );
  });

  it('mixes both, a club it runs winning over a name in it', () => {
    expect(
      historyOwnerFilter('u1', [
        plays('C1', 'p_raj'),
        runs('C2'),
        plays('C2', 'p_x'),
      ])
    ).toBe(
      `owner_id.eq.u1,club_id.in.(C2),and(club_id.eq.C1,or(${named('p_raj')}))`
    );
  });

  it('drops an id that would break the filter', () => {
    expect(
      historyOwnerFilter('u1', [
        runs('C1'),
        runs('x),owner_id.is.null'),
        plays('C3', 'p),owner_id.is.null'),
      ])
    ).toBe('owner_id.eq.u1,club_id.in.(C1)');
  });
});
