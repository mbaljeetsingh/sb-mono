import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import {
  type EventLog,
  type EventLogOptions,
  POINT_DEDUP_WINDOW_MS,
  createEventLog,
} from './event-log';
import { storageKeys } from './storage/keys';
import { createMemoryStore } from './storage/memory';
import { createSyncStatus } from './sync-status';
import { FakeSupabase, rlsError } from './testing/fake-supabase';
import {
  createTestConnectivity,
  sequentialIds,
  settle,
} from './testing/helpers';
import { createMemoryChannelHub } from './testing/memory-channel';
import type { MatchEvent } from './types';

const MATCH = 'm1';
const OWNER = 'u1';
const start = {
  type: 'match.start',
  serverSide: 'A',
  serverCourt: 'right',
} as const;

let fake: FakeSupabase;
let store: ReturnType<typeof createMemoryStore>;
let clock: number;
const logs: EventLog[] = [];

const makeLog = (overrides: Partial<EventLogOptions> = {}) => {
  const log = createEventLog({
    matchId: MATCH,
    supabase: fake.client,
    store,
    deviceId: 'dev-1',
    now: () => clock,
    newId: sequentialIds(),
    ...overrides,
  });
  logs.push(log);
  return log;
};

const started = async (overrides: Partial<EventLogOptions> = {}) => {
  const log = makeLog(overrides);
  log.start();
  await log.whenLoaded();
  await settle();
  return log;
};

const ev = (
  id: string,
  extra: Record<string, unknown> = { type: 'point', side: 'A' },
  ts = 1_000
): MatchEvent => ({ id, ts, ...extra }) as MatchEvent;

const ids = (log: EventLog) => log.getSnapshot().events.map((e) => e.id);

beforeEach(() => {
  fake = new FakeSupabase();
  // The signed-in owner writes the table directly; key-holders' writes go
  // through the functions (see "write tokens").
  fake.signIn(OWNER);
  fake.seedMatch({ id: MATCH, owner_id: OWNER });
  store = createMemoryStore();
  clock = 1_000_000;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  for (const log of logs.splice(0)) log.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('loading', () => {
  it('hydrates from the store, then reconciles before reporting loaded', async () => {
    await store.set(storageKeys.events(MATCH), [ev('e-a')]);
    fake.remoteInsertEvent({
      id: 'e-b',
      match_id: MATCH,
      ts: 2_000,
      type: 'point',
      payload: { side: 'B' },
    });
    fake.pause();
    const log = makeLog();
    log.start();
    await settle();
    // Local events paint immediately; loaded waits for Supabase.
    expect(ids(log)).toEqual(['e-a']);
    expect(log.getSnapshot().loaded).toBe(false);
    expect(log.getSnapshot().pendingCount).toBe(0);
    fake.resume();
    await log.whenLoaded();
    await settle();
    expect(ids(log)).toEqual(['e-a', 'e-b']);
    expect(fake.eventIds(MATCH)).toEqual(['e-a', 'e-b']);
    expect(log.getSnapshot()).toMatchObject({ loaded: true, pendingCount: 0 });
    expect(await store.get(storageKeys.events(MATCH))).toHaveLength(2);
  });

  it('becomes loaded offline, counting every local event as pending', async () => {
    await store.set(storageKeys.events(MATCH), [
      ev('e-a'),
      ev('e-b', { type: 'point', side: 'B' }),
    ]);
    fake.offline = true;
    const log = await started();
    expect(log.getSnapshot()).toMatchObject({ loaded: true, pendingCount: 2 });
  });

  it('reports loaded from the local log when the device is offline', async () => {
    await store.set(storageKeys.events(MATCH), [ev('e-a')]);
    fake.pause();
    const log = makeLog({ connectivity: createTestConnectivity(false) });
    log.start();
    await log.whenLoaded();
    expect(ids(log)).toEqual(['e-a']);
    expect(log.getSnapshot().loaded).toBe(true);
    fake.resume();
  });

  it('keeps events appended before hydration finished', async () => {
    await store.set(storageKeys.events(MATCH), [ev('e-000000')]);
    const log = makeLog();
    log.start();
    log.append(start);
    await log.whenLoaded();
    await settle();
    expect(ids(log)).toHaveLength(2);
  });

  it('keeps snapshot identity stable while nothing changes', async () => {
    const log = await started();
    const a = log.getSnapshot();
    await log.reconcile();
    expect(log.getSnapshot()).toBe(a);
  });
});

describe('append', () => {
  it('writes locally first, then confirms remotely', async () => {
    const syncStatus = createSyncStatus();
    const log = await started({ syncStatus });
    fake.pause();
    const e = log.append(start);
    expect(ids(log)).toEqual([e.id]);
    expect(log.getSnapshot().pendingCount).toBe(1);
    expect(syncStatus.getSnapshot().total).toBe(1);
    await settle();
    expect(await store.get(storageKeys.events(MATCH))).toEqual([e]);
    expect(await store.get(storageKeys.scored(MATCH))).toBe(clock);
    fake.resume();
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([e.id]);
    expect(log.getSnapshot().pendingCount).toBe(0);
    expect(syncStatus.getSnapshot()).toMatchObject({
      total: 0,
      hasPending: false,
    });
  });

  it('stores ts as ISO and the rest as payload', async () => {
    const log = await started();
    const e = log.append({ type: 'point', side: 'B' });
    await settle();
    expect(fake.tables.events.get(e.id)).toMatchObject({
      match_id: MATCH,
      device_id: 'dev-1',
      type: 'point',
      ts: new Date(clock).toISOString(),
      payload: { side: 'B' },
    });
  });

  it('drops a same-side point inside the dedup window, either clock direction', async () => {
    const log = await started();
    const first = log.append({ type: 'point', side: 'A' });
    clock += POINT_DEDUP_WINDOW_MS - 1;
    expect(log.append({ type: 'point', side: 'A' })).toBe(first);
    expect(log.append({ type: 'point', side: 'B' }).id).not.toBe(first.id);
    clock = first.ts + POINT_DEDUP_WINDOW_MS;
    expect(log.append({ type: 'point', side: 'A' }).id).not.toBe(first.id);
    expect(ids(log)).toHaveLength(3);
  });

  it('is not fooled by a point stamped by a clock running ahead', async () => {
    const log = await started();
    fake.remoteInsertEvent({
      id: 'e-0',
      match_id: MATCH,
      ts: clock + 60_000,
      type: 'point',
      payload: { side: 'A' },
    });
    await settle();
    expect(log.append({ type: 'point', side: 'A' }).id).not.toBe('e-0');
    expect(ids(log)).toHaveLength(2);
  });

  it('never dedups non-point events', async () => {
    const log = await started();
    log.append({ type: 'timeout.start', side: 'A', kind: 'medical' } as never);
    log.append({ type: 'timeout.start', side: 'A', kind: 'medical' } as never);
    expect(ids(log)).toHaveLength(2);
  });

  it('keeps id order for appends in the same millisecond (monotonic ULIDs)', async () => {
    const log = await started({ newId: undefined });
    const a = log.append({ type: 'point', side: 'A' });
    const b = log.append({ type: 'point', side: 'B' });
    expect(a.id < b.id).toBe(true);
    expect(ids(log)).toEqual([a.id, b.id]);
  });
});

describe('retries', () => {
  it('retries every 10 s while events are pending', async () => {
    vi.useFakeTimers();
    const log = await started();
    fake.fail({ kind: 'upsert' });
    log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1);
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(0);
    expect(fake.eventIds(MATCH)).toHaveLength(1);
  });

  it('reconciles when connectivity returns', async () => {
    const connectivity = createTestConnectivity(false);
    fake.offline = true;
    const log = await started({ connectivity });
    log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1);
    fake.offline = false;
    connectivity.set(true);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(0);
  });

  it('reconciles when the realtime channel rejoins', async () => {
    const log = await started();
    fake.realtime = false;
    fake.remoteInsertEvent({
      id: 'e-x',
      match_id: MATCH,
      ts: 5,
      type: 'point',
      payload: { side: 'A' },
    });
    await settle();
    expect(ids(log)).toEqual([]);
    fake.rejoinAll();
    await settle();
    expect(ids(log)).toEqual(['e-x']);
  });

  it('stops the queue at a retryable error, skips past a terminal one', async () => {
    await store.set(storageKeys.events(MATCH), [
      ev('e-1'),
      ev('e-2', { type: 'point', side: 'B' }),
      ev('e-3'),
    ]);
    fake.offline = true;
    const log = await started();
    fake.offline = false;
    fake.fail({ kind: 'upsert' }, rlsError); // e-1: rejected for good
    fake.fail({ kind: 'upsert' }); // e-2: network blip
    const upserts = fake.count({ kind: 'upsert' });
    await log.reconcile();
    // e-1 skipped, e-2 failed retryably → e-3 not attempted this pass.
    expect(fake.count({ kind: 'upsert' }) - upserts).toBe(2);
    expect(fake.eventIds(MATCH)).toEqual([]);
    await log.reconcile();
    // The injected failures are spent, so everything lands on the next pass.
    expect(fake.eventIds(MATCH)).toEqual(['e-1', 'e-2', 'e-3']);
    expect(log.getSnapshot().pendingCount).toBe(0);
  });

  it('does not let a missing match row (FK) block anything', async () => {
    fake.tables.matches.clear();
    const log = await started();
    log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1);
    expect(fake.count({ kind: 'upsert' })).toBe(1);
  });
});

describe('undo (replace)', () => {
  it('tombstones removed ids, deletes them remotely and never resurrects them', async () => {
    const log = await started();
    const a = log.append(start);
    clock += 1_000;
    const b = log.append({ type: 'point', side: 'A' });
    await settle();
    log.replace([a]);
    expect(ids(log)).toEqual([a.id]);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    expect(await store.get(storageKeys.tombstones(MATCH))).toEqual([b.id]);
    // A stale device pushes it back; reconcile deletes it again and ignores it.
    fake.realtime = false;
    fake.remoteInsertEvent({
      id: b.id,
      match_id: MATCH,
      ts: b.ts,
      type: 'point',
      payload: { side: 'A' },
    });
    await log.reconcile();
    await settle();
    expect(ids(log)).toEqual([a.id]);
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
  });

  it('ignores a realtime INSERT echo of an undone event', async () => {
    const log = await started();
    fake.pause();
    const a = log.append(start);
    log.replace([]);
    fake.resume(); // insert lands after the delete
    await settle();
    expect(ids(log)).toEqual([]);
    // The delete is retried until a fetch confirms it.
    await log.reconcile();
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([]);
    expect(fake.tables.events.has(a.id)).toBe(false);
  });

  it('retries a failed remote delete until a fetch confirms it', async () => {
    vi.useFakeTimers();
    const log = await started();
    const a = log.append(start);
    await settle();
    fake.fail({ kind: 'delete' });
    log.clear();
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    // A failed fetch must not count as "confirmed gone".
    fake.fail({ kind: 'select', table: 'events' });
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([]);
  });

  it('pushes events that replace() adds', async () => {
    const log = await started();
    log.replace([ev('e-new')]);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual(['e-new']);
  });

  it('survives a reload: tombstones persist across log instances', async () => {
    const first = await started();
    const a = first.append(start);
    await settle();
    fake.fail({ kind: 'delete' });
    first.clear();
    await settle();
    first.dispose();
    const second = await started();
    expect(ids(second)).toEqual([]);
    expect(fake.tables.events.has(a.id)).toBe(false);
  });
});

describe('realtime', () => {
  it("merges other devices' inserts in id order and counts them as confirmed", async () => {
    const log = await started();
    const mine = log.append(start);
    await settle();
    fake.remoteInsertEvent({
      id: 'e-000000-early',
      match_id: MATCH,
      ts: 1,
      type: 'point',
      payload: { side: 'B' },
    });
    await settle();
    expect(ids(log)).toEqual(['e-000000-early', mine.id]);
    expect(log.getSnapshot().pendingCount).toBe(0);
    // Realtime is not "scored here".
    const other = await started({ matchId: 'm2' });
    fake.seedMatch({ id: 'm2', owner_id: OWNER });
    fake.remoteInsertEvent({
      id: 'e-z',
      match_id: 'm2',
      ts: 1,
      type: 'point',
      payload: { side: 'B' },
    });
    await settle();
    expect(ids(other)).toEqual(['e-z']);
    expect(await store.get(storageKeys.scored('m2'))).toBeUndefined();
  });

  it("applies another device's undo and tombstones it", async () => {
    const viewer = await started();
    const scorer = await started({
      supabase: fake.connect().client,
      store: createMemoryStore(),
      deviceId: 'dev-2',
    });
    const a = scorer.append(start);
    await settle();
    expect(ids(viewer)).toEqual([a.id]);
    scorer.clear();
    await settle();
    expect(ids(viewer)).toEqual([]);
    expect(await store.get(storageKeys.tombstones(MATCH))).toEqual([a.id]);
  });

  it('only announces an undo once the delete has landed', async () => {
    const viewer = await started();
    const scorer = await started({
      supabase: fake.connect().client,
      store: createMemoryStore(),
      deviceId: 'dev-2',
    });
    const a = scorer.append(start);
    await settle();
    fake.fail({ kind: 'delete' });
    scorer.clear();
    await settle();
    expect(ids(viewer)).toEqual([a.id]); // still on the server, so still shown
    await scorer.reconcile(); // retried delete lands and is announced
    await settle();
    expect(ids(viewer)).toEqual([]);
  });

  it('ignores a forged delete announcement for an event that still exists', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1' });
    fake.uid = 'u1';
    const owner = await started();
    const kept = owner.append(start);
    await settle();
    // A spectator (read-only on an owned match) can still broadcast.
    const spectator = fake
      .connect()
      .client.channel(`match-events:${MATCH}`)
      .subscribe();
    await settle();
    await spectator.send({
      type: 'broadcast',
      event: 'events-deleted',
      payload: { ids: [kept.id] },
    });
    await settle();
    expect(ids(owner)).toEqual([kept.id]);
    expect(await store.get(storageKeys.tombstones(MATCH))).toBeUndefined();
    await owner.reconcile();
    expect(fake.eventIds(MATCH)).toEqual([kept.id]);
  });

  it('never drops an unpushed local event on an announcement', async () => {
    const log = await started();
    fake.fail({ kind: 'upsert' });
    const pending = log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1);
    const peer = fake
      .connect()
      .client.channel(`match-events:${MATCH}`)
      .subscribe();
    await settle();
    await peer.send({
      type: 'broadcast',
      event: 'events-deleted',
      payload: { ids: [pending.id] },
    });
    await settle();
    expect(ids(log)).toEqual([pending.id]);
  });

  it('re-deletes an undone event that comes back over realtime', async () => {
    const log = await started();
    const a = log.append(start);
    await settle();
    log.clear();
    await settle();
    fake.remoteInsertEvent({
      id: a.id,
      match_id: MATCH,
      ts: a.ts,
      type: 'match.start',
      payload: {},
    });
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([]);
    expect(ids(log)).toEqual([]);
  });

  it('a delete announced while a fetch is in flight wins over the stale fetch', async () => {
    const log = await started();
    const peer = fake.connect();
    const scorer = await started({
      supabase: peer.client,
      store: createMemoryStore(),
      deviceId: 'dev-2',
    });
    fake.realtime = false;
    scorer.append({ type: 'point', side: 'B' });
    await settle();
    fake.realtime = true;
    expect(ids(log)).toEqual([]); // missed the INSERT
    // Hold only the reconcile fetch; the announcement's verify fetch answers first.
    fake.holdResponses({ kind: 'select', table: 'events' }, { onlyNext: true });
    const pass = log.reconcile(); // its fetch reads r, answer delayed
    await settle();
    scorer.clear(); // the delete lands and is announced before that answer
    await settle();
    fake.releaseResponses();
    await settle();
    await pass;
    await settle();
    expect(ids(log)).toEqual([]);
    expect(fake.eventIds(MATCH)).toEqual([]);
  });
});

describe('undo missed by this device', () => {
  // Times this event was pushed (direct upserts), across every device.
  const upserts = (id: string) =>
    fake.operations.filter(
      (op) => op.kind === 'upsert' && (op.payload as { id?: string }).id === id
    ).length;

  const scorerAndViewer = async (
    viewerOptions: Partial<EventLogOptions> = {}
  ) => {
    const viewer = await started(viewerOptions);
    const scorer = await started({
      supabase: fake.connect().client,
      store: createMemoryStore(),
      deviceId: 'dev-2',
      newId: sequentialIds('s'),
    });
    const a = scorer.append(start);
    clock += 1_000;
    const b = scorer.append({ type: 'point', side: 'A' });
    await settle();
    expect(ids(viewer)).toEqual([a.id, b.id]);
    expect(upserts(b.id)).toBe(1);
    return { viewer, scorer, a, b };
  };

  it('drops it on reconnect instead of pushing it back', async () => {
    const { viewer, scorer, a, b } = await scorerAndViewer();
    fake.realtime = false; // the viewer's socket is down: no announcement
    scorer.replace([a]);
    await settle();
    expect(ids(viewer)).toEqual([a.id, b.id]);
    fake.realtime = true;
    fake.rejoinAll();
    await settle();
    expect(ids(viewer)).toEqual([a.id]);
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    expect(upserts(b.id)).toBe(1);
    expect(await store.get(storageKeys.tombstones(MATCH))).toEqual([b.id]);
    expect(viewer.getSnapshot().pendingCount).toBe(0);
  });

  it('drops it when the tab reopens after a reload', async () => {
    const { viewer, scorer, a, b } = await scorerAndViewer();
    expect(await store.get(storageKeys.confirmed(MATCH))).toEqual([a.id, b.id]);
    viewer.dispose();
    scorer.replace([a]);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    const reopened = await started();
    expect(ids(reopened)).toEqual([a.id]);
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    expect(upserts(b.id)).toBe(1);
    expect(await store.get(storageKeys.confirmed(MATCH))).toEqual([a.id]);
    expect(await store.get(storageKeys.tombstones(MATCH))).toEqual([b.id]);
  });

  it('after a reload, pushes events that were never confirmed', async () => {
    await store.set(storageKeys.events(MATCH), [
      ev('e-1'),
      ev('e-2', { type: 'point', side: 'B' }),
    ]);
    // e-1 reached the server before the reload and was deleted since; e-2 never left.
    await store.set(storageKeys.confirmed(MATCH), ['e-1']);
    const log = await started();
    expect(ids(log)).toEqual(['e-2']);
    expect(fake.eventIds(MATCH)).toEqual(['e-2']);
    expect(log.getSnapshot().pendingCount).toBe(0);
    expect(await store.get(storageKeys.confirmed(MATCH))).toEqual(['e-2']);
  });

  it('never drops an event whose push lands while an announcement is verified', async () => {
    const log = await started();
    fake.fail({ kind: 'upsert' });
    const pending = log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1);
    const peer = fake
      .connect()
      .client.channel(`match-events:${MATCH}`)
      .subscribe();
    await settle();
    // The verify query runs before the push lands but answers after it.
    fake.holdResponses({ kind: 'select', table: 'events' }, { onlyNext: true });
    await peer.send({
      type: 'broadcast',
      event: 'events-deleted',
      payload: { ids: [pending.id] },
    });
    await settle();
    await log.reconcile(); // the retried push lands
    expect(fake.eventIds(MATCH)).toEqual([pending.id]);
    fake.releaseResponses();
    await settle();
    expect(ids(log)).toEqual([pending.id]);
    expect(await store.get(storageKeys.tombstones(MATCH))).toBeUndefined();
    await log.reconcile();
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([pending.id]);
  });

  it('rechecks an undo it could not verify until a check gets through', async () => {
    vi.useFakeTimers();
    const { viewer, scorer, a, b } = await scorerAndViewer();
    fake.realtime = false; // the announcement never arrives
    scorer.replace([a]);
    await settle();
    // The fetch answers; the per-id check behind it fails.
    fake.holdResponses({ kind: 'select', table: 'events' }, { onlyNext: true });
    const pass = viewer.reconcile();
    await settle();
    fake.fail({ kind: 'select', table: 'events' });
    fake.releaseResponses();
    await pass;
    await settle();
    expect(ids(viewer)).toEqual([a.id, b.id]); // unknown, not deleted
    expect(viewer.getSnapshot().pendingCount).toBe(0);
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    expect(ids(viewer)).toEqual([a.id]);
    expect(upserts(b.id)).toBe(1);
  });

  it('catches a lost announcement within a minute while connected', async () => {
    vi.useFakeTimers();
    const { viewer, scorer, a } = await scorerAndViewer();
    fake.realtime = false;
    scorer.replace([a]);
    await settle();
    fake.realtime = true;
    await vi.advanceTimersByTimeAsync(50_000);
    expect(ids(viewer)).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    expect(ids(viewer)).toEqual([a.id]);
  });

  it('keeps everything while offline throughout, then catches up', async () => {
    const connectivity = createTestConnectivity(true);
    const viewerFake = fake.connect();
    const { viewer, scorer, a, b } = await scorerAndViewer({
      supabase: viewerFake.client,
      connectivity,
    });
    viewerFake.offline = true;
    connectivity.set(false);
    fake.realtime = false; // the announcement can't reach it either
    scorer.replace([a]);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    await viewer.reconcile();
    await settle();
    expect(ids(viewer)).toEqual([a.id, b.id]); // unknown, not deleted
    viewerFake.offline = false;
    fake.realtime = true;
    connectivity.set(true);
    await settle();
    expect(ids(viewer)).toEqual([a.id]);
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    expect(upserts(b.id)).toBe(1);
  });
});

describe('cross-tab', () => {
  it('mirrors appends and undos to sibling tabs', async () => {
    const hub = createMemoryChannelHub();
    fake.realtime = false; // prove it's the channel, not realtime
    const tabA = await started({ channelFactory: hub });
    const tabB = await started({
      channelFactory: hub,
      newId: sequentialIds('f'),
    });
    const a = tabA.append(start);
    await settle();
    expect(ids(tabB)).toEqual([a.id]);
    tabA.replace([]);
    await settle();
    expect(ids(tabB)).toEqual([]);
    // B tombstoned it too: a stale fetch can't bring it back.
    fake.remoteInsertEvent({
      id: a.id,
      match_id: MATCH,
      ts: a.ts,
      type: 'match.start',
      payload: {},
    });
    await tabB.reconcile();
    expect(ids(tabB)).toEqual([]);
  });
});

describe('write token', () => {
  it('routes writes through the token RPCs', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner' }, { scorer: 'tok' });
    const log = await started({ writeToken: 'tok' });
    const a = log.append(start);
    await settle();
    expect(fake.count({ kind: 'rpc', rpc: 'append_event_with_token' })).toBe(1);
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    log.clear();
    await settle();
    expect(fake.count({ kind: 'rpc', rpc: 'delete_events_with_token' })).toBe(
      1
    );
    expect(fake.eventIds(MATCH)).toEqual([]);
  });

  it('writes through the functions with an empty token, and says once when one is refused', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner', club_id: 'c1' });
    fake.clubAdmins.set('c1', new Set([OWNER]));
    const onRefused = vi.fn();
    const log = await started({ writeToken: '', onRefused });
    log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(0);
    expect(
      fake.operations.some((op) => op.rpc === 'append_event_with_token')
    ).toBe(true);
    expect(onRefused).not.toHaveBeenCalled();
    fake.clubAdmins.set('c1', new Set());
    log.append({ type: 'point', side: 'A' } as never);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1);
    expect(onRefused).toHaveBeenCalledTimes(1);
    // Retries refused again don't report it again.
    await log.reconcile();
    await settle();
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it('drops refused points only when asked, and keeps the confirmed ones', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner', club_id: 'c1' });
    fake.clubAdmins.set('c1', new Set([OWNER]));
    const log = await started({ writeToken: '' });
    log.append(start);
    await settle();
    fake.clubAdmins.set('c1', new Set());
    log.append({ type: 'point', side: 'A' } as never);
    await settle();
    expect(log.getSnapshot().events).toHaveLength(2);
    log.dropRefused();
    expect(log.getSnapshot().events).toHaveLength(1);
    expect(log.getSnapshot().pendingCount).toBe(0);
    expect(log.getSnapshot().events[0]?.type).toBe('match.start');
  });

  it('never drops a point that failed for another reason', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner', club_id: 'c1' });
    fake.clubAdmins.set('c1', new Set([OWNER]));
    const onRefused = vi.fn();
    const log = await started({ writeToken: '', onRefused });
    fake.offline = true;
    log.append(start);
    await settle();
    log.dropRefused();
    expect(onRefused).not.toHaveBeenCalled();
    expect(log.getSnapshot().events).toHaveLength(1);
    expect(log.getSnapshot().pendingCount).toBe(1);
  });

  it('re-pushes events rejected on the direct path once a token arrives', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner' }, { scorer: 'tok' });
    const log = await started();
    log.append(start);
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(1); // RLS rejected the direct upsert
    log.setWriteToken('tok');
    await settle();
    expect(log.getSnapshot().pendingCount).toBe(0);
  });
});

describe('dispose', () => {
  it('stops all I/O and clears its pending contribution', async () => {
    vi.useFakeTimers();
    const syncStatus = createSyncStatus();
    const log = await started({ syncStatus });
    fake.offline = true;
    log.append(start);
    await settle();
    expect(syncStatus.getSnapshot().total).toBe(1);
    log.dispose();
    expect(syncStatus.getSnapshot().total).toBe(0);
    expect(fake.channels.size).toBe(0);
    fake.offline = false;
    const before = fake.operations.length;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(fake.operations.length).toBe(before);
  });

  it('abandons an in-flight load', async () => {
    fake.pause();
    const log = makeLog();
    log.start();
    await settle();
    log.dispose();
    fake.resume();
    await settle();
    expect(log.getSnapshot().loaded).toBe(false);
  });
});
