import { describe, expect, it } from 'vitest';
import { buildMatchRow, canCreateMatch, joinNames } from './matches';

const team = (p1: string, p2 = '') => ({ p1, p2 });

describe('buildMatchRow', () => {
  it('writes a singles row like apps/app /new does', () => {
    const row = buildMatchRow('01M', {
      preset: 'badminton-21',
      isDoubles: false,
      teamA: team(' Alice ', 'ignored'),
      teamB: team('Bob'),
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

  it('joins partners in doubles and keeps the preset match length', () => {
    const row = buildMatchRow('01M', {
      preset: 'table-tennis',
      isDoubles: true,
      teamA: team('Ann', 'Ben'),
      teamB: team('Cat', 'Dan'),
      ownerId: 'user-1',
    });
    expect(row.team_name_a).toBe('Ann / Ben');
    expect(row.players).toEqual({ a1: 'Ann', a2: 'Ben', b1: 'Cat', b2: 'Dan' });
    expect(row.config).toEqual({ gamesToWin: 3 });
    expect(row.owner_id).toBe('user-1');
  });

  it('forces doubles for padel and singles for squash', () => {
    const base = {
      teamA: team('A', 'A2'),
      teamB: team('B', 'B2'),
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

describe('canCreateMatch', () => {
  it('needs one name per side in singles and two in doubles', () => {
    expect(
      canCreateMatch({
        preset: 'badminton-21',
        isDoubles: false,
        teamA: team('A'),
        teamB: team(' '),
      })
    ).toBe(false);
    expect(
      canCreateMatch({
        preset: 'badminton-21',
        isDoubles: false,
        teamA: team('A'),
        teamB: team('B'),
      })
    ).toBe(true);
    expect(
      canCreateMatch({
        preset: 'badminton-21',
        isDoubles: true,
        teamA: team('A', 'A2'),
        teamB: team('B'),
      })
    ).toBe(false);
  });
});

describe('joinNames', () => {
  it('drops blanks', () => {
    expect(joinNames(' A ', '')).toBe('A');
    expect(joinNames('A', 'B')).toBe('A / B');
  });
});
