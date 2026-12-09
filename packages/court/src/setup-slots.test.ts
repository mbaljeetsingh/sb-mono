import { describe, expect, it } from 'vite-plus/test';
import {
  courtNamesOf,
  doublesFor,
  namesOnCourt,
  pickerDescription,
  pickerTitle,
  slotForZone,
  swapEnds,
} from './setup-slots';

const players = (a1 = '', a2 = '', b1 = '', b2 = '') => ({ a1, a2, b1, b2 });

describe('slotForZone', () => {
  it('maps right courts to player 1 and left courts to the partner', () => {
    expect(slotForZone({ kind: 'box', side: 'A', court: 'right' })).toBe('a1');
    expect(slotForZone({ kind: 'box', side: 'A', court: 'left' })).toBe('a2');
    expect(slotForZone({ kind: 'box', side: 'B', court: 'left' })).toBe('b2');
  });
  it('puts the first player of an empty side in its singles court', () => {
    const left = { kind: 'box', side: 'A', court: 'left' } as const;
    expect(slotForZone(left, players())).toBe('a1');
    expect(slotForZone(left, players('', '', 'Bina'))).toBe('a1');
    // A second player on the side is the partner: that makes doubles.
    expect(slotForZone(left, players('Asha'))).toBe('a2');
    // In doubles a partner on court still owns the left box.
    expect(slotForZone(left, players('', 'Ravi'), true)).toBe('a2');
  });
  it('maps a squash half to the team player', () => {
    expect(slotForZone({ kind: 'half', side: 'B' })).toBe('b1');
  });
});

describe('doublesFor', () => {
  it('is doubles once either side has a partner', () => {
    expect(doublesFor('badminton', players('A', '', 'B'))).toBe(false);
    expect(doublesFor('badminton', players('A', '', 'B', 'C'))).toBe(true);
  });
  it('keeps the sport rules', () => {
    expect(doublesFor('padel', players('A', '', 'B'))).toBe(true);
    expect(doublesFor('squash', players('A', 'X', 'B'))).toBe(false);
  });
});

describe('courtNamesOf', () => {
  it('joins pairs in doubles and hides partners in singles', () => {
    const p = players('Arjun', 'Ravi', 'Dev', '');
    expect(courtNamesOf(true, p).teamNames).toEqual({
      a: 'Arjun / Ravi',
      b: 'Dev',
    });
    expect(courtNamesOf(false, p).teamNames).toEqual({ a: 'Arjun', b: 'Dev' });
    expect(courtNamesOf(false, p).playerNames.a2).toBe('');
  });
});

describe('namesOnCourt', () => {
  it('skips the slot being edited and partners in singles', () => {
    const p = players('Arjun', 'Ravi', 'Dev', 'Sam');
    expect(namesOnCourt(p, false, 'a1')).toEqual(['Dev']);
    expect(namesOnCourt(p, true, 'b2')).toEqual(['Arjun', 'Ravi', 'Dev']);
  });
});

describe('pickerTitle', () => {
  it('names the partner being added, or the player being changed', () => {
    const p = players('Arjun', '', 'Dev', '');
    expect(pickerTitle('b2', p, false)).toBe('Partner of Dev');
    expect(pickerTitle('a1', p, false)).toBe('Change Arjun');
    expect(pickerTitle('a1', players(), false)).toBe('Add a player');
  });
});

describe('swapEnds', () => {
  it('trades the two teams, partners and all', () => {
    expect(swapEnds(players('Asha', 'Meera', 'Bina', 'Kiran'))).toEqual(
      players('Bina', 'Kiran', 'Asha', 'Meera')
    );
    expect(swapEnds(players('Asha', '', '', ''))).toEqual(
      players('', '', 'Asha', '')
    );
  });
});

describe('pickerDescription', () => {
  it('names the team and its end, never a service court', () => {
    expect(pickerDescription('a1', 'badminton')).toBe('Team A, near end');
    expect(pickerDescription('a2', 'badminton')).toBe('Team A, near end');
    expect(pickerDescription('b1', 'tennis')).toBe('Team B, far end');
  });

  it('has no ends in squash', () => {
    expect(pickerDescription('b1', 'squash')).toBe('Team B');
  });
});
