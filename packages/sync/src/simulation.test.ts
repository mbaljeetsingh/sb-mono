// Randomized, deterministic simulation of the event log across devices.
//
// Several devices score one match through the real createEventLog against
// FakeSupabase while the network misbehaves: offline spells, dropped
// sockets, requests held before or after the server applies them, realtime
// messages delayed or lost, tabs reloaded or closed for good. After a random
// run everyone comes back online and the retry ticks run until nothing
// changes; then the promises the log makes are checked:
//
//  - convergence: every open replica, and its persisted log, equals the
//    server, nothing is pending, and the engine replays them all alike;
//  - no loss: a point nobody undid is on the server;
//  - no resurrection: a point undone anywhere is gone everywhere, and once
//    its delete lands no device writes it back, even for a moment;
//  - a reload after that changes nothing.
//
// Not promised, so modelled around: a device closed for good keeps what it
// never pushed (its points) or never managed to delete (its undos); a crash
// before IndexedDB commits (reloads let queued writes land first); a tab
// closed before hearing back from a push can't tell "deleted since" from
// "never landed" and pushes again (ackLost in sim-world). Not explored: one
// device's requests reach the server in the order sent (as in the fake), so
// an undo's delete never overtakes its own push.

import fc from 'fast-check';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vite-plus/test';
import { type EventLogOptions, createEventLog } from './event-log';
import { loadReplayEvents } from './replay';
import { createMemoryStore } from './storage/memory';
import { FakeSupabase } from './testing/fake-supabase';
import {
  createTestConnectivity,
  sequentialIds,
  settle,
} from './testing/helpers';
import { createMemoryChannelHub } from './testing/memory-channel';
import {
  SIM_MATCH,
  type SimAction,
  type SimWorld,
  createSimWorld,
  reduce,
} from './testing/sim-world';

// No @types/node in this package; read the environment loosely.
const env =
  (globalThis as { process?: { env: Record<string, string | undefined> } })
    .process?.env ?? {};
// A fixed seed and a few runs keep CI deterministic and quick. For a deep
// run: SB_SIM_RUNS=5000 SB_SIM_SEED=random; to replay a failure, pass the
// seed it printed (with the same SB_SIM_RUNS).
const numRuns = Number(env.SB_SIM_RUNS ?? 150);
const seed =
  env.SB_SIM_SEED === 'random'
    ? undefined
    : Number(env.SB_SIM_SEED ?? 20261209);

const actionArb = (devices: number, tabs: number): fc.Arbitrary<SimAction> => {
  const dev = fc.nat(devices - 1);
  const tab = fc.nat(tabs - 1);
  return fc.oneof(
    {
      weight: 10,
      arbitrary: fc.record({
        kind: fc.constant('point' as const),
        dev,
        tab,
        side: fc.constantFrom('A' as const, 'B' as const),
      }),
    },
    {
      weight: 4,
      arbitrary: fc.record({ kind: fc.constant('undo' as const), dev, tab }),
    },
    {
      weight: 1,
      arbitrary: fc.record({ kind: fc.constant('restart' as const), dev, tab }),
    },
    {
      weight: 3,
      arbitrary: fc.record({
        kind: fc.constantFrom('offline' as const, 'online' as const),
        dev,
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({
        kind: fc.constantFrom('socketDown' as const, 'socketUp' as const),
        dev,
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({
        kind: fc.constant('stall' as const),
        dev,
        mode: fc.constantFrom('pause' as const, 'hold' as const),
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({ kind: fc.constant('unstall' as const), dev }),
    },
    {
      weight: 4,
      arbitrary: fc.record({
        kind: fc.constant('deliver' as const),
        dev,
        tab,
        count: fc.integer({ min: 1, max: 4 }),
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({
        kind: fc.constantFrom('reload' as const, 'reconcile' as const),
        dev,
        tab,
      }),
    },
    {
      weight: 1,
      arbitrary: fc.record({ kind: fc.constant('retire' as const), dev }),
    },
    { weight: 1, arbitrary: fc.constant({ kind: 'forge' as const }) },
    {
      weight: 5,
      arbitrary: fc.record({
        kind: fc.constant('wait' as const),
        how: fc.constantFrom(
          'micro' as const,
          'settle' as const,
          'tick' as const
        ),
        n: fc.integer({ min: 1, max: 4 }),
      }),
    }
  );
};

const ids = (events: readonly { id: string }[]) => events.map((e) => e.id);

type Reinsert = SimWorld['reinserted'][number];
// Both are expected (see sim-world): a lost answer is indistinguishable from
// a push that never landed; a push racing its own device's undo is deleted
// again by that device. The quiescent checks make sure it is.
const isExcusedReinsert = (r: Reinsert) => r.ackLost || r.ownUndo;
const describeReinserts = (rs: readonly Reinsert[]) =>
  rs.map((r) => r.id + ' by ' + r.by).join(', ');

/** Once a delete lands, no other device writes the id back: a stale one must
 *  drop it instead. */
const checkReinserts = (world: SimWorld) => {
  const resurrected = world.reinserted.filter((r) => !isExcusedReinsert(r));
  expect(
    describeReinserts(resurrected),
    'deleted on the server, then pushed back'
  ).toBe('');
};

/** Holds after every action, whatever the network is doing. */
const checkStep = (world: SimWorld) => {
  checkReinserts(world);
  for (const tab of world.liveTabs()) {
    const shown = ids(tab.log.getSnapshot().events);
    // Replay order: strictly ascending ids, so no duplicates either.
    for (let i = 1; i < shown.length; i++)
      expect(shown[i - 1]! < shown[i]!, 'log sorted by id, no duplicates').toBe(
        true
      );
    for (const id of shown)
      expect(
        tab.removed.has(id),
        'an id this tab removed came back: ' + id
      ).toBe(false);
  }
};

/** Holds once everyone is online and the world has gone still. */
const checkQuiescent = async (world: SimWorld) => {
  expect(await world.quiesce(), 'converged within the tick budget').toBe(true);
  checkReinserts(world);
  const server = world.serverEvents();
  const serverIds = new Set(ids(server));
  const retired = new Set(
    world.devices.flatMap((d, i) => (d.retired ? [i] : []))
  );

  // The model: points nobody undid are on the server, undone ones are not.
  for (const [id, author] of world.appended) {
    const undoers = world.undoneBy.get(id);
    if (undoers) {
      // Undone only on devices closed for good before their delete landed
      // (or pushed back by a device that lost its push's answer).
      const isExcused =
        [...undoers].every((d) => retired.has(d)) &&
        (!world.everDeleted.has(id) ||
          world.reinserted.some((r) => r.id === id && isExcusedReinsert(r)));
      if (!isExcused)
        expect(serverIds.has(id), 'undone event resurrected: ' + id).toBe(
          false
        );
    } else {
      // Appended on a device closed for good before it was ever pushed.
      const isExcused = retired.has(author) && !world.everInserted.has(id);
      if (!isExcused) expect(serverIds.has(id), 'event lost: ' + id).toBe(true);
    }
  }
  for (const id of serverIds) expect(world.appended.has(id)).toBe(true);

  const expected = reduce(server);
  for (const tab of world.liveTabs()) {
    const snap = tab.log.getSnapshot();
    expect(snap.loaded).toBe(true);
    expect(snap.pendingCount).toBe(0);
    // Full events, not just ids: ts and payload survive the round trip.
    expect(snap.events).toEqual(server);
    expect(reduce(snap.events)).toEqual(expected);
  }
  // Replay is a pure function of the log.
  expect(reduce(structuredClone(server))).toEqual(expected);

  for (const dev of world.live()) {
    expect(await world.storedEvents(dev)).toEqual(server);
    const tombstones = (await world.storedTombstones(dev)) ?? [];
    for (const id of tombstones) {
      expect(world.undoneBy.has(id), 'tombstone never undone: ' + id).toBe(
        true
      );
      expect(serverIds.has(id), 'tombstoned id on the server: ' + id).toBe(
        false
      );
    }
    const replay = await loadReplayEvents(
      world.fake.connect().client,
      dev.store,
      SIM_MATCH
    );
    expect(reduce(replay)).toEqual(expected);
  }
  return server;
};

const runScenario = async (world: SimWorld, actions: readonly SimAction[]) => {
  try {
    for (const action of actions) {
      await world.run(action);
      checkStep(world);
    }
    const server = await checkQuiescent(world);
    // Reopening every device afterwards changes nothing.
    await world.reloadAll();
    const again = await checkQuiescent(world);
    expect(again).toEqual(server);
  } finally {
    world.dispose();
    await settle();
    vi.clearAllTimers();
  }
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('devices with one tab each converge, losing and resurrecting nothing', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.boolean(),
      fc.array(actionArb(3, 1), { maxLength: 40, size: 'max' }),
      async (useToken, actions) => {
        const world = createSimWorld({ devices: 3, tabs: 1, useToken });
        await runScenario(world, actions);
      }
    ),
    { numRuns, seed }
  );
}, 120_000);

// Two tabs per device (shared store, BroadcastChannel).
test('devices with two tabs each converge, losing and resurrecting nothing', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.boolean(),
      fc.array(actionArb(2, 2), { maxLength: 40, size: 'max' }),
      async (useToken, actions) => {
        const world = createSimWorld({ devices: 2, tabs: 2, useToken });
        await runScenario(world, actions);
      }
    ),
    { numRuns, seed }
  );
}, 120_000);

// ─── Regressions ────────────────────────────────────────────────────────────
// Minimal deterministic cases for bugs the simulation found.

describe('simulation regressions', () => {
  const MATCH = 'm1';
  const OWNER = 'u1';
  const start = {
    type: 'match.start',
    serverSide: 'A',
    serverCourt: 'right',
  } as const;
  let fake: FakeSupabase;
  const logs: { dispose(): void }[] = [];

  const open = (options: Partial<EventLogOptions> & { deviceId: string }) => {
    const log = createEventLog({
      matchId: MATCH,
      supabase: fake.connect().client,
      store: createMemoryStore(),
      newId: sequentialIds(options.deviceId),
      ...options,
    });
    logs.push(log);
    log.start();
    return log;
  };
  const idsOf = (log: {
    getSnapshot(): { events: readonly { id: string }[] };
  }) => ids(log.getSnapshot().events);

  beforeEach(() => {
    fake = new FakeSupabase();
    // One account signed in on every device: each may write the table.
    fake.signIn(OWNER);
    fake.seedMatch({ id: MATCH, owner_id: OWNER });
  });
  afterEach(() => {
    for (const log of logs.splice(0)) log.dispose();
  });

  // A point confirmed (realtime INSERT, or the device's own push answer)
  // while a fetch was in flight used to be forgotten when the older answer
  // came back, and pushed back after an undo elsewhere.
  test('fetch race: a point confirmed while a fetch is in flight is not pushed back after an undo elsewhere', async () => {
    const viewerPeer = fake.connect();
    const viewer = open({ deviceId: 'viewer', supabase: viewerPeer.client });
    const scorer = open({ deviceId: 'scorer' });
    await Promise.all([viewer.whenLoaded(), scorer.whenLoaded()]);
    const a = scorer.append(start);
    await settle();
    // The viewer's retry tick fetches; the answer is slow to come back.
    viewerPeer.holdResponses(
      { kind: 'select', table: 'events' },
      { onlyNext: true }
    );
    const pass = viewer.reconcile();
    await settle();
    // Meanwhile a point arrives over realtime, and is undone. The viewer's
    // socket blips, so the delete announcement doesn't reach it.
    const b = scorer.append({ type: 'point', side: 'A' });
    await settle();
    expect(idsOf(viewer)).toEqual([a.id, b.id]);
    fake.realtime = false;
    scorer.replace([a]);
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    // The scorer's tombstone would delete it again on the INSERT echo; with
    // the scorer closed for good, nothing does.
    scorer.dispose();
    fake.realtime = true;
    // The fetch answers from before the point; the INSERT's confirmation
    // must survive it.
    viewerPeer.releaseResponses();
    await pass;
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
  });

  // A point relayed to a sibling tab over BroadcastChannel used to stay
  // unconfirmed there; undone on another device while that tab's socket was
  // down (a backgrounded mobile tab), it was pushed back on reconnect.
  test('cross-tab: a tab does not push back a sibling-relayed point undone on another device', async () => {
    const store = createMemoryStore();
    const hub = createMemoryChannelHub();
    const tabA = open({ deviceId: 'phone', store, channelFactory: hub });
    const tabB = open({
      deviceId: 'phone',
      store,
      channelFactory: hub,
      newId: sequentialIds('phone-b'),
    });
    const laptop = open({ deviceId: 'laptop' });
    await Promise.all([
      tabA.whenLoaded(),
      tabB.whenLoaded(),
      laptop.whenLoaded(),
    ]);
    const a = tabA.append(start);
    await settle();
    fake.realtime = false; // tab B's socket is down; it misses the INSERT
    const b = tabA.append({ type: 'point', side: 'A' });
    await settle();
    expect(idsOf(tabB)).toEqual([a.id, b.id]); // over BroadcastChannel only
    await laptop.reconcile();
    expect(idsOf(laptop)).toEqual([a.id, b.id]);
    laptop.replace([a]); // the undo; its announcement is lost too
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
    laptop.dispose(); // closed for good: no tombstone left to fight back
    fake.realtime = true;
    await tabB.reconcile(); // the socket rejoins
    await settle();
    expect(fake.eventIds(MATCH)).toEqual([a.id]);
  });

  // A tab that opened while its sibling scored offline used to miss the
  // BroadcastChannel message (it subscribed only after reading the store),
  // then wrote its own log over the shared store: with the scoring tab
  // closed before it synced, the point was gone.
  test('cross-tab: a tab opening while its sibling scores offline keeps the point', async () => {
    fake.remoteInsertEvent({
      id: 'e-000000-start',
      match_id: MATCH,
      ts: 1,
      type: 'match.start',
      payload: { serverSide: 'A', serverCourt: 'right' },
    });
    const store = createMemoryStore();
    const hub = createMemoryChannelHub();
    const connectivity = createTestConnectivity(false);
    const peerA = fake.connect();
    const peerB = fake.connect();
    peerA.offline = true;
    peerB.offline = true;
    const shared = { store, channelFactory: hub, connectivity };
    const tabA = open({ deviceId: 'phone', supabase: peerA.client, ...shared });
    await tabA.whenLoaded();
    const tabB = open({
      deviceId: 'phone',
      supabase: peerB.client,
      newId: sequentialIds('phone-b'),
      ...shared,
    });
    const point = tabA.append({ type: 'point', side: 'A' }); // while B opens
    await settle();
    expect(idsOf(tabB)).toEqual([point.id]);
    tabA.dispose(); // the scoring tab is closed (or killed) before it syncs
    await settle();
    peerB.offline = false;
    connectivity.set(true); // B reconciles, pushes and saves its log
    await settle();
    expect(idsOf(tabB)).toEqual(['e-000000-start', point.id]);
    const reopened = open({ deviceId: 'phone', ...shared });
    await reopened.whenLoaded();
    await settle();
    expect(fake.eventIds(MATCH)).toContain(point.id);
  });
});
