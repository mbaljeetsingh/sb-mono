// @vitest-environment happy-dom
import {
  gameSheets,
  getPreset,
  matchStartEvent,
  type NewRacquetEvent,
  nextGameEvent,
  resetGame,
  type RacquetEvent,
  type SideId,
  type SportPresetId,
} from '@sb/engine';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { PlatformProvider } from './platform';
import { createFakePlatform } from './testing';
import { useControlActions } from './use-control-actions';
import type { ControlMatch } from './use-control-match';
import { useControlPrefs } from './use-control-prefs';

// A scorer's view of a match in play, with only what the actions read.
function fakeControl({ canScore = true, isActive = true } = {}) {
  const append = vi.fn();
  const replace = vi.fn();
  const control = {
    row: {
      access: { canScore },
      scorer: { isActive },
      meta: { isDoubles: false, players: {}, teamNames: {} },
      claimScoring: vi.fn(async () => true),
      updateMeta: vi.fn(async () => undefined),
    },
    match: {
      state: {
        matchOver: false,
        betweenGames: false,
        timeout: null,
        suspended: false,
        sidesSwapped: false,
        games: [{ a: 3, b: 2 }],
        gamesWon: { a: 0, b: 0 },
      },
      events: [{ type: 'match.start', serverSide: 'A' }, { type: 'point' }],
      config: { scoring: 'rally' },
      append,
      replace,
    },
  } as unknown as ControlMatch;
  return { control, append, replace };
}

/** A doubles match as its scorer's device has it: what an action does lands in
 *  this log and these names. "|" starts the next game, "0" resets this one. */
function doublesMatch(winners: string, preset: SportPresetId = 'badminton-21') {
  const { config, reducer } = getPreset(preset);
  const events: RacquetEvent[] = [];
  const append = vi.fn((event: NewRacquetEvent) => {
    const at = events.length;
    events.push({ ...event, id: `e${at}`, ts: at } as RacquetEvent);
  });
  append(matchStartEvent('A', true));
  for (const winner of winners) {
    if (winner === '|') append(nextGameEvent(true));
    else if (winner === '0') append(resetGame(events, config).event!);
    else append({ type: 'point', side: winner as SideId });
  }
  append.mockClear();
  const meta = {
    isDoubles: true,
    players: { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: 'Sam' },
    teamNames: { a: 'Arjun / Ravi', b: 'Dev / Sam' },
  };
  const control = {
    row: {
      access: { canScore: true },
      scorer: { isActive: true },
      meta,
      updateMeta: vi.fn(async (next: Partial<typeof meta>) => {
        Object.assign(meta, next);
      }),
    },
    match: {
      state: reducer(events, config),
      events,
      config,
      append,
      replace: vi.fn((next: RacquetEvent[]) => {
        events.splice(0, events.length, ...next);
      }),
    },
  } as unknown as ControlMatch;
  /** The match record: each game's players and who started it. */
  const record = () =>
    gameSheets(events, reducer, config, {
      team: (side) => meta.teamNames[side === 'A' ? 'a' : 'b'],
      player: (side, slot) =>
        meta.players[`${side === 'A' ? 'a' : 'b'}${slot}` as const],
    }).map((sheet) =>
      sheet.rows.map(({ name, start }) => (start ? `${name} ${start}` : name))
    );
  return { control, append, events, meta, record };
}

function setup(options?: { canScore?: boolean; isActive?: boolean }) {
  return render(fakeControl(options));
}

function render<T extends { control: ControlMatch }>(match: T) {
  const fake = createFakePlatform();
  const { control } = match;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PlatformProvider platform={fake.platform}>{children}</PlatformProvider>
  );
  const hook = renderHook(
    () => {
      const prefs = useControlPrefs('m1');
      return { prefs, act: useControlActions(control, prefs) };
    },
    { wrapper }
  );
  return { ...fake, ...match, hook };
}

describe('useControlActions', () => {
  it('logs a point with a light buzz', () => {
    const { hook, append, haptics } = setup();
    act(() => hook.result.current.act.tap('A'));
    expect(append).toHaveBeenCalledWith({ type: 'point', side: 'A' });
    expect(haptics).toEqual(['point']);
  });

  it('refuses a write while another device scores, and says why', () => {
    const { hook, append, toasts } = setup({ isActive: false });
    act(() => hook.result.current.act.tap('A'));
    expect(append).not.toHaveBeenCalled();
    expect(toasts[0]?.kind).toBe('info');
  });

  it('logs a score set by hand, with the firmer buzz', () => {
    const { hook, append, haptics } = render(doublesMatch('A'.repeat(20)));
    const actions = hook.result.current.act;
    act(() => actions.correctScore([{ a: 21, b: 0 }]));
    act(() => actions.resetGame());
    const typed = append.mock.calls.map(([event]) => event);
    expect(typed).toMatchObject([
      { typedGames: [{ a: 21, b: 0 }], gamesWon: { a: 1, b: 0 } },
      { typedGames: [{ a: 0, b: 0 }], gamesWon: { a: 0, b: 0 } },
    ]);
    expect(haptics).toEqual(['undo', 'undo']);
  });

  it('puts a slip right without a trace', () => {
    const { hook, events } = render(doublesMatch('AAB'));
    const { correctScore } = hook.result.current.act;
    const played = [...events];
    act(() => correctScore([{ a: 21, b: 1 }]));
    act(() => correctScore([{ a: 1, b: 2 }]));
    expect(events.slice(0, -1)).toEqual(played);
    act(() => correctScore([{ a: 2, b: 1 }]));
    expect(events).toEqual(played);
  });

  it('leaves the score alone while another device scores', () => {
    const match = doublesMatch('AAB');
    match.control.row.scorer.isActive = false;
    const { hook, events, toasts } = render(match);
    const played = [...events];
    act(() => hook.result.current.act.correctScore([{ a: 21, b: 1 }]));
    act(() => hook.result.current.act.resetGame());
    expect(events).toEqual(played);
    expect(toasts).toHaveLength(2);
  });

  it('ends a table tennis game at 7–0, and at no other score', () => {
    const { hook, append } = render(doublesMatch('BBBBBBB', 'table-tennis'));
    act(() => hook.result.current.act.endAtSevenNil());
    expect(append.mock.calls).toEqual([[{ type: 'game.mercy' }]]);
    const other = render(doublesMatch('BBBBBB', 'table-tennis'));
    act(() => other.hook.result.current.act.endAtSevenNil());
    expect(other.append).not.toHaveBeenCalled();
  });

  it("turns a view-only device's court on each tap, even two in a row", () => {
    const { hook, append } = setup({ canScore: false });
    act(() => {
      hook.result.current.act.swapEnds();
      hook.result.current.act.swapEnds();
    });
    expect(hook.result.current.prefs.sidesSwapped).toBe(false);
    act(() => hook.result.current.act.swapEnds());
    expect(hook.result.current.prefs.sidesSwapped).toBe(true);
    expect(append).not.toHaveBeenCalled();
  });

  it('logs a change of ends on a scoring device', () => {
    const { hook, append } = setup();
    act(() => hook.result.current.act.swapEnds());
    expect(append).toHaveBeenCalledWith({ type: 'sides.swap' });
  });

  it('says that it logs swaps of partners when it starts the next game', () => {
    const { hook, append } = render(doublesMatch('A'.repeat(21)));
    act(() => hook.result.current.act.startNextGame());
    expect(append.mock.calls).toEqual([[nextGameEvent(true)]]);
  });

  it('swapping partners leaves the games before it as they were played', () => {
    const { hook, append, record } = render(doublesMatch(`${'A'.repeat(21)}|`));
    act(() => hook.result.current.act.swapPartners('A'));
    append({ type: 'point', side: 'A' });
    expect(record()).toEqual([
      ['Arjun S', 'Ravi', 'Dev R', 'Sam'],
      ['Arjun', 'Ravi S', 'Dev R', 'Sam'],
    ]);
  });

  it.each<[string, SportPresetId, string, NewRacquetEvent | null]>([
    ['before the match', 'badminton-21', '', null],
    [
      'after a reset of game 1',
      'badminton-21',
      'AAB0',
      { type: 'partners.swap', side: 'A' },
    ],
    ['in tennis', 'tennis-official', `${'A'.repeat(24)}|`, null],
    [
      'in table tennis',
      'table-tennis',
      `${'A'.repeat(11)}|`,
      { type: 'serve.choose', slot: 2 },
    ],
  ])(
    'swapping partners %s trades their names, or logs it',
    (_, preset, winners, event) => {
      const { hook, append, meta } = render(doublesMatch(winners, preset));
      act(() => hook.result.current.act.swapPartners('A'));
      expect(append.mock.calls).toEqual(event ? [[event]] : []);
      expect(meta.players.a1).toBe(event ? 'Arjun' : 'Ravi');
      expect(meta.teamNames.a).toBe(event ? 'Arjun / Ravi' : 'Ravi / Arjun');
    }
  );
});
