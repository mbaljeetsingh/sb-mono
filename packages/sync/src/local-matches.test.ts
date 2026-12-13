import { describe, expect, it } from 'vite-plus/test';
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

  it('creates a match and keeps its owner key on this device', async () => {
    const fake = new FakeSupabase();
    const store = createMemoryStore();
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
    });
    await client.createMatch({
      id: 'new',
      sport_family: 'racquet',
      sport_preset: 'badminton-21',
    });
    expect(fake.tables.matches.get('new')?.owner_id).toBeNull();
    // The key is made here and the server keeps it for the match.
    const key = await store.get(storageKeys.ownerKey('new'));
    expect(key).toBe(fake.keys.get('new')?.owner);
    expect(key).toHaveLength(24);
    expect(await client.listScoredMatchIds()).toEqual(['new']);
  });

  it('claims on sign-in only the anonymous matches it holds owner keys for', async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'anon' });
    fake.seedMatch({ id: 'theirs', owner_id: 'u2' });
    fake.seedMatch({ id: 'scored-only' });
    fake.seedMatch({ id: 'not-local' });
    const store = createMemoryStore();
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
    });
    await client.markCreated('anon');
    await store.set(storageKeys.ownerKey('anon'), 'owner-anon');
    await client.markCreated('theirs');
    await store.set(storageKeys.ownerKey('theirs'), 'owner-theirs');
    await client.markCreated('scored-only');
    fake.uid = 'u1';
    expect(await client.claimAnonymousMatches()).toBe(1);
    expect(fake.tables.matches.get('anon')?.owner_id).toBe('u1');
    expect(fake.tables.matches.get('theirs')?.owner_id).toBe('u2');
    expect(fake.tables.matches.get('scored-only')?.owner_id).toBeNull();
    expect(fake.tables.matches.get('not-local')?.owner_id).toBeNull();
    expect(await client.claimAnonymousMatches()).toBe(0);
  });

  it("deleteMatch removes the row and this device's copy, keeping it on failure", async () => {
    const fake = new FakeSupabase();
    fake.seedMatch({ id: 'm1' });
    const store = createMemoryStore();
    await store.set(storageKeys.events('m1'), []);
    await store.set(storageKeys.tombstones('m1'), ['x']);
    await store.set(storageKeys.confirmed('m1'), ['y']);
    await store.set(storageKeys.ownerKey('m1'), 'owner-m1');
    const client = createSyncClient({
      supabase: fake.client,
      store,
      deviceId: 'd',
    });
    await client.markCreated('m1');
    fake.fail(
      { kind: 'rpc', rpc: 'delete_match' },
      { message: 'nope', code: '42501' }
    );
    await expect(client.deleteMatch('m1')).rejects.toMatchObject({
      code: '42501',
    });
    expect(await store.keys()).toHaveLength(5);
    await client.deleteMatch('m1');
    expect(fake.tables.matches.has('m1')).toBe(false);
    expect(await store.keys()).toEqual([]);
  });
});
