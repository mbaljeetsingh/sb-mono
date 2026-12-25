// An independent reference model of the racquet scoring rules, for the
// property tests. It is deliberately NOT built on the reducer or on the
// helpers in racquet-shared: every rule below is restated from the preset's
// config (and the sport rules quoted in registry.ts), so a property that
// compares the two catches a reducer drifting from its own config.
//
// It models the score (games, sets, the tennis point tier, tiebreaks, the
// match tiebreak, side-out serve), the serve (who, from which court, which
// partner) and the terminal events. It does not model score corrections,
// the interval flag, ends changes or table-tennis doubles player order.

import type {
  GameScore,
  RacquetConfig,
  RacquetEvent,
  SideId,
} from '../sports/racquet-shared';

type Court = 'right' | 'left';
type Slot = 1 | 2;
type Race = { pointsToWin: number; winBy: number; suddenDeathAtDeuce?: number };

export type Model = {
  games: GameScore[];
  gamesWon: GameScore;
  /** Tennis: rallies inside the current game. */
  points: GameScore;
  inTiebreak: boolean;
  betweenGames: boolean;
  /** Rallies (and penalty points) in the game in play. */
  rallies: number;
  matchOver: boolean;
  winner: SideId | null;
  endReason: 'walkover' | 'retirement' | 'default' | null;
  /** Rally-winner and side-out serve (tennis and alternating serve are
   *  derived from the score, see `serverOf`). */
  serving: SideId;
  initialServer: SideId;
  serverNumber: Slot;
  doubles: boolean;
  /** Classic squash set one / set two. */
  target: number | null;
  /** Rallies won on serve this hand, and the box the hand opened from. */
  run: number;
  box: Court;
  /** Slot standing in each team's right court (BWF Law 8 positions). */
  rightSlot: { a: Slot; b: Slot };
  /** Slot each team opens its games with in the right court. */
  opening: { a: Slot; b: Slot };
  /** Tennis: service games each team has completed, by `serverOf`. */
  serviceGames: { a: number; b: number };
  tiebreaksPlayed: number;
};

/** What one more rally won by a side would decide. */
export type Outcome = {
  game: SideId | null;
  set: SideId | null;
  match: SideId | null;
};

const k = (s: SideId): 'a' | 'b' => (s === 'A' ? 'a' : 'b');
const opp = (s: SideId): SideId => (s === 'A' ? 'B' : 'A');
const flipCourt = (c: Court): Court => (c === 'right' ? 'left' : 'right');
const plus = (g: GameScore, s: SideId): GameScore =>
  s === 'A' ? { a: g.a + 1, b: g.b } : { a: g.a, b: g.b + 1 };
const mine = (g: GameScore, s: SideId) => (s === 'A' ? g.a : g.b);

/** First to `need`, ahead by `winBy` — or first to the hard cap. */
const raceWinner = (
  g: GameScore,
  need: number,
  winBy: number,
  cap: number | null
): SideId | null => {
  for (const s of ['A', 'B'] as const) {
    const me = mine(g, s);
    const them = mine(g, opp(s));
    if (cap !== null && me >= cap && me > them) return s;
    if (me >= need && me - them >= winBy) return s;
  }
  return null;
};

/** The tennis point tier: advantage, golden/no-ad (winBy 1) or star point
 *  (advantage until the Nth deuce, then one rally decides). */
const tierWinner = (p: GameScore, tier: Race): SideId | null => {
  const deuces = Math.min(p.a, p.b) - (tier.pointsToWin - 1) + 1;
  const winBy =
    tier.suddenDeathAtDeuce !== undefined && deuces >= tier.suddenDeathAtDeuce
      ? 1
      : tier.winBy;
  return raceWinner(p, tier.pointsToWin, winBy, null);
};

export const isMatchTiebreakSet = (m: Model, cfg: RacquetConfig) =>
  !!cfg.matchTiebreak &&
  cfg.gamesToWin > 1 &&
  m.gamesWon.a === cfg.gamesToWin - 1 &&
  m.gamesWon.b === cfg.gamesToWin - 1;

export const tierOf = (m: Model, cfg: RacquetConfig): Race => {
  if (!m.inTiebreak) return cfg.gameTier ?? { pointsToWin: 4, winBy: 2 };
  if (isMatchTiebreakSet(m, cfg)) return cfg.matchTiebreak!;
  return cfg.tiebreak ?? { pointsToWin: 7, winBy: 2 };
};

/** Rally/side-out game target: the preset's, or the set-one/two choice. */
const gameNeed = (m: Model, cfg: RacquetConfig) =>
  m.target ?? cfg.pointsPerGame;

const openingServerNumber = (cfg: RacquetConfig, doubles: boolean): Slot =>
  cfg.scoring === 'side-out' && doubles ? 2 : 1;

export const initialModel = (
  cfg: RacquetConfig,
  server: SideId = 'A',
  doubles = !!cfg.doubles
): Model => ({
  games: [{ a: 0, b: 0 }],
  gamesWon: { a: 0, b: 0 },
  points: { a: 0, b: 0 },
  inTiebreak: false,
  betweenGames: false,
  rallies: 0,
  matchOver: false,
  winner: null,
  endReason: null,
  serving: server,
  initialServer: server,
  serverNumber: openingServerNumber(cfg, doubles),
  doubles,
  target: null,
  run: 0,
  box: 'right',
  rightSlot: { a: 1, b: 1 },
  opening: { a: 1, b: 1 },
  serviceGames: { a: 0, b: 0 },
  tiebreaksPlayed: 0,
});

const freshGame = (m: Model, cfg: RacquetConfig): Model => ({
  ...m,
  rallies: 0,
  points: { a: 0, b: 0 },
  serverNumber: openingServerNumber(cfg, m.doubles),
  target: null,
  run: 0,
  box: 'right',
  rightSlot: m.opening,
});

const live = (m: Model): GameScore =>
  m.betweenGames ? { a: 0, b: 0 } : m.games[m.games.length - 1]!;

const replaceLast = (games: GameScore[], g: GameScore) => [
  ...games.slice(0, -1),
  g,
];

/** A rally begins: between games, in the next one. */
const openNext = (m: Model): Model => ({
  ...m,
  rallies: m.rallies + 1,
  games: m.betweenGames ? [...m.games, { a: 0, b: 0 }] : m.games,
  betweenGames: false,
});

/** Credit a finished rally/side-out game, or set, to `w`. */
const closeGame = (m: Model, w: SideId, cfg: RacquetConfig): Model => {
  const gamesWon = plus(m.gamesWon, w);
  const over = mine(gamesWon, w) >= cfg.gamesToWin;
  const next = { ...m, gamesWon, betweenGames: !over, matchOver: over };
  return over ? { ...next, winner: w } : freshGame(next, cfg);
};

/** Partners swap courts when their team scores on its own serve, except
 *  under the fixed rotation of tennis and padel. */
const swapPartners = (m: Model, scorer: SideId, cfg: RacquetConfig) =>
  cfg.partnerRotation === 'fixed' || m.serving !== scorer
    ? m.rightSlot
    : {
        ...m.rightSlot,
        [k(scorer)]: m.rightSlot[k(scorer)] === 1 ? 2 : 1,
      };

/** Partners may trade places before the first rally of a game, in the sports
 *  where the serve moves them (not tennis scoring, not table tennis). */
export const canTradePlaces = (m: Model, cfg: RacquetConfig): boolean =>
  m.doubles &&
  m.rallies === 0 &&
  !m.betweenGames &&
  !m.matchOver &&
  cfg.scoring !== 'tennis' &&
  cfg.serveRule !== 'alternate';

/** Table tennis: the players may end the game while it stands at 7–0. */
export const canEndAtNil = (m: Model, cfg: RacquetConfig): boolean => {
  const { a, b } = live(m);
  return (
    cfg.sport === 'table-tennis' &&
    !m.matchOver &&
    a + b === 7 &&
    (a === 0 || b === 0)
  );
};

/** Add one to `scorer`'s game score (rally scoring, or a side-out point). */
const score = (m: Model, scorer: SideId, cfg: RacquetConfig): Model => {
  const g = plus(m.games[m.games.length - 1]!, scorer);
  const w = raceWinner(g, gameNeed(m, cfg), cfg.winBy, cfg.cap);
  const next = { ...m, games: replaceLast(m.games, g) };
  return w ? closeGame(next, w, cfg) : next;
};

const rally = (m0: Model, x: SideId, cfg: RacquetConfig): Model => {
  const m = openNext(m0);
  const onServe = m.serving === x;
  return score(
    {
      ...m,
      rightSlot: swapPartners(m, x, cfg),
      run: onServe ? m.run + 1 : 0,
      box: onServe ? m.box : 'right',
      serving: cfg.serveRule === 'alternate' ? m.serving : x,
    },
    x,
    cfg
  );
};

/** Side-out: only the server scores; a lost rally passes the serve, to the
 *  partner first in doubles (server 1 → 2), then to the opponents. */
const sideOutRally = (m0: Model, x: SideId, cfg: RacquetConfig): Model => {
  const m = openNext(m0);
  if (x === m.serving) {
    return score(
      { ...m, rightSlot: swapPartners(m, x, cfg), run: m.run + 1 },
      x,
      cfg
    );
  }
  if (m.doubles && m.serverNumber === 1) {
    // The partner serves from where they stand: the other court.
    return {
      ...m,
      serverNumber: 2,
      run: 0,
      box: flipCourt(courtOf(m, cfg)),
    };
  }
  return { ...m, serving: x, serverNumber: 1, run: 0, box: 'right' };
};

/** A penalty point under side-out is credited without a rally. */
const sideOutPenaltyPoint = (
  m0: Model,
  x: SideId,
  cfg: RacquetConfig
): Model => {
  const m = openNext(m0);
  const onServe = x === m.serving;
  return score(
    {
      ...m,
      rightSlot: swapPartners(m, x, cfg),
      run: onServe ? m.run + 1 : m.run,
    },
    x,
    cfg
  );
};

const setsLevelAt = (set: GameScore, cfg: RacquetConfig) =>
  !!cfg.tiebreak &&
  set.a === cfg.tiebreak.atGames &&
  set.b === cfg.tiebreak.atGames;

const tennisRally = (m0: Model, x: SideId, cfg: RacquetConfig): Model => {
  const m = openNext(m0);
  const pts = plus(m.points, x);
  const gw = tierWinner(pts, tierOf(m, cfg));
  if (!gw) return { ...m, points: pts };
  const server = serverOf(m, cfg);
  const counted = m.inTiebreak
    ? { tiebreaksPlayed: m.tiebreaksPlayed + 1 }
    : {
        serviceGames: {
          ...m.serviceGames,
          [k(server)]: m.serviceGames[k(server)] + 1,
        },
      };
  const matchTb = m.inTiebreak && isMatchTiebreakSet(m, cfg);
  const set = plus(m.games[m.games.length - 1]!, gw);
  const sw = matchTb
    ? gw
    : raceWinner(set, cfg.pointsPerGame, cfg.winBy, cfg.cap);
  const next = { ...m, ...counted, games: replaceLast(m.games, set) };
  if (!sw) {
    return {
      ...next,
      points: { a: 0, b: 0 },
      inTiebreak: setsLevelAt(set, cfg),
    };
  }
  const gamesWon = plus(m.gamesWon, sw);
  const over = mine(gamesWon, sw) >= cfg.gamesToWin;
  const closed = {
    ...next,
    gamesWon,
    matchOver: over,
    winner: over ? sw : null,
    betweenGames: !over,
    // The reducer freezes the tally at match end; the model doesn't claim
    // anything about it there (see the comparison).
    points: over ? pts : { a: 0, b: 0 },
  };
  return { ...closed, inTiebreak: !over && isMatchTiebreakSet(closed, cfg) };
};

const end = (
  m: Model,
  reason: NonNullable<Model['endReason']>,
  winner: SideId
): Model =>
  m.matchOver
    ? m
    : { ...m, matchOver: true, winner, endReason: reason, betweenGames: false };

/** A rally won by `x`. */
export const rallyWonBy = (m: Model, x: SideId, cfg: RacquetConfig): Model => {
  if (m.matchOver) return m;
  if (cfg.scoring === 'tennis') return tennisRally(m, x, cfg);
  if (cfg.scoring === 'side-out') return sideOutRally(m, x, cfg);
  return rally(m, x, cfg);
};

export const step = (m: Model, ev: RacquetEvent, cfg: RacquetConfig): Model => {
  switch (ev.type) {
    case 'match.start':
      return initialModel(cfg, ev.serverSide, ev.isDoubles ?? !!cfg.doubles);
    case 'point':
      return rallyWonBy(m, ev.side, cfg);
    case 'penalty': {
      if (m.matchOver || ev.card === 'yellow') return m;
      if (ev.card === 'black') return end(m, 'default', opp(ev.side));
      return cfg.scoring === 'side-out'
        ? sideOutPenaltyPoint(m, opp(ev.side), cfg)
        : rallyWonBy(m, opp(ev.side), cfg);
    }
    case 'game.mercy':
      return canEndAtNil(m, cfg) ? closeGame(m, live(m).a ? 'A' : 'B', cfg) : m;
    case 'game.end': {
      if (m.matchOver) return m;
      const next = freshGame(
        {
          ...m,
          games: [...m.games, { a: 0, b: 0 }],
          betweenGames: false,
        },
        cfg
      );
      return {
        ...next,
        inTiebreak: cfg.scoring === 'tennis' && isMatchTiebreakSet(next, cfg),
      };
    }
    case 'game.target': {
      const at = cfg.setChoiceAt;
      const g = live(m);
      if (m.matchOver || !at || g.a !== at || g.b !== at) return m;
      return {
        ...m,
        target: Math.min(at + 2, Math.max(at + 1, Math.round(ev.to))),
      };
    }
    case 'serve.box':
      return m.matchOver || cfg.serveBox !== 'choice' || m.run !== 0
        ? m
        : { ...m, box: ev.court };
    case 'partners.swap': {
      if (!canTradePlaces(m, cfg)) return m;
      const team = k(ev.side);
      const opening = {
        ...m.opening,
        [team]: m.opening[team] === 1 ? 2 : 1,
      } as Model['opening'];
      return { ...m, opening, rightSlot: opening };
    }
    case 'walkover':
      return end(m, 'walkover', ev.winner);
    case 'retirement':
      return end(m, 'retirement', opp(ev.retiring));
    case 'default':
      return end(m, 'default', opp(ev.defaulted));
    default:
      return m;
  }
};

export const replay = (events: RacquetEvent[], cfg: RacquetConfig): Model[] => {
  const out: Model[] = [];
  let m = initialModel(cfg);
  for (const ev of events) {
    m = step(m, ev, cfg);
    out.push(m);
  }
  return out;
};

/** What a rally won by `x` would decide from here. */
export const outcomeOf = (m: Model, x: SideId, cfg: RacquetConfig): Outcome => {
  const n = rallyWonBy(m, x, cfg);
  const setIdx = n.games.length - 1;
  if (cfg.scoring !== 'tennis') {
    const game = mine(n.gamesWon, x) > mine(m.gamesWon, x) ? x : null;
    return { game, set: null, match: n.matchOver && game ? x : null };
  }
  const set = mine(n.gamesWon, x) > mine(m.gamesWon, x) ? x : null;
  const wonGame =
    set ||
    (setIdx === m.games.length - 1 &&
      mine(n.games[setIdx]!, x) > mine(m.games[setIdx]!, x));
  return {
    game: wonGame ? x : null,
    set,
    match: n.matchOver && set ? x : null,
  };
};

/** The score alone (whoever serves) would give `x` the game with one more
 *  point — the test deuce is defined against. */
export const takesGameOnScore = (
  m: Model,
  x: SideId,
  cfg: RacquetConfig
): boolean =>
  cfg.scoring === 'tennis'
    ? tierWinner(plus(m.points, x), tierOf(m, cfg)) === x
    : raceWinner(plus(live(m), x), gameNeed(m, cfg), cfg.winBy, cfg.cap) === x;

export const liveGame = live;

// ---------------------------------------------------------------------------
// Serve: who, from which court, which partner
// ---------------------------------------------------------------------------

const gamesPlayed = (m: Model) => m.games.reduce((n, g) => n + g.a + g.b, 0);

/** The game the seat is read from: the last one at match end, 0–0 between. */
const seatGame = (m: Model): GameScore =>
  m.matchOver ? m.games[m.games.length - 1]! : live(m);
const seatGameIndex = (m: Model) =>
  m.matchOver || !m.betweenGames ? m.games.length - 1 : m.games.length;

/** Service turns elapsed in a game under alternating serve: one every
 *  `serveTurnLength` points, one every point from (target − 1)-all. */
export const alternatingTurns = (g: GameScore, cfg: RacquetConfig) => {
  const len = cfg.serveTurnLength ?? 2;
  const deuce = (cfg.pointsPerGame - 1) * 2;
  const n = g.a + g.b;
  return n < deuce ? Math.floor(n / len) : Math.floor(deuce / len) + n - deuce;
};

export const serverOf = (m: Model, cfg: RacquetConfig): SideId => {
  if (cfg.scoring === 'tennis') {
    // Serve alternates every game across the match; in a tiebreak the
    // opener serves one point, then two each.
    const g = gamesPlayed(m);
    const opener = g % 2 === 0 ? m.initialServer : opp(m.initialServer);
    if (!m.inTiebreak || m.betweenGames) return opener;
    const turn = Math.floor((m.points.a + m.points.b + 1) / 2);
    return turn % 2 === 0 ? opener : opp(opener);
  }
  if (cfg.scoring === 'rally' && cfg.serveRule === 'alternate') {
    // ITTF: the first server alternates by game, then serve changes by turn.
    const idx = seatGameIndex(m);
    const first = idx % 2 === 0 ? m.initialServer : opp(m.initialServer);
    return alternatingTurns(seatGame(m), cfg) % 2 === 0 ? first : opp(first);
  }
  return m.serving;
};

/** Court the server stands in. */
export const courtOf = (m: Model, cfg: RacquetConfig): Court => {
  const parity = (n: number): Court => (n % 2 === 0 ? 'right' : 'left');
  if (cfg.scoring === 'tennis') {
    return parity(m.betweenGames ? 0 : m.points.a + m.points.b);
  }
  const server = serverOf(m, cfg);
  if (cfg.scoring === 'rally' && cfg.serveRule === 'alternate') {
    return m.doubles ? 'right' : parity(mine(seatGame(m), server));
  }
  // Squash's chosen box, and side-out doubles' first-server-on-the-right:
  // either way the server crosses on every rally they win this hand.
  if (cfg.serveBox === 'choice' || (cfg.scoring === 'side-out' && m.doubles)) {
    return m.run % 2 === 0 ? m.box : flipCourt(m.box);
  }
  return parity(mine(seatGame(m), server));
};

/** Server and receiver slots, where the model claims them (null = no claim). */
export const slotsOf = (
  m: Model,
  cfg: RacquetConfig
): { server: Slot; receiver: Slot } | null => {
  if (cfg.serveBox === 'choice') return { server: 1, receiver: 1 };
  if (!m.doubles) return null;
  if (cfg.scoring === 'rally' && cfg.serveRule === 'alternate') return null;
  const server = serverOf(m, cfg);
  const court = courtOf(m, cfg);
  const inCourt = (s: SideId): Slot => {
    const right = m.rightSlot[k(s)];
    return court === 'right' ? right : right === 1 ? 2 : 1;
  };
  if (cfg.scoring === 'tennis') {
    // Partners alternate service games within a set; receivers hold their
    // courts. Checked through the first set only: a team may reorder its
    // servers at each new set, which no event records.
    if (m.games.length > 1 || m.tiebreaksPlayed > 0 || m.inTiebreak) {
      return null;
    }
    return {
      server: m.serviceGames[k(server)] % 2 === 0 ? 1 : 2,
      receiver: court === 'right' ? 1 : 2,
    };
  }
  return { server: inCourt(server), receiver: inCourt(opp(server)) };
};
