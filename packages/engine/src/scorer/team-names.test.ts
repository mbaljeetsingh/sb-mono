// Regression guard for the doubles partner-swap invariant: `players` and the
// joined `team_name_*` must move together, or themes put the serve chip on
// the wrong partner after a swap on /control.
//
// TODO(@sb/themes-react): restore the theme-agreement checks from the Vue
// app's lib/__tests__/partner-swap.test.ts, in git history (the server highlight resolved by
// useThemeState, including the desynced match 01KYXRJ440FP0B0QEAN4J9NFPF) once
// the React theme state hook exists.

import { describe, expect, it } from 'vite-plus/test';
import { type Players, swapTeamPlayers } from './team-names';

type Meta = { players: Players; teamNames: { a: string; b: string } };

const swapPlayers = (meta: Meta, side: 'A' | 'B'): Meta =>
  swapTeamPlayers(meta.players, meta.teamNames, side);

const initial: Meta = {
  players: { a1: 'Alice', a2: 'Bob', b1: 'Carol', b2: 'Dave' },
  teamNames: { a: 'Alice / Bob', b: 'Carol / Dave' },
};

describe('doubles partner swap', () => {
  it('rewrites the joined team name in slot order', () => {
    const after = swapPlayers(initial, 'A');
    expect(after.players.a1).toBe('Bob');
    expect(after.teamNames.a).toBe('Bob / Alice');
    expect(after.teamNames.a.split(' / ')[0]).toBe(after.players.a1);
  });

  it('leaves the other team untouched', () => {
    const after = swapPlayers(initial, 'A');
    expect(after.players.b1).toBe('Carol');
    expect(after.teamNames.b).toBe('Carol / Dave');
  });

  it('swaps team B the same way', () => {
    const after = swapPlayers(initial, 'B');
    expect(after.players).toEqual({
      ...initial.players,
      b1: 'Dave',
      b2: 'Carol',
    });
    expect(after.teamNames).toEqual({ a: 'Alice / Bob', b: 'Dave / Carol' });
  });

  it('round-trips back to the original', () => {
    const after = swapPlayers(swapPlayers(initial, 'A'), 'A');
    expect(after).toEqual(initial);
  });

  it('preserves a custom team name instead of clobbering it', () => {
    const custom: Meta = {
      players: { a1: 'Alice', a2: 'Bob', b1: 'Carol', b2: 'Dave' },
      teamNames: { a: 'Indonesia', b: 'Carol / Dave' },
    };
    const after = swapPlayers(custom, 'A');
    expect(after.players.a1).toBe('Bob');
    expect(after.teamNames.a).toBe('Indonesia');
  });
});
