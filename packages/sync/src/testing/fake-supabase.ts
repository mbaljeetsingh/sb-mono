// In-memory stand-in for the slice of SupabaseClient<Database> that @sb/sync
// uses: PostgREST query chains over three tables, the four RPCs, realtime
// postgres_changes channels and auth sessions. Mutations echo to matching
// realtime channels (like Supabase does, to the writer too), and failures,
// latency gates and "offline" can be injected per call.

import type { Database } from '@sb/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

type TableName = 'matches' | 'events' | 'dynamic_urls';
type Row = Record<string, unknown> & { id: string };
type FakeError = { message: string; code: string };
type Result = { data: unknown; error: FakeError | null };

export type Operation = {
  kind: 'select' | 'insert' | 'upsert' | 'update' | 'delete' | 'rpc';
  table?: TableName;
  rpc?: string;
  payload?: unknown;
  args?: Record<string, unknown>;
};

type Failure = {
  match: Partial<Pick<Operation, 'kind' | 'table' | 'rpc'>>;
  error: FakeError;
  times: number;
};

export const networkError: FakeError = {
  message: 'TypeError: Failed to fetch',
  code: '',
};
export const rlsError: FakeError = {
  message: 'new row violates row-level security policy',
  code: '42501',
};

type Binding = {
  event: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
  table: string;
  filter?: string;
  callback: (payload: { new: unknown; old: unknown }) => void;
};
type BroadcastBinding = {
  event: string;
  callback: (message: { payload: unknown }) => void;
};

class FakeChannel {
  bindings: Binding[] = [];
  broadcasts: BroadcastBinding[] = [];
  statusCallback: ((status: string) => void) | null = null;
  subscribed = false;
  readonly topic: string;
  constructor(
    readonly name: string,
    private readonly owner: FakeSupabase,
    /** Which simulated client (device) opened it — broadcasts skip the sender's client unless `self`. */
    readonly clientId: number,
    readonly broadcastSelf: boolean
  ) {
    this.topic = `realtime:${name}`;
  }

  on(
    type: 'postgres_changes' | 'broadcast',
    spec: Record<string, unknown>,
    callback: (payload: never) => void
  ) {
    if (this.subscribed)
      throw new Error(`cannot add ${type} callbacks after subscribe()`);
    if (type === 'broadcast') {
      this.broadcasts.push({
        event: String(spec.event),
        callback: callback as BroadcastBinding['callback'],
      });
    } else {
      const { event, table, filter } = spec as Omit<Binding, 'callback'>;
      this.bindings.push({
        event,
        table,
        filter,
        callback: callback as Binding['callback'],
      });
    }
    return this;
  }

  async send(message: { type: 'broadcast'; event: string; payload: unknown }) {
    this.owner.broadcast(this, message);
    return 'ok' as const;
  }

  subscribe(callback?: (status: string) => void) {
    this.subscribed = true;
    this.statusCallback = callback ?? null;
    this.owner.defer(() => {
      if (this.owner.channels.has(this)) this.statusCallback?.('SUBSCRIBED');
    });
    return this;
  }
}

const matchesFilter = (filter: string | undefined, row: Row | undefined) => {
  if (!filter) return true;
  if (!row) return false;
  const [column, rest] = filter.split('=');
  const value = rest?.replace(/^eq\./, '');
  return column !== undefined && String(row[column]) === value;
};

class Query implements PromiseLike<Result> {
  private kind: Operation['kind'] | null = null;
  private filters: ((row: Row) => boolean)[] = [];
  private payload: unknown;
  private returning = false;
  private single = false;
  private orderBy: { column: string; ascending: boolean } | null = null;
  private ignoreDuplicates = false;

  constructor(
    private readonly owner: FakeSupabase,
    private readonly table: TableName
  ) {}

  select(_columns?: string) {
    if (this.kind) this.returning = true;
    else this.kind = 'select';
    return this;
  }
  insert(row: unknown) {
    this.kind = 'insert';
    this.payload = row;
    return this;
  }
  upsert(row: unknown, opts: { ignoreDuplicates?: boolean } = {}) {
    this.kind = 'upsert';
    this.payload = row;
    this.ignoreDuplicates = !!opts.ignoreDuplicates;
    return this;
  }
  update(patch: unknown) {
    this.kind = 'update';
    this.payload = patch;
    return this;
  }
  delete() {
    this.kind = 'delete';
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((r) => r[column] === value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[column]));
    return this;
  }
  is(column: string, value: null) {
    this.filters.push((r) => (r[column] ?? null) === value);
    return this;
  }
  order(column: string, { ascending = true }: { ascending?: boolean } = {}) {
    this.orderBy = { column, ascending };
    return this;
  }
  maybeSingle() {
    this.single = true;
    return this;
  }

  // oxlint-disable-next-line unicorn/no-thenable -- PostgREST query builders are thenables; this mimics one.
  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<A | B> {
    return this.run().then(onFulfilled, onRejected);
  }

  private async run(): Promise<Result> {
    const result = await this.execute();
    await this.owner.responseGate({
      kind: this.kind ?? 'select',
      table: this.table,
    });
    return result;
  }

  private async execute(): Promise<Result> {
    const kind = this.kind ?? 'select';
    const op: Operation = { kind, table: this.table, payload: this.payload };
    const failure = await this.owner.enter(op);
    if (failure) return { data: null, error: failure };
    const rows = this.owner.table(this.table);
    const matching = () =>
      [...rows.values()].filter((r) => this.filters.every((f) => f(r)));
    let data: Row[] = [];
    switch (kind) {
      case 'select': {
        data = matching().map((r) => ({ ...r }));
        if (this.orderBy) {
          const { column, ascending } = this.orderBy;
          data.sort(
            (a, b) =>
              (String(a[column]) < String(b[column]) ? -1 : 1) *
              (ascending ? 1 : -1)
          );
        }
        break;
      }
      case 'insert':
      case 'upsert': {
        for (const row of [this.payload].flat() as Row[]) {
          if (
            this.table === 'events' &&
            !this.owner.mayWrite(String(row.match_id))
          ) {
            return { data: null, error: rlsError };
          }
          if (rows.has(row.id)) {
            if (kind === 'insert')
              return {
                data: null,
                error: { message: 'duplicate key', code: '23505' },
              };
            if (this.ignoreDuplicates) continue;
          }
          const error = this.owner.insertRow(this.table, row);
          if (error) return { data: null, error };
          data.push(row);
        }
        break;
      }
      case 'update': {
        // RLS: owned matches are owner-only; filtered rows silently don't update.
        for (const row of matching()) {
          if (this.table === 'matches' && !this.owner.mayWrite(row.id))
            continue;
          data.push(
            this.owner.updateRow(
              this.table,
              row.id,
              this.payload as Partial<Row>
            )
          );
        }
        break;
      }
      case 'delete': {
        for (const row of matching()) {
          const matchId =
            this.table === 'events' ? String(row.match_id) : row.id;
          if (this.table !== 'dynamic_urls' && !this.owner.mayWrite(matchId))
            continue;
          this.owner.deleteRow(this.table, row.id);
          data.push(row);
        }
        break;
      }
      default:
        break;
    }
    if (kind !== 'select' && !this.returning)
      return { data: null, error: null };
    if (this.single) return { data: data[0] ?? null, error: null };
    return { data, error: null };
  }
}

export class FakeSupabase {
  /** match_keys: no client can read it; only the functions below use it. */
  readonly keys = new Map<string, { owner: string; scorer: string | null }>();
  readonly tables: Record<TableName, Map<string, Row>> = {
    matches: new Map(),
    events: new Map(),
    dynamic_urls: new Map(),
  };
  readonly channels = new Set<FakeChannel>();
  readonly operations: Operation[] = [];
  private failures: Failure[] = [];
  private gate: Promise<void> | null = null;
  private responseHold: Promise<void> | null = null;
  private releaseHold: (() => void) | null = null;
  private holdMatch: Partial<Pick<Operation, 'kind' | 'table'>> | null = null;
  private holdOnlyNext = false;
  private openGate: (() => void) | null = null;
  private clock = Date.parse('2026-01-01T00:00:00Z');
  /** Every request fails with a network error while true. */
  offline = false;
  /** Echo mutations to realtime channels. */
  realtime = true;
  uid: string | null = null;
  private authListeners = new Set<(event: string, session: unknown) => void>();

  readonly auth = {
    getSession: async () => ({
      data: { session: this.uid ? { user: { id: this.uid } } : null },
      error: null,
    }),
    onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
      this.authListeners.add(cb);
      return {
        data: {
          subscription: { unsubscribe: () => this.authListeners.delete(cb) },
        },
      };
    },
  };

  /** Typed view for code under test. */
  get client(): SupabaseClient<Database> {
    return this as unknown as SupabaseClient<Database>;
  }

  from(table: TableName) {
    return new Query(this, table);
  }

  /** Another device on the same backend: its own channels, shared tables. */
  connect(): FakeSupabase {
    const peer = Object.create(this) as FakeSupabase;
    Object.defineProperty(peer, 'clientId', { value: ++FakeSupabase.clients });
    return peer;
  }
  private static clients = 0;
  readonly clientId: number = 0;

  channel(
    name: string,
    opts: { config?: { broadcast?: { self?: boolean } } } = {}
  ) {
    const channel = new FakeChannel(
      name,
      this,
      this.clientId,
      !!opts.config?.broadcast?.self
    );
    this.channels.add(channel);
    return channel;
  }

  getChannels() {
    return [...this.channels].filter((c) => c.clientId === this.clientId);
  }

  broadcast(from: FakeChannel, message: { event: string; payload: unknown }) {
    if (!this.realtime) return;
    const targets = [...this.channels].filter(
      (c) =>
        c.subscribed &&
        c.topic === from.topic &&
        (c.clientId !== from.clientId || from.broadcastSelf)
    );
    const copy = structuredClone(message.payload);
    this.defer(() => {
      for (const c of targets)
        for (const b of c.broadcasts)
          if (b.event === message.event) b.callback({ payload: copy });
    });
  }

  async removeChannel(channel: FakeChannel) {
    this.channels.delete(channel);
    return 'ok' as const;
  }

  async rpc(name: string, args: Record<string, unknown>): Promise<Result> {
    const failure = await this.enter({ kind: 'rpc', rpc: name, args });
    if (failure) return { data: null, error: failure };
    const raise = (message: string): Result => ({
      data: null,
      error: { message, code: 'P0001' },
    });
    const match = this.tables.matches.get(String(args.p_match_id));
    const ok = (data: unknown = null): Result => {
      // The call ran; its answer never arrived.
      const lost = this.lostAnswers.get(name) ?? 0;
      if (lost === 0) return { data, error: null };
      this.lostAnswers.set(name, lost - 1);
      return { data: null, error: networkError };
    };
    const denied = (message: string): Result => ({
      data: null,
      error: { message, code: '42501' },
    });
    const role = this.roleOf(
      String(args.p_match_id),
      args.p_key ?? args.p_token
    );
    // assert_can_score: the owner always, a scorer until the match ends.
    const scoreDenied = () =>
      role === 'owner'
        ? null
        : role === 'scorer'
          ? match?.ended_at
            ? raise('match has ended; scorer keys are revoked')
            : null
          : denied('not allowed to score this match');
    switch (name) {
      case 'match_role':
        return ok(role);
      case 'create_match': {
        const { owner_key: given, ...row } = args.p_match as Row & {
          owner_key?: string;
        };
        if (this.tables.matches.has(row.id)) {
          // The same id with the same key: this call, sent again.
          if (given && this.keys.get(row.id)?.owner === given) return ok(given);
          return {
            data: null,
            error: { message: 'duplicate key', code: '23505' },
          };
        }
        const key = given ?? `owner-${row.id}`;
        this.seedMatch(
          { ...(row as { id: string }), owner_id: this.uid },
          { owner: key }
        );
        this.emit(
          'matches',
          'INSERT',
          this.tables.matches.get(row.id),
          undefined
        );
        return ok(key);
      }
      case 'update_match': {
        if (!match) return raise('match not found');
        if (role !== 'owner') return denied('not the owner of this match');
        const { owner_id: _o, id: _i, ...patch } = args.p_patch as Row;
        if (patch.rally_shots) {
          // Only the counts given change, and null takes one away.
          const shots = Object.entries({
            ...(match.rally_shots as object | null),
            ...(patch.rally_shots as object),
          });
          patch.rally_shots = Object.fromEntries(
            shots.filter(([, count]) => count !== null)
          );
        }
        return ok(this.updateRow('matches', match.id, patch));
      }
      case 'delete_match': {
        if (role !== 'owner') return denied('not the owner of this match');
        if (match) this.deleteRow('matches', match.id);
        return ok();
      }
      case 'claim_matches': {
        if (!this.uid) return denied('sign in to claim matches');
        const ids = args.p_match_ids as string[];
        const keys = args.p_keys as string[];
        let claimed = 0;
        ids.forEach((id, i) => {
          const m = this.tables.matches.get(id);
          if (
            m &&
            m.owner_id === null &&
            this.keys.get(id)?.owner === keys[i]
          ) {
            this.updateRow('matches', id, { owner_id: this.uid });
            claimed++;
          }
        });
        return ok(claimed);
      }
      case 'scorer_key': {
        if (!match) return raise('match not found');
        if (role !== 'owner') return denied('not the owner of this match');
        const keys = this.keys.get(match.id) ?? { owner: '', scorer: null };
        if (!keys.scorer || args.p_reset) {
          keys.scorer = `scorer-${Math.random().toString(36).slice(2, 10)}`;
          this.keys.set(match.id, keys);
          if (args.p_reset)
            this.updateRow('matches', match.id, { keys_reset_at: this.now() });
        }
        return ok(keys.scorer);
      }
      case 'append_event_with_token':
      case 'delete_events_with_token': {
        const refused = scoreDenied();
        if (refused) return refused;
        if (name === 'append_event_with_token') {
          if (!this.tables.events.has(String(args.p_event_id))) {
            this.insertRow('events', {
              id: String(args.p_event_id),
              match_id: args.p_match_id,
              device_id: args.p_device_id,
              ts: args.p_ts,
              type: args.p_type,
              payload: args.p_payload,
            });
          }
        } else {
          for (const id of args.p_event_ids as string[]) {
            const ev = this.tables.events.get(id);
            if (ev && ev.match_id === args.p_match_id)
              this.deleteRow('events', id);
          }
        }
        return ok();
      }
      case 'claim_scoring': {
        if (!match) return raise('match not found');
        const refused = scoreDenied();
        if (refused) return refused;
        this.updateRow('matches', match.id, {
          active_scorer_device_id: args.p_device_id,
          active_scorer_at: this.now(),
        });
        return ok();
      }
      default:
        return raise(`unknown rpc ${name}`);
    }
  }

  // ─── Test controls ──────────────────────────────────────────────────────

  /** Run the next `times` calls of an RPC, then lose their answers: the
   *  caller sees a network error for a call that landed. */
  loseAnswers(rpc: string, times = 1) {
    this.lostAnswers.set(rpc, times);
  }
  private lostAnswers = new Map<string, number>();

  /** Fail the next `times` operations matching `match`. */
  fail(match: Failure['match'], error: FakeError = networkError, times = 1) {
    this.failures.push({ match, error, times });
  }

  /** Run requests but hold their responses until `releaseResponses()` —
   *  a fetch answered from a snapshot that is stale by the time it arrives. */
  holdResponses(
    match: Partial<Pick<Operation, 'kind' | 'table'>> = {},
    { onlyNext = false }: { onlyNext?: boolean } = {}
  ) {
    this.holdMatch = match;
    this.holdOnlyNext = onlyNext;
    if (!this.responseHold) {
      this.responseHold = new Promise((resolve) => {
        this.releaseHold = resolve;
      });
    }
  }
  releaseResponses() {
    this.holdMatch = null;
    this.releaseHold?.();
    this.responseHold = null;
    this.releaseHold = null;
  }
  async responseGate(op: Pick<Operation, 'kind' | 'table'>) {
    const match = this.holdMatch;
    const held =
      !!match &&
      (Object.keys(match) as (keyof typeof op)[]).every(
        (k) => match[k] === op[k]
      );
    if (!this.responseHold || !held) return;
    const hold = this.responseHold;
    // onlyNext: this response waits, later ones pass.
    if (this.holdOnlyNext) this.holdMatch = null;
    await hold;
  }

  /** Hold every request until `resume()`. */
  pause() {
    if (!this.gate) {
      this.gate = new Promise((resolve) => {
        this.openGate = resolve;
      });
    }
  }
  resume() {
    this.openGate?.();
    this.gate = null;
    this.openGate = null;
  }

  signIn(uid: string | null) {
    this.uid = uid;
    for (const cb of this.authListeners)
      cb(uid ? 'SIGNED_IN' : 'SIGNED_OUT', uid ? { user: { id: uid } } : null);
  }

  /** Re-deliver SUBSCRIBED to every channel, as after a socket reconnect. */
  rejoinAll() {
    for (const channel of this.channels) channel.statusCallback?.('SUBSCRIBED');
  }

  /** A match row plus its keys (owner key `owner-{id}` unless given). */
  seedMatch(
    row: Partial<Database['public']['Tables']['matches']['Row']> & {
      id: string;
    },
    keys: { owner?: string; scorer?: string | null } = {}
  ) {
    this.keys.set(row.id, {
      owner: keys.owner ?? `owner-${row.id}`,
      scorer: keys.scorer ?? null,
    });
    const full = {
      active_scorer_at: null,
      active_scorer_device_id: null,
      category: null,
      colors: {},
      config: { gamesToWin: 1 },
      court_label: null,
      created_at: this.now(),
      ended_at: null,
      event_name: null,
      is_doubles: false,
      overlay_theme_id: 'broadcast-classic',
      owner_id: null,
      players: {},
      rally_shots: null,
      round: null,
      sport_family: 'racquet',
      sport_preset: 'badminton-21',
      started_at: null,
      team_name_a: null,
      team_name_b: null,
      updated_at: this.now(),
      venue: null,
      keys_reset_at: null,
      ...row,
    };
    this.tables.matches.set(row.id, full);
    return full;
  }

  /** Simulate another device's direct write (with realtime echo). */
  remoteInsertEvent(row: {
    id: string;
    match_id: string;
    ts: number;
    type: string;
    payload?: Record<string, unknown>;
  }) {
    this.insertRow('events', {
      id: row.id,
      match_id: row.match_id,
      device_id: 'other-device',
      ts: new Date(row.ts).toISOString(),
      type: row.type,
      payload: row.payload ?? {},
    });
  }

  eventIds(matchId: string) {
    return [...this.tables.events.values()]
      .filter((e) => e.match_id === matchId)
      .map((e) => e.id)
      .sort();
  }

  count(match: Partial<Operation>) {
    return this.operations.filter((op) =>
      (Object.keys(match) as (keyof Operation)[]).every(
        (k) => op[k] === match[k]
      )
    ).length;
  }

  /** Deliver a realtime payload to matching bindings, bypassing the tables. */
  deliver(
    table: TableName,
    event: 'INSERT' | 'UPDATE' | 'DELETE',
    payload: { new?: unknown; old?: unknown }
  ) {
    for (const c of this.channels) {
      for (const b of c.bindings) {
        if (b.table === table && (b.event === event || b.event === '*'))
          b.callback({ new: payload.new ?? {}, old: payload.old ?? {} });
      }
    }
  }

  // ─── Internals (used by Query) ──────────────────────────────────────────

  /** Direct-write RLS: the signed-in owner only; everyone else writes
   *  through the key-checked functions. */
  mayWrite(matchId: string) {
    const match = this.tables.matches.get(matchId);
    return !!match && match.owner_id !== null && match.owner_id === this.uid;
  }

  /** Club admins by club id: on that club's matches they are the owner. */
  clubAdmins = new Map<string, Set<string>>();

  /** match_role: what a caller with this key (and the session) may do. A
   *  club match takes its owner and admins by account and ignores owner keys. */
  roleOf(matchId: string, key: unknown): 'owner' | 'scorer' | null {
    const match = this.tables.matches.get(matchId);
    if (!match) return null;
    if (match.owner_id !== null && match.owner_id === this.uid) return 'owner';
    const clubId = typeof match.club_id === 'string' ? match.club_id : null;
    if (clubId && this.uid && this.clubAdmins.get(clubId)?.has(this.uid))
      return 'owner';
    const keys = this.keys.get(matchId);
    if (!key || !keys) return null;
    if (!clubId && key === keys.owner) return 'owner';
    if (key === keys.scorer) return 'scorer';
    return null;
  }

  now() {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  defer(fn: () => void) {
    void Promise.resolve().then(fn);
  }

  table(name: TableName) {
    return this.tables[name];
  }

  async enter(op: Operation): Promise<FakeError | null> {
    this.operations.push(op);
    if (this.gate) await this.gate;
    await Promise.resolve();
    if (this.offline) return networkError;
    const index = this.failures.findIndex((f) =>
      (Object.keys(f.match) as (keyof Failure['match'])[]).every(
        (k) => f.match[k] === op[k]
      )
    );
    if (index === -1) return null;
    const failure = this.failures[index]!;
    failure.times--;
    if (failure.times <= 0) this.failures.splice(index, 1);
    return failure.error;
  }

  insertRow(table: TableName, row: Row): FakeError | null {
    if (table === 'events' && !this.tables.matches.has(String(row.match_id))) {
      return { message: 'violates foreign key constraint', code: '23503' };
    }
    const stored = {
      ...row,
      ...(table === 'events' ? { inserted_at: this.now() } : {}),
    };
    this.tables[table].set(row.id, stored);
    this.emit(table, 'INSERT', stored, undefined);
    if (table === 'events') {
      // events_bump_active_scorer
      const match = this.tables.matches.get(String(row.match_id));
      if (match && match.active_scorer_device_id !== row.device_id) {
        this.updateRow('matches', match.id, {
          active_scorer_device_id: row.device_id,
          active_scorer_at: this.now(),
        });
      }
    }
    return null;
  }

  updateRow(table: TableName, id: string, patch: Partial<Row>): Row {
    const current = this.tables[table].get(id)!;
    const next = {
      ...current,
      ...patch,
      // Shots counted later, and nothing else, don't make it the latest match.
      ...(table === 'matches' &&
      Object.keys(patch).some((column) => column !== 'rally_shots')
        ? { updated_at: this.now() }
        : {}),
    } as Row;
    this.tables[table].set(id, next);
    this.emit(table, 'UPDATE', next, current);
    return { ...next };
  }

  deleteRow(table: TableName, id: string) {
    const current = this.tables[table].get(id);
    this.tables[table].delete(id);
    if (table === 'matches') {
      for (const [eid, ev] of this.tables.events)
        if (ev.match_id === id) this.tables.events.delete(eid);
    }
    this.emit(table, 'DELETE', undefined, current);
  }

  emit(
    table: TableName,
    event: 'INSERT' | 'UPDATE' | 'DELETE',
    next: Row | undefined,
    old: Row | undefined
  ) {
    if (!this.realtime) return;
    const subject = next ?? old;
    // Like Supabase with default replica identity: DELETE carries only the key,
    // and UPDATE leaves out a big value that didn't change.
    const isLeftOut = (column: string, value: unknown) =>
      event === 'UPDATE' &&
      value === old?.[column] &&
      (JSON.stringify(value)?.length ?? 0) > 2_000;
    const payload = {
      new: Object.fromEntries(
        Object.entries(next ?? {}).filter((entry) => !isLeftOut(...entry))
      ),
      old: old ? (event === 'DELETE' ? { id: old.id } : { ...old }) : {},
    };
    const targets = [...this.channels].flatMap((c) =>
      c.subscribed
        ? c.bindings.filter(
            (b) =>
              b.table === table &&
              (b.event === event || b.event === '*') &&
              matchesFilter(b.filter, subject)
          )
        : []
    );
    this.defer(() => {
      for (const b of targets) b.callback(payload);
    });
  }
}
