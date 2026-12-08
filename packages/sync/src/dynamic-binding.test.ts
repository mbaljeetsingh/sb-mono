import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import { createDynamicBinding } from './dynamic-binding';
import { FakeSupabase } from './testing/fake-supabase';
import { settle } from './testing/helpers';

let fake: FakeSupabase;
beforeEach(() => {
  fake = new FakeSupabase();
  fake.seedMatch({ id: 'm1' });
  fake.seedMatch({ id: 'm2' });
  fake.tables.dynamic_urls.set('d1', {
    id: 'd1',
    owner_id: 'u1',
    name: 'Court 1',
    current_match_id: 'm1',
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('dynamic binding', () => {
  it('reads the bound match, then follows rebinds live', async () => {
    const binding = createDynamicBinding({
      dynamicId: 'd1',
      supabase: fake.client,
    });
    expect(binding.getSnapshot()).toEqual({ matchId: null, loaded: false });
    binding.start();
    await settle();
    expect(binding.getSnapshot()).toEqual({ matchId: 'm1', loaded: true });
    fake.updateRow('dynamic_urls', 'd1', { current_match_id: 'm2' });
    await settle();
    expect(binding.getSnapshot().matchId).toBe('m2');
    binding.dispose();
    expect(fake.channels.size).toBe(0);
  });

  it('answers "nothing bound" for unknown ids and failed reads', async () => {
    fake.fail({ kind: 'select', table: 'dynamic_urls' }, undefined, 2);
    const failed = createDynamicBinding({
      dynamicId: 'd1',
      supabase: fake.client,
    });
    failed.start();
    await settle();
    expect(failed.getSnapshot()).toEqual({ matchId: null, loaded: true });
    const unknown = createDynamicBinding({
      dynamicId: 'zz',
      supabase: fake.client,
    });
    unknown.start();
    await settle();
    expect(unknown.getSnapshot()).toEqual({ matchId: null, loaded: true });
  });

  it('self-heals on rejoin after missing an update (suspended OBS source)', async () => {
    const binding = createDynamicBinding({
      dynamicId: 'd1',
      supabase: fake.client,
    });
    binding.start();
    await settle();
    fake.realtime = false;
    fake.updateRow('dynamic_urls', 'd1', { current_match_id: 'm2' });
    await settle();
    expect(binding.getSnapshot().matchId).toBe('m1');
    fake.rejoinAll();
    await settle();
    expect(binding.getSnapshot().matchId).toBe('m2');
  });
});
