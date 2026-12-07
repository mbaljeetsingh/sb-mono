// Sample matches for the /dev/court gallery and the court tests. Each is a
// real event log reduced through the engine, so the court is drawn from the
// same seat a live match produces, never a hand-written one.

import {
  getPreset,
  type RacquetConfig,
  type RacquetEvent,
  type RacquetState,
  type SideId,
  type SportPresetId,
} from '@sb/engine';
import type { SportId } from '@/lib/sports';
import { scoreLabel } from '@/features/control/control-derive';
import type { CourtNames } from '@/features/court/court-seat';

type NewEvent = RacquetEvent extends infer E
  ? E extends RacquetEvent
    ? Omit<E, 'id' | 'ts'>
    : never
  : never;

export type Moment = 'play' | 'game-point';

export type CourtSample = {
  state: RacquetState;
  config: RacquetConfig;
  names: CourtNames;
  scores: { a: string; b: string };
};

const PRESET: Record<SportId, SportPresetId> = {
  badminton: 'badminton-21',
  tennis: 'tennis-official',
  padel: 'padel-official',
  pickleball: 'pickleball-official',
  'table-tennis': 'table-tennis',
  squash: 'squash-par11',
};

const rally = (side: SideId): NewEvent => ({ type: 'point', side });
const rallies = (winners: string): NewEvent[] =>
  [...winners].map((w) => rally(w as SideId));

/** Rallies reaching `a`–`b` in a rally-scored game. */
const toScore = (a: number, b: number): NewEvent[] => {
  const lead: SideId = a > b ? 'A' : 'B';
  return [
    ...rallies('AB'.repeat(Math.min(a, b))),
    ...Array.from({ length: Math.abs(a - b) }, () => rally(lead)),
  ];
};

// A game into the match for each sport: the README's badminton doubles at
// 14–12 in game 2, a tennis set under way, and so on.
const PLAY: Record<SportId, NewEvent[]> = {
  badminton: [...toScore(18, 21), ...toScore(14, 12)],
  tennis: [...rallies('AAAABBBBAAAA'), ...rallies('AAB')],
  padel: [...rallies('BBBBAAAA'), ...rallies('ABA')],
  pickleball: rallies('AAABAABBABAAB'),
  'table-tennis': [...toScore(11, 7), ...toScore(6, 4)],
  squash: [...toScore(11, 8), ...toScore(5, 3)],
};

export function replay(presetId: SportPresetId, events: NewEvent[]) {
  const { config, reducer } = getPreset(presetId);
  const log = events.map(
    (e, i) => ({ ...e, id: `e${i}`, ts: i }) as RacquetEvent
  );
  return { config, state: reducer(log, config) };
}

const start = (isDoubles: boolean): NewEvent => ({
  type: 'match.start',
  serverSide: 'A',
  serverCourt: 'right',
  isDoubles,
});

/** The match at `moment`. Game point keeps giving team A rallies until the
 *  engine flags it. */
export function courtSample(
  sport: SportId,
  isDoubles: boolean,
  moment: Moment
): CourtSample {
  const preset = PRESET[sport];
  const events = [start(isDoubles), ...PLAY[sport]];
  let match = replay(preset, events);
  for (let i = 0; moment === 'game-point' && i < 40; i++) {
    if (match.state.gamePoint.a) break;
    events.push(rally('A'));
    match = replay(preset, events);
  }
  const { state, config } = match;
  return {
    state,
    config,
    names: namesFor(state, isDoubles),
    scores: {
      a: String(scoreLabel(state, config, 'A')),
      b: String(scoreLabel(state, config, 'B')),
    },
  };
}

/** Arjun / Ravi v Dev / Sam, as in the mockups: when A serves, Arjun is the
 *  server and Dev the receiver. */
function namesFor(state: RacquetState, isDoubles: boolean): CourtNames {
  const [a1, a2] =
    state.servingSide === 'A' && state.serverSlot === 2
      ? ['Ravi', 'Arjun']
      : ['Arjun', 'Ravi'];
  const [b1, b2] =
    state.servingSide === 'A' && state.receiverSlot === 2
      ? ['Sam', 'Dev']
      : ['Dev', 'Sam'];
  return {
    teamNames: isDoubles
      ? { a: 'Arjun / Ravi', b: 'Dev / Sam' }
      : { a: 'Arjun', b: 'Dev' },
    playerNames: { a1, a2, b1, b2 },
  };
}
