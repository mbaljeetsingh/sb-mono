import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createSyncClient } from './client';
import { resolveWriteAccess } from './match-row/access';
import { storageKeys } from './storage/keys';
import { createMemoryStore } from './storage/memory';
import { FakeSupabase } from './testing/fake-supabase';
import { createTestConnectivity, settle } from './testing/helpers';

const ROW = {
  id: 'm1',
  sport_family: 'racquet',
  sport_preset: 'badminton-21',
  team_name_a: 'Raj',
  team_name_b: 'Simran',
} as const;

const START = {
  type: 'match.start',
  serverSide: 'A',
  serverCourt: 'right',
  isDoubles: false,
} as never;
const POINT = { type: 'point', side: 'A' } as never;

const setup = (isOnline = false) => {
  const fake = new FakeSupabase();
  fake.offline = !isOnline;
  const connectivity = createTestConnectivity(isOnline);
  const store = createMemoryStore();
  const client = createSyncClient({
    supabase: fake.client,
    store,
    deviceId: 'd',
    connectivity,
    lingerMs: 0,
  });
  const goOnline = async () => {
    fake.offline = false;
    connectivity.set(true);
    await settle(20);
  };
  return { fake, connectivity, store, client, goOnline };
};

afterEach(() => {
  vi.useRealTimers();
});

describe('starting a match offline', () => {
  it('queues the row and opens the court as its owner', async () => {
    const { client, store } = setup();
    expect(await client.createMatch(ROW, { canQueue: true })).toBe('queued');
    expect(await store.get(storageKeys.pendingCreate('m1'))).toEqual(ROW);
    expect(await client.listScoredMatchIds()).toEqual(['m1']);

    const row = client.matchRows.acquire('m1');
    await settle();
    const snapshot = row.instance.getSnapshot();
    expect(snapshot.status).toBe('ready');
    expect(snapshot.meta.teamNames).toEqual({ a: 'Raj', b: 'Simran' });
    expect(resolveWriteAccess(snapshot)).toMatchObject({
      isOwner: true,
      canScore: true,
    });
    client.dispose();
  });

  it('sends the row before its points once back online', async () => {
    const { client, fake, store, goOnline } = setup();
    await client.createMatch(ROW, { canQueue: true });
    const row = client.matchRows.acquire('m1');
    const log = client.eventLogs.acquire('m1');
    // As the app does: the log writes with the key the row store holds.
    row.instance.subscribe(() =>
      log.instance.setWriteToken(
        resolveWriteAccess(row.instance.getSnapshot()).writeToken
      )
    );
    await settle();
    log.instance.append(START);
    log.instance.append(POINT);
    await settle();
    expect(log.instance.getSnapshot().events).toHaveLength(2);

    await goOnline();
    expect(fake.tables.matches.has('m1')).toBe(true);
    expect(fake.eventIds('m1')).toHaveLength(2);
    expect(log.instance.getSnapshot().pendingCount).toBe(0);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    expect(await store.get(storageKeys.ownerKey('m1'))).toBe('owner-m1');
    // The server's row and the owner key it gave: still this device's.
    const snapshot = row.instance.getSnapshot();
    expect(snapshot.row?.created_at).toBe(
      fake.tables.matches.get('m1')?.created_at
    );
    expect(resolveWriteAccess(snapshot)).toMatchObject({
      isOwner: true,
      writeToken: 'owner-m1',
    });
    client.dispose();
  });

  it('pushes no point while the server lacks the row', async () => {
    const { client, fake, connectivity } = setup();
    await client.createMatch(ROW, { canQueue: true });
    const log = client.eventLogs.acquire('m1');
    await settle();
    log.instance.append(START);
    // Online, but create_match keeps failing: the points wait with the row.
    fake.offline = false;
    fake.fail({ kind: 'rpc', rpc: 'create_match' }, undefined, 100);
    connectivity.set(true);
    await settle(20);
    await log.instance.reconcile();
    expect(fake.count({ kind: 'rpc', rpc: 'create_match' })).toBeGreaterThan(1);
    expect(fake.count({ kind: 'upsert', table: 'events' })).toBe(0);
    expect(fake.count({ kind: 'rpc', rpc: 'append_event_with_token' })).toBe(0);
    expect(log.instance.getSnapshot().events).toHaveLength(1);
    client.dispose();
  });

  it('sends the rows queued before a reload when asked', async () => {
    const { client, store, fake } = setup();
    await client.createMatch(ROW, { canQueue: true });
    client.dispose();
    fake.offline = false;
    const reopened = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
      connectivity: createTestConnectivity(true),
    });
    await reopened.flushQueuedMatches();
    expect(fake.tables.matches.has('m1')).toBe(true);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    reopened.dispose();
  });

  it('queues when the server is slow, and sends the row only once', async () => {
    vi.useFakeTimers();
    const { client, fake, store } = setup(true);
    fake.pause();
    const outcome = client.createMatch(ROW, { canQueue: true });
    await vi.advanceTimersByTimeAsync(6_000);
    expect(await outcome).toBe('queued');
    // Another try while the first is out waits for its answer.
    const flushed = client.flushQueuedMatches();
    fake.resume();
    await flushed;
    await settle();
    expect(fake.count({ kind: 'rpc', rpc: 'create_match' })).toBe(1);
    expect(await store.get(storageKeys.ownerKey('m1'))).toBe('owner-m1');
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    client.dispose();
  });

  it('still refuses a match the server turns down', async () => {
    const { client, fake, store } = setup(true);
    fake.fail(
      { kind: 'rpc', rpc: 'create_match' },
      { message: 'not a club admin', code: '42501' }
    );
    await expect(client.createMatch(ROW, { canQueue: true })).rejects.toThrow();
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    expect(await client.listScoredMatchIds()).toEqual([]);
    client.dispose();
  });

  it('queues nothing for a caller that needs the row now', async () => {
    const { client, store } = setup();
    await expect(client.createMatch(ROW)).rejects.toThrow();
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    client.dispose();
  });

  it('deletes a match never sent on this device alone', async () => {
    const { client, fake, store } = setup();
    await client.createMatch(ROW, { canQueue: true });
    fake.offline = false;
    await client.deleteMatch('m1');
    expect(fake.count({ kind: 'rpc', rpc: 'delete_match' })).toBe(0);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    expect(await client.listScoredMatchIds()).toEqual([]);
    client.dispose();
  });
});
