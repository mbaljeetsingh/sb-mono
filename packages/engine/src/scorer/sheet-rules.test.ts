import { describe, expect, it } from 'vite-plus/test';
import {
  bestOfFor,
  cardConfirmLabel,
  clampGamesToWin,
  endReasonText,
  formatOptions,
  MAX_GAMES_TO_WIN,
  sideName,
  winVerb,
} from './sheet-rules';

describe('format sheet', () => {
  it('keeps the length between one game and the maximum', () => {
    expect(clampGamesToWin(0)).toBe(1);
    expect(clampGamesToWin(99)).toBe(MAX_GAMES_TO_WIN);
    expect(clampGamesToWin(3)).toBe(3);
  });

  it('offers best of 3 from a single game, else the current length', () => {
    expect(bestOfFor(1)).toBe(3);
    expect(bestOfFor(3)).toBe(5);
  });

  it('hides presets that score differently once play has started', () => {
    const open = formatOptions('pickleball-official');
    expect(open.isFiltered).toBe(false);
    const mode = open.options[0]!.config.scoring;
    const locked = formatOptions('pickleball-official', mode);
    expect(locked.options.every((p) => p.config.scoring === mode)).toBe(true);
    expect(locked.options.length).toBeLessThanOrEqual(open.all.length);
  });
});

describe('match events', () => {
  const names = { a: 'Lee', b: '' };
  it('names sides, Team B when unnamed', () => {
    expect(sideName(names, 'A')).toBe('Lee');
    expect(sideName(names, 'B')).toBe('Team B');
  });

  it('says what a red or black card will do', () => {
    expect(cardConfirmLabel('red', 'A', names)).toBe(
      'Tap again: point to Team B'
    );
    expect(cardConfirmLabel('black', 'A', names)).toBe(
      'Tap again: Lee disqualified'
    );
  });
});

describe('result', () => {
  const team = (side: 'A' | 'B') => (side === 'A' ? 'Arjun / Ravi' : 'Lee');
  it('says how a match ended off the points', () => {
    expect(endReasonText({ winner: 'A', endReason: 'normal' }, team)).toBe('');
    expect(endReasonText({ winner: 'A', endReason: 'walkover' }, team)).toBe(
      'By walkover.'
    );
    expect(endReasonText({ winner: 'A', endReason: 'retirement' }, team)).toBe(
      'Lee retired.'
    );
    expect(endReasonText({ winner: 'B', endReason: 'default' }, team)).toBe(
      'Arjun / Ravi disqualified.'
    );
  });

  it('agrees the verb with a pair or one name', () => {
    expect(winVerb('Arjun / Ravi')).toBe('win');
    expect(winVerb('Lee')).toBe('wins');
  });
});
