import { getPreset, type SideId, type SportPresetId } from '../index';
import type { RacquetEvent as MatchEvent } from '../index';
import { describe, expect, it } from 'vite-plus/test';
import { rallySheet } from './rally-sheet';

const names = {
  team: (side: SideId) => (side === 'A' ? 'Arjun / Ravi' : 'Dev / Sam'),
  player: (side: SideId, slot: 1 | 2) =>
    ({ A1: 'Arjun', A2: 'Ravi', B1: 'Dev', B2: 'Sam' })[`${side}${slot}`]!,
};

function sheet(preset: SportPresetId, winners: string, isDoubles = true) {
  const { config, reducer } = getPreset(preset);
  const events = [
    { type: 'match.start', serverSide: 'A', serverCourt: 'right', isDoubles },
    ...winners
      .split('')
      .map((w) =>
        w === '|' ? { type: 'game.end' } : { type: 'point', side: w }
      ),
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
