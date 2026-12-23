import { canLogPartnerSwap, getPreset, type SportPresetId } from '../index';
import { describe, expect, it } from 'vite-plus/test';
import { swapWindows } from './control-derive';
import { partnerSwaps } from './partner-swaps';

const players = { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: 'Sam' };

const SWAP_A = { type: 'partners.swap', side: 'A' };
const nextGame = `${'A'.repeat(21)}|`;

/** A match so far: who won each rally, "|" for the start of a game, and what
 *  was logged since. */
function at(preset: SportPresetId, winners: string, since: object[] = []) {
  const { config, reducer } = getPreset(preset);
  const events = [
    {
      type: 'match.start',
      serverSide: 'A',
      serverCourt: 'right',
      isDoubles: true,
    },
    ...winners
      .split('')
      .map((side) =>
        side === '|' ? { type: 'game.end' } : { type: 'point', side }
      ),
    ...since,
  ].map((e, i) => ({ ...e, id: `e${i}`, ts: i })) as never[];
  const state = reducer(events, { ...config, doubles: true });
  return {
    state,
    windows: swapWindows(events, state),
    isLogged: canLogPartnerSwap(state, config),
  };
}

const base = {
  isDoubles: true,
  isTableTennisChoice: false,
  canEditMatch: true,
  players,
};

describe('partnerSwaps', () => {
  it('lists both pairs in screen order before the first rally', () => {
    const now = at('badminton-21', '');
    expect(partnerSwaps({ ...base, ...now, nearSide: 'A' })).toEqual([
      { side: 'A', label: 'Ravi ⇄ Arjun' },
      { side: 'B', label: 'Dev ⇄ Sam' },
    ]);
  });

  it('is empty once the game is under way', () => {
    const now = at('badminton-21', 'A');
    expect(partnerSwaps({ ...base, ...now, nearSide: 'A' })).toEqual([]);
  });

  it('is empty once a serve is lost, though that scores nothing under side-out', () => {
    for (const game of ['', `${'A'.repeat(11)}|`]) {
      for (const rallies of ['B', 'BAAB']) {
        const now = at('pickleball-official', `${game}${rallies}`);
        expect(now.state.games.at(-1)).toEqual({ a: 0, b: 0 });
        expect(now.isLogged).toBe(false);
        expect(partnerSwaps({ ...base, ...now, nearSide: 'A' })).toEqual([]);
      }
    }
  });

  it('needs a row editor in the first game, and any scorer after it', () => {
    const scorer = { ...base, canEditMatch: false, nearSide: 'A' } as const;
    expect(partnerSwaps({ ...scorer, ...at('badminton-21', '') })).toEqual([]);
    expect(
      partnerSwaps({ ...scorer, ...at('badminton-21', nextGame) })
    ).toHaveLength(2);
  });

  it('shows a pair as it stands once they have swapped', () => {
    const now = at('badminton-21', nextGame, [SWAP_A]);
    expect(partnerSwaps({ ...base, ...now, nearSide: 'A' })).toEqual([
      { side: 'A', label: 'Arjun ⇄ Ravi' },
      { side: 'B', label: 'Dev ⇄ Sam' },
    ]);
  });
});
