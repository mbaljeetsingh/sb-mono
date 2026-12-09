// A deterministic multi-device world for simulation tests of the event log:
// several devices (each its own store, connectivity and BroadcastChannel hub,
// one or more tabs) on one FakeSupabase, driven by a list of actions. The
// network is adversarial but deterministic: requests can fail (offline), be
// held before the server sees them ("pause") or after it applied them
// ("hold"), and realtime messages wait in a per-tab inbox until delivered or
// are lost when the socket drops. Nothing reads Math.random or the wall clock.

import { getPreset, undoLog } from '@sb/engine';
import { vi } from 'vite-plus/test';
import {
  type EventLog,
  SYNC_RETRY_INTERVAL_MS,
  createEventLog,
} from '../event-log';
import { byId, eventFromRow } from '../remote/events';
import { storageKeys } from '../storage/keys';
import { createMemoryStore } from '../storage/memory';
import type { CrossTabChannelFactory, MatchEvent } from '../types';
import { FakeSupabase } from './fake-supabase';
import { createTestConnectivity, settle } from './helpers';
import { createMemoryChannelHub } from './memory-channel';

export const SIM_MATCH = 'm-sim';
const OWNER = 'u-sim';
export const SIM_PRESET = getPreset('badminton-21');
/** Sorts before every id the devices mint. */
const SEED_START_ID = 'e-000000000-seed';

export const reduce = (events: readonly MatchEvent[]) =>
  SIM_PRESET.reducer([...events], SIM_PRESET.config);

export type SimAction =
  | { kind: 'point'; dev: number; tab: number; side: 'A' | 'B' }
  | { kind: 'undo'; dev: number; tab: number }
  | { kind: 'restart'; dev: number; tab: number }
  | { kind: 'offline'; dev: number }
  | { kind: 'online'; dev: number }
  | { kind: 'socketDown'; dev: number }
  | { kind: 'socketUp'; dev: number }
  | { kind: 'stall'; dev: number; mode: 'pause' | 'hold' }
  | { kind: 'unstall'; dev: number }
  | { kind: 'deliver'; dev: number; tab: number; count: number }
  | { kind: 'reload'; dev: number; tab: number }
  | { kind: 'reconcile'; dev: number; tab: number }
  | { kind: 'retire'; dev: number }
  /** Anyone who can open the match can broadcast on its topic: claim every
   *  id it has seen on the server was deleted. Receivers must check with the
   *  server first. (Only ids that were on the server: a viewer can't know an
   *  unpushed event's id.) */
  | { kind: 'forge' }
  | { kind: 'wait'; how: 'micro' | 'settle' | 'tick'; n: number };

type Tab = {
  peer: FakeSupabase;
  log: EventLog;
  /** Realtime callbacks received but not yet delivered. */
  inbox: (() => void)[];
  /** Ids this tab removed with replace(), plus the device's removals known
   *  when it opened: none may show in its snapshot again. */
  removed: Set<string>;
};

type Device = {
  name: string;
  store: ReturnType<typeof createMemoryStore>;
  hub: CrossTabChannelFactory | undefined;
  connectivity: ReturnType<typeof createTestConnectivity>;
  requestsFail: boolean;
  socketUp: boolean;
  stall: 'none' | 'pause' | 'hold';
  tabs: Tab[];
  /** Every peer any tab of this device used, so stalls can be released. */
  peers: FakeSupabase[];
  retired: boolean;
  removed: Set<string>;
};

export type SimWorld = ReturnType<typeof createSimWorld>;

export const createSimWorld = (opts: {
  devices: number;
  tabs: number;
  /** Co-scorer path (token RPCs) instead of the signed-in owner's direct writes. */
  useToken: boolean;
  trace?: boolean;
}) => {
  const fake = new FakeSupabase();
  if (opts.useToken) {
    fake.seedMatch({ id: SIM_MATCH, owner_id: null });
  } else {
    fake.signIn(OWNER);
    fake.seedMatch({ id: SIM_MATCH, owner_id: OWNER });
  }
  const token = opts.useToken ? 'owner-' + SIM_MATCH : null;

  // Server history, for the model: which ids ever landed / were ever deleted.
  const everInserted = new Set<string>();
  const everDeleted = new Set<string>();
  // Ids deleted from the server and later inserted again, in order, with
  // whether the writer lost its push's answer, and whether the writing tab
  // itself undid the id (a push racing its own undo: it holds the tombstone
  // and deletes it again, as the event log intends).
  const reinserted: {
    id: string;
    by: string;
    ackLost: boolean;
    ownUndo: boolean;
  }[] = [];
  const tabOf = new Map<FakeSupabase, { removed: Set<string> }>();
  // Ids whose push landed but whose answer the pushing log never saw (it was
  // closed first). That device can't tell "deleted since" from "never
  // landed" and pushes again: inherent without server-side tombstones.
  const ackLost = new Set<string>();
  // Per peer: ids it sent a push for (whether or not the row was new).
  const pushedBy = new Map<FakeSupabase, Set<string>>();
  const closedPeers = new Set<FakeSupabase>();
  // Which tab incarnation each peer belongs to, for failure messages.
  const peerLabels = new Map<FakeSupabase, string>();
  const deleteRow = fake.deleteRow.bind(fake);
  // A function, not an arrow: `this` is the device's peer that wrote.
  fake.insertRow = function (this: FakeSupabase, table, row) {
    const error = FakeSupabase.prototype.insertRow.call(this, table, row);
    if (table !== 'events' || error) return error;
    if (everDeleted.has(row.id)) {
      reinserted.push({
        id: row.id,
        by: peerLabels.get(this) ?? '?',
        ackLost: ackLost.has(row.id),
        ownUndo: !!tabOf.get(this)?.removed.has(row.id),
      });
    }
    everInserted.add(row.id);
    if (closedPeers.has(this)) ackLost.add(row.id);
    return error;
  };
  fake.deleteRow = (table, id) => {
    if (table === 'events' && fake.tables.events.has(id)) everDeleted.add(id);
    deleteRow(table, id);
  };
  fake.insertRow('events', {
    id: SEED_START_ID,
    match_id: SIM_MATCH,
    device_id: 'seed',
    ts: new Date(1_000).toISOString(),
    type: 'match.start',
    payload: { serverSide: 'A', serverCourt: 'right' },
  });

  let clock = 1_000_000;
  let seq = 0;
  /** id -> index of the device that appended it. */
  const appended = new Map<string, number>([[SEED_START_ID, -1]]);
  /** id -> devices that removed it with replace(). */
  const undoneBy = new Map<string, Set<number>>();

  const devices: Device[] = [];
  /** Optional step-by-step trace, for diagnosing a counterexample. */
  const trace: string[] = [];
  const note = (peer: FakeSupabase, what: string) => {
    if (opts.trace) trace.push((peerLabels.get(peer) ?? '?') + ' ' + what);
  };

  const wrapPeer = (
    dev: Device,
    tab: Pick<Tab, 'inbox'>,
    peer: FakeSupabase
  ) => {
    const channel = peer.channel.bind(peer);
    peer.channel = ((...args: Parameters<FakeSupabase['channel']>) => {
      const c = channel(...args);
      const on = c.on.bind(c);
      c.on = ((
        type: Parameters<typeof on>[0],
        spec: Parameters<typeof on>[1],
        callback: (payload: never) => void
      ) =>
        on(type, spec, (payload: never) => {
          // A dropped socket loses what arrives while it is down.
          if (!dev.socketUp) return;
          tab.inbox.push(() => {
            const row = (payload as { new?: { id?: unknown } }).new;
            note(
              peer,
              'deliver ' +
                String(spec.event) +
                ' ' +
                JSON.stringify(
                  row?.id ?? (payload as { payload?: unknown }).payload
                )
            );
            callback(payload);
          });
        })) as typeof c.on;
      const send = c.send.bind(c);
      c.send = (async (message: Parameters<typeof send>[0]) => {
        if (dev.socketUp) return send(message);
        return 'ok' as const;
      }) as typeof c.send;
      return c;
    }) as typeof peer.channel;
  };

  // Note what each peer sends (for ackLost and the trace).
  const trackRequests = (peer: FakeSupabase) => {
    const enter = peer.enter.bind(peer);
    const responseGate = peer.responseGate.bind(peer);
    peer.enter = async (op) => {
      const pid = (op.payload as { id?: unknown } | undefined)?.id;
      const pushed =
        op.kind === 'upsert' ? pid : (op.args?.p_event_id ?? undefined);
      if (typeof pushed === 'string') {
        const mine = pushedBy.get(peer) ?? new Set<string>();
        pushedBy.set(peer, mine.add(pushed));
      }
      note(
        peer,
        'send ' +
          op.kind +
          ' ' +
          (op.rpc ?? op.table ?? '') +
          ' ' +
          JSON.stringify(pid ?? op.args?.p_event_id ?? op.args?.p_event_ids)
      );
      return enter(op);
    };
    peer.responseGate = async (op) => {
      await responseGate(op);
      note(peer, 'answer ' + op.kind + ' ' + (op.table ?? ''));
    };
  };

  const applyStall = (peer: FakeSupabase, stall: Device['stall']) => {
    if (stall === 'pause') peer.pause();
    if (stall === 'hold') peer.holdResponses({});
  };

  const openTab = (dev: Device): Tab => {
    const peer = fake.connect();
    peer.offline = dev.requestsFail;
    applyStall(peer, dev.stall);
    dev.peers.push(peer);
    trackRequests(peer);
    peerLabels.set(peer, dev.name + '#' + dev.peers.length);
    const tab = { inbox: [], removed: new Set(dev.removed) } as Omit<
      Tab,
      'peer' | 'log'
    >;
    tabOf.set(peer, tab);
    wrapPeer(dev, tab, peer);
    const log = createEventLog({
      matchId: SIM_MATCH,
      supabase: peer.client,
      store: dev.store,
      deviceId: dev.name,
      channelFactory: dev.hub,
      connectivity: dev.connectivity,
      writeToken: token,
      now: () => clock,
      newId: () => 'e-' + String(++seq).padStart(9, '0') + '-' + dev.name,
    });
    const full: Tab = { ...tab, peer, log };
    log.start();
    return full;
  };

  for (let i = 0; i < opts.devices; i++) {
    const dev: Device = {
      name: 'd' + i,
      store: createMemoryStore(),
      hub: opts.tabs > 1 ? createMemoryChannelHub() : undefined,
      connectivity: createTestConnectivity(true),
      requestsFail: false,
      socketUp: true,
      stall: 'none',
      tabs: [],
      peers: [],
      retired: false,
      removed: new Set(),
    };
    devices.push(dev);
    for (let t = 0; t < opts.tabs; t++) dev.tabs.push(openTab(dev));
  }

  const forger = fake
    .connect()
    .channel('match-events:' + SIM_MATCH, {
      config: { broadcast: { self: false } },
    })
    .subscribe();

  const live = () => devices.filter((d) => !d.retired);

  /** Close a tab. A push it made that it never heard back about is ack-lost. */
  const closeTab = (tab: Tab) => {
    const snap = tab.log.getSnapshot();
    tab.log.dispose();
    closedPeers.add(tab.peer);
    if (snap.loaded && snap.pendingCount === 0) return;
    const shown = new Set(snap.events.map((e) => e.id));
    for (const id of pushedBy.get(tab.peer) ?? [])
      if (shown.has(id)) ackLost.add(id);
  };
  const liveTabs = () => live().flatMap((d) => d.tabs);

  const rejoin = (tab: Tab) => {
    for (const c of fake.channels)
      if (c.clientId === tab.peer.clientId) c.statusCallback?.('SUBSCRIBED');
  };

  const setSocket = (dev: Device, up: boolean) => {
    if (dev.socketUp === up) return;
    dev.socketUp = up;
    if (!up) for (const tab of dev.tabs) tab.inbox.length = 0;
    else for (const tab of dev.tabs) rejoin(tab);
  };

  const setOnline = (dev: Device, online: boolean) => {
    dev.requestsFail = !online;
    for (const peer of dev.peers) peer.offline = !online;
    dev.connectivity.set(online);
    setSocket(dev, online);
  };

  const unstall = (dev: Device) => {
    dev.stall = 'none';
    for (const peer of dev.peers) {
      peer.resume();
      peer.releaseResponses();
    }
  };

  const deliver = (tab: Tab, count = Infinity) => {
    let n = 0;
    while (tab.inbox.length && n < count) {
      tab.inbox.shift()?.();
      n++;
    }
    return n;
  };

  const recordRemoval = (
    devIndex: number,
    tab: Tab,
    before: readonly MatchEvent[]
  ) => {
    const after = new Set(tab.log.getSnapshot().events.map((e) => e.id));
    const dev = devices[devIndex]!;
    for (const e of before) {
      if (after.has(e.id)) continue;
      tab.removed.add(e.id);
      dev.removed.add(e.id);
      const by = undoneBy.get(e.id) ?? new Set<number>();
      by.add(devIndex);
      undoneBy.set(e.id, by);
    }
  };

  const append = (
    devIndex: number,
    tab: Tab,
    event: Parameters<EventLog['append']>[0]
  ) => {
    clock += 1_000;
    const stored = tab.log.append(event);
    if (!appended.has(stored.id)) appended.set(stored.id, devIndex);
    return stored;
  };

  /** Run one action. Inapplicable ones (a retired device, nothing to undo) are no-ops. */
  const run = async (action: SimAction) => {
    if (action.kind === 'forge') {
      void forger.send({
        type: 'broadcast',
        event: 'events-deleted',
        payload: { ids: [...everInserted] },
      });
      return;
    }
    if (action.kind === 'wait') {
      if (action.how === 'micro')
        for (let i = 0; i < action.n; i++) await Promise.resolve();
      else if (action.how === 'settle') await settle();
      else await vi.advanceTimersByTimeAsync(SYNC_RETRY_INTERVAL_MS);
      return;
    }
    const devIndex = action.dev % devices.length;
    const dev = devices[devIndex]!;
    if (dev.retired) return;
    const tabIndex = 'tab' in action ? action.tab % dev.tabs.length : 0;
    const tab = dev.tabs[tabIndex]!;
    switch (action.kind) {
      case 'point':
        append(devIndex, tab, { type: 'point', side: action.side });
        break;
      case 'undo': {
        const before = tab.log.getSnapshot().events;
        if (before.length < 2) break;
        // What the scorer's Undo button does (useControlActions.undo).
        const next = undoLog(before, reduce(before));
        tab.log.replace(next);
        recordRemoval(devIndex, tab, before);
        break;
      }
      case 'restart': {
        // useControlActions.resetMatch: a fresh log.
        const before = tab.log.getSnapshot().events;
        tab.log.replace([]);
        recordRemoval(devIndex, tab, before);
        append(devIndex, tab, {
          type: 'match.start',
          serverSide: 'A',
          serverCourt: 'right',
        });
        break;
      }
      case 'offline':
        setOnline(dev, false);
        break;
      case 'online':
        setOnline(dev, true);
        break;
      case 'socketDown':
        setSocket(dev, false);
        break;
      case 'socketUp':
        setSocket(dev, true);
        break;
      case 'stall':
        if (dev.stall !== 'none') break;
        dev.stall = action.mode;
        for (const t of dev.tabs) applyStall(t.peer, action.mode);
        break;
      case 'unstall':
        unstall(dev);
        break;
      case 'deliver':
        deliver(tab, action.count);
        break;
      case 'reconcile':
        void tab.log.reconcile();
        break;
      case 'reload':
        // Closed and reopened. Let its queued store writes land first: a crash
        // before IndexedDB commits is outside what the log promises.
        closeTab(tab);
        await settle();
        dev.tabs[tabIndex] = openTab(dev);
        break;
      case 'retire':
        // Closed for good. Never the last live device.
        if (live().length < 2) break;
        for (const t of dev.tabs) closeTab(t);
        dev.retired = true;
        await settle();
        break;
    }
  };

  /** Deliver every inbox and let the consequences run, until nothing is queued. */
  const flush = async () => {
    for (let i = 0; i < 50; i++) {
      await settle();
      let n = 0;
      for (const t of liveTabs()) n += deliver(t);
      if (!n) return;
    }
  };

  const serverEvents = (): MatchEvent[] =>
    [...fake.tables.events.values()]
      .filter((r) => r.match_id === SIM_MATCH)
      .map((r) => eventFromRow(r as Parameters<typeof eventFromRow>[0]))
      .sort(byId);

  const signature = () =>
    JSON.stringify({
      server: serverEvents().map((e) => e.id),
      tabs: liveTabs().map((t) => {
        const s = t.log.getSnapshot();
        return [s.loaded, s.pendingCount, s.events.map((e) => e.id)];
      }),
    });

  /**
   * Everyone online, stalls released, sockets up; then retry ticks until the
   * world has been still for longer than the idle full-pass period (6 ticks).
   * Resolves whether it got there.
   */
  const quiesce = async (maxTicks = 40) => {
    for (const dev of devices) unstall(dev);
    for (const dev of live()) setOnline(dev, true);
    await flush();
    let last = '';
    let still = 0;
    for (let i = 0; i < maxTicks && still < 7; i++) {
      await vi.advanceTimersByTimeAsync(SYNC_RETRY_INTERVAL_MS);
      await flush();
      const sig = signature();
      still = sig === last ? still + 1 : 0;
      last = sig;
    }
    return still >= 7;
  };

  const reloadAll = async () => {
    for (const dev of live()) {
      for (let i = 0; i < dev.tabs.length; i++) {
        closeTab(dev.tabs[i]!);
        await settle();
        dev.tabs[i] = openTab(dev);
      }
    }
  };

  const dispose = () => {
    for (const dev of devices) {
      for (const t of dev.tabs) t.log.dispose();
      unstall(dev);
    }
  };

  return {
    fake,
    devices,
    appended,
    undoneBy,
    everInserted,
    everDeleted,
    reinserted,
    trace,
    ackLost,
    live,
    liveTabs,
    run,
    quiesce,
    flush,
    reloadAll,
    serverEvents,
    signature,
    dispose,
    storedEvents: (dev: Device) =>
      dev.store.get<MatchEvent[]>(storageKeys.events(SIM_MATCH)),
    storedTombstones: (dev: Device) =>
      dev.store.get<string[]>(storageKeys.tombstones(SIM_MATCH)),
  };
};
