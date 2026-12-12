import { describe, expect, it } from 'vite-plus/test';
import type { ClubResult } from './club-table';
import { evenSplits, hasGamesFor } from './even-teams';

const game = (
  a: [string, string],
  b: [string, string],
  winner: 'A' | 'B'
): ClubResult => ({
  sport: 'badminton',
  isDoubles: true,
  slots: { a1: a[0], a2: a[1], b1: b[0], b2: b[1] },
  gamesWon: winner === 'A' ? { a: 1, b: 0 } : { a: 0, b: 1 },
  endedAt: '2026-12-10T18:00:00Z',
});

describe('evenSplits', () => {
  it('pairs the strongest with the weakest', () => {
    // Raj won both, Karan neither; Amit and Simran one each.
    const results = [
      game(['raj', 'amit'], ['sim', 'kar'], 'A'),
      game(['raj', 'sim'], ['amit', 'kar'], 'A'),
    ];
    const [best] = evenSplits(
      ['raj', 'amit', 'sim', 'kar'],
      results,
      'badminton'
    );
    const pairs = [best!.a, best!.b].map((pair) => [...pair].sort().join('+'));
    expect(pairs).toContain('kar+raj');
    expect(best!.share).toBe(0.5);
  });

  it('breaks a tie with partners who have played together least', () => {
    // No wins or losses to tell them apart; Raj and Amit partner often.
    const results = [
      game(['raj', 'amit'], ['sim', 'kar'], 'A'),
      game(['raj', 'amit'], ['sim', 'kar'], 'B'),
    ];
    const splits = evenSplits(
      ['raj', 'amit', 'sim', 'kar'],
      results,
      'badminton'
    );
    expect(splits.at(-1)!.a).toEqual(['raj', 'amit']);
    expect(splits[0]!.partnered).toBe(0);
  });

  it('knows when there is nothing to go by', () => {
    expect(hasGamesFor(['raj'], [], 'badminton')).toBe(false);
    expect(
      hasGamesFor(
        ['raj'],
        [game(['raj', 'amit'], ['sim', 'kar'], 'A')],
        'badminton'
      )
    ).toBe(true);
  });
});
