import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import { storageKeys } from '../storage/keys';
import { createMemoryStore } from '../storage/memory';
import { SYNC_RETRY_INTERVAL_MS } from '../event-log';
import { FakeSupabase, rlsError } from '../testing/fake-supabase';
import { createTestConnectivity, settle } from '../testing/helpers';
import { resolveWriteAccess } from './access';
import {
  type MatchRowStore,
  MatchUpdateError,
  createMatchRowStore,
} from './store';

const MATCH = 'm1';
let fake: FakeSupabase;
const stores: MatchRowStore[] = [];

/** A store on a device holding `ownerKey` (the creator's, by default);
 *  pass null for a device that only watches. */
const open = async (
  deviceId = 'dev-1',
  { ownerKey = `owner-${MATCH}` }: { ownerKey?: string | null } = {}
) => {
  const keys = createMemoryStore();
  if (ownerKey) await keys.set(storageKeys.ownerKey(MATCH), ownerKey);
  const store = createMatchRowStore({
    matchId: MATCH,
    supabase: fake.client,
    store: keys,
    deviceId,
  });
  stores.push(store);
  store.start();
  await store.whenLoaded();
  await settle();
  return store;
};

beforeEach(() => {
  fake = new FakeSupabase();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  for (const s of stores.splice(0)) s.dispose();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('reading', () => {
  it('derives meta, format, theme, scorer and ended state from one row', async () => {
    fake.seedMatch({
      id: MATCH,
      sport_preset: 'pickleball-official',
      config: { gamesToWin: 2 },
      is_doubles: true,
      team_name_a: 'alice / bob',
      players: { a1: 'alice', a2: 'bob', b1: 'carol' },
      round: 'QF',
      overlay_theme_id: 'neon',
      started_at: '2026-01-01T10:00:00.000Z',
    });
    const s = (await open()).getSnapshot();
    expect(s).toMatchObject({
      status: 'ready',
      loaded: true,
      format: { preset: 'pickleball-official', gamesToWin: 2 },
      theme: { overlay: 'neon' },
      scorer: { deviceId: null, isActive: true, isClaimedByMe: false },
      isEnded: false,
      startedAt: Date.parse('2026-01-01T10:00:00.000Z'),
      deleted: false,
    });
    expect(s.meta).toEqual({
      isDoubles: true,
      teamNames: { a: 'alice / bob', b: '' },
      players: { a1: 'alice', a2: 'bob', b1: 'carol', b2: '' },
      eventName: '',
      round: 'QF',
      category: '',
      courtLabel: '',
    });
    expect(fake.channels.size).toBe(1);
  });

  it('keeps the known preset when the row carries an unknown one', async () => {
    fake.seedMatch({
      id: MATCH,
      sport_preset: 'curling-8',
      config: { gamesToWin: 0 },
    });
    expect((await open()).getSnapshot().format).toEqual({
      preset: 'badminton-21',
      gamesToWin: 1,
    });
  });

  it('falls back to the last row seen when the fetch fails', async () => {
    fake.seedMatch({ id: MATCH, team_name_a: 'Priya', team_name_b: 'Lin' });
    const keys = createMemoryStore();
    const make = () => {
      const s = createMatchRowStore({
        matchId: MATCH,
        supabase: fake.client,
        store: keys,
        deviceId: 'dev-1',
      });
      stores.push(s);
      s.start();
      return s;
    };
    const online = make();
    await online.whenLoaded();
    await settle();
    online.dispose();

    fake.offline = true;
    const offline = make();
    await offline.whenLoaded();
    await settle();
    expect(offline.getSnapshot()).toMatchObject({
      status: 'ready',
      meta: { teamNames: { a: 'Priya', b: 'Lin' } },
    });
  });

  it('shows the saved row at once when the device is offline', async () => {
    const keys = createMemoryStore();
    await keys.set(storageKeys.matchRow(MATCH), {
      id: MATCH,
      team_name_a: 'Priya',
      team_name_b: 'Lin',
    });
    fake.holdResponses({ kind: 'select', table: 'matches' });
    const s = createMatchRowStore({
      matchId: MATCH,
      supabase: fake.client,
      store: keys,
      deviceId: 'dev-1',
      connectivity: { isOnline: () => false, subscribe: () => () => {} },
    });
    stores.push(s);
    s.start();
    await s.whenLoaded();
    expect(s.getSnapshot().meta.teamNames).toEqual({ a: 'Priya', b: 'Lin' });
    fake.releaseResponses();
  });

  it('keeps the edits of a row queued while the server was asked', async () => {
    const keys = createMemoryStore();
    const times = {
      started_at: '2026-12-14T09:00:00.000Z',
      ended_at: '2026-12-14T09:00:00.000Z',
    };
    // A result being saved: its times are written, its row not queued yet.
    await keys.set(storageKeys.pendingUpdate(MATCH), times);
    fake.holdResponses({ kind: 'select', table: 'matches' });
    const s = createMatchRowStore({
      matchId: MATCH,
      supabase: fake.client,
      store: keys,
      deviceId: 'dev-1',
    });
    stores.push(s);
    s.start();
    await settle();
    // The row is queued before the server's answer (none) arrives.
    const row = {
      id: MATCH,
      sport_family: 'racquet',
      sport_preset: 'badminton-21',
    };
    await keys.set(storageKeys.pendingCreate(MATCH), row);
    await keys.set(storageKeys.matchRow(MATCH), row);
    fake.releaseResponses();
    await s.whenLoaded();
    await settle();
    expect(await keys.get(storageKeys.pendingUpdate(MATCH))).toEqual(times);
    expect(s.getSnapshot().status).toBe('ready');
  });

  it('forgets the saved row once the server says it is gone', async () => {
    const keys = createMemoryStore();
    await keys.set(storageKeys.matchRow(MATCH), { id: MATCH });
    const s = createMatchRowStore({
      matchId: MATCH,
      supabase: fake.client,
      store: keys,
      deviceId: 'dev-1',
    });
    stores.push(s);
    s.start();
    await s.whenLoaded();
    await settle();
    expect(s.getSnapshot().status).toBe('missing');
    expect(await keys.get(storageKeys.matchRow(MATCH))).toBeUndefined();
  });

  it('reports a missing row and a failed fetch as loaded', async () => {
    const missing = await open();
    expect(missing.getSnapshot()).toMatchObject({
      status: 'missing',
      loaded: true,
      row: null,
    });
    fake.fail({ kind: 'select', table: 'matches' }, undefined, 2); // first read + the join re-read
    const failed = await open();
    expect(failed.getSnapshot()).toMatchObject({
      status: 'error',
      loaded: true,
    });
  });

  it('picks up a row created after it started (INSERT)', async () => {
    const store = await open();
    fake.seedMatch({ id: MATCH });
    fake.insertRow('matches', fake.tables.matches.get(MATCH)!);
    await settle();
    expect(store.getSnapshot().status).toBe('ready');
  });

  it('applies realtime updates, keeping untouched slices identical', async () => {
    fake.seedMatch({ id: MATCH, team_name_a: 'A' });
    const store = await open();
    const before = store.getSnapshot();
    fake.updateRow('matches', MATCH, { overlay_theme_id: 'neon' });
    await settle();
    const after = store.getSnapshot();
    expect(after.theme.overlay).toBe('neon');
    expect(after.meta).toBe(before.meta);
    expect(after.format).toBe(before.format);
  });

  it('ignores a row older than the one it holds', async () => {
    fake.seedMatch({
      id: MATCH,
      team_name_a: 'New',
      updated_at: '2026-06-01T00:00:00.000Z',
    });
    const store = await open();
    fake.deliver('matches', 'UPDATE', {
      new: {
        ...fake.tables.matches.get(MATCH),
        team_name_a: 'Old',
        updated_at: '2026-05-01T00:00:00.000Z',
      },
    });
    expect(store.getSnapshot().meta.teamNames.a).toBe('New');
  });

  it('re-reads the row when the channel rejoins', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    fake.realtime = false;
    fake.updateRow('matches', MATCH, { round: 'Final' });
    await settle();
    expect(store.getSnapshot().meta.round).toBe('');
    fake.rejoinAll();
    await settle();
    expect(store.getSnapshot().meta.round).toBe('Final');
  });

  it('flags deletion only for its own id', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    fake.deliver('matches', 'DELETE', { old: { id: 'other' } });
    expect(store.getSnapshot().deleted).toBe(false);
    fake.deleteRow('matches', MATCH);
    await settle();
    expect(store.getSnapshot().deleted).toBe(true);
    expect(resolveWriteAccess(store.getSnapshot()).canScore).toBe(false);
  });
});

describe('writing', () => {
  const lastUpdate = () =>
    fake.operations.filter((o) => o.rpc === 'update_match').at(-1)?.args
      ?.p_patch;

  it('updateMeta writes only the given meta columns, blanks as null', async () => {
    fake.seedMatch({
      id: MATCH,
      sport_preset: 'tennis-official',
      players: { a1: 'x', b1: 'y' },
    });
    const store = await open();
    await store.updateMeta({
      teamNames: { a: '  Ann ', b: ' ' },
      players: { a1: 'Ann', a2: '', b1: 'y', b2: '' },
    });
    expect(lastUpdate()).toEqual({
      team_name_a: 'Ann',
      team_name_b: null,
      players: { a1: 'Ann', a2: '', b1: 'y', b2: '' },
    });
    await store.updateMeta({ round: ' ', isDoubles: true });
    expect(lastUpdate()).toEqual({ round: null, is_doubles: true });
    expect(fake.tables.matches.get(MATCH)?.sport_preset).toBe(
      'tennis-official'
    );
  });

  it('updateFormat writes preset and match length; rejects bad values', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    await store.updateFormat({ preset: 'table-tennis', gamesToWin: 3 });
    expect(lastUpdate()).toEqual({
      sport_preset: 'table-tennis',
      config: { gamesToWin: 3 },
    });
    expect(store.getSnapshot().format).toEqual({
      preset: 'table-tennis',
      gamesToWin: 3,
    });
    await expect(
      store.updateFormat({ preset: 'nope' as never })
    ).rejects.toThrow(RangeError);
    await expect(store.updateFormat({ gamesToWin: 0 })).rejects.toThrow(
      RangeError
    );
  });

  it('updateTheme and setEnded touch only their columns', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    await store.updateTheme({ overlay: 'venue' });
    expect(lastUpdate()).toEqual({ overlay_theme_id: 'venue' });
    await store.setEnded(true);
    expect(Object.keys(lastUpdate() as object)).toEqual(['ended_at']);
    expect(store.getSnapshot().isEnded).toBe(true);
    await store.setEnded(false);
    expect(lastUpdate()).toEqual({ ended_at: null });
  });

  it('keeps the shots of the rallies given, and leaves the rest', async () => {
    fake.seedMatch({ id: MATCH, rally_shots: { a: 4, b: 9 } });
    const store = await open();
    await store.updateRallyShots({ a: 4, b: null, c: 6 });
    // Only what's new.
    expect(lastUpdate()).toEqual({ rally_shots: { b: null, c: 6 } });
    expect(store.getSnapshot().rallyShots).toEqual({ a: 4, c: 6 });
  });

  it('keeps the shots of a long match when another edit comes in', async () => {
    const shots = Object.fromEntries(
      Array.from({ length: 170 }, (_, i) => [`rally-${i}`, 5])
    );
    fake.seedMatch({ id: MATCH, rally_shots: shots });
    const store = await open();
    fake.updateRow('matches', MATCH, { active_scorer_device_id: 'dev-2' });
    await settle();
    expect(store.getSnapshot().scorer.deviceId).toBe('dev-2');
    expect(store.getSnapshot().rallyShots).toEqual(shots);
  });

  it('sends nothing when the rallies have those shots already', async () => {
    fake.seedMatch({ id: MATCH, rally_shots: { a: 4 } });
    const store = await open();
    await store.updateRallyShots({ a: 4, b: null });
    expect(lastUpdate()).toBeUndefined();
  });

  it('shows an edit immediately and holds it against stale realtime rows', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    fake.pause();
    const write = store.updateTheme({ overlay: 'neon' });
    expect(store.getSnapshot().theme.overlay).toBe('neon');
    // Another column changes elsewhere; that row still has the old theme.
    fake.updateRow('matches', MATCH, { active_scorer_device_id: 'dev-2' });
    await settle();
    expect(store.getSnapshot().theme.overlay).toBe('neon');
    expect(store.getSnapshot().scorer.deviceId).toBe('dev-2');
    fake.resume();
    await write;
    await settle();
    expect(store.getSnapshot().theme.overlay).toBe('neon');
    expect(fake.tables.matches.get(MATCH)?.overlay_theme_id).toBe('neon');
  });

  it('rolls back and throws when the server refuses the write', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    fake.fail({ kind: 'rpc', rpc: 'update_match' }, rlsError);
    await expect(store.updateTheme({ overlay: 'neon' })).rejects.toBeInstanceOf(
      MatchUpdateError
    );
    expect(store.getSnapshot().theme.overlay).toBe('broadcast-classic');
  });

  it('throws when this device may not edit the match', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'someone-else' });
    const store = await open('dev-1', { ownerKey: null });
    await expect(store.updateMeta({ round: 'SF' })).rejects.toBeInstanceOf(
      MatchUpdateError
    );
    expect(store.getSnapshot().meta.round).toBe('');
  });
});

describe('editing without a connection', () => {
  const updates = () =>
    fake.operations
      .filter((o) => o.rpc === 'update_match')
      .map((o) => o.args?.p_patch);

  /** One device: its storage outlives the stores opened on it. */
  const device = async () => {
    const keys = createMemoryStore();
    await keys.set(storageKeys.ownerKey(MATCH), `owner-${MATCH}`);
    const connectivity = createTestConnectivity(true);
    const openCourt = async () => {
      const store = createMatchRowStore({
        matchId: MATCH,
        supabase: fake.client,
        store: keys,
        deviceId: 'dev-1',
        connectivity,
      });
      stores.push(store);
      store.start();
      await store.whenLoaded();
      await settle();
      return store;
    };
    const setOnline = async (isOnline: boolean) => {
      fake.offline = !isOnline;
      connectivity.set(isOnline);
      await settle();
    };
    const saved = () => keys.get(storageKeys.pendingUpdate(MATCH));
    return { openCourt, setOnline, saved };
  };

  it('keeps an edit through a reload and sends it once back online', async () => {
    fake.seedMatch({ id: MATCH });
    const { openCourt, setOnline, saved } = await device();
    const store = await openCourt();
    await setOnline(false);
    await store.updateMeta({ round: 'SF' });
    await store.updateMeta({ round: 'Final', courtLabel: '2' });
    expect(store.getSnapshot().meta).toMatchObject({
      round: 'Final',
      courtLabel: '2',
    });
    expect(await saved()).toEqual({ round: 'Final', court_label: '2' });
    store.dispose();

    const reopened = await openCourt();
    expect(reopened.getSnapshot().meta.round).toBe('Final');
    await setOnline(true);
    // One call, with the latest value of each field.
    expect(updates()).toEqual([{ round: 'Final', court_label: '2' }]);
    expect(fake.tables.matches.get(MATCH)).toMatchObject({
      round: 'Final',
      court_label: '2',
    });
    expect(await saved()).toBeUndefined();
    expect(reopened.getSnapshot().meta.round).toBe('Final');
  });

  it('keeps shots counted offline until they can be sent', async () => {
    fake.seedMatch({ id: MATCH });
    const { openCourt, setOnline, saved } = await device();
    const store = await openCourt();
    await setOnline(false);
    await store.updateRallyShots({ a: 4 });
    expect(await saved()).toEqual({ rally_shots: { a: 4 } });
    await setOnline(true);
    expect(fake.tables.matches.get(MATCH)?.rally_shots).toEqual({ a: 4 });
    expect(await saved()).toBeUndefined();
  });

  it('adds shots counted offline to those counted elsewhere meanwhile', async () => {
    fake.seedMatch({ id: MATCH, rally_shots: { a: 4 } });
    const { openCourt, setOnline } = await device();
    const store = await openCourt();
    await setOnline(false);
    await store.updateRallyShots({ b: 6 });
    await store.updateRallyShots({ a: null, c: 7 });
    expect(store.getSnapshot().rallyShots).toEqual({ b: 6, c: 7 });
    fake.updateRow('matches', MATCH, { rally_shots: { a: 4, d: 9 } });
    await setOnline(true);
    const kept = { b: 6, c: 7, d: 9 };
    expect(fake.tables.matches.get(MATCH)?.rally_shots).toEqual(kept);
    expect(store.getSnapshot().rallyShots).toEqual(kept);
  });

  it('tries again after a pause when the server gives no answer', async () => {
    vi.useFakeTimers();
    fake.seedMatch({ id: MATCH });
    const { openCourt, saved } = await device();
    const store = await openCourt();
    fake.fail({ kind: 'rpc', rpc: 'update_match' });
    await store.updateTheme({ overlay: 'neon' });
    expect(store.getSnapshot().theme.overlay).toBe('neon');
    expect(await saved()).toEqual({ overlay_theme_id: 'neon' });
    await vi.advanceTimersByTimeAsync(SYNC_RETRY_INTERVAL_MS);
    await settle();
    expect(fake.tables.matches.get(MATCH)?.overlay_theme_id).toBe('neon');
    expect(await saved()).toBeUndefined();
  });

  it('lets an edit that lands replace the one waiting for the same field', async () => {
    vi.useFakeTimers();
    fake.seedMatch({ id: MATCH });
    const { openCourt, saved } = await device();
    const store = await openCourt();
    fake.fail({ kind: 'rpc', rpc: 'update_match' });
    await store.updateMeta({ round: 'SF' });
    await store.updateMeta({ round: 'Final' });
    await settle();
    expect(await saved()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(SYNC_RETRY_INTERVAL_MS);
    expect(fake.tables.matches.get(MATCH)?.round).toBe('Final');
    // The call that got no answer, then the one that landed: no third.
    expect(updates()).toEqual([{ round: 'SF' }, { round: 'Final' }]);
  });

  it('lets go of a saved edit the server refuses', async () => {
    fake.seedMatch({ id: MATCH });
    const { openCourt, setOnline, saved } = await device();
    const store = await openCourt();
    await setOnline(false);
    await store.updateMeta({ round: 'SF' });
    fake.fail({ kind: 'rpc', rpc: 'update_match' }, rlsError);
    await setOnline(true);
    expect(store.getSnapshot().meta.round).toBe('');
    expect(await saved()).toBeUndefined();
  });

  it("keeps a match's end with the time it happened", async () => {
    fake.seedMatch({ id: MATCH });
    const { openCourt, setOnline, saved } = await device();
    const store = await openCourt();
    await setOnline(false);
    await store.setEnded(true);
    expect(store.getSnapshot().isEnded).toBe(true);
    const kept = (await saved()) as { ended_at: string };
    expect(kept.ended_at).toEqual(expect.any(String));
    await setOnline(true);
    expect(fake.tables.matches.get(MATCH)?.ended_at).toBe(kept.ended_at);
    expect(await saved()).toBeUndefined();
  });
});

describe('active scorer', () => {
  it('is open until a device is stamped, then gated to that device', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open('dev-1');
    expect(store.getSnapshot().scorer.isActive).toBe(true);
    fake.updateRow('matches', MATCH, { active_scorer_device_id: 'dev-2' });
    await settle();
    expect(store.getSnapshot().scorer).toMatchObject({
      isActive: false,
      isClaimedByMe: false,
    });
    expect(await store.claimScoring()).toBe(true);
    expect(store.getSnapshot().scorer).toMatchObject({
      deviceId: 'dev-1',
      isActive: true,
      isClaimedByMe: true,
    });
  });

  it('claims with the presented scorer key and reports refusal', async () => {
    fake.seedMatch(
      { id: MATCH, owner_id: 'owner', active_scorer_device_id: 'dev-2' },
      { scorer: 'tok' }
    );
    const store = await open('dev-1', { ownerKey: null });
    expect(await store.claimScoring()).toBe(false);
    store.presentKey('tok');
    await settle();
    expect(await store.claimScoring()).toBe(true);
    expect(
      fake.operations.filter((o) => o.rpc === 'claim_scoring').at(-1)?.args
    ).toMatchObject({
      p_match_id: MATCH,
      p_device_id: 'dev-1',
      p_token: 'tok',
    });
  });
});

describe('write access', () => {
  it('is optimistic while loading', () => {
    const store = createMatchRowStore({
      matchId: MATCH,
      supabase: fake.client,
      store: createMemoryStore(),
      deviceId: 'd',
    });
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      canScore: true,
      isAnonMatch: false,
    });
  });

  it('lets only the device with the owner key score an anonymous match', async () => {
    fake.seedMatch({ id: MATCH });
    expect(resolveWriteAccess((await open()).getSnapshot())).toMatchObject({
      isAnonMatch: true,
      isOwner: true,
      canScore: true,
      canEditMatch: true,
      writeToken: `owner-${MATCH}`,
    });
    const viewer = await open('dev-2', { ownerKey: null });
    expect(resolveWriteAccess(viewer.getSnapshot())).toMatchObject({
      isAnonMatch: true,
      isOwner: false,
      canScore: false,
      canEditMatch: false,
      writeToken: null,
    });
  });

  it('lets the signed-in owner score directly, even after the end', async () => {
    fake.seedMatch({
      id: MATCH,
      owner_id: 'u1',
      ended_at: '2026-01-01T00:00:00Z',
    });
    fake.uid = 'u1';
    const store = await open('dev-1', { ownerKey: null });
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      isOwner: true,
      canScore: true,
      canEditMatch: true,
      writeToken: null,
    });
  });

  it('gives a scorer key holder scoring until the key is reset or the match ends', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1' }, { scorer: 'tok' });
    const store = await open('dev-1', { ownerKey: null });
    store.presentKey('wrong');
    await settle();
    expect(resolveWriteAccess(store.getSnapshot()).canScore).toBe(false);
    store.presentKey('tok');
    await settle();
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      isOwner: false,
      isScorer: true,
      canScore: true,
      canEditMatch: false,
      writeToken: 'tok',
    });
    // The owner resets the key: the co-scorer drops to watching.
    fake.uid = 'u1';
    const owner = await open('dev-2', { ownerKey: null });
    await owner.scorerKey(true);
    fake.uid = null;
    await settle();
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      isScorer: false,
      canScore: false,
    });
    // A valid key stops scoring once the match ends.
    fake.uid = 'u1';
    const fresh = await owner.scorerKey();
    fake.uid = null;
    store.presentKey(fresh);
    await settle();
    expect(resolveWriteAccess(store.getSnapshot()).canScore).toBe(true);
    fake.updateRow('matches', MATCH, { ended_at: '2026-01-02T00:00:00Z' });
    await settle();
    expect(resolveWriteAccess(store.getSnapshot()).canScore).toBe(false);
  });

  it('lets a club admin score a club match from any device, through the server', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner', club_id: 'c1' });
    fake.clubAdmins.set('c1', new Set(['admin']));
    fake.uid = 'admin';
    const store = await open('dev-1', { ownerKey: null });
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      isOwner: true,
      canScore: true,
      canEditMatch: true,
      // Not the row's owner: writes go through the functions.
      writeToken: '',
    });
  });

  it('gives a club player nothing, and an owner key nothing on a club match', async () => {
    fake.seedMatch(
      { id: MATCH, owner_id: 'owner', club_id: 'c1' },
      { owner: `owner-${MATCH}` }
    );
    fake.uid = 'player';
    const store = await open('dev-1');
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      isOwner: false,
      canScore: false,
      canEditMatch: false,
    });
  });

  it('drops a demoted admin to watching when the server refuses a write', async () => {
    fake.seedMatch(
      { id: MATCH, owner_id: 'owner', club_id: 'c1' },
      { owner: `owner-${MATCH}` }
    );
    fake.clubAdmins.set('c1', new Set(['admin']));
    fake.uid = 'admin';
    // The admin's own phone, which started the match and holds its key.
    const store = await open('dev-1');
    expect(resolveWriteAccess(store.getSnapshot()).canScore).toBe(true);
    fake.clubAdmins.set('c1', new Set());
    expect(await store.recheckRole()).toBeNull();
    expect(resolveWriteAccess(store.getSnapshot())).toMatchObject({
      isOwner: false,
      canScore: false,
    });
  });

  it('claims scoring on a club match with the scorer key, not an owner key', async () => {
    fake.seedMatch(
      { id: MATCH, owner_id: 'owner', club_id: 'c1' },
      { owner: `owner-${MATCH}`, scorer: 'tok' }
    );
    fake.uid = 'former-admin';
    // The phone that started it (it holds the owner key), handed the link.
    const store = await open('dev-1');
    store.presentKey('tok');
    await settle();
    expect(await store.claimScoring()).toBe(true);
    const claim = fake.operations
      .filter((o) => o.rpc === 'claim_scoring')
      .at(-1);
    expect(claim?.args?.p_token).toBe('tok');
  });

  it("gives no answer when the role can't be checked, or there's nothing to ask", async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'owner', club_id: 'c1' });
    fake.clubAdmins.set('c1', new Set(['admin']));
    fake.uid = 'admin';
    const admin = await open('dev-1', { ownerKey: null });
    fake.fail({ kind: 'rpc', rpc: 'match_role' });
    expect(await admin.recheckRole()).toBeUndefined();
    fake.uid = 'owner';
    const owner = await open('dev-2', { ownerKey: null });
    expect(await owner.recheckRole()).toBeUndefined();
  });

  it('follows sign-in after load', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1' });
    const store = await open('dev-1', { ownerKey: null });
    expect(resolveWriteAccess(store.getSnapshot()).isOwner).toBe(false);
    fake.signIn('u1');
    expect(resolveWriteAccess(store.getSnapshot()).isOwner).toBe(true);
  });

  it('mints the scorer key for the owner only, and reset replaces it', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1' });
    const viewer = await open('dev-1', { ownerKey: null });
    await expect(viewer.scorerKey()).rejects.toBeInstanceOf(MatchUpdateError);
    fake.uid = 'u1';
    const key = await viewer.scorerKey();
    expect(await viewer.scorerKey()).toBe(key);
    expect(await viewer.scorerKey(true)).not.toBe(key);
  });
});
