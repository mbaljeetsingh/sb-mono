import { describe, expect, it, vi } from 'vite-plus/test';
import { createSyncClient } from './client';
import { createMemoryStore } from './storage/memory';
import { FakeSupabase } from './testing/fake-supabase';
import { settle } from './testing/helpers';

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
