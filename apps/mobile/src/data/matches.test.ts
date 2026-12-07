import { describe, expect, it } from 'vitest';
import {
  buildMatchRow,
  type MatchListRow,
  mergeMatchLists,
  missingNames,
  rematchSetup,
} from './matches';

const players = (a1 = '', a2 = '', b1 = '', b2 = '') => ({ a1, a2, b1, b2 });

describe('buildMatchRow', () => {
  it('writes a singles row as the web setup does', () => {
    const row = buildMatchRow('01M', {
      preset: 'badminton-21',
      isDoubles: false,
      bestOf: 3,
      players: players(' Alice ', 'ignored', 'Bob'),
      ownerId: null,
    });
    expect(row).toEqual({
      id: '01M',
      owner_id: null,
      sport_family: 'racquet',
      sport_preset: 'badminton-21',
      config: { gamesToWin: 2 },
      overlay_theme_id: 'broadcast-classic',
      scoreboard_theme_id: 'filmable',
      is_doubles: false,
      team_name_a: 'Alice',
      team_name_b: 'Bob',
      players: { a1: 'Alice', a2: '', b1: 'Bob', b2: '' },
      event_name: null,
      round: null,
      court_label: null,
    });
  });

  it('joins partners in doubles and keeps the chosen length', () => {
    const row = buildMatchRow('01M', {
      preset: 'table-tennis',
      isDoubles: true,
      bestOf: 1,
      players: players('Ann', 'Ben', 'Cat', 'Dan'),
      ownerId: 'user-1',
    });
    expect(row.team_name_a).toBe('Ann / Ben');
    expect(row.players).toEqual(players('Ann', 'Ben', 'Cat', 'Dan'));
    expect(row.config).toEqual({ gamesToWin: 1 });
    expect(row.owner_id).toBe('user-1');
  });

  it('forces doubles for padel and singles for squash', () => {
    const base = {
      players: players('A', 'A2', 'B', 'B2'),
      bestOf: 3,
      ownerId: null,
    };
    expect(
      buildMatchRow('1', {
        ...base,
        preset: 'padel-official',
        isDoubles: false,
      }).is_doubles
    ).toBe(true);
    expect(
      buildMatchRow('2', { ...base, preset: 'squash-par11', isDoubles: true })
        .is_doubles
    ).toBe(false);
  });
});

describe('missingNames', () => {
  it('needs one name per side in singles and two in doubles', () => {
    expect(missingNames(false, players('A', '', ' '))).toEqual(['b1']);
    expect(missingNames(false, players('A', '', 'B'))).toEqual([]);
    expect(missingNames(true, players('A', '', 'B'))).toEqual(['a2', 'b2']);
  });
});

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

describe('rematchSetup', () => {
  const source = {
    sport_preset: 'badminton-21',
    config: { gamesToWin: 2 },
    is_doubles: true,
    players: { a1: 'Ann', a2: 'Ben', b1: 'Cat', b2: 'Dan' },
    team_name_a: 'Ann / Ben',
    team_name_b: 'Cat / Dan',
  };

  it('replays the format and the four players', () => {
    expect(rematchSetup(source)).toEqual({
      format: {
        sport: 'badminton',
        isDoubles: true,
        preset: 'badminton-21',
        bestOf: 3,
      },
      players: players('Ann', 'Ben', 'Cat', 'Dan'),
    });
  });

  it('takes singles names from the team names, partners empty', () => {
    const out = rematchSetup({
      ...source,
      is_doubles: false,
      config: {},
      team_name_a: 'Alice',
      team_name_b: null,
      players: { a1: 'Old', b1: 'Bob' },
    });
    expect(out.players).toEqual(players('Alice', '', 'Bob'));
    // No stored length: the sport's own.
    expect(out.format.bestOf).toBe(3);
  });
});
