// Sample matches for the dev theme gallery. Each is a real event log reduced
// through the engine — not a hand-written state — so the themes see exactly the
// shapes a live match produces. The one exception is `preview`, a verbatim copy
// of apps/app's ThemePreview default, kept so the two picker previews can be
// compared one-for-one during the port.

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
  return { config, state: reducer(log, config) };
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
  [...winners].flatMap((w) =>
    Array.from({ length: 4 }, () => rally(w as SideId))
  );

const sample = (
  id: string,
  label: string,
  match: { state: RacquetState; config: RacquetConfig },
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

// apps/app/components/match/ThemePreview.vue's `defaultState`, verbatim.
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
