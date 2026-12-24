import { reduceEach } from '../sports/badminton/reducer';
import type {
  GameScore,
  RacquetConfig,
  RacquetEvent,
  RacquetState,
  SideId,
} from '../sports/racquet-shared';

// The numbers behind a match, from its event log in one pass: points won,
// the longest run of points, the biggest lead and comeback, game points
// taken, and points won on serve and by each player serving and receiving,
// for the match and for each game (each set in tennis and padel). A typed-in
// result has no rallies, so no stats.
//
// A "unit" is what the score card lists: a game, or a set where scoring is
// tennis. Leads and comebacks are measured in its score (points in a game,
// games in a set: a lead in a tennis game says little), and streaks run in
// points, reset when a unit ends.

/** A run of points: `from` and `to` are the unit's score around it. */
export type StatsRun = {
  length: number;
  unit: number;
  from: GameScore;
  to: GameScore;
};

/** The furthest ahead a side got, and the score then. */
export type StatsLead = { lead: number; unit: number; score: GameScore };

/** The furthest behind a side was in a unit it went on to win. */
export type StatsComeback = {
  deficit: number;
  unit: number;
  /** The score when it was furthest behind. */
  at: GameScore;
  final: GameScore;
};

export type SideStats = {
  /** Points scored (side-out: only the server scores). */
  points: number;
  /** Rallies it served, and won. */
  served: number;
  wonOnServe: number;
  /** Rallies played with a game, set or match point for it, and won. */
  gamePoints: { chances: number; won: number };
  streak: StatsRun | null;
  lead: StatsLead | null;
  comeback: StatsComeback | null;
};

/** The rallies one player served and received, and how many of each their
 *  side won. */
export type PlayerRallies = {
  served: number;
  wonServing: number;
  received: number;
  wonReceiving: number;
};

/** `a1` is side A, slot 1. */
export type PlayerKey = 'a1' | 'a2' | 'b1' | 'b2';

export type PointStats = {
  a: SideStats;
  b: SideStats;
  /** Doubles: each player's own. */
  players: Record<PlayerKey, PlayerRallies>;
  rallies: number;
};

export type MatchStats = {
  match: PointStats;
  /** One per game (set) with a rally, in order; null for one never played. */
  units: (PointStats | null)[];
  /** The score was set by hand along the way: the numbers count only the
   *  rallies scored, so they won't add up to the score. */
  isCorrected: boolean;
  /** Doubles, with each player's numbers sure to be theirs. */
  hasPlayers: boolean;
};

const key = (side: SideId): 'a' | 'b' => (side === 'A' ? 'a' : 'b');
const other = (side: SideId): SideId => (side === 'A' ? 'B' : 'A');
const margin = (score: GameScore, side: SideId) =>
  side === 'A' ? score.a - score.b : score.b - score.a;

const emptySide = (): SideStats => ({
  points: 0,
  served: 0,
  wonOnServe: 0,
  gamePoints: { chances: 0, won: 0 },
  streak: null,
  lead: null,
  comeback: null,
});

const emptyPlayer = (): PlayerRallies => ({
  served: 0,
  wonServing: 0,
  received: 0,
  wonReceiving: 0,
});

const emptyStats = (): PointStats => ({
  a: emptySide(),
  b: emptySide(),
  players: {
    a1: emptyPlayer(),
    a2: emptyPlayer(),
    b1: emptyPlayer(),
    b2: emptyPlayer(),
  },
  rallies: 0,
});

/** The rally an event decides, and who won it; null for the rest. */
const rallyOf = (
  ev: RacquetEvent
): { winner: SideId; isServed: boolean } | null => {
  if (ev.type === 'point') return { winner: ev.side, isServed: true };
  // A red card is a fault: the point goes to the other side, no serve.
  if (ev.type === 'penalty' && ev.card === 'red')
    return { winner: other(ev.side), isServed: false };
  return null;
};

/** Did the reducer take the event (not ignored after the end, or paused)? */
const isTaken = (before: RacquetState, after: RacquetState) =>
  before.games.length !== after.games.length ||
  before.gamesWon.a !== after.gamesWon.a ||
  before.gamesWon.b !== after.gamesWon.b ||
  before.points.a !== after.points.a ||
  before.points.b !== after.points.b ||
  before.servingSide !== after.servingSide ||
  before.serverNumber !== after.serverNumber ||
  before.serverIsPartner !== after.serverIsPartner ||
  after.games.some(
    (g, i) => g.a !== before.games[i]?.a || g.b !== before.games[i]?.b
  );

const hasPoint = (state: RacquetState, side: SideId) => {
  const k = key(side);
  return state.gamePoint[k] || state.setPoint[k] || state.matchPoint[k];
};

/** Tallies one unit's rallies; `finish` closes it with its winner. */
class UnitTally {
  readonly stats = emptyStats();
  private run: { side: SideId; length: number; from: GameScore } | null = null;
  private behind = {
    A: null as StatsComeback | null,
    B: null as StatsComeback | null,
  };

  constructor(readonly unit: number) {}

  /** The unit's score was set by hand: no run goes across it, and who was
   *  behind (and any comeback) no longer holds. */
  corrected() {
    this.run = null;
    this.behind = { A: null, B: null };
    this.stats.a.comeback = null;
    this.stats.b.comeback = null;
  }

  rally(
    winner: SideId,
    scorer: SideId | null,
    /** Who served, and which player it went to; null for a red card. */
    serve: { side: SideId; server: 1 | 2; receiver: 1 | 2 } | null,
    pointFor: { A: boolean; B: boolean },
    before: GameScore,
    after: GameScore
  ) {
    const { stats } = this;
    stats.rallies += 1;
    for (const side of ['A', 'B'] as const) {
      if (!pointFor[side]) continue;
      const chances = stats[key(side)].gamePoints;
      chances.chances += 1;
      if (winner === side) chances.won += 1;
    }
    if (serve) {
      const isServerWin = winner === serve.side;
      const mine = stats[key(serve.side)];
      mine.served += 1;
      if (isServerWin) mine.wonOnServe += 1;
      const server = stats.players[`${key(serve.side)}${serve.server}`];
      server.served += 1;
      if (isServerWin) server.wonServing += 1;
      const receiver =
        stats.players[`${key(other(serve.side))}${serve.receiver}`];
      receiver.received += 1;
      if (!isServerWin) receiver.wonReceiving += 1;
    }
    if (!scorer) return;
    const side = stats[key(scorer)];
    side.points += 1;
    // The run: a point by the other side starts a new one.
    if (this.run?.side !== scorer)
      this.run = { side: scorer, length: 0, from: before };
    this.run.length += 1;
    if (this.run.length > (side.streak?.length ?? 0))
      side.streak = {
        length: this.run.length,
        unit: this.unit,
        from: this.run.from,
        to: after,
      };
    const lead = margin(after, scorer);
    if (lead > 0 && lead > (side.lead?.lead ?? 0))
      side.lead = { lead, unit: this.unit, score: after };
    const loser = other(scorer);
    const deficit = -margin(after, loser);
    if (deficit > (this.behind[loser]?.deficit ?? 0))
      this.behind[loser] = {
        deficit,
        unit: this.unit,
        at: after,
        final: after,
      };
  }

  /** The unit ended, won by `winner` at `final`: its comeback, if any. */
  finish(winner: SideId | null, final: GameScore) {
    const behind = winner ? this.behind[winner] : null;
    if (winner && behind)
      this.stats[key(winner)].comeback = { ...behind, final };
  }
}

const better = <T>(x: T | null, y: T | null, size: (t: T) => number) =>
  !y || (x && size(x) >= size(y)) ? x : y;

/** The match's numbers from its units': totals add, bests are the biggest
 *  (the earlier one when level). */
const combine = (units: readonly PointStats[]): PointStats => {
  const match = emptyStats();
  for (const unit of units) {
    match.rallies += unit.rallies;
    for (const k of ['a', 'b'] as const) {
      const into = match[k];
      const from = unit[k];
      into.points += from.points;
      into.served += from.served;
      into.wonOnServe += from.wonOnServe;
      into.gamePoints.chances += from.gamePoints.chances;
      into.gamePoints.won += from.gamePoints.won;
      into.streak = better(into.streak, from.streak, (r) => r.length);
      into.lead = better(into.lead, from.lead, (l) => l.lead);
      into.comeback = better(into.comeback, from.comeback, (c) => c.deficit);
    }
    for (const k of ['a1', 'a2', 'b1', 'b2'] as const) {
      const into = match.players[k];
      const from = unit.players[k];
      into.served += from.served;
      into.wonServing += from.wonServing;
      into.received += from.received;
      into.wonReceiving += from.wonReceiving;
    }
  }
  return match;
};

/** Whether the log tells partners apart, to the end. Not in tennis and padel,
 *  where a pair chooses who serves first and who receives on which side, and
 *  the scorer can set only one of the two. Partners can trade places between
 *  games: every game must have been opened by a scorer that logs it. An older
 *  one traded their names in the row, and so in the games before: its match
 *  must be a single game, never cut to one. In table tennis the choice was
 *  always an event. */
const tellsPartnersApart = (
  events: readonly RacquetEvent[],
  cfg: RacquetConfig
) => {
  if (cfg.sport === 'tennis' || cfg.sport === 'padel') return false;
  if (cfg.serveRule === 'alternate') return true;
  const later = events.filter((e) => e.type === 'game.end');
  const opened = [...events.filter((e) => e.type === 'match.start'), ...later];
  return (
    (opened.length > 0 && opened.every((e) => e.logsPartnerSwaps)) ||
    (cfg.gamesToWin === 1 && later.length === 0)
  );
};

/** The match's stats, or null when it has no rallies (a typed-in result, a
 *  match not started). */
export function matchStats(
  events: readonly RacquetEvent[],
  cfg: RacquetConfig
): MatchStats | null {
  const isTennis = cfg.scoring === 'tennis';
  const isSideOut = cfg.scoring === 'side-out';
  const tallies: UnitTally[] = [];
  let isCorrected = false;
  let isDoubles = false;
  reduceEach(events, cfg, (before, after, ev) => {
    if (ev.type === 'score.correct' && isTaken(before, after)) {
      isCorrected = true;
      tallies.forEach((tally, unit) => {
        const was = before.games[unit];
        const now = after.games[unit];
        if (tally && (was?.a !== now?.a || was?.b !== now?.b))
          tally.corrected();
      });
      return;
    }
    const rally = rallyOf(ev);
    if (!rally || before.matchOver || !isTaken(before, after)) return;
    isDoubles = before.doubles;
    // Between games, the rally opens the next one.
    const unit = before.betweenGames
      ? before.games.length
      : before.games.length - 1;
    const scoreBefore = before.betweenGames
      ? { a: 0, b: 0 }
      : (before.games[unit] ?? { a: 0, b: 0 });
    const scoreAfter = after.games[unit] ?? scoreBefore;
    // Who scored: in tennis every rally is a point to its winner; elsewhere
    // the side whose score went up (side-out: none, when the serve passes).
    const scorer: SideId | null = isTennis
      ? rally.winner
      : scoreAfter.a > scoreBefore.a
        ? 'A'
        : scoreAfter.b > scoreBefore.b
          ? 'B'
          : null;
    const serve = rally.isServed
      ? {
          side: before.servingSide,
          server: before.serverSlot,
          receiver: before.receiverSlot,
        }
      : null;
    // A point to play for counts only for a side that can take it with the
    // rally: under side-out, the serving one.
    const pointFor = {
      A: hasPoint(before, 'A') && (!isSideOut || before.servingSide === 'A'),
      B: hasPoint(before, 'B') && (!isSideOut || before.servingSide === 'B'),
    };
    const tally = (tallies[unit] ??= new UnitTally(unit));
    tally.rally(rally.winner, scorer, serve, pointFor, scoreBefore, scoreAfter);
    const wonA = after.gamesWon.a > before.gamesWon.a;
    const wonB = after.gamesWon.b > before.gamesWon.b;
    if (wonA || wonB) tally.finish(wonA ? 'A' : 'B', scoreAfter);
  });
  const units = Array.from(tallies, (t) => t?.stats ?? null);
  const played = units.filter((u): u is PointStats => !!u);
  if (!played.length) return null;
  return {
    match: combine(played),
    units,
    isCorrected,
    // A score set by hand doesn't put partners back where they stand.
    hasPlayers: isDoubles && !isCorrected && tellsPartnersApart(events, cfg),
  };
}
