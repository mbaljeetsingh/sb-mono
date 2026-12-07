import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSupabase } from '../testing/fake-supabase';
import { settle } from '../testing/helpers';
import { resolveWriteAccess } from './access';
import {
  type MatchRowStore,
  MatchUpdateError,
  createMatchRowStore,
} from './store';

const MATCH = 'm1';
let fake: FakeSupabase;
const stores: MatchRowStore[] = [];

const open = async (deviceId = 'dev-1') => {
  const store = createMatchRowStore({
    matchId: MATCH,
    supabase: fake.client,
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
      scoreboard_theme_id: '',
      started_at: '2026-01-01T10:00:00.000Z',
    });
    const s = (await open()).getSnapshot();
    expect(s).toMatchObject({
      status: 'ready',
      loaded: true,
      format: { preset: 'pickleball-official', gamesToWin: 2 },
      theme: { overlay: 'neon', scoreboard: 'filmable' },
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
    expect(resolveWriteAccess(store.getSnapshot(), null).canScore).toBe(false);
  });
});

describe('writing', () => {
  const lastUpdate = () =>
    fake.operations.filter((o) => o.kind === 'update').at(-1)?.payload;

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
    await store.updateTheme({ scoreboard: 'venue' });
    expect(lastUpdate()).toEqual({ scoreboard_theme_id: 'venue' });
    await store.setEnded(true);
    expect(Object.keys(lastUpdate() as object)).toEqual(['ended_at']);
    expect(store.getSnapshot().isEnded).toBe(true);
    await store.setEnded(false);
    expect(lastUpdate()).toEqual({ ended_at: null });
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

  it('rolls back and throws when the write fails', async () => {
    fake.seedMatch({ id: MATCH });
    const store = await open();
    fake.fail({ kind: 'update' });
    await expect(store.updateTheme({ overlay: 'neon' })).rejects.toBeInstanceOf(
      MatchUpdateError
    );
    expect(store.getSnapshot().theme.overlay).toBe('broadcast-classic');
  });

  it('throws when RLS silently filters the update', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'someone-else' });
    const store = await open();
    await expect(store.updateMeta({ round: 'SF' })).rejects.toBeInstanceOf(
      MatchUpdateError
    );
    expect(store.getSnapshot().meta.round).toBe('');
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

  it('passes the write token to claim_scoring and reports refusal', async () => {
    fake.seedMatch({
      id: MATCH,
      owner_id: 'owner',
      write_token: 'tok',
      active_scorer_device_id: 'dev-2',
    });
    const store = await open('dev-1');
    expect(await store.claimScoring(null)).toBe(false);
    expect(await store.claimScoring('tok')).toBe(true);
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
      deviceId: 'd',
    });
    expect(resolveWriteAccess(store.getSnapshot(), null)).toMatchObject({
      canScore: true,
      isAnonMatch: false,
    });
  });

  it('opens anonymous, missing and unreadable matches to anyone', async () => {
    fake.seedMatch({ id: MATCH });
    expect(
      resolveWriteAccess((await open()).getSnapshot(), null)
    ).toMatchObject({
      isAnonMatch: true,
      canScore: true,
      canEditMatch: true,
      writeToken: null,
    });
  });

  it('lets the owner score directly, even with a token in the URL and after the end', async () => {
    fake.seedMatch({
      id: MATCH,
      owner_id: 'u1',
      write_token: 'tok',
      ended_at: '2026-01-01T00:00:00Z',
    });
    fake.uid = 'u1';
    const access = resolveWriteAccess((await open()).getSnapshot(), 'tok');
    expect(access).toMatchObject({
      isOwner: true,
      canScore: true,
      canEditMatch: true,
      writeToken: null,
    });
  });

  it('gives a token holder the RPC path until the token rotates or the match ends', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1', write_token: 'tok' });
    const store = await open();
    expect(resolveWriteAccess(store.getSnapshot(), 'tok')).toMatchObject({
      isOwner: false,
      hasValidToken: true,
      canScore: true,
      canEditMatch: false,
      writeToken: 'tok',
    });
    expect(resolveWriteAccess(store.getSnapshot(), 'wrong').canScore).toBe(
      false
    );
    // The owner rotates the token: the co-scorer is bounced.
    fake.updateRow('matches', MATCH, { write_token: 'tok-2' });
    await settle();
    expect(resolveWriteAccess(store.getSnapshot(), 'tok')).toMatchObject({
      canScore: false,
      writeToken: null,
    });
    fake.updateRow('matches', MATCH, { ended_at: '2026-01-02T00:00:00Z' });
    await settle();
    expect(resolveWriteAccess(store.getSnapshot(), 'tok-2').canScore).toBe(
      false
    );
  });

  it('follows sign-in after load', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1' });
    const store = await open();
    expect(resolveWriteAccess(store.getSnapshot(), null).isOwner).toBe(false);
    fake.signIn('u1');
    expect(resolveWriteAccess(store.getSnapshot(), null).isOwner).toBe(true);
  });

  it('regenerates the token for the owner only', async () => {
    fake.seedMatch({ id: MATCH, owner_id: 'u1' });
    const store = await open();
    await expect(store.regenerateWriteToken()).rejects.toBeInstanceOf(
      MatchUpdateError
    );
    fake.uid = 'u1';
    const token = await store.regenerateWriteToken();
    expect(store.getSnapshot().row?.write_token).toBe(token);
  });
});
