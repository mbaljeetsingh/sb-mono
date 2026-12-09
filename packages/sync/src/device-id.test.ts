import { describe, expect, it } from 'vite-plus/test';
import { DEVICE_ID_KEY, loadDeviceId } from './device-id';
import { createMemoryStringKv as fakeKv } from './storage/string-kv';

describe('loadDeviceId', () => {
  it('creates an id once and returns it afterwards', () => {
    const kv = fakeKv();
    let n = 0;
    const create = () => `id-${++n}`;
    expect(loadDeviceId(kv, create)).toBe('id-1');
    expect(loadDeviceId(kv, create)).toBe('id-1');
    expect(kv.data.get(DEVICE_ID_KEY)).toBe('"id-1"');
  });

  it('replaces an unreadable value', () => {
    const kv = fakeKv();
    kv.set(DEVICE_ID_KEY, 'not json');
    expect(loadDeviceId(kv, () => 'fresh')).toBe('fresh');
  });
});
