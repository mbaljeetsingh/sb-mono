import {
  type GameScore,
  isGameUnplayed,
  pointLabel,
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  type SideId,
} from '../sports/racquet-shared';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/** What a caller appends: the log stamps `id` and `ts` (@sb/sync's
 *  NewRacquetEvent is the same type). */
export type NewRacquetEvent = DistributiveOmit<RacquetEvent, 'id' | 'ts'>;

// Pure read-outs of the reduced match for the scorer's screen.

const key = (side: SideId) => (side === 'A' ? 'a' : 'b');
export const otherSide = (side: SideId): SideId => (side === 'A' ? 'B' : 'A');

/** The two scoring halves in screen order, first the top or left one: the
 *  team F scores on a keyboard. The halves split across the net, except
 *  squash's, which split its one court left and right; a portrait court
 *  draws the near team at the bottom, so the far team's half comes first. */
export const halfOrder = (
  orientation: 'portrait' | 'landscape',
  isSquash: boolean,
  nearSide: SideId
): [SideId, SideId] => {
  const isStacked = (orientation === 'portrait') !== isSquash;
  const first =
    isStacked && orientation === 'portrait' ? otherSide(nearSide) : nearSide;
  return [first, otherSide(first)];
};

/** "GAME PT" → "Game point", for the flag beside a team's name. */
export const pointWords = (chip: string): string => {
  const words = chip.replace(/PT$/, 'point').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** In doubles, an event that opens a game says that this scorer logs a swap
 *  of partners (`partners.swap`). */
const swapsAreLogged = (isDoubles: boolean) =>
  isDoubles ? { logsPartnerSwaps: true } : {};

/** Every match.start /control writes records singles vs doubles, so replaying
 *  the log scores the same everywhere without the row's help. */
export const matchStartEvent = (
  serverSide: SideId,
  isDoubles: boolean
): NewRacquetEvent => ({
  type: 'match.start',
  serverSide,
  serverCourt: 'right',
  isDoubles,
  ...swapsAreLogged(isDoubles),
});

/** "Start game N". */
export const nextGameEvent = (isDoubles: boolean): NewRacquetEvent => ({
  type: 'game.end',
  ...swapsAreLogged(isDoubles),
});

/** The live game, or the live SET under tennis scoring. */
export const currentUnit = (state: RacquetState): GameScore =>
  state.games.at(-1) ?? { a: 0, b: 0 };

/** The big numeral: the 0/15/30/40 call under tennis scoring, else the game
 *  score. */
export const scoreLabel = (
  state: RacquetState,
  config: RacquetConfig,
  side: SideId
): string | number =>
  config.scoring === 'tennis'
    ? pointLabel(state.points, side, state.inTiebreak, config)
    : currentUnit(state)[key(side)];

/** Games in the current set, beside the point score; tennis/padel only. */
export const setGames = (
  state: RacquetState,
  config: RacquetConfig,
  side: SideId
): number | null =>
  config.scoring === 'tennis' ? currentUnit(state)[key(side)] : null;

/** Pickleball doubles' second-server number, for the serving team only. */
export const serverNumber = (
  state: RacquetState,
  config: RacquetConfig,
  side: SideId
): 1 | 2 | undefined =>
  config.scoring === 'side-out' &&
  state.doubles &&
  state.servingSide === side &&
  !state.matchOver
    ? state.serverNumber
    : undefined;

const DECIDING_CHIP = {
  golden: 'GOLDEN PT',
  star: 'STAR PT',
  deciding: 'DECIDING PT',
} as const;

/** Chip text when a side is a point away: match > set > deciding > game. */
export const pointChip = (state: RacquetState, side: SideId): string | null => {
  const k = key(side);
  if (state.matchPoint[k]) return 'MATCH PT';
  if (state.setPoint[k]) return 'SET PT';
  if (!state.gamePoint[k]) return null;
  return state.decidingPoint ? DECIDING_CHIP[state.decidingPoint] : 'GAME PT';
};

export const isGlowing = (state: RacquetState, side: SideId): boolean =>
  state.gamePoint[key(side)] || state.matchPoint[key(side)];

/** Finished games for the history strip. A walkover before the first rally
 *  leaves one 0–0 game nobody played, so that shows nothing. */
export const completedGames = (state: RacquetState): GameScore[] => {
  if (state.matchOver)
    return state.games.some((g) => g.a > 0 || g.b > 0) ? state.games : [];
  return state.betweenGames ? state.games : state.games.slice(0, -1);
};

export const stripLabel = (
  state: RacquetState,
  unit: string
): string | null => {
  if (state.matchOver) return null;
  if (state.betweenGames) return `Between ${unit}s`;
  if (state.inMatchTiebreak) return 'Match tiebreak';
  if (state.inTiebreak) return 'Tiebreak';
  return `${unit === 'set' ? 'Set' : 'Game'} ${state.games.length}`;
};

/** The last event of a kind. (Array.prototype.findLast is ES2023, past this
 *  package's target.) */
const lastPoint = (events: readonly RacquetEvent[]) => {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event?.type === 'point') return event;
  }
  return undefined;
};

export const lastPointWinner = (
  events: readonly RacquetEvent[]
): SideId | null => {
  return lastPoint(events)?.side ?? null;
};

/** Seconds left of a break that began at `since`. */
export const secondsLeft = (
  since: number,
  nowMs: number,
  breakMs: number
): number => Math.ceil((since + breakMs - nowMs) / 1000);

/** Seconds left of the 60 s interval, counted from the point that reached it
 *  (timeouts logged during the break must not restart the clock). */
export const intervalSecondsLeft = (
  events: readonly RacquetEvent[],
  nowMs: number
): number | null => {
  const anchor = lastPoint(events);
  return anchor?.ts ? secondsLeft(anchor.ts, nowMs, 60_000) : null;
};

/** Nothing played yet: only the bootstrap match.start, and any change of ends
 *  since. Setup may still rewrite the log. */
export const isPreMatchLog = (events: readonly RacquetEvent[]): boolean =>
  events[0]?.type === 'match.start' &&
  events.every((e, i) => i === 0 || e.type === 'sides.swap');

export type SwapWindows = {
  /** Nothing played yet (isPreMatchLog). */
  isPreMatch: boolean;
  /** The first rally of this game (of the set, under tennis scoring) is
   *  still to come. */
  isGameStart: boolean;
  /** The sport's ends change is due (deciding-game midpoint, odd games…),
   *  and, given the replay, stays due until the ends actually change. */
  isEndsChangeDue: boolean;
};

type Replay = {
  reduce: (events: RacquetEvent[], config: RacquetConfig) => RacquetState;
  config: RacquetConfig;
};

/** How often the ends have changed by a tennis score: after every odd game of
 *  each set, as the reducer calls for it. */
const endsChanges = (sets: readonly GameScore[]): number =>
  sets.reduce((n, { a, b }) => n + Math.ceil((a + b) / 2), 0);

/** An ends change the rules called for this game, or at the end of the tennis
 *  set before it, that nobody has made: the rules say to change as soon as it's
 *  noticed, so it stays owed until the ends change, unless a tennis score was
 *  typed since that has the players where they are. Walks back from the latest
 *  event, replaying, to the rally that called for it. */
export const isEndsChangeOwed = (
  events: readonly RacquetEvent[],
  { reduce, config }: Replay
): boolean => {
  const isTennis = config.scoring === 'tennis';
  const isLevelAtLove = (s: RacquetState) => {
    const tally = isTennis ? s.points : currentUnit(s);
    return tally.a === 0 && tally.b === 0;
  };
  const score = (s: RacquetState) => JSON.stringify([s.games, s.points]);
  const latest = reduce([...events], config);
  let state = latest;
  let swaps = 0;
  for (let i = events.length; i > 1; i--) {
    if (events[i - 1]?.type === 'sides.swap') swaps++;
    const before = reduce(events.slice(0, i - 1), config);
    // The flag stays up through a card, a timeout or a change of ends.
    if (state.endsChange && score(state) !== score(before)) {
      const typed = isTennis
        ? endsChanges(latest.games) - endsChanges(state.games)
        : 0;
      // Already made, when the rally was undone and entered again.
      let earlier = i - 1;
      while (events[earlier - 1]?.type === 'sides.swap') earlier--;
      const made = swaps + (i - 1 - earlier);
      // In tennis one more, or one missed before it, comes to the same ends.
      // Elsewhere a game has only one, called again if its score was typed back.
      const missed =
        isTennis &&
        isEndsChangeOwed(events.slice(0, earlier), { reduce, config });
      return (typed + made + (missed ? 1 : 0)) % 2 === 0;
    }
    // The rally before this game: nothing earlier is still owed.
    if (isLevelAtLove(state) && !isLevelAtLove(before)) return false;
    state = before;
  }
  return false;
};

export const swapWindows = (
  events: readonly RacquetEvent[],
  state: RacquetState,
  /** Keeps a missed ends change due, and drops one that's been made
   *  (isEndsChangeOwed). */
  replay?: Replay
): SwapWindows => {
  return {
    isPreMatch: isPreMatchLog(events),
    isGameStart:
      !state.matchOver && !state.betweenGames && isGameUnplayed(state),
    // Between tennis sets too: a set with an odd number of games ends in one.
    isEndsChangeDue:
      !state.matchOver &&
      (replay ? isEndsChangeOwed(events, replay) : state.endsChange),
  };
};

/** Squash: the box the server may switch to, offered only before the hand's
 *  first rally (the server picks a box at the start of every hand). */
export const openServeBox = (
  state: RacquetState,
  config: RacquetConfig
): 'left' | 'right' | null =>
  config.serveBox === 'choice' && state.serveRun === 0 && !state.matchOver
    ? state.serverCourt === 'right'
      ? 'left'
      : 'right'
    : null;

/** Changes when the serving player (tennis, table-tennis doubles) or the
 *  service court (badminton, pickleball) does: the soft haptic cue. */
export const serveSignature = (
  state: RacquetState,
  config: RacquetConfig
): string => {
  const byPlayer =
    config.scoring === 'tennis' ||
    (config.serveRule === 'alternate' && state.doubles);
  return `${state.servingSide}-${byPlayer ? state.serverSlot : state.serverCourt}`;
};
