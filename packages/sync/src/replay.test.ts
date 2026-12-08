import { getPreset } from '@sb/engine';
import { describe, expect, it, vi } from 'vite-plus/test';
import { matchConfig } from './match-row/derive';
import { eventsAt, loadReplayEvents, replayStateAt } from './replay';
import { storageKeys } from './storage/keys';
import { createMemoryStore } from './storage/memory';
import { FakeSupabase } from './testing/fake-supabase';
import type { KeyValueStore, MatchEvent } from './types';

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

  it('loads remote events minus local tombstones, in id order', async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1' });
    // Same ts: id must break the tie.
    fake.remoteInsertEvent({
      id: 'e-b',
      match_id: 'm1',
      ts: 100,
      type: 'point',
      payload: { side: 'B' },
    });
    fake.remoteInsertEvent({
      id: 'e-a',
      match_id: 'm1',
      ts: 100,
      type: 'point',
      payload: { side: 'A' },
    });
    fake.remoteInsertEvent({
      id: 'e-c',
      match_id: 'm1',
      ts: 200,
      type: 'point',
      payload: { side: 'A' },
    });
    const store = createMemoryStore({
      [storageKeys.tombstones('m1')]: ['e-c'],
    });
    const events = await loadReplayEvents(fake.client, store, 'm1');
    expect(events.map((e) => e.id)).toEqual(['e-a', 'e-b']);
    expect(events[0]).toEqual({ id: 'e-a', ts: 100, type: 'point', side: 'A' });
  });

  it('degrades to no filtering when local storage is unreadable', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1' });
    fake.remoteInsertEvent({
      id: 'e-a',
      match_id: 'm1',
      ts: 1,
      type: 'point',
      payload: { side: 'A' },
    });
    const broken: KeyValueStore = {
      ...createMemoryStore(),
      get: () => Promise.reject(new Error('blocked')),
    };
    expect(await loadReplayEvents(fake.client, broken, 'm1')).toHaveLength(1);
    vi.restoreAllMocks();
  });
});
