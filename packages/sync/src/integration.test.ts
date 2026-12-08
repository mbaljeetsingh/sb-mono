// Against the local Supabase stack (pnpm supabase:start). Skipped unless
// SB_INTEGRATION=1. Two "devices" = two clients with their own stores.

import { createClient } from '@supabase/supabase-js';
import type { Database } from '@sb/shared';
import { ulid } from 'ulid';
import { afterAll, describe, expect, it, vi } from 'vite-plus/test';
import { createSyncClient } from './client';
import { resolveWriteAccess } from './match-row/access';
import { storageKeys } from './storage/keys';
import { createMemoryStore } from './storage/memory';

// No @types/node in this package; read the environment loosely.
const env =
  (globalThis as { process?: { env: Record<string, string | undefined> } })
    .process?.env ?? {};
const url = env.SB_SUPABASE_URL ?? 'http://127.0.0.1:54421';
const key =
  env.SB_SUPABASE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

const device = (deviceId: string, store = createMemoryStore()) => {
  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false },
  });
  return createSyncClient({
    supabase,
    store,
    deviceId,
    lingerMs: 0,
  });
};

const until = async (what: string, check: () => boolean, ms = 8_000) => {
  await vi.waitFor(() => expect(check(), what).toBe(true), {
    timeout: ms,
    interval: 50,
  });
};

describe.skipIf(env.SB_INTEGRATION !== '1')(
  'integration (local Supabase)',
  () => {
    const matchId = ulid();
    const a = device('itest-a');
    const b = device('itest-b');

    afterAll(async () => {
      a.dispose();
      b.dispose();
      await a.deleteMatch(matchId).catch(() => {});
    });

    it('syncs events, undo, the row and deletion between two devices', async () => {
      await a.createMatch({
        id: matchId,
        sport_family: 'racquet',
        sport_preset: 'badminton-21',
        config: { gamesToWin: 1 },
      });
      const ownerKey = await a.store.get(storageKeys.ownerKey(matchId));
      expect(typeof ownerKey).toBe('string');

      const logA = a.eventLogs.acquire(matchId).instance;
      logA.setWriteToken(ownerKey as string);
      const logB = b.eventLogs.acquire(matchId).instance;
      const rowA = a.matchRows.acquire(matchId).instance;
      const rowB = b.matchRows.acquire(matchId).instance;
      await Promise.all([
        logA.whenLoaded(),
        logB.whenLoaded(),
        rowA.whenLoaded(),
        rowB.whenLoaded(),
      ]);
      // Give the realtime joins a moment.
      await new Promise((r) => setTimeout(r, 1_000));

      const start = logA.append({
        type: 'match.start',
        serverSide: 'A',
        serverCourt: 'right',
      });
      const point = logA.append({ type: 'point', side: 'A' });
      await until('step 1', () => logB.getSnapshot().events.length === 2);
      await until('step 2', () => logA.getSnapshot().pendingCount === 0);
      // The events trigger stamped device A as the active scorer.
      await until(
        'step 3',
        () => rowB.getSnapshot().scorer.deviceId === 'itest-a'
      );
      expect(rowB.getSnapshot().scorer.isActive).toBe(false);

      logA.replace([start]);
      await until('step 4', () => logB.getSnapshot().events.length === 1);
      expect(logB.getSnapshot().events[0]?.id).toBe(start.id);
      const { data: remote } = await a.supabase
        .from('events')
        .select('id')
        .eq('match_id', matchId);
      expect(remote?.map((r) => r.id)).toEqual([start.id]);
      expect(point.id > start.id).toBe(true);

      await rowA.updateTheme({ overlay: 'neon' });
      await rowA.updateMeta({ teamNames: { a: 'Ann', b: 'Bo' } });
      await until(
        'step 5',
        () =>
          rowB.getSnapshot().theme.overlay === 'neon' &&
          rowB.getSnapshot().meta.teamNames.a === 'Ann'
      );

      // B watches until handed the scorer key, then may take over.
      expect(await rowB.claimScoring()).toBe(false);
      rowB.presentKey(await rowA.scorerKey());
      await until(
        'scorer key checked',
        () => rowB.getSnapshot().role === 'scorer'
      );
      expect(await rowB.claimScoring()).toBe(true);
      await until(
        'step 6',
        () => rowA.getSnapshot().scorer.deviceId === 'itest-b'
      );
      expect(rowA.getSnapshot().scorer.isActive).toBe(false);

      await a.deleteMatch(matchId);
      await until('step 7', () => rowB.getSnapshot().deleted);
      expect(resolveWriteAccess(rowB.getSnapshot()).canScore).toBe(false);
    }, 30_000);

    it('a device that was closed during an undo drops the point on reopen', async () => {
      const id = ulid();
      const viewerStore = createMemoryStore();
      const scorer = device('itest-c');
      let viewer = device('itest-d', viewerStore);
      const remoteIds = async () =>
        (
          await scorer.supabase.from('events').select('id').eq('match_id', id)
        ).data?.map((r) => r.id);
      try {
        await scorer.createMatch({
          id,
          sport_family: 'racquet',
          sport_preset: 'badminton-21',
          config: { gamesToWin: 1 },
        });
        const logA = scorer.eventLogs.acquire(id).instance;
        logA.setWriteToken(
          (await scorer.store.get(storageKeys.ownerKey(id))) as string
        );
        const logB = viewer.eventLogs.acquire(id).instance;
        await Promise.all([logA.whenLoaded(), logB.whenLoaded()]);
        await new Promise((r) => setTimeout(r, 1_000));

        const start = logA.append({
          type: 'match.start',
          serverSide: 'A',
          serverCourt: 'right',
        });
        logA.append({ type: 'point', side: 'A' });
        await until(
          'viewer has both',
          () => logB.getSnapshot().events.length === 2
        );
        let confirmed: string[] | undefined;
        await vi.waitFor(async () => {
          confirmed = await viewerStore.get(storageKeys.confirmed(id));
          expect(confirmed).toHaveLength(2);
        });

        viewer.dispose(); // closed: misses the announcement
        logA.replace([start]);
        await vi.waitFor(async () =>
          expect(await remoteIds()).toEqual([start.id])
        );

        viewer = device('itest-d', viewerStore);
        const reopened = viewer.eventLogs.acquire(id).instance;
        await reopened.whenLoaded();
        expect(reopened.getSnapshot().events.map((e) => e.id)).toEqual([
          start.id,
        ]);
        await new Promise((r) => setTimeout(r, 1_500));
        expect(await remoteIds()).toEqual([start.id]);
      } finally {
        scorer.dispose();
        viewer.dispose();
        await scorer.deleteMatch(id).catch(() => {});
      }
    }, 30_000);
  }
);
