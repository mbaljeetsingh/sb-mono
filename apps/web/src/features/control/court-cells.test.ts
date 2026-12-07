import { getPreset, type RacquetEvent } from '@sb/engine';
import { matchConfig, type NewMatchEvent } from '@sb/sync';
import { describe, expect, it } from 'vitest';
import { matchStartEvent } from './control-derive';
import { courtCells, halfView, isServerCell } from './court-cells';
import { partnerSwaps } from './partner-swaps';

const names = {
  teamNames: { a: 'Ann / Bea', b: 'Cid / Dee' },
  players: { a1: 'Ann', a2: 'Bea', b1: 'Cid', b2: 'Dee' },
};

let seq = 0;
const log = (...events: NewMatchEvent[]): RacquetEvent[] =>
  events.map(
    (e) =>
      ({ ...e, id: String(++seq).padStart(4, '0'), ts: seq }) as RacquetEvent
  );

const doubles = (...extra: NewMatchEvent[]) => {
  const events = log(matchStartEvent('A', true), ...extra);
  const config = matchConfig({ preset: 'badminton-21', gamesToWin: 1 }, true);
  return {
    events,
    config,
    state: getPreset('badminton-21').reducer(events, config),
  };
};

describe('court cells', () => {
  it('starts slot 1 in the right court, serving', () => {
    const { state } = doubles();
    expect(courtCells(state, 'A', names, true)).toEqual([
      { court: 'left', label: 'Bea' },
      { court: 'right', label: 'Ann' },
    ]);
    expect(isServerCell(state, 'A', 'right', true)).toBe(true);
    expect(isServerCell(state, 'B', 'right', true)).toBe(false);
  });

  it('swaps partners when the serving team wins a rally', () => {
    const { state } = doubles({ type: 'point', side: 'A' });
    expect(courtCells(state, 'A', names, true).map((c) => c.label)).toEqual([
      'Ann',
      'Bea',
    ]);
    expect(isServerCell(state, 'A', 'left', true)).toBe(true);
  });

  it('shows a singles name only in the active court', () => {
    const { state } = doubles();
    expect(courtCells(state, 'B', names, false)).toEqual([
      { court: 'left', label: '' },
      { court: 'right', label: 'Cid / Dee' },
    ]);
  });

  it('marks the doubles receiver diagonally opposite', () => {
    const { state, config, events } = doubles();
    const view = halfView('B', state, config, events, names, true);
    expect(view.cells.find((c) => c.isReceiver)?.court).toBe('right');
    expect(view.isServing).toBe(false);
    expect(view.name).toBe('Team B');
  });

  it('offers row-editing partner swaps pre-match, labelled in screen order', () => {
    const { state, config, events } = doubles();
    const views = {
      A: halfView('A', state, config, events, names, true),
      B: halfView('B', state, config, events, names, true),
    };
    const swaps = partnerSwaps({
      state,
      windows: { isPreMatch: true, isGameStart: true, isEndsChangeDue: false },
      isDoubles: true,
      isTableTennisChoice: false,
      canEditMatch: true,
      players: names.players,
      cellsFor: (side) => views[side].cells,
      orientationFor: (side) => (side === 'A' ? 'top' : 'bottom'),
    });
    expect(swaps).toEqual([
      { side: 'A', label: 'Ann ⇄ Bea' },
      { side: 'B', label: 'Dee ⇄ Cid' },
    ]);
    expect(
      partnerSwaps({
        state,
        windows: {
          isPreMatch: true,
          isGameStart: true,
          isEndsChangeDue: false,
        },
        isDoubles: true,
        isTableTennisChoice: false,
        canEditMatch: false,
        players: names.players,
        cellsFor: (side) => views[side].cells,
        orientationFor: () => 'top',
      })
    ).toEqual([]);
  });
});
