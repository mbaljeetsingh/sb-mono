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
});
