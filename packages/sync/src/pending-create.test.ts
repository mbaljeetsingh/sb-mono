import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createSyncClient } from './client';
import type { QueuedMatchProblem } from './pending-create';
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
  const stuck: [string, QueuedMatchProblem][] = [];
  const client = createSyncClient({
    supabase: fake.client,
    store,
    deviceId: 'd',
    connectivity,
    lingerMs: 0,
    onMatchStuck: (matchId, problem) => stuck.push([matchId, problem]),
  });
  const goOnline = async () => {
    fake.offline = false;
    connectivity.set(true);
    await settle(20);
  };
  return { fake, connectivity, store, client, goOnline, stuck };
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
    // The key this device made is the match's owner key on the server.
    const key = fake.keys.get('m1')?.owner;
    expect(key).toHaveLength(24);
    expect(await store.get(storageKeys.ownerKey('m1'))).toBe(key);
    // The server's row: still this device's.
    const snapshot = row.instance.getSnapshot();
    expect(snapshot.row?.created_at).toBe(
      fake.tables.matches.get('m1')?.created_at
    );
    expect(resolveWriteAccess(snapshot)).toMatchObject({
      isOwner: true,
      writeToken: key,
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
    expect(await store.get(storageKeys.ownerKey('m1'))).toBe(
      fake.keys.get('m1')?.owner
    );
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
    // Not the row, and not the key made for it.
    expect(await store.keys()).toEqual([]);
    client.dispose();
  });

  it('takes back a match reported as not saved whose call landed', async () => {
    const { client, fake, store } = setup(true);
    fake.loseAnswers('create_match');
    await expect(client.createMatch(ROW)).rejects.toThrow();
    await settle();
    expect(fake.count({ kind: 'rpc', rpc: 'delete_match' })).toBe(1);
    expect(fake.tables.matches.has('m1')).toBe(false);
    expect(await store.keys()).toEqual([]);
    client.dispose();
  });

  it('sends an edit made before the row went up with the row', async () => {
    const { client, fake, store, goOnline } = setup();
    await client.createMatch(ROW, { canQueue: true });
    const row = client.matchRows.acquire('m1');
    await settle();
    await row.instance.updateMeta({ teamNames: { a: 'Ravi', b: 'Simran' } });
    await row.instance.updateFormat({ gamesToWin: 2 });
    expect(row.instance.getSnapshot().meta.teamNames.a).toBe('Ravi');
    const edited = { team_name_a: 'Ravi', config: { gamesToWin: 2 } };
    expect(await store.get(storageKeys.pendingCreate('m1'))).toMatchObject(
      edited
    );
    // A reload offline shows the edit too.
    expect(await store.get(storageKeys.matchRow('m1'))).toMatchObject(edited);
    expect(fake.count({ kind: 'rpc', rpc: 'update_match' })).toBe(0);

    await goOnline();
    expect(fake.tables.matches.get('m1')).toMatchObject(edited);
    expect(fake.count({ kind: 'rpc', rpc: 'update_match' })).toBe(0);
    const snapshot = row.instance.getSnapshot();
    expect(snapshot.meta.teamNames.a).toBe('Ravi');
    expect(snapshot.format.gamesToWin).toBe(2);
    row.release();
    client.dispose();
  });

  it('sends an edit made while the row was on its way after it', async () => {
    vi.useFakeTimers();
    const { client, fake, store } = setup(true);
    fake.pause();
    const outcome = client.createMatch(ROW, { canQueue: true });
    await vi.advanceTimersByTimeAsync(6_000);
    expect(await outcome).toBe('queued');
    const row = client.matchRows.acquire('m1');
    await settle();
    const edit = row.instance.updateMeta({
      teamNames: { a: 'Ravi', b: 'Simran' },
    });
    await settle();
    // Shown at once; the call that is out carries the old name.
    expect(row.instance.getSnapshot().meta.teamNames.a).toBe('Ravi');

    fake.resume();
    await edit;
    await settle(20);
    expect(fake.count({ kind: 'rpc', rpc: 'update_match' })).toBe(1);
    expect(fake.tables.matches.get('m1')).toMatchObject({
      team_name_a: 'Ravi',
    });
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    expect(row.instance.getSnapshot().meta.teamNames.a).toBe('Ravi');
    row.release();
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

  it("stays the owner when the server's answer was lost", async () => {
    const { client, fake, store } = setup(true);
    fake.loseAnswers('create_match');
    expect(await client.createMatch(ROW, { canQueue: true })).toBe('queued');
    // The server has the row; this device never heard.
    expect(fake.tables.matches.has('m1')).toBe(true);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toEqual(ROW);

    await client.flushQueuedMatches();
    expect(fake.count({ kind: 'rpc', rpc: 'create_match' })).toBe(2);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    const key = fake.keys.get('m1')?.owner;
    expect(await store.get(storageKeys.ownerKey('m1'))).toBe(key);
    const row = client.matchRows.acquire('m1');
    await settle(20);
    expect(resolveWriteAccess(row.instance.getSnapshot())).toMatchObject({
      isOwner: true,
      canScore: true,
      writeToken: key,
    });
    client.dispose();
  });

  it('keeps a queued match through a fault on the server', async () => {
    const { client, fake, store, goOnline, stuck } = setup();
    await client.createMatch(ROW, { canQueue: true });
    fake.fail(
      { kind: 'rpc', rpc: 'create_match' },
      { message: 'canceling statement due to statement timeout', code: '57014' }
    );
    await goOnline();
    expect(fake.tables.matches.has('m1')).toBe(false);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toEqual(ROW);
    expect(stuck).toEqual([]);

    await client.flushQueuedMatches();
    expect(fake.tables.matches.has('m1')).toBe(true);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    client.dispose();
  });

  it('keeps a match the server refuses, with its points, and says so once', async () => {
    const { client, fake, store, goOnline, stuck } = setup();
    await client.createMatch(ROW, { canQueue: true });
    const log = client.eventLogs.acquire('m1');
    await settle();
    log.instance.append(START);
    fake.fail(
      { kind: 'rpc', rpc: 'create_match' },
      { message: 'not a club admin', code: '42501' }
    );
    await goOnline();
    await log.instance.reconcile();
    await client.flushQueuedMatches();
    expect(stuck).toEqual([['m1', 'refused']]);
    // Asked once: the same row would get the same answer.
    expect(fake.count({ kind: 'rpc', rpc: 'create_match' })).toBe(1);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toEqual(ROW);
    expect(log.instance.getSnapshot()).toMatchObject({ pendingCount: 1 });
    expect(fake.count({ kind: 'upsert', table: 'events' })).toBe(0);

    // The account on the device changes: sent again, with its point.
    fake.signIn('u1');
    await settle(20);
    expect(fake.tables.matches.get('m1')?.owner_id).toBe('u1');
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    expect(fake.eventIds('m1')).toHaveLength(1);
    expect(log.instance.getSnapshot().pendingCount).toBe(0);
    client.dispose();
  });

  it('holds a match for the account that started it', async () => {
    const { client, fake, store, goOnline, stuck } = setup();
    fake.uid = 'u1';
    await client.createMatch({ ...ROW, owner_id: 'u1' }, { canQueue: true });
    // Signed out elsewhere before the connection came back.
    fake.uid = null;
    await goOnline();
    await client.flushQueuedMatches();
    expect(fake.count({ kind: 'rpc', rpc: 'create_match' })).toBe(0);
    expect(stuck).toEqual([['m1', 'signed-out']]);
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeDefined();

    fake.signIn('u1');
    await settle(20);
    expect(fake.tables.matches.get('m1')?.owner_id).toBe('u1');
    expect(await store.get(storageKeys.pendingCreate('m1'))).toBeUndefined();
    client.dispose();
  });

  it('sends the points of a match whose court is closed, and its end', async () => {
    const { client, fake, store } = setup();
    await client.createMatch(
      { ...ROW, config: { gamesToWin: 1 } },
      { canQueue: true }
    );
    // Played to 21 offline, then the app was closed.
    const played = [
      { ...(START as object), id: 'e-000', ts: 1_000 },
      ...Array.from({ length: 21 }, (_, i) => ({
        ...(POINT as object),
        id: `e-${String(i + 1).padStart(3, '0')}`,
        ts: 2_000 + i * 1_000,
      })),
    ];
    await store.set(storageKeys.events('m1'), played);
    client.dispose();

    // Opened again online, on another page: no court, no event log.
    fake.offline = false;
    const reopened = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
      connectivity: createTestConnectivity(true),
      lingerMs: 0,
    });
    await reopened.flushQueuedMatches();
    await settle(40);
    expect(fake.eventIds('m1')).toHaveLength(22);
    expect(fake.tables.matches.get('m1')?.ended_at).toEqual(expect.any(String));
    // Nothing is left open for it.
    expect(reopened.eventLogs.size()).toBe(0);
    expect(reopened.matchRows.size()).toBe(0);
    reopened.dispose();
  });

  it('takes a deleted match off the server when its create lands late', async () => {
    vi.useFakeTimers();
    const { client, fake, store } = setup(true);
    fake.pause();
    const outcome = client.createMatch(ROW, { canQueue: true });
    await vi.advanceTimersByTimeAsync(6_000);
    expect(await outcome).toBe('queued');
    await client.deleteMatch('m1');
    expect(await client.listScoredMatchIds()).toEqual([]);

    fake.resume();
    await settle(20);
    expect(fake.count({ kind: 'rpc', rpc: 'delete_match' })).toBe(1);
    expect(fake.tables.matches.has('m1')).toBe(false);
    expect(await store.keys()).toEqual([]);
    client.dispose();
  });

  it('hears when another tab of the app sent the row', async () => {
    const { client, fake, store, connectivity } = setup();
    await client.createMatch(ROW, { canQueue: true });
    const row = client.matchRows.acquire('m1');
    const log = client.eventLogs.acquire('m1');
    row.instance.subscribe(() =>
      log.instance.setWriteToken(
        resolveWriteAccess(row.instance.getSnapshot()).writeToken
      )
    );
    await settle();
    log.instance.append(START);
    await settle();

    // Another tab: the same device store, its own client.
    fake.offline = false;
    const other = createSyncClient({
      supabase: fake.connect().client,
      store,
      deviceId: 'd',
      connectivity: createTestConnectivity(true),
      lingerMs: 0,
    });
    await other.flushQueuedMatches();
    await settle(20);
    expect(fake.tables.matches.has('m1')).toBe(true);

    connectivity.set(true);
    await settle(20);
    expect(fake.count({ kind: 'rpc', rpc: 'create_match' })).toBe(1);
    expect(fake.eventIds('m1')).toHaveLength(1);
    expect(log.instance.getSnapshot().pendingCount).toBe(0);
    const snapshot = row.instance.getSnapshot();
    expect(snapshot.row?.created_at).toBe(
      fake.tables.matches.get('m1')?.created_at
    );
    expect(resolveWriteAccess(snapshot)).toMatchObject({
      isOwner: true,
      writeToken: fake.keys.get('m1')?.owner,
    });
    other.dispose();
    client.dispose();
  });

  it('lists the matches waiting here, latest first', async () => {
    const { client, store } = setup();
    await client.createMatch(ROW, { canQueue: true });
    await client.createMatch({ ...ROW, id: 'm2' }, { canQueue: true });
    await store.set(storageKeys.scored('m1'), 1_000);
    await store.set(storageKeys.scored('m2'), 2_000);
    const queued = await client.listQueuedMatches();
    expect(queued.map((row) => [row.id, row.updated_at])).toEqual([
      ['m2', new Date(2_000).toISOString()],
      ['m1', new Date(1_000).toISOString()],
    ]);
    expect(queued[0]).toMatchObject({ team_name_a: 'Raj', ended_at: null });
    client.dispose();
  });
});
