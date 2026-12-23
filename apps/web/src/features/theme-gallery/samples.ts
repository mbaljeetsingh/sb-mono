// Sample matches for the dev theme gallery. Each is a real event log reduced
// through the engine — not a hand-written state — so the themes see exactly the
// shapes a live match produces. The one exception is `preview`, a verbatim copy
// of the Vue app's ThemePreview default, the picker's preview since the port.

import {
  badminton21,
  getPreset,
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  type SideId,
  type SportPresetId,
} from '@sb/engine';
import type { ThemeProps } from '@sb/themes-react';

export type ThemeSample = { id: string; label: string; props: ThemeProps };

type MatchEvent = RacquetEvent extends infer E
  ? E extends RacquetEvent
    ? Omit<E, 'id' | 'ts'>
    : never
  : never;

const replay = (presetId: SportPresetId, events: MatchEvent[]) => {
  const { config, reducer } = getPreset(presetId);
  const log = events.map(
    (e, i) => ({ ...e, id: `e${i}`, ts: i }) as RacquetEvent
  );
  return { config, state: reducer(log, config), events: log };
};

const start = (isDoubles = false): MatchEvent => ({
  type: 'match.start',
  serverSide: 'A',
  serverCourt: 'right',
  isDoubles,
});

const rally = (side: SideId): MatchEvent => ({ type: 'point', side });

/** Rallies reaching `a`–`b`: alternate, then the leader's run, so the trailing
 *  side never touches the target first. */
const toScore = (a: number, b: number): MatchEvent[] => {
  const shared = Math.min(a, b);
  const lead: SideId = a > b ? 'A' : 'B';
  return [
    ...Array.from({ length: shared }, () => [rally('A'), rally('B')]).flat(),
    ...Array.from({ length: Math.abs(a - b) }, () => rally(lead)),
  ];
};

/** Tennis: a game is four straight rallies to its winner. */
const tennisGames = (winners: string): MatchEvent[] =>
  winners
    .split('')
    .flatMap((w) => Array.from({ length: 4 }, () => rally(w as SideId)));

const rallies = (winners: string): MatchEvent[] =>
  winners.split('').map((w) => rally(w as SideId));

const sample = (
  id: string,
  label: string,
  match: {
    state: RacquetState;
    config: RacquetConfig;
    events?: RacquetEvent[];
  },
  rest: Omit<ThemeProps, 'state' | 'config'>
): ThemeSample => ({ id, label, props: { ...match, ...rest } });

const SINGLES = { a: 'Viktor Axelsen', b: 'Kunlavut Vitidsarn' };
const DOUBLES_PLAYERS = {
  a1: 'Kevin Sukamuljo',
  a2: 'Marcus Gideon',
  b1: 'Aaron Chia',
  b2: 'Soh Wooi Yik',
};
const DOUBLES = {
  a: `${DOUBLES_PLAYERS.a1} / ${DOUBLES_PLAYERS.a2}`,
  b: `${DOUBLES_PLAYERS.b1} / ${DOUBLES_PLAYERS.b2}`,
};
const EVENT_META = { courtLabel: 'COURT 3', round: 'QF', category: 'MS' };

/** The redesign mockups' match: Arjun / Ravi v Dev / Sam, game 1 to Dev and
 *  Sam 18–21, game 2 at 14–12 after the mockup's own run of play. */
const MOCKUP = {
  match: replay('badminton-21', [
    start(true),
    ...toScore(18, 21),
    ...'ABBAABBABABAAABBAABBAABBAA'.split('').map((w) => rally(w as SideId)),
  ]),
  players: { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: 'Sam' },
};

// The Vue app's ThemePreview `defaultState`, verbatim.
const previewState: RacquetState = {
  games: [
    { a: 21, b: 18 },
    { a: 14, b: 11 },
  ],
  gamesWon: { a: 1, b: 0 },
  points: { a: 0, b: 0 },
  inTiebreak: false,
  servingSide: 'A',
  matchInitialServer: 'A',
  serverCourt: 'right',
  serverNumber: 1,
  serverIsPartner: false,
  hasLostServe: false,
  serverSlot: 1,
  receiverSlot: 1,
  doubles: false,
  receiverSwap: null,
  endsChange: false,
  inMatchTiebreak: false,
  firstServerByGame: {},
  decidingPoint: null,
  serveRun: 0,
  handBox: 'right',
  gameTarget: null,
  awaitingSetChoice: false,
  betweenGames: false,
  matchOver: false,
  winner: null,
  atInterval: true,
  isGamePoint: false,
  isMatchPoint: false,
  gamePoint: { a: false, b: false },
  matchPoint: { a: false, b: false },
  setPoint: { a: false, b: false },
  isDeuce: false,
  names: { a: 'Axelsen', b: 'Vitidsarn' },
  sidesSwapped: false,
  endReason: null,
  timeout: null,
  suspended: false,
  partnerOnRight: { a: 1, b: 1 },
  startsOnRight: { a: 1, b: 1 },
  cards: {
    a: { yellow: 0, red: 0, black: 0 },
    b: { yellow: 0, red: 0, black: 0 },
  },
};

export const SAMPLES: ThemeSample[] = [
  sample(
    'preview',
    'Picker preview',
    { state: previewState, config: badminton21 },
    {
      teamNames: { a: 'Axelsen', b: 'Vitidsarn' },
      meta: {
        courtLabel: 'COURT 3',
        round: 'QF',
        category: 'MD U-19',
        venue: null,
        sponsorName: null,
      },
    }
  ),
  sample(
    'singles',
    'Badminton singles',
    replay('badminton-21', [start(), ...toScore(21, 18), ...toScore(9, 12)]),
    { teamNames: SINGLES, meta: EVENT_META }
  ),
  sample(
    'doubles',
    'Badminton doubles',
    replay('badminton-21', [
      start(true),
      ...toScore(19, 21),
      ...toScore(15, 13),
      { type: 'penalty', side: 'B', card: 'yellow' },
    ]),
    {
      teamNames: DOUBLES,
      players: DOUBLES_PLAYERS,
      meta: { ...EVENT_META, category: 'MD', venue: 'Istora Senayan' },
    }
  ),
  sample('mockup', 'Redesign mockup', MOCKUP.match, {
    teamNames: { a: 'Arjun / Ravi', b: 'Dev / Sam' },
    players: MOCKUP.players,
  }),
  sample(
    'game-point',
    'Game point',
    replay('badminton-21', [start(), ...toScore(20, 17)]),
    { teamNames: SINGLES, meta: EVENT_META }
  ),
  sample(
    'between-games',
    'Between games',
    replay('badminton-21', [start(true), ...toScore(21, 16)]),
    { teamNames: DOUBLES, players: DOUBLES_PLAYERS, meta: EVENT_META }
  ),
  sample(
    'tennis',
    'Tennis, points',
    replay('tennis-official', [
      start(),
      ...tennisGames('ABABABABAA'),
      ...tennisGames('ABB'),
      rally('A'),
      rally('A'),
      rally('B'),
    ]),
    {
      teamNames: { a: 'Carlos Alcaraz', b: 'Jannik Sinner' },
      meta: { round: 'SF' },
    }
  ),
  sample(
    'best-of-5',
    'Best of 5, timeout',
    replay('table-tennis', [
      start(),
      ...toScore(11, 7),
      ...toScore(9, 11),
      ...toScore(11, 8),
      ...toScore(4, 6),
      { type: 'timeout.start', side: 'B', kind: 'standard' },
    ]),
    {
      teamNames: { a: 'Fan Zhendong', b: 'Truls Möregårdh' },
      meta: { sponsorName: 'Butterfly' },
    }
  ),
  sample(
    'padel',
    'Padel, golden point',
    replay('padel-golden', [
      start(true),
      ...tennisGames('ABBA'),
      ...rallies('ABABAB'),
    ]),
    {
      teamNames: { a: 'Coello / Tapia', b: 'Galán / Chingotto' },
      players: { a1: 'Coello', a2: 'Tapia', b1: 'Galán', b2: 'Chingotto' },
    }
  ),
  sample(
    'pickleball',
    'Pickleball doubles',
    replay('pickleball-official', [start(true), ...rallies('AABABBAAABBAB')]),
    {
      teamNames: { a: 'Johns / Waters', b: 'Daescu / Klinger' },
      players: { a1: 'Johns', a2: 'Waters', b1: 'Daescu', b2: 'Klinger' },
    }
  ),
  sample(
    'squash',
    'Squash',
    replay('squash-par11', [start(), ...toScore(11, 8), ...toScore(6, 4)]),
    { teamNames: { a: 'Ali Farag', b: 'Paul Coll' } }
  ),
  sample(
    'match-over',
    'Match over',
    replay('badminton-21', [
      start(),
      ...toScore(21, 18),
      ...toScore(17, 21),
      ...toScore(21, 19),
    ]),
    { teamNames: SINGLES, meta: EVENT_META }
  ),
  sample(
    'walkover',
    'Walkover',
    replay('badminton-21', [
      start(),
      ...toScore(5, 3),
      { type: 'walkover', winner: 'B' },
    ]),
    { teamNames: SINGLES, meta: { ...EVENT_META, isLive: false } }
  ),
  sample(
    'long-names',
    'Long team name',
    replay('badminton-21', [start(), ...toScore(11, 9)]),
    {
      teamNames: {
        a: 'Christinna Pedersen Rasmussen-Kolding Badmintonklub',
        b: 'Indonesia',
      },
      meta: {
        sportLabel: 'European Club Championships Finals',
        round: 'Final',
      },
    }
  ),
];

export const sampleById = (id: string): ThemeSample =>
  SAMPLES.find((s) => s.id === id) ?? SAMPLES[0]!;
