import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { isRallyShots, keepRallyShots } from './rally-shots';

const stored = new Map<string, string>();
vi.stubGlobal('window', {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  },
});

const kept = () => JSON.parse(stored.get('sb:rally-shots:m1') ?? 'null');

describe('keepRallyShots', () => {
  beforeEach(() => {
    stored.clear();
    keepRallyShots('m1', [
      { id: 'a', shots: 4 },
      { id: 'b', shots: 9 },
    ]);
  });

  it('adds what is counted in another video of the match', () => {
    keepRallyShots('m1', [{ id: 'c', shots: 6 }]);
    expect(kept()).toEqual({ a: 4, b: 9, c: 6 });
  });

  it('forgets a count its point no longer has', () => {
    keepRallyShots('m1', [{ id: 'a', shots: 5 }, { id: 'b' }]);
    expect(kept()).toEqual({ a: 5 });
  });
});

describe('isRallyShots', () => {
  it('takes only counts by id', () => {
    expect(isRallyShots({ a: 4 })).toBe(true);
    for (const value of [null, 'a', { a: '4' }]) {
      expect(isRallyShots(value)).toBe(false);
    }
  });
});
