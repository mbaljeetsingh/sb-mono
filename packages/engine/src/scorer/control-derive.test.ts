import {
  applyRacquetUndo,
  getPreset,
  type RacquetEvent,
  type SportPresetId,
} from '../index';
import type { NewRacquetEvent as NewMatchEvent } from './control-derive';
import { describe, expect, it } from 'vite-plus/test';
import {
  completedGames,
  halfOrder,
  intervalSecondsLeft,
  lastPointWinner,
  matchStartEvent,
  nextGameEvent,
  pointChip,
  pointWords,
  scoreLabel,
  serveSignature,
  serverNumber,
  setGames,
  stripLabel,
  swapWindows,
} from './control-derive';

let seq = 0;
const log = (...events: NewMatchEvent[]): RacquetEvent[] =>
  events.map(
    (e) =>
      ({
        ...e,
        id: String(++seq).padStart(4, '0'),
        ts: 1000 * seq,
      }) as RacquetEvent
  );
const points = (side: 'A' | 'B', n: number) =>
  Array.from({ length: n }, () => ({ type: 'point' as const, side }));

function reduce(
  preset: SportPresetId,
  events: RacquetEvent[],
  { gamesToWin = 1, isDoubles = false } = {}
) {
  const config = {
    ...getPreset(preset).config,
    gamesToWin,
    doubles: isDoubles,
  };
  return { config, state: getPreset(preset).reducer(events, config) };
}

describe('control-derive', () => {
  it('records singles vs doubles in match.start', () => {
    const start = {
      type: 'match.start',
      serverSide: 'B',
      serverCourt: 'right',
    };
    expect(matchStartEvent('B', false)).toEqual({ ...start, isDoubles: false });
    expect(matchStartEvent('B', true)).toEqual({
      ...start,
      isDoubles: true,
      logsPartnerSwaps: true,
    });
  });

  it('says in doubles that the scorer who starts a game logs swaps', () => {
    expect(nextGameEvent(false)).toEqual({ type: 'game.end' });
    expect(nextGameEvent(true)).toEqual({
      type: 'game.end',
      logsPartnerSwaps: true,
    });
  });

  it('shows the rally score and no set games for badminton', () => {
    const events = log(
      matchStartEvent('A', false),
      ...points('A', 3),
      ...points('B', 1)
    );
    const { state, config } = reduce('badminton-21', events);
    expect(scoreLabel(state, config, 'A')).toBe(3);
    expect(scoreLabel(state, config, 'B')).toBe(1);
    expect(setGames(state, config, 'A')).toBeNull();
    expect(lastPointWinner(events)).toBe('B');
    expect(stripLabel(state, 'game')).toBe('Game 1');
  });

  it('calls tennis points on the 15/30/40 ladder beside set games', () => {
    const events = log(matchStartEvent('A', false), ...points('A', 2));
    const { state, config } = reduce('tennis-official', events);
    expect(scoreLabel(state, config, 'A')).toBe('30');
    expect(setGames(state, config, 'A')).toBe(0);
  });

  it('names game and match point per side', () => {
    const { state } = reduce(
      'badminton-21',
      log(matchStartEvent('A', false), ...points('A', 20))
    );
    expect(pointChip(state, 'A')).toBe('MATCH PT');
    expect(pointChip(state, 'B')).toBeNull();
    const best3 = reduce(
      'badminton-21',
      log(matchStartEvent('A', false), ...points('A', 20)),
      { gamesToWin: 2 }
    );
    expect(pointChip(best3.state, 'A')).toBe('GAME PT');
  });

  it('lists finished games only, and the between-games label', () => {
    const events = log(matchStartEvent('A', false), ...points('A', 21));
    const { state } = reduce('badminton-21', events, { gamesToWin: 2 });
    expect(stripLabel(state, 'game')).toBe('Between games');
    expect(completedGames(state)).toEqual([{ a: 21, b: 0 }]);
    const live = reduce(
      'badminton-21',
      log(matchStartEvent('A', false), ...points('A', 2))
    );
    expect(completedGames(live.state)).toEqual([]);
  });

  it('opens the setup and game-start swap windows', () => {
    const start = log(matchStartEvent('A', false));
    const fresh = reduce('badminton-21', start);
    expect(swapWindows(start, fresh.state)).toMatchObject({
      isPreMatch: true,
      isGameStart: true,
    });
    const played = [...start, ...log(...points('A', 1))];
    expect(
      swapWindows(played, reduce('badminton-21', played).state)
    ).toMatchObject({
      isPreMatch: false,
      isGameStart: false,
    });
  });

  it('keeps a missed ends change due until the ends change', () => {
    const { reducer, config } = getPreset('badminton-21');
    // One game, so it's the deciding game: ends change at 11.
    const oneGame = { ...config, gamesToWin: 1 };
    const replay = { reduce: reducer, config: oneGame };
    const due = (events: RacquetEvent[]) =>
      swapWindows(events, reducer(events, oneGame), replay).isEndsChangeDue;
    const at11 = log(matchStartEvent('A', false), ...points('A', 11));
    expect(due(at11)).toBe(true);
    const swap = { type: 'sides.swap' } as const;
    const card = { type: 'penalty', side: 'B', card: 'yellow' } as const;
    expect(due([...at11, ...log(swap)])).toBe(false);
    expect(due([...at11, ...log(swap, card, ...points('B', 1))])).toBe(false);
    expect(due([...at11, ...log(swap, swap)])).toBe(true);
    const missed = [...at11, ...log(...points('B', 2))];
    expect(reducer(missed, oneGame).endsChange).toBe(false);
    expect(due(missed)).toBe(true);
    expect(due([...missed, ...log({ type: 'sides.swap' })])).toBe(false);
    const changed = [
      ...at11,
      ...log({ type: 'sides.swap' }, ...points('B', 2)),
    ];
    expect(due(changed)).toBe(false);
    expect(due(log(matchStartEvent('A', false), ...points('A', 10)))).toBe(
      false
    );
  });

  it('is due in the break after a tennis set with an odd number of games', () => {
    const { reducer, config } = getPreset('tennis-official');
    const due = (gamesToB: number, ...more: NewMatchEvent[]) => {
      const events = log(
        matchStartEvent('A', false),
        ...points('B', gamesToB * 4),
        ...points('A', 24),
        ...more
      );
      const state = reducer(events, config);
      expect(state.betweenGames).toBe(true);
      return swapWindows(events, state, { reduce: reducer, config })
        .isEndsChangeDue;
    };
    expect(due(3)).toBe(true);
    expect(due(3, { type: 'sides.swap' })).toBe(false);
    expect(due(4)).toBe(false);
  });

  it('stays due after a tennis set until the ends change, whatever comes between', () => {
    const { reducer, config } = getPreset('tennis-official');
    const due = (...more: NewMatchEvent[]) => {
      // 6-3 to A.
      const events = log(
        matchStartEvent('A', false),
        ...points('B', 12),
        ...points('A', 24),
        ...more
      );
      return swapWindows(events, reducer(events, config), {
        reduce: reducer,
        config,
      }).isEndsChangeDue;
    };
    const swap: NewMatchEvent = { type: 'sides.swap' };
    const card: NewMatchEvent = {
      type: 'penalty',
      side: 'B',
      card: 'yellow',
    };
    const next = nextGameEvent(false);
    // Missed: the next set opens with it, and its first game keeps it.
    expect(due(next)).toBe(true);
    expect(due(card, next, card)).toBe(true);
    expect(due(next, ...points('A', 2))).toBe(true);
    // Made: a card or the next set doesn't bring it back.
    expect(due(swap, card)).toBe(false);
    expect(due(swap, next)).toBe(false);
    expect(due(next, swap, ...points('A', 2))).toBe(false);
    // Tapped twice, the players are where they were.
    expect(due(swap, swap)).toBe(true);
    expect(due(swap, swap, next)).toBe(true);
    expect(due(swap, swap, swap)).toBe(false);
    // Missed at the set's end and again a game later: back where they belong.
    expect(due(next, ...points('A', 4))).toBe(false);
    expect(due(next, ...points('A', 3), swap, ...points('A', 1))).toBe(true);
    // The first game of the set calls for the next one.
    expect(due(swap, next, ...points('A', 4))).toBe(true);
    expect(due(swap, next, ...points('A', 4), swap, card)).toBe(false);
    expect(due(swap, next, ...points('A', 8))).toBe(false);
  });

  it('calls again when a score typed back is played on', () => {
    const typed = (a: number, b: number) =>
      ({ type: 'score.correct', typedGames: [{ a, b }] }) as never;
    const due = (
      preset: 'badminton-21' | 'tennis-official',
      ...more: NewMatchEvent[]
    ) => {
      const { reducer, config } = getPreset(preset);
      const oneGame = { ...config, gamesToWin: 1 };
      const events = log(matchStartEvent('A', false), ...more);
      return swapWindows(events, reducer(events, oneGame), {
        reduce: reducer,
        config: oneGame,
      }).isEndsChangeDue;
    };
    // 11 by a mistap, put back to 10, then 11 for real.
    expect(
      due('badminton-21', ...points('A', 11), typed(10, 0), ...points('A', 1))
    ).toBe(true);
    expect(
      due('tennis-official', ...points('A', 4), typed(0, 0), ...points('A', 4))
    ).toBe(true);
  });

  it('knows a change was made when the rally is undone and entered again', () => {
    const { reducer, config } = getPreset('tennis-official');
    const events = applyRacquetUndo(
      log(matchStartEvent('A', false), ...points('B', 12), ...points('A', 24), {
        type: 'sides.swap',
      })
    );
    expect(events.at(-1)?.type).toBe('sides.swap');
    const again = [...events, ...log(...points('A', 1))];
    const state = reducer(again, config);
    expect(state.betweenGames).toBe(true);
    expect(
      swapWindows(again, state, { reduce: reducer, config }).isEndsChangeDue
    ).toBe(false);
  });

  it('calls for another when the point after a tiebreak change ends the set', () => {
    const { reducer, config } = getPreset('tennis-fast4');
    const games = (['A', 'B'] as const).flatMap((s) => points(s, 4));
    const events = log(
      matchStartEvent('A', false),
      ...games,
      ...games,
      ...games,
      ...points('B', 2),
      ...points('A', 4)
    );
    const due = (...more: NewMatchEvent[]) => {
      const all = [...events, ...log(...more)];
      return swapWindows(all, reducer(all, config), {
        reduce: reducer,
        config,
      }).isEndsChangeDue;
    };
    const swap: NewMatchEvent = { type: 'sides.swap' };
    expect(due()).toBe(true);
    expect(due(swap)).toBe(false);
    expect(
      reducer([...events, ...log(...points('A', 1))], config)
    ).toMatchObject({ games: [{ a: 4, b: 3 }], betweenGames: true });
    expect(due(swap, ...points('A', 1))).toBe(true);
  });

  it('takes back one that a typed tennis set no longer calls for', () => {
    const { reducer, config } = getPreset('tennis-official');
    const due = (a: number, b: number) => {
      const events = log(matchStartEvent('A', false), ...points('A', 6), {
        type: 'score.correct',
        typedGames: [{ a, b }],
      } as never);
      const state = reducer(events, config);
      expect(state.points).toEqual({ a: 2, b: 0 });
      return swapWindows(events, state, { reduce: reducer, config })
        .isEndsChangeDue;
    };
    expect(due(0, 0)).toBe(false);
    expect(due(0, 1)).toBe(true);
    // Missed after the first game, and still to make in the third.
    expect(due(1, 1)).toBe(true);
    // The change after the third game would have undone it.
    expect(due(2, 1)).toBe(false);
  });

  it('keeps count of the ends from one tennis set to the next', () => {
    const { reducer, config } = getPreset('tennis-official');
    const due = (...more: NewMatchEvent[]) => {
      // 6-3 to A, with a change due after the ninth game.
      const events = log(
        matchStartEvent('A', false),
        ...points('B', 12),
        ...points('A', 24),
        ...more
      );
      return swapWindows(events, reducer(events, config), {
        reduce: reducer,
        config,
      }).isEndsChangeDue;
    };
    // A red card in the break opens the next set by itself.
    expect(due({ type: 'penalty', side: 'B', card: 'red' })).toBe(true);
    // Back at nine games, before the change that the tenth called for.
    expect(
      due(nextGameEvent(false), { type: 'sides.swap' }, ...points('A', 5), {
        type: 'score.correct',
        typedGames: [
          { a: 6, b: 3 },
          { a: 0, b: 0 },
        ],
      } as never)
    ).toBe(false);
  });

  it('has it due again when a mistyped tennis set is put right', () => {
    const { reducer, config } = getPreset('tennis-official');
    const typed = (a: number) =>
      ({ type: 'score.correct', typedGames: [{ a, b: 0 }] }) as never;
    const events = log(
      matchStartEvent('A', false),
      ...points('A', 5),
      typed(0),
      ...points('B', 1),
      typed(1)
    );
    const replay = { reduce: reducer, config };
    expect(
      swapWindows(events, reducer(events, config), replay).isEndsChangeDue
    ).toBe(true);
  });

  it('stays pre-match through a change of ends, which Undo keeps', () => {
    const start = log(matchStartEvent('A', false), { type: 'sides.swap' });
    const fresh = reduce('badminton-21', start);
    expect(fresh.state.sidesSwapped).toBe(true);
    expect(swapWindows(start, fresh.state).isPreMatch).toBe(true);
    const played = [
      ...start,
      ...log(...points('A', 1), { type: 'sides.swap' }),
    ];
    const undone = applyRacquetUndo([...played]);
    expect(undone.map((e) => e.type)).toEqual([
      'match.start',
      'sides.swap',
      'sides.swap',
    ]);
    expect(reduce('badminton-21', undone).state.sidesSwapped).toBe(false);
  });

  it('closes the game-start window once a tennis point is played', () => {
    const events = log(matchStartEvent('A', false), ...points('A', 1));
    const { state } = reduce('tennis-official', events);
    expect(swapWindows(events, state).isGameStart).toBe(false);
  });

  it("gives pickleball doubles' server number to the serving team only", () => {
    const events = log(matchStartEvent('A', true));
    const { state, config } = reduce('pickleball-official', events, {
      isDoubles: true,
    });
    expect(serverNumber(state, config, state.servingSide)).toBe(
      state.serverNumber
    );
    expect(
      serverNumber(state, config, state.servingSide === 'A' ? 'B' : 'A')
    ).toBeUndefined();
  });

  it('keys the serve cue on the serving player in tennis', () => {
    const events = log(matchStartEvent('A', false), ...points('A', 1));
    const { state, config } = reduce('tennis-official', events);
    // The court alternates every tennis point; the server doesn't.
    expect(serveSignature(state, config)).toBe(`A-${state.serverSlot}`);
  });

  it('counts the interval down from the point that reached it', () => {
    const events = log(matchStartEvent('A', false), ...points('A', 1));
    const anchor = events.at(-1)!.ts;
    expect(intervalSecondsLeft(events, anchor + 20_500)).toBe(40);
    expect(intervalSecondsLeft(events, anchor + 61_000)).toBeLessThanOrEqual(0);
  });
});

describe('halfOrder', () => {
  it('puts the far team first in portrait, the near team in landscape', () => {
    expect(halfOrder('portrait', false, 'A')).toEqual(['B', 'A']);
    expect(halfOrder('landscape', false, 'A')).toEqual(['A', 'B']);
    expect(halfOrder('landscape', false, 'B')).toEqual(['B', 'A']);
  });

  it('splits squash left and right in portrait', () => {
    expect(halfOrder('portrait', true, 'A')).toEqual(['A', 'B']);
  });
});

describe('pointWords', () => {
  it('spells the chip out', () => {
    expect(pointWords('GAME PT')).toBe('Game point');
    expect(pointWords('GOLDEN PT')).toBe('Golden point');
  });
});
