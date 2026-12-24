import { describe, expect, it } from 'vite-plus/test';
import { getPreset, type SportPresetId } from '../registry';
import type { RacquetEvent, SideId } from '../sports/racquet-shared';
import { gameSheets } from './game-sheets';

const names = {
  team: (side: SideId) => (side === 'A' ? 'Asha' : 'Bina'),
  player: (side: SideId) => (side === 'A' ? 'Asha' : 'Bina'),
};

/** What happened, by a letter each; the rest are rallies won. */
const LOGGED: Record<string, object> = {
  '|': { type: 'game.end' },
  // A red card to A.
  r: { type: 'penalty', side: 'A', card: 'red' },
  // Game 1 wasn't over: it is at 20–0 again.
  c: { type: 'score.correct', typedGames: [{ a: 20, b: 0 }] },
  // Game 1 went 21–1, with game 2 at its start.
  f: {
    type: 'score.correct',
    typedGames: [
      { a: 21, b: 1 },
      { a: 0, b: 0 },
    ],
  },
  // Nothing was played at all.
  n: {
    type: 'score.correct',
    typedGames: [
      { a: 0, b: 0 },
      { a: 0, b: 0 },
    ],
  },
  // Game 1 is reset.
  z: { type: 'score.correct', typedGames: [{ a: 0, b: 0 }], startsOver: true },
};

function sheets(preset: SportPresetId, winners: string) {
  const { config, reducer } = getPreset(preset);
  const events = [
    { type: 'match.start', serverSide: 'A', serverCourt: 'right' },
    ...winners.split('').map((w) => LOGGED[w] ?? { type: 'point', side: w }),
  ].map((e, i) => ({ ...e, id: `e${i}`, ts: i })) as RacquetEvent[];
  return gameSheets(
    events,
    reducer as Parameters<typeof gameSheets>[1],
    { ...config, doubles: false },
    names
  );
}

describe('gameSheets', () => {
  it('gives each game its own sheet, cut at the game-winning point', () => {
    const out = sheets('badminton-21', `${'A'.repeat(21)}|${'B'.repeat(3)}`);
    expect(out.map((s) => s.title)).toEqual([
      'Game 1, rally by rally',
      'Game 2, rally by rally',
    ]);
    expect(out[0]?.marks).toHaveLength(21);
    expect(out[0]?.marks.at(-1)?.text).toBe('21');
    expect(out[1]?.marks).toHaveLength(3);
  });

  it('skips a game that has not started', () => {
    const out = sheets('badminton-21', `${'A'.repeat(21)}|`);
    expect(out.map((s) => s.title)).toEqual(['Game 1, rally by rally']);
  });

  it('starts a game that a red card opened in the break', () => {
    const out = sheets('badminton-21', `${'A'.repeat(21)}rBA|`);
    expect(out.map((s) => [s.title, s.marks.length])).toEqual([
      ['Game 1, rally by rally', 21],
      ['Game 2, rally by rally', 2],
    ]);
  });

  it('has the rallies of a game that was gone back into', () => {
    const out = sheets('badminton-21', `${'A'.repeat(21)}|AcBA|BBB`);
    expect(out.map((s) => [s.title, s.marks.length])).toEqual([
      ['Game 1, rally by rally', 23],
      ['Game 2, rally by rally', 3],
    ]);
  });

  it('keeps the rallies of a game corrected at the start of the next', () => {
    const out = sheets('badminton-21', `${'A'.repeat(21)}|fcBA|B`);
    expect(out.map((s) => [s.title, s.marks.length])).toEqual([
      ['Game 1, rally by rally', 23],
      ['Game 2, rally by rally', 1],
    ]);
  });

  it('drops the games that a correction went back before', () => {
    const [won, lost] = ['A'.repeat(21), 'B'.repeat(21)];
    const back = sheets('badminton-21', `${won}|${lost}|BBBc`);
    expect(back.map((s) => [s.title, s.marks.length])).toEqual([
      ['Game 1, rally by rally', 21],
    ]);
    expect(sheets('badminton-21', `${'A'.repeat(21)}|n`)).toEqual([]);
  });

  it('starts over with a game that is reset', () => {
    const out = sheets('badminton-21', `${'A'.repeat(21)}zBAB`);
    expect(out.map((s) => [s.title, s.marks.length])).toEqual([
      ['Game 1, rally by rally', 3],
    ]);
  });

  it('leaves tennis to the set table', () => {
    expect(sheets('tennis-official', 'AAAA')).toEqual([]);
  });
});
