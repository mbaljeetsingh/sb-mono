// fast-check generators of racquet event logs, for the property tests.
//
// A log is a flat list of actions mapped to events, not a state machine: the
// reducer guards every event itself, so a log needs no knowledge of the state
// to be worth replaying, and flat lists shrink well. Rallies come in streaks
// and in long alternating runs — the alternating runs are how a log reaches
// deuce, 29–29 at the badminton cap, 6–6 tiebreaks and padel's third deuce.

import fc from 'fast-check';
import { applyRacquetUndo } from '../index';
import { initialModel, rallyWonBy } from './reference-model';
import type {
  RacquetConfig,
  RacquetEvent,
  SideId,
} from '../sports/racquet-shared';

/** An event before it is stamped with an id and a timestamp. */
export type Draft = RacquetEvent extends infer E
  ? E extends RacquetEvent
    ? Omit<E, 'id' | 'ts'>
    : never
  : never;

/** A step of a generated log: some events, or the operator's Undo. */
export type Action = { kind: 'events'; events: Draft[] } | { kind: 'undo' };

export type MatchSpec = {
  server: SideId;
  doubles: boolean;
  /** Open the match by playing the first game to this score all. */
  level: number;
  /** Then ask for this game target (classic squash's set one / set two). */
  choice: number | null;
  /** Table tennis: before all that, a game this side leads 7–0 when it's ended
   *  there. */
  nil: SideId | null;
  actions: Action[];
};

export const sideArb: fc.Arbitrary<SideId> = fc.constantFrom('A', 'B');
const courtArb = fc.constantFrom<'right' | 'left'>('right', 'left');

const point = (side: SideId): Draft => ({ type: 'point', side });
const other = (s: SideId): SideId => (s === 'A' ? 'B' : 'A');

const events = (arb: fc.Arbitrary<Draft[]>): fc.Arbitrary<Action> =>
  arb.map((evs) => ({ kind: 'events', events: evs }));
const one = (arb: fc.Arbitrary<Draft>) => events(arb.map((e) => [e]));

/** Events that only touch their own fields: names, ends, timeouts,
 *  suspensions, warnings, and the reducer-level no-op 'undo'. */
export const benignArb: fc.Arbitrary<Draft> = fc.oneof(
  fc.constant<Draft>({ type: 'sides.swap' }),
  fc.record({
    type: fc.constant('team.rename' as const),
    side: sideArb,
    name: fc.constantFrom('Ana', 'Bo', 'Team C', ''),
  }),
  fc.record({
    type: fc.constant('timeout.start' as const),
    side: sideArb,
    kind: fc.constantFrom<'standard' | 'medical' | 'injury'>(
      'standard',
      'medical',
      'injury'
    ),
  }),
  fc.record({ type: fc.constant('timeout.end' as const), side: sideArb }),
  fc.constant<Draft>({ type: 'suspension.start' }),
  fc.constant<Draft>({ type: 'suspension.end' }),
  sideArb.map((side): Draft => ({ type: 'penalty', side, card: 'yellow' })),
  fc.constant<Draft>({ type: 'undo' })
);

/** Events the reducer accepts only in some states (squash's box and set
 *  choice, table-tennis doubles' first server, partners trading places, a game
 *  ended at 7–0). */
export const guardedArb: fc.Arbitrary<Draft> = fc.oneof(
  courtArb.map((court): Draft => ({ type: 'serve.box', court })),
  fc.constantFrom<1 | 2>(1, 2).map((slot): Draft => ({
    type: 'serve.choose',
    slot,
  })),
  fc.integer({ min: 7, max: 12 }).map((to): Draft => ({
    type: 'game.target',
    to,
  })),
  sideArb.map((side): Draft => ({ type: 'partners.swap', side })),
  fc.constant<Draft>({ type: 'game.mercy' })
);

/** Ways a match ends without being played out. */
export const terminalArb: fc.Arbitrary<Draft> = fc.oneof(
  sideArb.map((winner): Draft => ({ type: 'walkover', winner })),
  sideArb.map((retiring): Draft => ({ type: 'retirement', retiring })),
  sideArb.map((defaulted): Draft => ({ type: 'default', defaulted })),
  sideArb.map((side): Draft => ({ type: 'penalty', side, card: 'black' }))
);

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  {
    weight: 120,
    arbitrary: events(
      fc
        .tuple(sideArb, fc.integer({ min: 1, max: 6 }))
        .map(([side, n]) => Array.from({ length: n }, () => point(side)))
    ),
  },
  {
    // Sides trading rallies (block 1: deuce, the cap tie, a third deuce),
    // pairs of rallies, or whole love games (block 4: 6–6 and tiebreaks).
    weight: 32,
    arbitrary: events(
      fc
        .tuple(
          sideArb,
          fc.integer({ min: 2, max: 40 }),
          fc.constantFrom(1, 2, 4)
        )
        .map(([first, n, block]) =>
          Array.from({ length: n }, (_, i) =>
            point(Math.floor(i / block) % 2 === 0 ? first : other(first))
          )
        )
    ),
  },
  { weight: 24, arbitrary: one(benignArb) },
  {
    weight: 8,
    arbitrary: one(
      sideArb.map((side): Draft => ({ type: 'penalty', side, card: 'red' }))
    ),
  },
  {
    // The next game, with partners trading places before its first rally, or
    // too late: under side-out that one may leave the score at 0–0.
    weight: 6,
    arbitrary: events(
      fc
        .tuple(
          fc.array(sideArb, { maxLength: 1 }),
          fc.array(sideArb, { maxLength: 2 })
        )
        .map(([rallies, swaps]) => [
          { type: 'game.end' },
          ...rallies.map(point),
          ...swaps.map((side): Draft => ({ type: 'partners.swap', side })),
        ])
    ),
  },
  { weight: 12, arbitrary: fc.constant<Action>({ kind: 'undo' }) },
  { weight: 12, arbitrary: one(guardedArb) },
  { weight: 3, arbitrary: one(terminalArb) }
);

/** Singles or doubles, as the preset allows. */
const doublesArb = (cfg: RacquetConfig): fc.Arbitrary<boolean> =>
  cfg.doublesOnly
    ? fc.constant(true)
    : cfg.singlesOnly
      ? fc.constant(false)
      : fc.boolean();

/** A match: the toss, singles or doubles, and what happened. Tennis-scored
 *  presets get longer logs — a set is four rallies a game. */
export const matchArb = (cfg: RacquetConfig): fc.Arbitrary<MatchSpec> =>
  fc.record({
    server: sideArb,
    doubles: doublesArb(cfg),
    level: levelArb(cfg),
    choice: fc.option(
      fc.constantFrom(cfg.pointsPerGame, cfg.pointsPerGame + 1)
    ),
    nil:
      cfg.sport === 'table-tennis'
        ? fc.option(sideArb, { freq: 2 })
        : fc.constant(null),
    actions: fc.array(actionArb, {
      maxLength: cfg.scoring === 'tennis' ? 110 : 50,
      size: 'max',
    }),
  });

/** Half the logs open on a long level stretch in the first game — up to the
 *  cap tie (29–29) or classic squash's 8–all, where the streaks rarely reach.
 *  Tennis gets to deuce and 6–6 by itself. */
const levelArb = (cfg: RacquetConfig): fc.Arbitrary<number> => {
  if (cfg.scoring === 'tennis') return fc.constant(0);
  const top =
    cfg.cap !== null
      ? cfg.cap - 1
      : cfg.winBy >= 2
        ? cfg.pointsPerGame + 2
        : cfg.pointsPerGame - 1;
  return fc.oneof(fc.constant(0), fc.integer({ min: 0, max: top }));
};

/** Rallies that bring the first game to `level`-all: each goes to the side
 *  behind (the server when level), so under side-out the trailing side wins
 *  the serve back before it scores. Steered by the reference model; if the
 *  model were wrong the log would merely not be level. */
const levelRallies = (spec: MatchSpec, cfg: RacquetConfig): RacquetEvent[] => {
  let m = initialModel(cfg, spec.server, spec.doubles);
  const out: RacquetEvent[] = [];
  for (let guard = 0; guard < 8 * spec.level + 8; guard++) {
    const g = m.games[0]!;
    if (m.games.length > 1 || m.matchOver) break;
    if (g.a >= spec.level && g.b >= spec.level) break;
    const side: SideId = g.a === g.b ? m.serving : g.a < g.b ? 'A' : 'B';
    m = rallyWonBy(m, side, cfg);
    out.push(stamp(point(side)));
  }
  return out;
};

let seq = 0;
/** Give a draft the id and timestamp every stored event carries. */
export const stamp = (d: Draft): RacquetEvent => {
  seq += 1;
  return {
    ...d,
    id: 'ev-' + String(seq).padStart(6, '0'),
    ts: seq,
  } as RacquetEvent;
};

export const startEvent = (server: SideId, doubles: boolean): Draft => ({
  type: 'match.start',
  serverSide: server,
  serverCourt: 'right',
  isDoubles: doubles,
});

/** The log a scorer would have stored: Undo trims the last scoring event,
 *  exactly as the app does, rather than being logged. */
export const buildLog = (
  spec: MatchSpec,
  cfg: RacquetConfig
): RacquetEvent[] => {
  const { nil } = spec;
  let log: RacquetEvent[] = [
    stamp(startEvent(spec.server, spec.doubles)),
    ...(nil ? Array.from({ length: 7 }, () => stamp(point(nil))) : []),
    ...(nil ? [stamp({ type: 'game.mercy' })] : []),
    ...levelRallies(spec, cfg),
  ];
  if (spec.choice !== null) {
    log.push(stamp({ type: 'game.target', to: spec.choice }));
  }
  for (const a of spec.actions) {
    if (a.kind === 'undo') log = applyRacquetUndo(log);
    else for (const d of a.events) log.push(stamp(d));
  }
  return log;
};
