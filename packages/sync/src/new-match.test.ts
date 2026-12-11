import { describe, expect, it } from 'vite-plus/test';
import {
  enteredNames,
  missingSlots,
  readGamesToWin,
  rematchSetup,
  summaryConfig,
  toMatchInsert,
} from './new-match';

const players = (a1 = '', a2 = '', b1 = '', b2 = '') => ({ a1, a2, b1, b2 });

describe('names', () => {
  it('needs one name per side in singles and two in doubles', () => {
    expect(
      missingSlots({ isDoubles: false, players: players('A', '', ' ') })
    ).toEqual(['b1']);
    expect(
      missingSlots({ isDoubles: false, players: players('A', '', 'B') })
    ).toEqual([]);
    expect(
      missingSlots({ isDoubles: true, players: players('A', '', 'B') })
    ).toEqual(['a2', 'b2']);
  });

  it('ignores hidden partner fields in singles', () => {
    const p = players(' Lee ', 'Stale partner', 'Axelsen');
    expect(enteredNames({ isDoubles: false, players: p })).toEqual([
      ' Lee ',
      'Axelsen',
    ]);
    expect(
      enteredNames({
        isDoubles: true,
        players: players('Ana', 'Bea', 'Cy', 'Di'),
      })
    ).toEqual(['Ana', 'Bea', 'Cy', 'Di']);
  });
});

describe('toMatchInsert', () => {
  it('writes a singles row without stale partners', () => {
    expect(
      toMatchInsert(
        '01M',
        {
          preset: 'badminton-21',
          isDoubles: false,
          bestOf: 3,
          players: players(' Alice ', 'ignored', 'Bob'),
        },
        null
      )
    ).toEqual({
      id: '01M',
      owner_id: null,
      sport_family: 'racquet',
      sport_preset: 'badminton-21',
      config: { gamesToWin: 2 },
      overlay_theme_id: 'broadcast-classic',
      is_doubles: false,
      team_name_a: 'Alice',
      team_name_b: 'Bob',
      players: { a1: 'Alice', a2: '', b1: 'Bob', b2: '' },
      event_name: null,
      round: null,
      court_label: null,
    });
  });

  it('joins doubles names in player order and keeps the details', () => {
    const row = toMatchInsert(
      '01M',
      {
        preset: 'padel-official',
        isDoubles: true,
        bestOf: 3,
        players: players('Ana', 'Bea', 'Cy', 'Di'),
        eventName: ' Spring Open ',
        overlayTheme: 'tour-card',
      },
      'u1'
    );
    expect(row).toMatchObject({
      owner_id: 'u1',
      team_name_a: 'Ana / Bea',
      team_name_b: 'Cy / Di',
      event_name: 'Spring Open',
      overlay_theme_id: 'tour-card',
      config: { gamesToWin: 2 },
    });
  });

  it('forces doubles for padel and singles for squash', () => {
    const base = { players: players('A', 'A2', 'B', 'B2'), bestOf: 3 };
    expect(
      toMatchInsert(
        '1',
        { ...base, preset: 'padel-official', isDoubles: false },
        null
      ).is_doubles
    ).toBe(true);
    const squash = toMatchInsert(
      '2',
      { ...base, preset: 'squash-par11', isDoubles: true },
      null
    );
    expect(squash.is_doubles).toBe(false);
    expect(squash.players).toEqual(players('A', '', 'B', ''));
  });
});

describe('config', () => {
  it('reads only a whole gamesToWin of at least one', () => {
    expect(readGamesToWin({ gamesToWin: 2 })).toBe(2);
    expect(readGamesToWin({ gamesToWin: 0 })).toBeUndefined();
    expect(readGamesToWin({ gamesToWin: -1 })).toBeUndefined();
    expect(readGamesToWin({ gamesToWin: 1.5 })).toBeUndefined();
    expect(readGamesToWin([2])).toBeUndefined();
    expect(readGamesToWin(null)).toBeUndefined();
  });

  it('hands the summary null, nothing, or a usable length', () => {
    expect(summaryConfig(null)).toBeNull();
    expect(summaryConfig('x')).toBeNull();
    expect(summaryConfig({ gamesToWin: 0 })).toEqual({});
    expect(summaryConfig({ gamesToWin: 3 })).toEqual({ gamesToWin: 3 });
  });
});

describe('rematchSetup', () => {
  const row = {
    sport_preset: 'tennis-fast4',
    config: { gamesToWin: 2 },
    is_doubles: false,
    players: { a1: 'x', a2: 'y', b1: 'z', b2: 'w' },
    team_name_a: 'Alcaraz',
    team_name_b: 'Sinner',
    overlay_theme_id: 'tour-card',
    event_name: 'Final',
    round: null,
    court_label: 'Centre',
    club_id: null,
    club_players: null,
  };

  it('copies format, names, theme and details', () => {
    expect(rematchSetup(row)).toEqual({
      format: {
        sport: 'tennis',
        isDoubles: false,
        preset: 'tennis-fast4',
        bestOf: 3,
      },
      players: players('Alcaraz', '', 'Sinner', ''),
      details: {
        eventName: 'Final',
        round: '',
        courtLabel: 'Centre',
        overlayTheme: 'tour-card',
      },
    });
  });

  it('reads doubles names from players and survives unknown presets', () => {
    const out = rematchSetup({
      ...row,
      sport_preset: 'gone',
      is_doubles: true,
      config: {},
      overlay_theme_id: '',
    });
    // No stored length: the sport's natural one (BWF is best of 3).
    expect(out.format).toEqual({
      sport: 'badminton',
      preset: 'badminton-21',
      bestOf: 3,
      isDoubles: true,
    });
    expect(out.players).toEqual(players('x', 'y', 'z', 'w'));
    expect(out.details.overlayTheme).toBe('broadcast-classic');
  });

  it('takes singles names from the team names, partners empty', () => {
    const out = rematchSetup({
      ...row,
      sport_preset: 'badminton-21',
      team_name_a: 'Alice',
      team_name_b: null,
      players: { a1: 'Old', b1: 'Bob' },
    });
    expect(out.players).toEqual(players('Alice', '', 'Bob', ''));
  });
});
