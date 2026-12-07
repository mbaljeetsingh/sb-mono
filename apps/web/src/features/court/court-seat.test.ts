import { describe, expect, it } from 'vitest';
import { courtSample, replay } from '@/features/court-gallery/court-samples';
import { openingSeat, type Placement, placements } from './court-seat';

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
const point = (side: 'A' | 'B') => ({ type: 'point', side }) as const;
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
    const { state } = replay('badminton-21', [start(true), point('A')]);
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
    const { state } = replay('tennis-official', [start(true), point('A')]);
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
    const { state } = replay('badminton-21', [start(false), point('B')]);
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
    const { state } = replay('squash-par11', [start(false)]);
    const list = placements(state, NAMES, false, true, 'A');
    expect(list.map((p) => [p.role, p.spot])).toEqual([
      ['server', { kind: 'squash', area: 'box', court: 'right' }],
      ['receiver', { kind: 'squash', area: 'back', court: 'left' }],
    ]);
  });

  it('matches the README frame: Arjun serves from the right court to Dev', () => {
    const sample = courtSample('badminton', true, 'play');
    expect(sample.scores).toEqual({ a: '14', b: '12' });
    const list = placements(sample.state, sample.names, true, false, 'A');
    expect(find(list, 'Arjun')).toMatchObject({
      role: 'server',
      spot: { end: 'near', court: 'right' },
    });
    expect(find(list, 'Dev')).toMatchObject({
      role: 'receiver',
      spot: { end: 'far', court: 'right' },
    });
  });
});
