import { getPreset, type SportPresetId } from '../index';
import { describe, expect, it } from 'vite-plus/test';
import { swapWindows } from './control-derive';
import { hasFixedSlots, partnerSwaps } from './partner-swaps';

const players = { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: 'Sam' };

function at(preset: SportPresetId, winners: string) {
  const { config, reducer } = getPreset(preset);
  const events = [
    {
      type: 'match.start',
      serverSide: 'A',
      serverCourt: 'right',
      isDoubles: true,
    },
    ...winners.split('').map((side) => ({ type: 'point', side })),
  ].map((e, i) => ({ ...e, id: `e${i}`, ts: i })) as never[];
  const state = reducer(events, { ...config, doubles: true });
  return { state, windows: swapWindows(events, state) };
}

const base = {
  isDoubles: true,
  isTableTennisChoice: false,
  canEditMatch: true,
  players,
};

describe('partnerSwaps', () => {
  it('lists both pairs in screen order before the first rally', () => {
    const { state, windows } = at('badminton-21', '');
    expect(partnerSwaps({ ...base, state, windows, nearSide: 'A' })).toEqual([
      { side: 'A', label: 'Ravi ⇄ Arjun' },
      { side: 'B', label: 'Dev ⇄ Sam' },
    ]);
  });

  it('is empty once the game is under way', () => {
    const { state, windows } = at('badminton-21', 'A');
    expect(partnerSwaps({ ...base, state, windows, nearSide: 'A' })).toEqual(
      []
    );
  });

  it('needs a row editor', () => {
    const { state, windows } = at('badminton-21', '');
    expect(
      partnerSwaps({
        ...base,
        canEditMatch: false,
        state,
        windows,
        nearSide: 'A',
      })
    ).toEqual([]);
  });
});

describe('hasFixedSlots', () => {
  const config = (preset: SportPresetId, gamesToWin: number) => ({
    ...getPreset(preset).config,
    gamesToWin,
  });

  it('holds unless a later game can start with the names traded', () => {
    expect(hasFixedSlots(config('badminton-21', 1))).toBe(true);
    expect(hasFixedSlots(config('badminton-21', 2))).toBe(false);
    expect(hasFixedSlots(config('padel-official', 2))).toBe(false);
  });

  it('holds in table tennis, where the choice is an event', () => {
    expect(hasFixedSlots(config('table-tennis-21', 3))).toBe(true);
  });
});
