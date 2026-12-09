import { describe, expect, it } from 'vite-plus/test';
import {
  createMemoryStringKv as fakeKv,
  createStringKvStore as createKvStore,
} from './string-kv';

describe('createStringKvStore', () => {
  it('round-trips JSON values and returns undefined for a missing key', async () => {
    const store = createKvStore(fakeKv());
    expect(await store.get('sb:events:m1')).toBeUndefined();
    const events = [{ id: '01A', ts: 1, type: 'point', side: 'A' }];
    await store.set('sb:events:m1', events);
    expect(await store.get('sb:events:m1')).toEqual(events);
  });

  it('hands back a copy, never the stored object', async () => {
    const store = createKvStore(fakeKv());
    await store.set('k', { n: 1 });
    const first = await store.get<{ n: number }>('k');
    first!.n = 2;
    expect(await store.get('k')).toEqual({ n: 1 });
  });

  it('deletes, lists keys, and treats setting undefined as a delete', async () => {
    const kv = fakeKv();
    const store = createKvStore(kv);
    await store.set('a', 1);
    await store.set('b', 2);
    await store.del('a');
    expect(await store.keys()).toEqual(['b']);
    await store.set('b', undefined);
    expect(await store.keys()).toEqual([]);
  });

  it('surfaces a storage failure as a rejection', async () => {
    const kv = fakeKv();
    kv.set = () => {
      throw new Error('disk full');
    };
    await expect(createKvStore(kv).set('k', 1)).rejects.toThrow('disk full');
  });
});
