import { formatForSport } from '@sb/sync';
import { describe, expect, it } from 'vite-plus/test';
import {
  blankMatch,
  clubValues,
  missingSlots,
  newMatchSchema,
  rematchValues,
} from './new-match-form';

const singles = {
  ...blankMatch(formatForSport('badminton', false)),
  players: { a1: ' Lee ', a2: 'Stale partner', b1: 'Axelsen', b2: '' },
};

describe('names', () => {
  it('requires every visible name', () => {
    expect(missingSlots(singles)).toEqual([]);
    expect(missingSlots({ ...singles, isDoubles: true })).toEqual(['b2']);
    expect(newMatchSchema.safeParse(singles).success).toBe(true);
    expect(
      newMatchSchema.safeParse({ ...singles, isDoubles: true }).success
    ).toBe(false);
  });
});

describe('rematchValues', () => {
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

  it('in a club, names each player as the club does now', () => {
    const v = rematchValues(
      {
        ...row,
        sport_preset: 'badminton-21',
        is_doubles: false,
        players: { a1: 'Rja', a2: '', b1: 'Amit', b2: '' },
        team_name_a: 'Rja',
        team_name_b: 'Amit',
        club_id: 'c1',
        club_players: { a1: 'p_raj', b1: 'p_amit' },
      },
      {
        players: [
          { id: 'p_raj', name: 'Raj' },
          { id: 'p_amit', name: 'Amit' },
        ],
      }
    );
    expect(v.players).toMatchObject({ a1: 'Raj', b1: 'Amit' });
  });

  it('copies format, names, themes and details', () => {
    expect(rematchValues(row)).toEqual({
      sport: 'tennis',
      isDoubles: false,
      preset: 'tennis-fast4',
      bestOf: 3,
      players: { a1: 'Alcaraz', a2: '', b1: 'Sinner', b2: '' },
      eventName: 'Final',
      round: '',
      courtLabel: 'Centre',
      overlayTheme: 'tour-card',
      // A rematch starts from the near end serving, like a new match.
      firstServer: 'A',
    });
  });

  it('reads doubles names from players and survives unknown presets', () => {
    const v = rematchValues({
      ...row,
      sport_preset: 'gone',
      is_doubles: true,
      config: {},
    });
    // No stored length: the sport's natural one (BWF is best of 3).
    expect(v).toMatchObject({
      sport: 'badminton',
      preset: 'badminton-21',
      bestOf: 3,
      isDoubles: true,
    });
    expect(v.players).toEqual({ a1: 'x', a2: 'y', b1: 'z', b2: 'w' });
  });
});

describe('clubValues', () => {
  const club = {
    sports: ['badminton' as const],
    players: [
      { id: 'p_raj', name: 'Raj' },
      { id: 'p_amit', name: 'Amit' },
    ],
  };

  it('starts empty, one game, in a club with no matches', () => {
    const v = clubValues(club);
    expect(v.bestOf).toBe(1);
    expect(v.players).toEqual({ a1: '', a2: '', b1: '', b2: '' });
  });

  it("starts with the latest match's players, one game, no event details", () => {
    const v = clubValues(club, {
      sport_preset: 'badminton-21',
      config: { gamesToWin: 2 },
      is_doubles: false,
      players: { a1: 'Rja', a2: '', b1: 'Amit', b2: '' },
      team_name_a: 'Rja',
      team_name_b: 'Amit',
      overlay_theme_id: 'tour-card',
      event_name: 'Club night',
      round: null,
      court_label: 'Court 2',
      club_id: 'c1',
      club_players: { a1: 'p_raj', b1: 'p_amit' },
    });
    expect(v.bestOf).toBe(1);
    expect(v.isDoubles).toBe(false);
    expect(v.players.a1).toBe('Raj');
    expect(v.players.b1).toBe('Amit');
    expect(v.eventName ?? '').toBe('');
  });

  it('leaves a player removed since off the court', () => {
    const v = clubValues(
      {
        ...club,
        players: [
          { id: 'p_raj', name: 'Raj', isRemoved: true },
          { id: 'p_amit', name: 'Amit' },
        ],
      },
      {
        sport_preset: 'badminton-21',
        config: { gamesToWin: 1 },
        is_doubles: false,
        players: { a1: 'Raj', a2: '', b1: 'Amit', b2: '' },
        team_name_a: 'Raj',
        team_name_b: 'Amit',
        overlay_theme_id: 'tour-card',
        event_name: null,
        round: null,
        court_label: null,
        club_id: 'c1',
        club_players: { a1: 'p_raj', b1: 'p_amit' },
      }
    );
    expect(v.players.a1).toBe('');
    expect(v.players.b1).toBe('Amit');
  });
});
