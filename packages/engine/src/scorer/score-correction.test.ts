import { describe, expect, it } from 'vite-plus/test';
import { getPreset, reduceRacquet, type SportPresetId } from '../index';
import type { RacquetEvent, RacquetState } from '../sports/racquet-shared';
import {
  matchStartEvent,
  type NewRacquetEvent,
  nextGameEvent,
} from './control-derive';
import {
  correctionCells,
  correctionEvent,
  correctionFrom,
  resetGameEvent,
  toCount,
} from './score-correction';

/** Rallies by who won them, and "|" for the next game: "B*15 A*21 | A". */
const eventsOf = (line: string, isDoubles: boolean): NewRacquetEvent[] =>
  line
    .split(' ')
    .filter(Boolean)
    .flatMap((part) => {
      if (part === '|') return [nextGameEvent(isDoubles)];
      const [side, times = '1'] = part.split('*');
      return Array.from({ length: Number(times) }, () => ({
        type: 'point' as const,
        side: side as 'A' | 'B',
      }));
    });

/** A match as it stands after `line`, A serving first. */
const matchAt = (
  line: string,
  preset: SportPresetId = 'badminton-21',
  {
    isDoubles = false,
    ...format
  }: { isDoubles?: boolean; gamesToWin?: number } = {}
) => {
  const config = { ...getPreset(preset).config, ...format };
  let log: NewRacquetEvent[] = [
    matchStartEvent('A', isDoubles),
    ...eventsOf(line, isDoubles),
  ];
  const state = () =>
    reduceRacquet(
      log.map((event, i) => ({ ...event, id: `e${i}`, ts: i }) as RacquetEvent),
      config
    );
  const match = {
    state,
    log: (...events: NewRacquetEvent[]) => {
      log = [...log, ...events];
      return match;
    },
    play: (next: string) => match.log(...eventsOf(next, isDoubles)),
    /** Types games ("21-16", by game number) and, maybe, the games won into
     *  the form, and applies it. */
    correct: (typed: Record<number, string>, won?: string) => {
      const cells = (score: string) => {
        const [a = '', b = ''] = score.split('-');
        return { a, b };
      };
      const now = state();
      const rows = correctionCells(now.games).map((row, i) => {
        const score = typed[i + 1];
        return score === undefined ? row : cells(score);
      });
      const score = correctionFrom(
        now,
        config,
        rows,
        won === undefined ? null : cells(won)
      );
      return match.log(correctionEvent(now, config, score));
    },
    reset: () => match.log(resetGameEvent(state(), config)),
  };
  return match;
};

/** "21-16 0-0, won 1-0, in play, A serves". */
const read = (state: RacquetState): string => {
  const phase = state.matchOver
    ? `${state.winner} won the match`
    : `${state.betweenGames ? 'between games' : 'in play'}, ${state.servingSide} serves`;
  const games = state.games.map((g) => `${g.a}-${g.b}`).join(' ');
  return `${games}, won ${state.gamesWon.a}-${state.gamesWon.b}, ${phase}`;
};

describe('correcting the score', () => {
  it('reads junk and negatives as zero', () => {
    expect(toCount('')).toBe(0);
    expect(toCount('-3')).toBe(0);
    expect(toCount('12')).toBe(12);
  });

  it.each([
    [
      'a finished game, before the next one is started',
      'B*15 A*21',
      { 1: '21-16' },
      '21-16, won 1-0, between games, A serves',
    ],
    [
      'a finished game, before the first rally of the next',
      'B*15 A*21 |',
      { 1: '21-16' },
      '21-16 0-0, won 1-0, in play, A serves',
    ],
    [
      'a finished game, during the next',
      'B*15 A*21 | B*3',
      { 1: '21-16' },
      '21-16 0-3, won 1-0, in play, B serves',
    ],
    [
      'a missing last point',
      'B*15 A*20',
      { 1: '21-15' },
      '21-15, won 1-0, between games, A serves',
    ],
    [
      'a last point too many',
      'B*15 A*21',
      { 1: '20-15' },
      '20-15, won 0-0, in play, A serves',
    ],
    [
      'a last point too many, once the next game is started',
      'B*15 A*21 |',
      { 1: '20-15' },
      '20-15, won 0-0, in play, A serves',
    ],
    [
      'who won a game',
      'A*19 B*21',
      { 1: '21-19' },
      '21-19, won 1-0, between games, A serves',
    ],
    [
      'who won a game, once the next is started',
      'A*19 B*21 |',
      { 1: '21-19' },
      '21-19 0-0, won 1-0, in play, A serves',
    ],
    [
      'who won a game, and with it the match',
      'A*21 | B*21 |',
      { 2: '21-19' },
      '21-0 21-19, won 2-0, A won the match',
    ],
    [
      'who won a game, when the match was over without the last one',
      'A*21 | B*21 | A*21',
      { 2: '21-19' },
      '21-0 21-19 21-0, won 2-0, A won the match',
    ],
    [
      'the same for the other side',
      'B*21 | A*21 | B*21',
      { 2: '19-21' },
      '0-21 19-21 0-21, won 0-2, B won the match',
    ],
    [
      'the last point of the match, one too many',
      'A*21 | A*21',
      { 2: '20-0' },
      '21-0 20-0, won 1-0, in play, A serves',
    ],
    [
      'the game in play back to its start',
      'A*21 | A*3 B*5',
      { 2: '0-0' },
      '21-0 0-0, won 1-0, in play, A serves',
    ],
    [
      'a game left behind, to a score that ends none',
      'A*21 | B*3',
      { 1: '20-15' },
      '20-15 0-3, won 1-0, in play, B serves',
    ],
  ])('sets %s', (_, line, typed, expected) => {
    expect(read(matchAt(line).correct(typed).state())).toBe(expected);
  });

  it('leaves the next rally to the next game', () => {
    const match = matchAt('B*15 A*21').correct({ 1: '21-16' });
    expect(read(match.play('B').state())).toBe(
      '21-16 0-1, won 1-0, in play, B serves'
    );
  });

  it('ends a match of one game, and reopens it', () => {
    const match = matchAt('B*15 A*20', 'pickleball-rally');
    expect(read(match.correct({ 1: '21-15' }).state())).toBe(
      '21-15, won 1-0, A won the match'
    );
    expect(read(match.correct({ 1: '20-15' }).state())).toBe(
      '20-15, won 0-0, in play, A serves'
    );
  });

  it('puts right a mistake that ended the match', () => {
    const match = matchAt('A*21 | B*21 | A*21').correct({ 2: '21-19' });
    expect(read(match.correct({ 2: '19-21' }).state())).toBe(
      '21-0 19-21 21-0, won 2-1, A won the match'
    );
    // Official pickleball, with one serve lost in game 3: game 2 is over,
    // whatever its score.
    const third = matchAt('A*11 | B*12 | A', 'pickleball-official');
    expect(read(third.correct({ 2: '1-0' }).state())).toBe(
      '11-0 1-0, won 2-0, A won the match'
    );
    expect(read(third.correct({ 2: '0-11' }).state())).toBe(
      '11-0 0-11, won 1-1, between games, B serves'
    );
  });

  describe('with the games won typed too', () => {
    it('takes them as typed: a match scored from its second game on', () => {
      const match = matchAt('B*3 A*5').correct({}, '1-0');
      expect(read(match.state())).toBe('5-3, won 1-0, in play, A serves');
      expect(read(match.play('A*16').state())).toBe(
        '21-3, won 2-0, A won the match'
      );
    });

    it('counts a game stopped early, and only once', () => {
      const match = matchAt('B*15 A*21 |').correct({ 1: '18-15' }, '1-0');
      const stopped = '18-15 0-0, won 1-0, in play, A serves';
      expect(read(match.state())).toBe(stopped);
      expect(read(match.play('B*3').reset().state())).toBe(stopped);
      expect(read(match.correct({ 1: '21-15' }).state())).toBe(
        '21-15 0-0, won 1-0, in play, A serves'
      );
    });

    it('plays on in a game that they leave out', () => {
      const match = matchAt('B*15 A*20').correct({ 1: '21-15' }, '0-0');
      const played = '21-15, won 0-0, in play, A serves';
      expect(read(match.state())).toBe(played);
      expect(read(match.correct({}).state())).toBe(played);
      expect(read(match.correct({ 1: '21-16' }).state())).toBe(
        '21-16, won 1-0, between games, A serves'
      );
    });

    it.each(['18-15', '15-15', '10-15'])(
      'stays between games when one is stopped at %s',
      (score) => {
        const match = matchAt('B*15 A*21').correct({ 1: score }, '1-0');
        const stopped = `${score}, won 1-0, between games, A serves`;
        expect(read(match.state())).toBe(stopped);
        expect(read(match.correct({}).state())).toBe(stopped);
        expect(read(match.correct({ 1: '21-15' }).state())).toBe(
          '21-15, won 1-0, between games, A serves'
        );
      }
    );

    it.each(['15-15', '10-15'])(
      'keeps the win of a game given to a side at %s',
      (given) => {
        const match = matchAt('B*15 A*21 |').correct({ 1: given }, '1-0');
        expect(read(match.play('B*3 A*5').correct({ 2: '6-3' }).state())).toBe(
          `${given} 6-3, won 1-0, in play, A serves`
        );
        expect(read(match.correct({ 1: '21-15' }).state())).toBe(
          '21-15 6-3, won 1-0, in play, A serves'
        );
      }
    );

    it('takes a win given by hand along with its game', () => {
      const given = () => matchAt('B*15 A*21').correct({ 1: '15-15' }, '1-0');
      expect(read(given().state())).toBe(
        '15-15, won 1-0, between games, A serves'
      );
      expect(read(given().reset().state())).toBe(
        '0-0, won 0-0, in play, A serves'
      );
      expect(read(given().play('| B*3').reset().state())).toBe(
        '15-15 0-0, won 1-0, in play, A serves'
      );
      expect(read(given().correct({ 1: '15-21' }).state())).toBe(
        '15-21, won 0-1, between games, B serves'
      );
      expect(read(given().correct({}, '0-0').state())).toBe(
        '15-15, won 0-0, in play, A serves'
      );
    });

    it('stays at the start of a game, however few they are', () => {
      const match = matchAt('A*21 | B*21 |').correct({}, '1-0');
      expect(read(match.state())).toBe(
        '21-0 0-21 0-0, won 1-0, in play, B serves'
      );
    });

    it('caps them at what the format allows', () => {
      const match = matchAt('A*21').correct({}, '9-1');
      expect(match.state().gamesWon).toEqual({ a: 2, b: 1 });
    });
  });

  it('puts right a finished game that an older correction left in play', () => {
    const match = matchAt('B*15 A*21').log({
      type: 'score.correct',
      games: [{ a: 21, b: 16 }],
      gamesWon: { a: 1, b: 0 },
    });
    expect(read(match.state())).toBe('21-16, won 1-0, in play, A serves');
    expect(read(match.correct({ 1: '21-17' }).state())).toBe(
      '21-17, won 1-0, between games, A serves'
    );
  });

  it('leaves the serve alone at 0–0 once a game is under way', () => {
    // Official pickleball: A won game 1 and lost its one serve of game 2.
    const match = matchAt('A*11 | B', 'pickleball-official', {
      isDoubles: true,
    });
    expect(read(match.state())).toBe('11-0 0-0, won 1-0, in play, B serves');
    expect(read(match.correct({ 1: '11-4' }).state())).toBe(
      '11-4 0-0, won 1-0, in play, B serves'
    );
  });

  it('says who serves only where the score doesn’t', () => {
    const afterGame = (line: string, preset: SportPresetId) => {
      const state = matchAt(line, preset).state();
      return correctionEvent(state, getPreset(preset).config, state);
    };
    expect(afterGame('B*21', 'badminton-21')).toMatchObject({
      opensGame: true,
      serverSide: 'B',
    });
    for (const event of [
      afterGame('B*11', 'table-tennis'),
      afterGame('B*24', 'tennis-official'),
    ]) {
      expect(event).toMatchObject({ opensGame: true });
      expect(event).not.toHaveProperty('serverSide');
    }
  });

  it('knows set two in classic squash', () => {
    const level = 'A*8 B B*8';
    const setTwo = matchAt(level, 'squash-classic').log({
      type: 'game.target',
      to: 10,
    });
    expect(read(setTwo.correct({ 1: '9-8' }).state())).toBe(
      '9-8, won 0-0, in play, B serves'
    );
    expect(read(setTwo.correct({ 1: '10-8' }).state())).toBe(
      '10-8, won 1-0, between games, A serves'
    );
    // Not in the game before, which was to 9.
    const second = matchAt(`A*9 | ${level}`, 'squash-classic')
      .log({ type: 'game.target', to: 10 })
      .correct({ 1: '9-1', 2: '0-0' });
    expect(read(second.state())).toBe('9-1 0-0, won 1-0, in play, A serves');
  });
});

describe('correcting a tennis score', () => {
  const FIRST_SET = 'B*16 A*24';
  const at = (line: string) => matchAt(line, 'tennis-official');

  it('stays between sets', () => {
    const match = at(FIRST_SET);
    expect(read(match.state())).toMatch(/^6-4, won 1-0, between games/);
    expect(read(match.correct({ 1: '6-3' }).state())).toBe(
      // Nine games played, not ten: the other side opens the next set.
      '6-3, won 1-0, between games, B serves'
    );
  });

  it.each(['6-3', '5-3'])(
    'keeps the first game of a set, with its points, after %s',
    (first) => {
      const state = at(`${FIRST_SET} | A A B`).correct({ 1: first }).state();
      expect(read(state)).toContain(`${first} 0-0, won 1-0, in play`);
      expect(state.points).toEqual({ a: 2, b: 1 });
    }
  );

  it('goes back to a set that is level, without the points played since', () => {
    const state = at(`${FIRST_SET} | A A B`).correct({ 1: '5-5' }).state();
    expect(read(state)).toMatch(/^5-5, won 0-0, in play/);
    expect(state.points).toEqual({ a: 0, b: 0 });
  });

  it('knows a match tiebreak by the sets won before it', () => {
    const preset = 'tennis-match-tiebreak';
    const decided = matchAt('A*24 | B*24 | A*10', preset);
    expect(read(decided.state())).toBe('6-0 0-6 1-0, won 2-1, A won the match');
    expect(read(decided.correct({ 3: '0-1' }).state())).toBe(
      '6-0 0-6 0-1, won 1-2, B won the match'
    );
    // Its first set isn't listed, only counted.
    const joined = matchAt('', preset).correct({}, '1-0').play('B*24 | A*10');
    expect(read(joined.state())).toBe('0-6 1-0, won 2-1, A won the match');
    expect(read(joined.correct({ 2: '0-1' }).state())).toBe(
      '0-6 0-1, won 1-2, B won the match'
    );
    // A match of one set has none.
    const oneSet = matchAt('A*12 B*4', preset, { gamesToWin: 1 });
    expect(read(oneSet.correct({ 1: '3-2' }).state())).toMatch(
      /^3-2, won 0-0, in play/
    );
  });

  it('drops the points of a game that the set ends with', () => {
    const match = at('B*16 A*20 A A').correct({ 1: '6-4' });
    expect(read(match.state())).toMatch(/^6-4, won 1-0, between games/);
    expect(match.state().points).toEqual({ a: 0, b: 0 });
  });

  it('drops the points that won the match, once it is in play again', () => {
    const match = at('A*24 | A*24').correct({ 2: '5-0' });
    expect(read(match.state())).toMatch(/^6-0 5-0, won 1-0, in play/);
    expect(match.state().points).toEqual({ a: 0, b: 0 });
  });
});

describe('resetting a game', () => {
  it.each<[string, string, string, SportPresetId?]>([
    ['the first', 'A*3 B*5', '0-0, won 0-0, in play, A serves'],
    ['a later one', 'A*21 | A*3 B*5', '21-0 0-0, won 1-0, in play, A serves'],
    [
      'the one just finished, and its win',
      'A*3 B*21',
      '0-0, won 0-0, in play, A serves',
    ],
    [
      'the one that won the match',
      'B*21 | A*21 | B*21',
      '0-21 21-0 0-0, won 1-1, in play, A serves',
    ],
    [
      'one that has only lost serves',
      'A*11 | B',
      '11-0 0-0, won 1-0, in play, A serves',
      'pickleball-official',
    ],
  ])('starts over %s', (_, line, expected, preset) => {
    expect(read(matchAt(line, preset).reset().state())).toBe(expected);
  });

  it('clears only the points under tennis scoring', () => {
    const inPlay = matchAt('A*20 B*4 A A', 'tennis-official').reset().state();
    expect(read(inPlay)).toBe('5-1, won 0-0, in play, A serves');
    expect(inPlay.points).toEqual({ a: 0, b: 0 });
    const betweenSets = matchAt('A*24', 'tennis-official').reset().state();
    expect(read(betweenSets)).toBe('6-0, won 1-0, between games, A serves');
  });
});
