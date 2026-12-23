import { getPreset } from '@sb/engine';
import { describe, expect, it } from 'vite-plus/test';
import { matchConfig } from './match-row/derive';
import { eventsAt, replayStateAt } from './replay';
import type { MatchEvent } from './types';

const log: MatchEvent[] = [
  {
    id: 'e1',
    ts: 100,
    type: 'match.start',
    serverSide: 'A',
    serverCourt: 'right',
  },
  { id: 'e2', ts: 200, type: 'point', side: 'A' },
  { id: 'e3', ts: 300, type: 'point', side: 'B' },
];

describe('replay', () => {
  it('keeps the match.start anchor even before it', () => {
    expect(eventsAt(log, 0).map((e) => e.id)).toEqual(['e1']);
    expect(eventsAt(log, 250).map((e) => e.id)).toEqual(['e1', 'e2']);
  });

  it('reduces the state at a moment with the match config', () => {
    const config = matchConfig(
      { preset: 'badminton-21', gamesToWin: 2 },
      false
    );
    const at = replayStateAt(log, 'badminton-21', config, 250);
    expect(at).toEqual(
      getPreset('badminton-21').reducer(log.slice(0, 2), config)
    );
    expect(replayStateAt(log, 'badminton-21', config, 1_000)).toEqual(
      getPreset('badminton-21').reducer(log, config)
    );
  });
});
