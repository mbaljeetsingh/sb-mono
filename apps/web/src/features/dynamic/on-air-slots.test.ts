import { describe, expect, it } from 'vite-plus/test';
import { EMPTY_SLOTS, type OnAirSlots, onAirReducer } from './on-air-slots';

const run = (...actions: Parameters<typeof onAirReducer>[1][]): OnAirSlots =>
  actions.reduce(onAirReducer, EMPTY_SLOTS);

describe('onAirReducer', () => {
  it('loads a binding into the back slot, then promotes it', () => {
    const loading = run({ type: 'bind', matchId: 'm1' });
    expect(loading).toMatchObject({
      a: null,
      b: 'm1',
      front: 'a',
      pending: 'b',
    });
    expect(onAirReducer(loading, { type: 'promote' })).toMatchObject({
      b: 'm1',
      front: 'b',
      pending: null,
    });
  });

  it('keeps the outgoing match on air until the fade clears it', () => {
    const swapped = run(
      { type: 'bind', matchId: 'm1' },
      { type: 'promote' },
      { type: 'bind', matchId: 'm2' },
      { type: 'promote' }
    );
    expect(swapped).toMatchObject({ a: 'm2', b: 'm1', front: 'a' });
    expect(onAirReducer(swapped, { type: 'clear-back' })).toMatchObject({
      a: 'm2',
      b: null,
    });
  });

  it('does not clear a back slot a newer binding is loading into', () => {
    const rebinding = run(
      { type: 'bind', matchId: 'm1' },
      { type: 'promote' },
      { type: 'bind', matchId: 'm2' }
    );
    expect(onAirReducer(rebinding, { type: 'clear-back' })).toBe(rebinding);
  });

  it('drops a half-loaded match when the binding returns to the one on air', () => {
    const slots = run(
      { type: 'bind', matchId: 'm1' },
      { type: 'promote' },
      { type: 'bind', matchId: 'm2' },
      { type: 'bind', matchId: 'm1' }
    );
    expect(slots).toMatchObject({
      a: null,
      b: 'm1',
      front: 'b',
      pending: null,
    });
  });

  it('replaces a superseded pending binding', () => {
    const slots = run(
      { type: 'bind', matchId: 'm1' },
      { type: 'bind', matchId: 'm2' }
    );
    expect(slots).toMatchObject({ b: 'm2', pending: 'b', bound: 'm2' });
  });

  it('clears everything when unbound', () => {
    const slots = run(
      { type: 'bind', matchId: 'm1' },
      { type: 'promote' },
      { type: 'bind', matchId: null }
    );
    expect(slots).toMatchObject({
      a: null,
      b: null,
      pending: null,
      bound: null,
    });
  });

  it('ignores a promote with nothing pending', () => {
    const slots = run({ type: 'bind', matchId: 'm1' }, { type: 'promote' });
    expect(onAirReducer(slots, { type: 'promote' })).toBe(slots);
  });
});
