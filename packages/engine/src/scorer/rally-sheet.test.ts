import { getPreset, type SideId, type SportPresetId } from '../index';
import type { RacquetEvent as MatchEvent } from '../index';
import { describe, expect, it } from 'vite-plus/test';
import { rallySheet } from './rally-sheet';

const names = {
  team: (side: SideId) => (side === 'A' ? 'Arjun / Ravi' : 'Dev / Sam'),
  player: (side: SideId, slot: 1 | 2) =>
    ({ A1: 'Arjun', A2: 'Ravi', B1: 'Dev', B2: 'Sam' })[`${side}${slot}`]!,
};

/** What happened, by a letter each; the rest are rallies won. */
const LOGGED: Record<string, object> = {
  '|': { type: 'game.end' },
  // The second game of a tennis set is reset.
  z: {
    type: 'score.correct',
    games: [{ a: 1, b: 0 }],
    gamesWon: { a: 0, b: 0 },
    points: { a: 0, b: 0 },
  },
  r: { type: 'penalty', side: 'B', card: 'red' },
  x: { type: 'retirement', retiring: 'B' },
  // A tennis set typed as 0–0, or 2–0.
  0: { type: 'score.correct', typedGames: [{ a: 0, b: 0 }] },
  2: { type: 'score.correct', typedGames: [{ a: 2, b: 0 }] },
};

function sheet(preset: SportPresetId, winners: string, isDoubles = true) {
  const { config, reducer } = getPreset(preset);
  const events = [
    { type: 'match.start', serverSide: 'A', serverCourt: 'right', isDoubles },
    ...winners.split('').map((w) => LOGGED[w] ?? { type: 'point', side: w }),
  ].map((e, i) => ({ ...e, id: `e${i}`, ts: i })) as MatchEvent[];
  return rallySheet(
    events,
    reducer as Parameters<typeof rallySheet>[1],
    { ...config, doubles: isDoubles },
    names
  );
}

describe('rallySheet', () => {
  it('writes each score under the next server, BWF style', () => {
    const s = sheet('badminton-21', 'AAB');
    expect(s.kind).toBe('server');
    expect(s.rows.map((r) => [r.name, r.start])).toEqual([
      ['Arjun', 'S'],
      ['Ravi', null],
      ['Dev', 'R'],
      ['Sam', null],
    ]);
    // Arjun serves on at 1 and 2; B wins the third, and at 1 (odd) the
    // player in B's left court serves: Sam, who started there.
    expect(s.marks).toEqual([
      { row: 0, text: '1' },
      { row: 0, text: '2' },
      { row: 3, text: '1' },
    ]);
  });

  it('covers only the live game', () => {
    const s = sheet('badminton-21', `${'A'.repeat(21)}|B`);
    expect(s.title).toBe('Game 2, rally by rally');
    expect(s.marks).toHaveLength(1);
  });

  it('writes tennis points under the winner', () => {
    const s = sheet('tennis-official', 'AAB', false);
    expect(s.kind).toBe('winner');
    expect(s.title).toBe('Game 1, point by point');
    expect(s.rows.map((r) => r.start)).toEqual(['S', 'R']);
    expect(s.marks).toEqual([
      { row: 0, text: '15' },
      { row: 0, text: '30' },
      { row: 1, text: '15' },
    ]);
  });

  it('starts over with a tennis game that is reset', () => {
    const s = sheet('tennis-official', 'AAAAAAzB', false);
    expect(s.marks).toEqual([{ row: 1, text: '15' }]);
  });

  it('keeps the points of the tennis game being played when the set is typed', () => {
    const marks = [
      { row: 0, text: '15' },
      { row: 0, text: '30' },
      { row: 1, text: '15' },
    ];
    // B served the second game, and A serves it as the first.
    const back = sheet('tennis-official', 'AAAAAAB0', false);
    expect(back.title).toBe('Game 1, point by point');
    expect(back.marks).toEqual(marks);
    expect(back.rows.map((r) => r.start)).toEqual(['S', 'R']);
    const on = sheet('tennis-official', 'AAAAAAB2', false);
    expect(on.title).toBe('Game 3, point by point');
    expect(on.marks).toEqual(marks);
    expect(on.rows.map((r) => r.start)).toEqual(['S', 'R']);
  });

  it('is empty once a tennis match is won, by a point or a red card', () => {
    const almost = `${'A'.repeat(24)}|${'A'.repeat(23)}`;
    expect(sheet('tennis-official', almost).marks).toHaveLength(3);
    expect(sheet('tennis-official', `${almost}A`).marks).toEqual([]);
    expect(sheet('tennis-official', `${almost}r`).marks).toEqual([]);
    expect(sheet('tennis-official', `${almost}x`).marks).toHaveLength(3);
  });

  it("opens the next set at game 1, not the finished set's games + 1", () => {
    const s = sheet('tennis-official', 'A'.repeat(24), false);
    expect(s.title).toBe('Game 1, point by point');
  });

  it('writes table tennis scores under the winner', () => {
    const s = sheet('table-tennis', 'AB', false);
    expect(s.kind).toBe('winner');
    expect(s.marks).toEqual([
      { row: 0, text: '1' },
      { row: 1, text: '1' },
    ]);
  });
});
