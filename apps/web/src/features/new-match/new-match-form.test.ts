import { formatForSport } from '@sb/sync';
import { describe, expect, it } from 'vitest';
import {
  blankMatch,
  enteredNames,
  missingSlots,
  newMatchSchema,
  rematchValues,
  toMatchInsert,
} from './new-match-form';

const singles = {
  ...blankMatch(formatForSport('badminton', false)),
  players: { a1: ' Lee ', a2: 'Stale partner', b1: 'Axelsen', b2: '' },
};
const doubles = {
  ...blankMatch(formatForSport('padel', true)),
  bestOf: 3,
  players: { a1: 'Ana', a2: 'Bea', b1: 'Cy', b2: 'Di' },
  eventName: ' Spring Open ',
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

  it('ignores hidden partner fields in singles', () => {
    expect(enteredNames(singles)).toEqual([' Lee ', 'Axelsen']);
    expect(enteredNames(doubles)).toEqual(['Ana', 'Bea', 'Cy', 'Di']);
  });
});

describe('toMatchInsert', () => {
  it('writes a singles row without stale partners', () => {
    expect(toMatchInsert('m1', singles, null)).toMatchObject({
      id: 'm1',
      owner_id: null,
      sport_preset: 'badminton-21',
      config: { gamesToWin: 2 },
      is_doubles: false,
      team_name_a: 'Lee',
      team_name_b: 'Axelsen',
      players: { a1: 'Lee', a2: '', b1: 'Axelsen', b2: '' },
      event_name: null,
    });
  });

  it('joins doubles names in player order', () => {
    expect(toMatchInsert('m2', doubles, 'u1')).toMatchObject({
      owner_id: 'u1',
      sport_preset: 'padel-official',
      config: { gamesToWin: 2 },
      team_name_a: 'Ana / Bea',
      team_name_b: 'Cy / Di',
      event_name: 'Spring Open',
    });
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
    scoreboard_theme_id: '',
    event_name: 'Final',
    round: null,
    court_label: 'Centre',
  };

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
      scoreboardTheme: 'filmable',
      // A rematch starts from the near end serving, like a new match.
      firstServer: 'A',
    });
  });

  it('reads doubles names from players and survives unknown presets', () => {
    const v = rematchValues({
      ...row,
      sport_preset: 'gone',
      is_doubles: true,
      config: null,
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
