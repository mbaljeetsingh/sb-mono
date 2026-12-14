import { describe, expect, it, vi } from 'vite-plus/test';
import { createSyncClient } from './client';
import { SYNC_RETRY_INTERVAL_MS } from './event-log';
import { storageKeys } from './storage/keys';
import { createMemoryStore } from './storage/memory';
import { FakeSupabase, networkError } from './testing/fake-supabase';
import { createTestConnectivity, settle } from './testing/helpers';

describe('sync client', () => {
  it('shares one log and one row (one realtime channel each) per match', async () => {
    vi.useFakeTimers();
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1' });
    const client = createSyncClient({
      supabase: fake.client,
      store: createMemoryStore(),
      deviceId: 'd',
      lingerMs: 50,
    });
    const control = client.eventLogs.acquire('m1');
    const overlay = client.eventLogs.acquire('m1');
    const rowA = client.matchRows.acquire('m1');
    const rowB = client.matchRows.acquire('m1');
    await settle();
    expect(control.instance).toBe(overlay.instance);
    expect(rowA.instance).toBe(rowB.instance);
    expect(fake.channels.size).toBe(2);
    for (const h of [control, overlay, rowA, rowB]) h.release();
    await vi.advanceTimersByTimeAsync(50);
    expect(fake.channels.size).toBe(0);
    vi.useRealTimers();
  });

  it('sends an edit saved without a connection, its court closed since', async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1' });
    const store = createMemoryStore();
    await store.set(storageKeys.ownerKey('m1'), 'owner-m1');
    const connectivity = createTestConnectivity(true);
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
      connectivity,
      lingerMs: 0,
    });
    const court = client.matchRows.acquire('m1');
    await court.instance.whenLoaded();
    await settle();
    fake.offline = true;
    connectivity.set(false);
    await court.instance.updateMeta({ round: 'Final' });
    court.release();
    await settle();
    expect(client.matchRows.size()).toBe(0);

    fake.offline = false;
    connectivity.set(true);
    await settle(40);
    expect(fake.tables.matches.get('m1')?.round).toBe('Final');
    expect(await store.get(storageKeys.pendingUpdate('m1'))).toBeUndefined();
    // Nothing is left open for it.
    expect(client.matchRows.size()).toBe(0);
    expect(client.eventLogs.size()).toBe(0);
    client.dispose();
  });

  it('drops an edit saved for a match deleted since, and stops trying', async () => {
    vi.useFakeTimers();
    const fake = new FakeSupabase();
    const store = createMemoryStore();
    await store.set(storageKeys.pendingUpdate('gone'), { round: 'Final' });
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
      connectivity: createTestConnectivity(true),
      lingerMs: 0,
    });
    await client.flushQueuedMatches();
    await settle(40);
    expect(await store.get(storageKeys.pendingUpdate('gone'))).toBeUndefined();
    const reads = () =>
      fake.operations.filter(
        (op) => op.kind === 'select' && op.table === 'matches'
      ).length;
    const before = reads();
    await vi.advanceTimersByTimeAsync(SYNC_RETRY_INTERVAL_MS * 3);
    expect(reads()).toBe(before);
    client.dispose();
    vi.useRealTimers();
  });

  describe('a result typed in after the game', () => {
    const AT = '2026-12-12T18:00:00.000Z';
    const ROW = {
      id: 'm1',
      sport_family: 'racquet',
      sport_preset: 'badminton-21',
      config: { gamesToWin: 1 },
    } as const;
    const LOG = [
      { id: 'e-1', ts: 1_000, type: 'match.start', serverSide: 'A' },
      {
        id: 'e-2',
        ts: 1_001,
        type: 'score.correct',
        games: [{ a: 21, b: 15 }],
        gamesWon: { a: 1, b: 0 },
        reason: 'typed',
      },
    ] as never;
    const device = (isOnline: boolean) => {
      const fake = new FakeSupabase();
      fake.offline = !isOnline;
      const store = createMemoryStore();
      const connectivity = createTestConnectivity(isOnline);
      const client = createSyncClient({
        supabase: fake.client,
        store,
        deviceId: 'd',
        connectivity,
        lingerMs: 0,
      });
      return { fake, store, connectivity, client };
    };

    it('is all on the server once saved with a connection', async () => {
      const { fake, client } = device(true);
      expect(await client.addFinishedMatch(ROW, LOG, AT)).toBe('created');
      expect(fake.eventIds('m1')).toHaveLength(2);
      expect(fake.tables.matches.get('m1')).toMatchObject({
        started_at: AT,
        ended_at: AT,
      });
      client.dispose();
    });

    it('is sent again after a pause when the server gives no answer', async () => {
      vi.useFakeTimers();
      // The device believes it is online; the server can't be reached.
      const { fake, client } = device(true);
      fake.offline = true;
      expect(await client.addFinishedMatch(ROW, LOG, AT)).toBe('queued');
      fake.offline = false;
      await vi.advanceTimersByTimeAsync(SYNC_RETRY_INTERVAL_MS);
      await settle(40);
      expect(fake.eventIds('m1')).toHaveLength(2);
      expect(fake.tables.matches.get('m1')).toMatchObject({ ended_at: AT });
      client.dispose();
      vi.useRealTimers();
    });

    it('says it waits on the device when its points get no answer', async () => {
      const { fake, client } = device(true);
      fake.fail({ kind: 'upsert', table: 'events' }, networkError, 100);
      fake.fail({ rpc: 'append_event_with_token' }, networkError, 100);
      expect(await client.addFinishedMatch(ROW, LOG, AT)).toBe('queued');
      expect(fake.tables.matches.has('m1')).toBe(true);
      client.dispose();
    });

    it('waits on the device without one, and goes up whole later', async () => {
      const { fake, store, connectivity, client } = device(false);
      expect(await client.addFinishedMatch(ROW, LOG, AT)).toBe('queued');
      // Listed as played then, not as still on court.
      expect(await client.listQueuedMatches()).toMatchObject([
        { id: 'm1', ended_at: AT },
      ]);
      expect(await client.readLocalEvents('m1')).toHaveLength(2);

      fake.offline = false;
      connectivity.set(true);
      await settle(40);
      expect(fake.eventIds('m1')).toHaveLength(2);
      expect(fake.tables.matches.get('m1')).toMatchObject({
        started_at: AT,
        ended_at: AT,
      });
      expect(await store.get(storageKeys.pendingUpdate('m1'))).toBeUndefined();
      expect(await client.listQueuedMatches()).toEqual([]);
      client.dispose();
    });
  });

  it("drops a co-scorer's refused points once the owner resets the link", async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1', owner_id: 'owner' }, { scorer: 'tok' });
    const client = createSyncClient({
      supabase: fake.client,
      store: createMemoryStore(),
      deviceId: 'd',
    });
    const row = client.matchRows.acquire('m1');
    const log = client.eventLogs.acquire('m1');
    row.instance.presentKey('tok');
    await settle();
    log.instance.setWriteToken('tok');
    log.instance.append({
      type: 'match.start',
      serverSide: 'A',
      serverCourt: 'right',
      isDoubles: false,
    } as never);
    await settle();
    expect(log.instance.getSnapshot().pendingCount).toBe(0);
    // The owner resets the link: this device's key is dead.
    fake.keys.set('m1', { ...fake.keys.get('m1')!, scorer: 'new' });
    log.instance.append({ type: 'point', side: 'A' } as never);
    await settle();
    expect(log.instance.getSnapshot().events).toHaveLength(1);
    expect(log.instance.getSnapshot().pendingCount).toBe(0);
  });

  describe('a club admin whose role is removed mid-match', () => {
    const point = { type: 'point', side: 'A' } as never;
    const scoring = async (fake: FakeSupabase) => {
      fake.seedMatch({ id: 'm1', owner_id: 'owner', club_id: 'c1' });
      fake.clubAdmins.set('c1', new Set(['admin']));
      fake.uid = 'admin';
      const client = createSyncClient({
        supabase: fake.client,
        store: createMemoryStore(),
        deviceId: 'd',
      });
      const row = client.matchRows.acquire('m1');
      const log = client.eventLogs.acquire('m1');
      await settle();
      // As the app does: writes follow the store's access.
      log.instance.setWriteToken('');
      log.instance.append({
        type: 'match.start',
        serverSide: 'A',
        serverCourt: 'right',
        isDoubles: false,
      } as never);
      await settle();
      expect(log.instance.getSnapshot().pendingCount).toBe(0);
      fake.clubAdmins.set('c1', new Set());
      return { client, row, log };
    };

    it('stops showing the points the server refused', async () => {
      const fake = new FakeSupabase();
      const { log } = await scoring(fake);
      log.instance.append(point);
      await settle();
      expect(log.instance.getSnapshot().events).toHaveLength(1);
      expect(log.instance.getSnapshot().pendingCount).toBe(0);
    });

    it("keeps them while the role can't be checked, and lets go once it can", async () => {
      vi.useFakeTimers();
      const fake = new FakeSupabase();
      const { log } = await scoring(fake);
      fake.fail({ kind: 'rpc', rpc: 'match_role' }, undefined, 1);
      log.instance.append(point);
      await settle();
      expect(log.instance.getSnapshot().events).toHaveLength(2);
      expect(log.instance.getSnapshot().pendingCount).toBe(1);
      // The check is asked again after a pause, not in a loop.
      const asked = () =>
        fake.operations.filter((op) => op.rpc === 'match_role').length;
      const before = asked();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(asked()).toBe(before);
      await vi.advanceTimersByTimeAsync(2_000);
      expect(asked()).toBe(before + 1);
      expect(log.instance.getSnapshot().events).toHaveLength(1);
      expect(log.instance.getSnapshot().pendingCount).toBe(0);
      vi.useRealTimers();
    });
  });
});
