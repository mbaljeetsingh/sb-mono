import {
  getPreset,
  type RacquetEvent,
  type SideId,
  type SportPresetId,
} from '@sb/engine';
import { describe, expect, it } from 'vite-plus/test';
import { openingSeat, type Placement, placements } from './court-seat';

type NewEvent = RacquetEvent extends infer E
  ? E extends RacquetEvent
    ? Omit<E, 'id' | 'ts'>
    : never
  : never;

const replay = (presetId: SportPresetId, events: NewEvent[]) => {
  const { config, reducer } = getPreset(presetId);
  const log = events.map(
    (e, i) => ({ ...e, id: `e${i}`, ts: i }) as RacquetEvent
  );
  return reducer(log, config);
};

/** Rallies reaching `a`–`b`: alternate, then the leader's run. */
const toScore = (a: number, b: number): NewEvent[] => {
  const lead: SideId = a > b ? 'A' : 'B';
  return [
    ...Array.from({ length: Math.min(a, b) }, () => [
      point('A'),
      point('B'),
    ]).flat(),
    ...Array.from({ length: Math.abs(a - b) }, () => point(lead)),
  ];
};

const NAMES = {
  teamNames: { a: 'Arjun / Ravi', b: 'Dev / Sam' },
  playerNames: { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: 'Sam' },
};
const start = (isDoubles: boolean) =>
  ({
    type: 'match.start',
    serverSide: 'A',
    serverCourt: 'right',
    isDoubles,
  }) as const;
function point(side: SideId): NewEvent {
  return { type: 'point', side };
}
const find = (list: Placement[], name: string) =>
  list.find((p) => p.name === name)!;

describe('placements', () => {
  it('seats the opening serve from the right court, diagonally', () => {
    const list = placements(openingSeat('A'), NAMES, true, false, 'A');
    expect(find(list, 'Arjun')).toMatchObject({
      role: 'server',
      spot: { kind: 'court', end: 'near', court: 'right' },
    });
    expect(find(list, 'Dev')).toMatchObject({
      role: 'receiver',
      spot: { end: 'far', court: 'right' },
    });
    expect(find(list, 'Ravi').role).toBeNull();
  });

  it('follows the engine when partners swap after a point won on serve', () => {
    const state = replay('badminton-21', [start(true), point('A')]);
    const list = placements(state, NAMES, true, false, 'A');
    // 1–0: Arjun moved to the left court and serves from it to Sam.
    expect(find(list, 'Arjun')).toMatchObject({
      role: 'server',
      spot: { court: 'left' },
    });
    expect(find(list, 'Sam')).toMatchObject({
      role: 'receiver',
      spot: { end: 'far', court: 'left' },
    });
  });

  it('moves the tennis server to the ad court, receivers holding theirs', () => {
    const state = replay('tennis-official', [start(true), point('A')]);
    const list = placements(state, NAMES, true, false, 'B');
    expect(find(list, 'Arjun')).toMatchObject({
      role: 'server',
      spot: { end: 'far', court: 'left' },
    });
    expect(find(list, 'Sam')).toMatchObject({
      role: 'receiver',
      spot: { end: 'near', court: 'left' },
    });
  });

  it('stands singles players in the court the serve is played from', () => {
    const state = replay('badminton-21', [start(false), point('B')]);
    const names = { ...NAMES, teamNames: { a: 'Arjun', b: 'Dev' } };
    const list = placements(state, names, false, false, 'A');
    expect(list).toHaveLength(2);
    expect(find(list, 'Dev')).toMatchObject({
      role: 'server',
      spot: { end: 'far', court: 'left' },
    });
    expect(find(list, 'Arjun').spot).toMatchObject({ court: 'left' });
  });

  it('puts the squash server in a box and the receiver in the far quarter', () => {
    const state = replay('squash-par11', [start(false)]);
    const list = placements(state, NAMES, false, true, 'A');
    expect(list.map((p) => [p.role, p.spot])).toEqual([
      ['server', { kind: 'squash', area: 'box', court: 'right' }],
      ['receiver', { kind: 'squash', area: 'back', court: 'left' }],
    ]);
  });

  it('matches the README frame: Arjun serves from the right court to Dev', () => {
    const state = replay('badminton-21', [
      start(true),
      ...toScore(18, 21),
      ...toScore(14, 12),
    ]);
    expect(state.games.at(-1)).toEqual({ a: 14, b: 12 });
    const list = placements(state, NAMES, true, false, 'A');
    expect(list.find((p) => p.role === 'server')).toMatchObject({
      side: 'A',
      spot: { end: 'near', court: 'right' },
    });
    expect(list.find((p) => p.role === 'receiver')).toMatchObject({
      side: 'B',
      spot: { end: 'far', court: 'right' },
    });
  });
});
