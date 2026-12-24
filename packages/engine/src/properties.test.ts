// Property-based tests of the racquet reducer, for every preset in the
// registry. Each generated log is replayed through the reducer and through a
// small independent reference model (testing/reference-model.ts) whose rules
// are restated from the preset's config; the two must agree at every event.
//
// A failure prints fast-check's seed, path and the shrunk match spec; pass
// `{ seed, path }` to that fc.assert to replay it.

import fc from 'fast-check';
import { describe, expect, test } from 'vite-plus/test';
import {
  applyRacquetUndo,
  reduceRacquet,
  sportPresets,
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  type SideId,
  type SportPresetId,
} from './index';
import {
  correctionCells,
  correctionEvent,
  correctionFrom,
  resetGameEvent,
} from './scorer/score-correction';
import { reduceEach } from './sports/badminton/reducer';
import { isGameUnplayed } from './sports/racquet-shared';
import {
  benignArb,
  buildLog,
  guardedArb,
  matchArb,
  sideArb,
  stamp,
  terminalArb,
  type Draft,
} from './testing/racquet-arbitraries';
import {
  alternatingTurns,
  canTradePlaces,
  courtOf,
  isMatchTiebreakSet,
  liveGame,
  outcomeOf,
  replay,
  serverOf,
  slotsOf,
  takesGameOnScore,
  tierOf,
  type Model,
} from './testing/reference-model';

const IDS = Object.keys(sportPresets) as SportPresetId[];
const SIDES = ['A', 'B'] as const;
const key = (s: SideId) => (s === 'A' ? 'a' : 'b');
const other = (s: SideId): SideId => (s === 'A' ? 'B' : 'A');

/** Runs per preset. `model` replays every prefix of the log, so it is the
 *  expensive one; the coverage test below proves its distribution reaches
 *  every rule at this count. */
const RUNS = { model: 30, cheap: 40 };

const reduce = reduceRacquet;

/** State after every prefix of the log (reduce() replays from scratch). */
const trace = (log: RacquetEvent[], cfg: RacquetConfig): RacquetState[] =>
  log.map((_, i) => reduce(log.slice(0, i + 1), cfg));

const completedGames = (s: RacquetState) =>
  s.betweenGames || s.matchOver ? s.games.length : s.games.length - 1;

/** Structural equality, cheap enough to run on every event; `expect` only
 *  runs to print the diff when it fails. */
const same = (x: unknown, y: unknown): boolean => {
  if (Object.is(x, y)) return true;
  if (typeof x !== 'object' || typeof y !== 'object' || !x || !y) return false;
  if (Array.isArray(x) !== Array.isArray(y)) return false;
  const kx = Object.keys(x);
  const ky = Object.keys(y);
  if (kx.length !== ky.length) return false;
  return kx.every((k) =>
    same((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k])
  );
};
const check = (label: string, actual: unknown, expected: unknown) => {
  if (!same(actual, expected)) {
    expect({ [label]: actual }).toEqual({ [label]: expected });
  }
};
const ensure = (ok: boolean, label: string, detail?: unknown) => {
  if (!ok)
    throw new Error(
      label + (detail === undefined ? '' : ' ' + JSON.stringify(detail))
    );
};

const pt = (side: SideId) => stamp({ type: 'point', side });

// ---------------------------------------------------------------------------
// Per-event checks against the model
// ---------------------------------------------------------------------------

function checkScore(s: RacquetState, m: Model, cfg: RacquetConfig) {
  check(
    'score',
    {
      games: s.games,
      gamesWon: s.gamesWon,
      betweenGames: s.betweenGames,
      matchOver: s.matchOver,
      winner: s.winner,
    },
    {
      games: m.games,
      gamesWon: m.gamesWon,
      betweenGames: m.betweenGames,
      matchOver: m.matchOver,
      winner: m.winner,
    }
  );
  // Early endings name themselves. A match played out leaves endReason
  // null today rather than 'normal' — pinned by the test.fails below.
  if (m.endReason) check('endReason', s.endReason, m.endReason);
  else
    ensure(
      s.endReason === null || s.endReason === 'normal',
      'endReason',
      s.endReason
    );
  if (cfg.scoring !== 'tennis') {
    check('points', s.points, { a: 0, b: 0 });
    check('inTiebreak', s.inTiebreak, false);
  } else if (!m.matchOver) {
    // At match end the tally is frozen; the model makes no claim there.
    check('points', s.points, m.points);
    check('inTiebreak', s.inTiebreak, m.inTiebreak);
    check(
      'inMatchTiebreak',
      s.inMatchTiebreak,
      m.inTiebreak && isMatchTiebreakSet(m, cfg)
    );
  }
}

function checkInvariants(
  s: RacquetState,
  prev: RacquetState | undefined,
  cfg: RacquetConfig
) {
  for (const g of [...s.games, s.gamesWon, s.points]) {
    ensure(
      Number.isInteger(g.a) && Number.isInteger(g.b) && g.a >= 0 && g.b >= 0,
      'non-negative integer score',
      g
    );
    // A hard cap is never passed: 30 in BWF-21, 7 games in a tennis set.
    if (cfg.cap !== null && g !== s.points && g !== s.gamesWon) {
      ensure(Math.max(g.a, g.b) <= cfg.cap, 'score within cap', g);
    }
  }
  ensure(s.matchOver === (s.winner !== null), 'matchOver iff winner');
  const top = Math.max(s.gamesWon.a, s.gamesWon.b);
  if (s.matchOver && (s.endReason === null || s.endReason === 'normal')) {
    // Won on court: exactly gamesToWin for the winner, fewer for the loser.
    const w = key(s.winner!);
    ensure(
      s.gamesWon[w] === cfg.gamesToWin &&
        top === cfg.gamesToWin &&
        s.gamesWon[w === 'a' ? 'b' : 'a'] < cfg.gamesToWin,
      'match won at gamesToWin',
      s.gamesWon
    );
  } else {
    ensure(top < cfg.gamesToWin, 'live match below gamesToWin', s.gamesWon);
  }
  if (!prev) return;
  ensure(
    s.gamesWon.a >= prev.gamesWon.a && s.gamesWon.b >= prev.gamesWon.b,
    'games won never fall'
  );
  ensure(s.games.length >= prev.games.length, 'games never disappear');
  const done = completedGames(prev);
  check('finished games', s.games.slice(0, done), prev.games.slice(0, done));
  if (prev.matchOver) {
    check(
      'final result',
      {
        winner: s.winner,
        games: s.games,
        gamesWon: s.gamesWon,
        endReason: s.endReason,
      },
      {
        winner: prev.winner,
        games: prev.games,
        gamesWon: prev.gamesWon,
        endReason: prev.endReason,
      }
    );
  }
}

const NO = { a: false, b: false };

function checkFlags(s: RacquetState, m: Model, cfg: RacquetConfig) {
  const flags = {
    gamePoint: s.gamePoint,
    setPoint: s.setPoint,
    matchPoint: s.matchPoint,
    isGamePoint: s.isGamePoint,
    isMatchPoint: s.isMatchPoint,
    isDeuce: s.isDeuce,
    decidingPoint: s.decidingPoint,
    awaitingSetChoice: s.awaitingSetChoice,
  };
  if (s.matchOver || s.betweenGames) {
    check('flags off between games', flags, {
      gamePoint: NO,
      setPoint: NO,
      matchPoint: NO,
      isGamePoint: false,
      isMatchPoint: false,
      isDeuce: false,
      decidingPoint: null,
      awaitingSetChoice: false,
    });
    return;
  }
  // Each flag means "one more rally won by that side ends the game / set /
  // match", read off the model.
  const tennis = cfg.scoring === 'tennis';
  const gp = { a: false, b: false };
  const sp = { a: false, b: false };
  const mp = { a: false, b: false };
  for (const x of SIDES) {
    const o = outcomeOf(m, x, cfg);
    gp[key(x)] = o.game === x;
    sp[key(x)] = tennis && o.set === x;
    mp[key(x)] = o.match === x;
  }
  // Deuce: level in the win-by extension with no single point (whoever
  // serves) settling it — so never alongside game point.
  const level = tennis ? m.points : liveGame(m);
  const need = tennis
    ? tierOf(m, cfg).pointsToWin
    : (m.target ?? cfg.pointsPerGame);
  const isDeuce =
    level.a === level.b &&
    level.a >= need - 1 &&
    !takesGameOnScore(m, 'A', cfg) &&
    !takesGameOnScore(m, 'B', cfg);
  // The next rally settles the game for either side: padel's golden or star
  // point, tennis's deciding point (no-ad, sudden death in a tiebreak).
  const decidingPoint =
    tennis && level.a === level.b && gp.a && gp.b
      ? !m.inTiebreak && tierOf(m, cfg).suddenDeathAtDeuce
        ? 'star'
        : !m.inTiebreak && cfg.sport === 'padel'
          ? 'golden'
          : 'deciding'
      : null;
  const at = cfg.setChoiceAt;
  const g = liveGame(m);
  check('flags', flags, {
    gamePoint: gp,
    setPoint: sp,
    matchPoint: mp,
    isGamePoint: gp.a || gp.b,
    isMatchPoint: mp.a || mp.b,
    isDeuce,
    decidingPoint,
    awaitingSetChoice: !!at && m.target === null && g.a === at && g.b === at,
  });
  ensure(!(s.isDeuce && s.isGamePoint), 'deuce and game point exclusive');
}

function checkSeat(s: RacquetState, m: Model, cfg: RacquetConfig) {
  ensure(
    [1, 2].includes(s.serverSlot) && [1, 2].includes(s.receiverSlot),
    'slots are 1 or 2'
  );
  if (cfg.scoring !== 'side-out') check('serverNumber', s.serverNumber, 1);
  else if (!s.matchOver) check('serverNumber', s.serverNumber, m.serverNumber);
  // Tennis freezes the seat at match end rather than pointing at a game
  // that will never be played.
  if (cfg.scoring === 'tennis' && s.matchOver) return;
  check(
    'server',
    { side: s.servingSide, court: s.serverCourt },
    { side: serverOf(m, cfg), court: courtOf(m, cfg) }
  );
  const slots = slotsOf(m, cfg);
  if (slots)
    check('slots', { server: s.serverSlot, receiver: s.receiverSlot }, slots);
}

/** ITTF 2.14: in doubles the receiver of one service turn serves the next,
 *  and the previous server's partner receives it. */
function checkTableTennisOrder(
  s: RacquetState,
  prev: RacquetState,
  ev: RacquetEvent,
  m: Model,
  mPrev: Model,
  cfg: RacquetConfig
) {
  if (cfg.serveRule !== 'alternate' || !s.doubles || ev.type !== 'point')
    return;
  if (s.matchOver || s.betweenGames || prev.betweenGames) return;
  if (
    s.games.length !== prev.games.length ||
    s.receiverSwap !== prev.receiverSwap
  )
    return;
  const seat = (x: RacquetState) => [
    x.servingSide,
    x.serverSlot,
    x.receiverSlot,
  ];
  if (
    alternatingTurns(liveGame(mPrev), cfg) ===
    alternatingTurns(liveGame(m), cfg)
  ) {
    check('same service turn', seat(s), seat(prev));
  } else {
    check('next service turn', seat(s), [
      other(prev.servingSide),
      prev.receiverSlot,
      prev.serverSlot === 1 ? 2 : 1,
    ]);
  }
}

/** The same "one more rally" question asked of the reducer itself. */
function checkFlagsByReplay(
  prefix: RacquetEvent[],
  s: RacquetState,
  cfg: RacquetConfig
) {
  if (s.matchOver || s.betweenGames) return;
  for (const x of SIDES) {
    const n = reduce([...prefix, pt(x)], cfg);
    const won = (st: RacquetState) => st.gamesWon[key(x)];
    const set = won(n) > won(s);
    const game =
      cfg.scoring === 'tennis'
        ? set ||
          n.games[s.games.length - 1]![key(x)] >
            s.games[s.games.length - 1]![key(x)]
        : set;
    check('game point by replay ' + x, s.gamePoint[key(x)], game);
    check(
      'match point by replay ' + x,
      s.matchPoint[key(x)],
      n.matchOver && set
    );
    if (cfg.scoring === 'tennis')
      check('set point by replay ' + x, s.setPoint[key(x)], set);
  }
}

/** Events the reducer must ignore in this state, by the rules in the model. */
const rejected = (d: Draft, m: Model, cfg: RacquetConfig): boolean => {
  const g = liveGame(m);
  switch (d.type) {
    case 'serve.box':
      return m.matchOver || cfg.serveBox !== 'choice' || m.run !== 0;
    case 'serve.choose':
      return (
        m.matchOver ||
        !m.doubles ||
        cfg.scoring !== 'rally' ||
        cfg.serveRule !== 'alternate' ||
        g.a + g.b > 0
      );
    case 'game.target': {
      const at = cfg.setChoiceAt;
      return m.matchOver || !at || g.a !== at || g.b !== at;
    }
    case 'partners.swap':
      return !canTradePlaces(m, cfg);
    default:
      return m.matchOver;
  }
};

/** Everything that can arrive after the last rally of a match. */
const lateArb: fc.Arbitrary<Draft> = fc.oneof(
  sideArb.map((side): Draft => ({ type: 'point', side })),
  fc
    .tuple(
      sideArb,
      fc.constantFrom<'yellow' | 'red' | 'black'>('yellow', 'red', 'black')
    )
    .map(([side, card]): Draft => ({ type: 'penalty', side, card })),
  fc.constant<Draft>({ type: 'game.end' }),
  terminalArb,
  guardedArb,
  sideArb.map((side): Draft => ({
    type: 'timeout.start',
    side,
    kind: 'standard',
  })),
  fc.constant<Draft>({ type: 'suspension.start' })
);

const deepFreeze = <T>(o: T): T => {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
};

/** The log as the app keeps it: a game is started by hand once the last one is
 *  over, every other time with a swap of partners, and nothing before that. */
const asScored = (log: RacquetEvent[], cfg: RacquetConfig): RacquetEvent[] => {
  const scored: RacquetEvent[] = [];
  let starts = 0;
  const rallies = log.filter(({ type }) => type !== 'game.end');
  reduceEach(rallies, cfg, ({ betweenGames }, _, ev) => {
    if (betweenGames && ev.type === 'serve.box') return;
    const isRally =
      ev.type === 'point' || (ev.type === 'penalty' && ev.card === 'red');
    if (betweenGames && isRally) {
      scored.push(stamp({ type: 'game.end' }));
      if (starts % 2 === 0)
        scored.push(stamp({ type: 'partners.swap', side: ev.side }));
      starts += 1;
    }
    scored.push(ev);
  });
  return scored;
};

type Stop = {
  /** The log so far, and its state. */
  played: RacquetEvent[];
  s: RacquetState;
  /** The event that opened the game `s` is in, or under tennis scoring that
   *  left its points at 0–0, and the state after it. */
  opened: { at: number; state: RacquetState };
  /** Who won the game before the next rally's, and before `opened`'s. */
  wonBy: SideId | null;
  wonBefore: SideId | null;
};

/** Stops where a scorer would correct the score: as each game is won and as
 *  the next one starts, at the end, and at one more place. */
const eachStop = (
  log: RacquetEvent[],
  cfg: RacquetConfig,
  pick: number,
  visit: (stop: Stop) => void
) => {
  const winners: SideId[] = [];
  let at = 0;
  let opened: Stop['opened'] | null = null;
  reduceEach(log, cfg, (before, s) => {
    const isOpening =
      cfg.scoring === 'tennis'
        ? s.points.a + s.points.b === 0
        : s.games.length > before.games.length;
    if (!opened || isOpening) opened = { at, state: s };
    for (const x of SIDES)
      if (s.gamesWon[key(x)] > before.gamesWon[key(x)]) winners.push(x);
    const isEnd =
      (s.betweenGames && !before.betweenGames) ||
      (s.matchOver && !before.matchOver);
    if (isEnd || isGameUnplayed(s) || at === pick % log.length) {
      const next = s.betweenGames ? s.games.length : s.games.length - 1;
      visit({
        played: log.slice(0, at + 1),
        s,
        opened,
        wonBy: winners[next - 1] ?? null,
        wonBefore: winners[s.games.length - 2] ?? null,
      });
    }
    at += 1;
  });
};

/** A game's winner serves first in the next (`s` is at its start), where the
 *  score alone doesn't say who does. One won on a red card under side-out is
 *  the exception: the loser, still holding the serve, serves on. */
const opensByRule = (
  s: RacquetState,
  wonBy: SideId | null,
  cfg: RacquetConfig
): boolean =>
  cfg.scoring !== 'side-out' || wonBy === null || s.servingSide === wonBy;

/** The log with the score of one game set by hand, as the form does it. */
const corrected = (
  played: RacquetEvent[],
  cfg: RacquetConfig,
  game: number,
  { a, b }: { a: number; b: number }
): RacquetEvent[] => {
  const s = reduce(played, cfg);
  const rows = correctionCells(s.games);
  rows[game] = { a: String(a), b: String(b) };
  const score = correctionFrom(s, cfg, rows, null);
  return [...played, stamp(correctionEvent(s, cfg, score))];
};

/** The score and who has won what. Between two games is the same place as the
 *  second before its first rally. */
const standing = (s: RacquetState) => {
  const isYetToBegin = isGameUnplayed(s);
  return {
    games: isYetToBegin ? s.games.slice(0, -1) : s.games,
    gamesWon: s.gamesWon,
    isInPlay: !s.matchOver && !s.betweenGames && !isYetToBegin,
    winner: s.winner,
  };
};

/** Fields owned by events that don't touch the score. */
const scoring = ({
  names: _n,
  sidesSwapped: _s,
  timeout: _t,
  suspended: _u,
  cards: _c,
  ...rest
}: RacquetState) => rest;

describe.each(IDS)('%s', (id) => {
  const cfg = sportPresets[id].config;

  test('agrees with the reference model after every event', () => {
    fc.assert(
      fc.property(matchArb(cfg), (spec) => {
        const log = buildLog(spec, cfg);
        const states = trace(log, cfg);
        const models = replay(log, cfg);
        const probeEvery = Math.max(1, Math.floor(log.length / 6));
        states.forEach((s, i) => {
          const m = models[i]!;
          try {
            checkScore(s, m, cfg);
            checkInvariants(s, states[i - 1], cfg);
            checkFlags(s, m, cfg);
            checkSeat(s, m, cfg);
            if (i > 0)
              checkTableTennisOrder(
                s,
                states[i - 1]!,
                log[i]!,
                m,
                models[i - 1]!,
                cfg
              );
            if (i % probeEvery === 0)
              checkFlagsByReplay(log.slice(0, i + 1), s, cfg);
          } catch (error: unknown) {
            throw new Error(
              'after event ' +
                i +
                ' ' +
                JSON.stringify(log[i]) +
                ': ' +
                (error instanceof Error ? error.message : String(error)),
              { cause: error }
            );
          }
        });
      }),
      { numRuns: RUNS.model }
    );
  });

  test('replay is deterministic, pure, and blind to ids and timestamps', () => {
    fc.assert(
      fc.property(
        matchArb(cfg),
        fc.integer({ min: 1, max: 1e9 }),
        (spec, salt) => {
          const log = deepFreeze(buildLog(spec, cfg));
          const frozenCfg = deepFreeze(structuredClone(cfg));
          const a = reduce(log, frozenCfg);
          const b = reduce(log, frozenCfg);
          expect(b).toStrictEqual(a);
          expect(frozenCfg).toStrictEqual(cfg);
          // The state handed back is the caller's: scribbling on it can't leak
          // into the next replay.
          a.games[0]!.a = -1;
          a.gamesWon.b = 99;
          expect(reduce(log, cfg)).toStrictEqual(b);
          const restamped = log.map((e, i) => ({
            ...e,
            id: 'x' + salt + '-' + (log.length - i),
            ts: salt - i,
          }));
          expect(reduce(restamped, cfg)).toStrictEqual(b);
        }
      ),
      { numRuns: RUNS.cheap }
    );
  });

  test('undo returns to the exact state before the undone event', () => {
    const undoable = fc.oneof(
      sideArb.map((side): Draft => ({ type: 'point', side })),
      fc.constant<Draft>({ type: 'game.end' }),
      sideArb.map((side): Draft => ({ type: 'partners.swap', side }))
    );
    fc.assert(
      fc.property(
        matchArb(cfg),
        undoable,
        fc.array(benignArb, { maxLength: 4 }),
        (spec, last, tailDrafts) => {
          const log = buildLog(spec, cfg);
          const tail = tailDrafts.map(stamp);
          // Undo after later non-scoring events (a swap, a rename, a timeout)
          // still takes back the rally, and only the rally.
          expect(
            reduce(applyRacquetUndo([...log, stamp(last), ...tail]), cfg)
          ).toStrictEqual(reduce([...log, ...tail], cfg));
        }
      ),
      { numRuns: RUNS.cheap }
    );
  });

  test('non-scoring events change only their own fields', () => {
    fc.assert(
      fc.property(
        matchArb(cfg),
        fc.array(fc.tuple(fc.nat(), benignArb), { minLength: 1, maxLength: 8 }),
        (spec, inserts) => {
          const log = buildLog(spec, cfg);
          const mixed = [...log];
          let swaps = 0;
          for (const [at, d] of inserts) {
            mixed.splice(1 + (at % mixed.length), 0, stamp(d));
            if (d.type === 'sides.swap') swaps++;
          }
          const plain = reduce(log, cfg);
          const busy = reduce(mixed, cfg);
          expect(scoring(busy)).toStrictEqual(scoring(plain));
          expect(busy.sidesSwapped).toBe(
            plain.sidesSwapped !== (swaps % 2 === 1)
          );
          // The reducer-level 'undo' event (Undo is a log trim) is inert.
          const withUndo = [...log];
          for (const [at] of inserts)
            withUndo.splice(
              1 + (at % withUndo.length),
              0,
              stamp({ type: 'undo' })
            );
          expect(reduce(withUndo, cfg)).toStrictEqual(plain);
        }
      ),
      { numRuns: RUNS.cheap }
    );
  });

  test('events out of place are ignored without touching the state', () => {
    const candidates: Draft[] = [
      { type: 'serve.box', court: 'right' },
      { type: 'serve.box', court: 'left' },
      { type: 'serve.choose', slot: 1 },
      { type: 'serve.choose', slot: 2 },
      { type: 'game.target', to: 9 },
      { type: 'game.target', to: 10 },
      { type: 'game.target', to: 3 },
      { type: 'game.target', to: 30 },
      { type: 'partners.swap', side: 'A' },
      { type: 'partners.swap', side: 'B' },
    ];
    fc.assert(
      fc.property(
        matchArb(cfg),
        fc.array(fc.nat(), { minLength: 1, maxLength: 6 }),
        (spec, picks) => {
          const log = buildLog(spec, cfg);
          const models = replay(log, cfg);
          for (const p of picks) {
            const i = p % log.length;
            const prefix = log.slice(0, i + 1);
            const s = reduce(prefix, cfg);
            for (const d of candidates) {
              if (rejected(d, models[i]!, cfg)) {
                check(
                  'ignored ' + JSON.stringify(d),
                  reduce([...prefix, stamp(d)], cfg),
                  s
                );
              }
            }
          }
        }
      ),
      { numRuns: RUNS.cheap }
    );
  });

  test('a score corrected to what it already is changes nothing', () => {
    fc.assert(
      fc.property(matchArb(cfg), fc.nat(), (spec, pick) => {
        const log = asScored(buildLog(spec, cfg), cfg);
        eachStop(log, cfg, pick, ({ played, s, wonBy }) => {
          // A correction reopens a match that was ended early.
          if (s.endReason) return;
          const typed = correctionFrom(s, cfg, correctionCells(s.games), null);
          const event = correctionEvent(s, cfg, typed);
          const opensGame = event.type === 'score.correct' && event.opensGame;
          if (opensGame && !opensByRule(s, wonBy, cfg)) return;
          check('corrected', reduce([...played, stamp(event)], cfg), {
            ...s,
            endReason: s.matchOver ? 'normal' : null,
            // Both are about the rally just played.
            atInterval: false,
            endsChange: false,
            // Squash: the server picks a box at the start of a game, again.
            ...(opensGame &&
              cfg.serveBox && { handBox: 'right', serverCourt: 'right' }),
          });
        });
      }),
      { numRuns: RUNS.cheap }
    );
  });

  test('a game that is reset and played again ends as it did', () => {
    const isTennis = cfg.scoring === 'tennis';
    fc.assert(
      fc.property(matchArb(cfg), fc.nat(), (spec, pick) => {
        const log = asScored(buildLog(spec, cfg), cfg);
        eachStop(log, cfg, pick, ({ played, s, opened, wonBefore }) => {
          // Tennis has only points to reset, so nothing once the match is won.
          if (isTennis && s.matchOver) return;
          if (!opensByRule(opened.state, wonBefore, cfg)) return;
          const again = played
            .slice(opened.at + 1)
            // A swap of partners before the first rally still stands.
            .filter(({ type }) => type !== 'partners.swap');
          const reset = stamp(resetGameEvent(s, cfg));
          const replayed = reduce([...played, reset, ...again], cfg);
          // A tennis game won before it is about the rally before the reset.
          const ends = isTennis ? { endsChange: false } : {};
          check(
            'played again',
            { ...scoring(replayed), ...ends },
            { ...scoring(s), ...ends }
          );
        });
      }),
      { numRuns: RUNS.cheap }
    );
  });

  test('a mistaken correction that is put right leaves the score as it was', () => {
    const mistakeArb = fc.record({
      game: fc.nat(),
      isSwapped: fc.boolean(),
      a: fc.nat({ max: 25 }),
      b: fc.nat({ max: 25 }),
    });
    fc.assert(
      fc.property(matchArb(cfg), fc.nat(), mistakeArb, (spec, pick, wrong) => {
        const log = asScored(buildLog(spec, cfg), cfg);
        eachStop(log, cfg, pick, ({ played, s }) => {
          // A correction reopens a match that was ended early.
          if (s.endReason) return;
          const at = wrong.game % s.games.length;
          const isLast = at === s.games.length - 1;
          // 9–8 in classic squash doesn't say if the game is to 9 or to 10.
          if (isLast && s.gameTarget === 10) return;
          const right = s.games[at]!;
          const typed = wrong.isSwapped ? { a: right.b, b: right.a } : wrong;
          const mistaken = corrected(played, cfg, at, typed);
          const { betweenGames, matchOver } = reduce(mistaken, cfg);
          // Points and a lost serve don't show in the scores typed. They go
          // with one that ends the game in play, starts it over, or leaves it
          // for the one before (level, so nobody has won that yet).
          const isLevel = typed.a === typed.b;
          const hidden =
            betweenGames || matchOver || isLevel || isLast
              ? { points: { a: 0, b: 0 }, hasLostServe: false }
              : {};
          const putRight = reduce(corrected(mistaken, cfg, at, right), cfg);
          check(
            'put right',
            standing({ ...putRight, ...hidden }),
            standing({ ...s, ...hidden })
          );
        });
      }),
      { numRuns: RUNS.cheap }
    );
  });

  test('a last point that is taken back goes on from there', () => {
    const wins = ({ gamesWon: { a, b } }: RacquetState) => a + b;
    const points = { a: 0, b: 0 };
    fc.assert(
      fc.property(matchArb(cfg), (spec) => {
        const log = asScored(buildLog(spec, cfg), cfg);
        const played: RacquetEvent[] = [];
        reduceEach(log, cfg, (before, s, ev) => {
          played.push(ev);
          if (wins(s) === wins(before)) return;
          // Classic squash: 9–8 doesn't say that it was to 10.
          if (before.gameTarget === 10) return;
          const last = s.games.length - 1;
          const back = corrected(played, cfg, last, before.games[last]!);
          const taken = reduce(back, cfg);
          check('taken back', standing(taken), standing({ ...before, points }));
          check('its points', taken.points, points);
          // In tennis it takes more than a point to win it again.
          if (cfg.scoring === 'tennis') return;
          const again = reduce([...back, stamp(ev)], cfg);
          check('played again', standing(again), standing(s));
        });
      }),
      { numRuns: RUNS.cheap }
    );
  });

  test('a finished match stays finished', () => {
    fc.assert(
      fc.property(
        matchArb(cfg),
        sideArb,
        fc.array(lateArb, { minLength: 1, maxLength: 10 }),
        (spec, closer, late) => {
          const log = buildLog(spec, cfg);
          const wasOver = reduce(log, cfg).matchOver;
          // Hand one side every rally: any match must then end, in its favour.
          const played = [
            ...log,
            ...Array.from({ length: 500 }, () => pt(closer)),
          ];
          const s = reduce(played, cfg);
          expect(s.matchOver).toBe(true);
          if (!wasOver) expect(s.winner).toBe(closer);
          let after = played;
          for (const d of late) {
            after = [...after, stamp(d)];
            check('after ' + JSON.stringify(d), reduce(after, cfg), s);
          }
        }
      ),
      { numRuns: RUNS.cheap }
    );
  });
});

// ---------------------------------------------------------------------------
// Coverage: the generator reaches the rules the properties are about
// ---------------------------------------------------------------------------

describe('generated matches reach every rule', () => {
  test.each(IDS)('%s', (id) => {
    const cfg = sportPresets[id].config;
    const specs = fc.sample(matchArb(cfg), {
      numRuns: RUNS.model,
      seed: 20261209,
    });
    const seen = new Set<string>();
    for (const spec of specs) {
      seen.add(spec.doubles ? 'doubles' : 'singles');
      for (const m of replay(buildLog(spec, cfg), cfg)) {
        if (m.matchOver) seen.add(m.endReason ? 'ended early' : 'won on court');
        if (m.betweenGames) seen.add('between games');
        if (m.inTiebreak)
          seen.add(isMatchTiebreakSet(m, cfg) ? 'match tiebreak' : 'tiebreak');
        const g = liveGame(m);
        const p = m.points;
        const deuceAt =
          cfg.scoring === 'tennis'
            ? tierOf(m, cfg).pointsToWin - 1
            : cfg.pointsPerGame - 1;
        const lv = cfg.scoring === 'tennis' ? p : g;
        if (lv.a === lv.b && lv.a >= deuceAt) seen.add('level at deuce');
        if (
          cfg.cap &&
          cfg.scoring !== 'tennis' &&
          g.a === cfg.cap - 1 &&
          g.b === cfg.cap - 1
        )
          seen.add('cap tie');
        const star = tierOf(m, cfg).suddenDeathAtDeuce;
        if (star && !m.inTiebreak && p.a === p.b && p.a >= 3 + star - 1)
          seen.add('star point');
        if (
          cfg.setChoiceAt &&
          g.a === cfg.setChoiceAt &&
          g.b === cfg.setChoiceAt
        )
          seen.add('set choice');
        if (m.target !== null) seen.add('set two chosen');
        if (m.opening.a === 2 || m.opening.b === 2) seen.add('partners swap');
      }
    }
    const want = ['won on court', 'level at deuce', 'ended early'];
    if (cfg.gamesToWin > 1) want.push('between games');
    if (!cfg.doublesOnly) want.push('singles');
    if (!cfg.singlesOnly) want.push('doubles');
    if (cfg.scoring === 'tennis' && cfg.tiebreak) want.push('tiebreak');
    if (cfg.matchTiebreak) want.push('match tiebreak');
    if (cfg.cap && cfg.scoring !== 'tennis') want.push('cap tie');
    if (cfg.gameTier?.suddenDeathAtDeuce) want.push('star point');
    if (cfg.setChoiceAt) want.push('set choice', 'set two chosen');
    if (
      cfg.gamesToWin > 1 &&
      !cfg.singlesOnly &&
      cfg.scoring !== 'tennis' &&
      cfg.serveRule !== 'alternate'
    ) {
      want.push('partners swap');
    }
    expect(want.filter((w) => !seen.has(w))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Known gaps, pinned so they show up when they change
// ---------------------------------------------------------------------------

describe('endReason', () => {
  // RacquetState.endReason documents "'normal' if scored to completion", but
  // closeGame and the tennis set close never set it, so a match won on court
  // ends with endReason null ('normal' only comes from score.correct). Every
  // consumer treats null and 'normal' alike, so nothing shows it today.
  test.fails('is "normal" for a match won on court', () => {
    const log = [
      stamp({ type: 'match.start', serverSide: 'A', serverCourt: 'right' }),
      ...Array.from({ length: 42 }, () => pt('A')),
    ];
    const s = reduce(log, sportPresets['badminton-21'].config);
    expect(s.matchOver).toBe(true);
    expect(s.endReason).toBe('normal');
  });
});
