import { describe, expect, it } from 'vitest';
import { createSyncClient } from './client';
import { storageKeys } from './storage/keys';
import { createMemoryStore } from './storage/memory';
import { FakeSupabase } from './testing/fake-supabase';
import { settle } from './testing/helpers';

describe('local matches', () => {
  it('lists matches created or scored here, not ones only watched', async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'scored' });
    fake.seedMatch({ id: 'watched' });
    const store = createMemoryStore();
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
    });
    await client.markCreated('created');
    const scored = client.eventLogs.acquire('scored');
    const watched = client.eventLogs.acquire('watched');
    await Promise.all([
      scored.instance.whenLoaded(),
      watched.instance.whenLoaded(),
    ]);
    scored.instance.append({
      type: 'match.start',
      serverSide: 'A',
      serverCourt: 'right',
    });
    fake.remoteInsertEvent({
      id: 'x',
      match_id: 'watched',
      ts: 1,
      type: 'point',
      payload: { side: 'A' },
    });
    await settle();
    expect(watched.instance.getSnapshot().events).toHaveLength(1);
    expect((await client.listScoredMatchIds()).sort()).toEqual([
      'created',
      'scored',
    ]);
    client.dispose();
  });

  it('claims only still-anonymous local matches on sign-in', async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'anon' });
    fake.seedMatch({ id: 'theirs', owner_id: 'u2' });
    fake.seedMatch({ id: 'not-local' });
    const store = createMemoryStore();
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
    });
    await client.markCreated('anon');
    await client.markCreated('theirs');
    fake.uid = 'u1';
    expect(await client.claimAnonymousMatches('u1')).toBe(1);
    expect(fake.tables.matches.get('anon')?.owner_id).toBe('u1');
    expect(fake.tables.matches.get('theirs')?.owner_id).toBe('u2');
    expect(fake.tables.matches.get('not-local')?.owner_id).toBeNull();
    expect(await client.claimAnonymousMatches('u1')).toBe(0);
  });

  it("deleteMatch removes the row and this device's copy, keeping it on failure", async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1' });
    const store = createMemoryStore();
    await store.set(storageKeys.events('m1'), []);
    await store.set(storageKeys.tombstones('m1'), ['x']);
    await store.set(storageKeys.confirmed('m1'), ['y']);
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
    });
    await client.markCreated('m1');
    fake.fail(
      { kind: 'delete', table: 'matches' },
      { message: 'nope', code: '42501' }
    );
    await expect(client.deleteMatch('m1')).rejects.toMatchObject({
      code: '42501',
    });
    expect(await store.keys()).toHaveLength(4);
    await client.deleteMatch('m1');
    expect(fake.tables.matches.has('m1')).toBe(false);
    expect(await store.keys()).toEqual([]);
  });
});
