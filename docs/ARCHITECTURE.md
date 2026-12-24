# Scoreboard — Architecture

**Status:** v1.0 draft
**Companion:** [BRD.md](./BRD.md), [PRD.md](./PRD.md)
**Last updated:** 2026-05-05

This document captures the *how*: the engineering decisions, data flow, and architectural primitives that the BRD's *why* and PRD's *what* depend on. Read this before contributing code.

---

## 1. Architectural principles

These are not negotiable in v1. Every other decision follows from them.

1. **Event-sourced.** Match state is *always* computed from an append-only event log. Never store state directly.
2. **Local-first.** Every score tap writes to local storage (IndexedDB) before the network. UI reads from local state synchronously.
3. **Sport-pluggable.** Each sport *family* is a self-contained module under `packages/engine/src/sports/<family>/` with its own event vocabulary and reducer. Within the racquet family, sports share one reducer and differ by `RacquetConfig.scoring` — `rally` (badminton, table tennis), `side-out` (official pickleball: only the serving side scores), and `tennis` (tennis and padel: rallies win points, points win games, games win sets). A new family adds a sibling reducer; a new racquet sport adds a registry entry.
4. **Rendering surfaces from one match state.** The court, the watch link (with its big-screen TV board) and the overlay are different views over the same data; the data layer doesn't know about presentation.
5. **Themes are user-replaceable.** Plain HTML + CSS files with `data-bind` attributes hydrated at runtime. No build step required to author a theme.
6. **Framework-free engine.** `@sb/engine` is pure TypeScript with zero runtime dependencies. It runs in the browser, Capacitor, Node, Cloudflare Workers — anywhere.

If a proposed change violates one of these, it's wrong. Update the principles deliberately, not the implementation incidentally.

## 2. System diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          USER DEVICES                                │
│                                                                     │
│  ┌───────────────┐   ┌───────────────┐   ┌───────────────┐          │
│  │  Phone        │   │  Laptop / OBS │   │  Tablet / TV  │          │
│  │  /m/[id]/     │   │  /m/[id]/     │   │  /m/[id]/     │          │
│  │   control     │   │   overlay     │   │   scoreboard  │          │
│  └──────┬────────┘   └──────┬────────┘   └──────┬────────┘          │
│         │                   │                   │                   │
│         │  Pinia ← engine ← IndexedDB (idb-keyval) ← BroadcastChannel │
│         │                   │                   │                   │
└─────────┼───────────────────┼───────────────────┼───────────────────┘
          │                   │                   │
          │       ▲           │       ▲           │       ▲
          │       │           │       │           │       │
          ▼       │           ▼       │           ▼       │
     ┌────────────────────────────────────────────────────────┐
     │            Supabase Realtime (WebSocket)               │
     │   matches table  ◄─────►  events table (append-only)   │
     │   Row-Level Security                                   │
     └────────────────────────────────────────────────────────┘
```

**Reading top-down:** user devices each render a different surface, share a Pinia store, share local IndexedDB storage (via `idb-keyval`) on the same device, sync across same-device tabs via BroadcastChannel, sync across devices via Supabase Realtime.

**Local-first invariant:** every device's UI reads from its local store. Network is a sync layer, not the source of truth. A device with no internet still works.

## 3. The engine (`packages/engine`)

### 3.1 Sport families

Each sport family is a top-level concept with its own:
- Event vocabulary (`MatchEvent` discriminated union)
- State shape (`MatchState`)
- Configuration shape (e.g., `RacquetConfig`)
- Reducer: `(events, config) => state`

**Scoreboard ships racquet only.** Badminton 21pt + 15pt + table tennis are presets today; tennis and pickleball are wired in the engine and surface as the UI is polished. The `BaseEvent` (id, ts, type) and `BaseState` (matchOver, winner) interfaces are kept generic so a sibling family could be added later without disturbing the racquet stack — but no sibling family is on the roadmap.

### 3.2 Why event-sourced

We chose event-sourcing over mutable state for these specific properties — each one would require significant work in a stored-state architecture:

| Property | How event-sourcing gives it for free |
|---|---|
| Multi-step undo | Trim the event list and re-reduce |
| Match replay (`?at=<ms>`) | Replay events up to the timestamp, return state |
| Conflict resolution across offline devices | Merge two event lists by `[ts, deviceId]`; reduce |
| The score on the match's video | Replay events up to each moment of it |
| Stats and analytics | Aggregate over the event stream |
| Audit log | The event log *is* the audit log |
| No hardcoded game limits | Best-of-N is a config field; events are unbounded |

OpenScoreboard's mutable-state model has none of these properties. Their loops over `for (let gameN = 1; gameN <= 9; gameN++)` are the surface symptom of the deeper problem: stored state forces structural decisions into every consumer.

### 3.3 Reducer contract

```ts
type Reducer<E extends BaseEvent, C, S extends BaseState> = (events: E[], config: C) => S
```

The reducer is **pure**. Same inputs always return the same outputs. No side effects, no time-of-day dependencies (use event timestamps, not `Date.now()` inside the reducer), no I/O.

This purity is what makes `?at=<ms>` work — passing a slice of events through the reducer at any time produces the deterministic state at that moment.

### 3.4 Adding a sport (the contributor path)

1. Create `packages/engine/src/sports/<sport>/` (for racquet variants) or `packages/engine/src/sports/<family>/<sport>/` (for new families)
2. Write a `config.ts` with one or more presets (e.g., `pickleball-classic`, `pickleball-rally`)
3. If the sport fits an existing family, you're done — the family's reducer handles your config
4. If it's a new family, write a `reducer.ts` and a `__tests__/` folder
5. Open a PR with tests passing

## 4. Data layer

### 4.1 Storage targets

Three layers, in order of authority:

1. **In-memory event log** (`@sb/sync`, read through its React hooks) — the UI's source
2. **IndexedDB via `idb-keyval`** (local persistence) — append-only event log per match, one key per match (`sb:events:{matchId}`)
3. **Supabase Postgres** (remote sync target) — canonical source of truth across devices

Writes go local-first: memory → IndexedDB (async, non-blocking) → fire-and-forget Supabase upsert. Reads are local-first: the in-memory ref is the UI's source. Pending events (in IDB but not yet confirmed in Supabase) are retried on `online` events and every 10s.

### 4.2 Schema (Postgres)

```sql
-- matches: metadata + config + theme + branding
matches(
  id text primary key,                 -- ULID
  created_at timestamptz,
  updated_at timestamptz,
  owner_id uuid?,                      -- null for anonymous; user_id arrives v2
  sport_family text,                   -- 'racquet'
  sport_preset text,                   -- 'badminton-21', 'badminton-15', ...
  config jsonb,                        -- RacquetConfig or family-specific
  theme_id text,
  colors jsonb,                        -- { a: '#ea580c', b: '#1d4ed8' }
  started_at bigint?,                  -- ms since epoch
  tournament_id text?,                 -- forward-compat for grouping
  court_label text?, round text?, category text?, scheduled_at bigint?, venue text?
);

-- events: append-only log
events(
  id text primary key,                 -- ULID
  match_id text references matches,
  device_id text,                      -- offline merge tie-break
  ts bigint,                           -- ms since epoch (Date.now() at write)
  type text,                           -- 'point' | 'undo' | 'walkover' | ...
  payload jsonb,                       -- everything except id, ts, type
  inserted_at timestamptz
);

-- tournaments: v1 grouping container
tournaments(
  id text primary key,
  name text,
  theme_id text,
  colors jsonb,
  sponsor_logo_url text?,
  created_at timestamptz
);
```

### 4.3 ULID, not UUID

Event and match IDs are **ULIDs**, not UUIDs:
- Sortable by creation time (database scans stay efficient)
- Globally unique (no collision risk across offline devices)
- Lexicographically comparable (string comparison = chronological order)
- 26 characters, URL-safe

This matters for offline-merge: two devices appending events offline can sort their merged streams by ID alone. No clock-skew arbitration needed.

### 4.4 Row-Level Security model *(refined 2026-05-05)*

RLS supports both **anonymous** and **authenticated** scoring against the same DB (Option A — see BRD #30):

- **Read** — public for matches + events. The match ULID is the access token.
- **Anonymous match** (`owner_id IS NULL`) *(revised 2026-12-08)*: no direct writes from any client. `create_match(p_match)` inserts the row and returns its **owner key** (144 bits), kept in IndexedDB on the creating device. The device makes the key and sends it in the payload (`owner_key`), so a create whose answer was lost, or one queued offline, can be sent again: the same id with the same key is the same match *(2026-12-13)*; `update_match`, `delete_match` and the event RPCs check it. Keys live in `match_keys`, which no client role can read; `claim_matches` hands keyed matches to a user who signs in.
- **Owned match** (`owner_id = auth.uid()`):
  - Only the owner can `INSERT` / `UPDATE` / `DELETE` the match row.
  - Only the owner can `INSERT` events into their match.
  - Permission check via `authorize('match.create' | 'match.update.own' | 'match.delete.own')` against `role_permissions`.
- **Roles** — `app_role` ENUM (`admin`, `free`, `pro`) with `app_permission` ENUM. JWT claim `user_role` is injected by the `custom_access_token_hook` Postgres function so RLS can read it cheaply via `auth.jwt() ->> 'user_role'`.

**Profile rows** (`public.users`):
- Signed-in read of display_name + avatar_url only (column grants); anon has no access. No email column (dropped 2026-12-12): the address lives only in `auth.users`, so a changed email leaves no old copy; the own email comes from the auth session.
- Owner-only update (`auth.uid() = id`).
- Auto-created by `handle_new_user()` trigger on `auth.users` insert; pulls `display_name` + `avatar_url` from `raw_user_meta_data` (so Google sign-in pre-populates).

**Storage bucket `avatars`** (public, 2MB, jpeg/png/webp/gif):
- Public read (`bucket_id = 'avatars'`).
- Owner-only write under `{user_id}/...` (folder-name guard via `(storage.foldername(name))[1] = auth.uid()::text`).

Risks intentionally accepted in v1:
- The match URL is watch-only: scoring needs the owner (signed in or holding the owner key), on a club match the club's owner or an admin, or the scorer key below.
- Anonymous matches accumulate; a 30-day GC job (E1.x) cleans them up.

**Scorer key (delegated scoring)** *(revised 2026-12-08)*. A match has at most one scorer key in `match_keys`, minted by the owner through `scorer_key(p_match_id, p_key, p_reset)` and handed over as `?wt=<key>` (QR). `append_event_with_token`, `delete_events_with_token` and `claim_scoring` accept the owner key or the scorer key; the scorer key stops working once the match ends. Reset mints a new key and bumps `matches.keys_reset_at`, so open co-scorer devices re-check with `match_role` and drop to watching.

**Handoff lock (one active scorer at a time).** `matches.active_scorer_device_id` is the soft lock; an AFTER-INSERT trigger on `events` (`events_bump_active_scorer`) flips it to the writing device whenever it changes (no-op when the same device keeps scoring, so realtime stays quiet during normal play). On `/control` the `useScorerActive` composable subscribes to the column and gates every event-emitting handler via `guardActive()`; a non-active device sees a translucent overlay with a "Score from this device" button that calls the `claim_scoring(p_match_id, p_device_id, p_token)` RPC. `claim_scoring` enforces the same access policy as the event RPCs (owner key, signed-in owner, or scorer key + not ended), so a stale invite can't reclaim scoring. Result: simultaneous double-counts go from "best effort dedup" to architecturally impossible — only the active device can write events at any moment.

`POINT_DEDUP_WINDOW_MS = 250ms` in `useEvents.append` stays as a belt-and-braces local guard against fat-finger double-taps on the active device. It is **not** a cross-device dedup; the handoff lock is. Window is short by design — anything longer starts blocking legitimate fast scoring during quick rallies.

Migrations (in chronological order):
1. `20260504000000_initial_schema.sql` — matches + events tables, basic RLS.
2. `20260505000000_users_profile.sql` — public.users.
3. `20260505000001_roles_and_permissions.sql` — ENUMs, user_roles, role_permissions, custom_access_token_hook, authorize(), get_my_permissions(), handle_new_user trigger.
4. `20260505000002_tighten_match_rls.sql` — owner-gated writes for authenticated users.
5. `20260505000003_add_match_metadata_columns.sql` — court_label, round, category, venue.
6. `20260505000004_avatars_storage.sql` — storage bucket + folder-RLS.
7. `20260505000005_handle_new_user_oauth.sql` — pull display_name + avatar from OAuth metadata.
8. `20260505000006_anonymous_matches.sql` — anon-OK insert/update for `owner_id IS NULL` matches + events.
9. `20260522000000_write_tokens.sql` — E2.8 RPCs (`regenerate_write_token`, `append_event_with_token`, `delete_events_with_token`); `matches.write_token` and `matches.ended_at` columns added on `20260504000000`.
10. `20261208000000_match_keys.sql` — owner and scorer keys in `match_keys`; `create_match`, `update_match`, `delete_match`, `claim_matches`, `scorer_key`, `match_role`; drops `write_token`, `regenerate_write_token` and the anon write policies.
11. `20261209000000_hide_user_emails.sql` — column grants on `users` without email; anon loses `users`, `role_permissions`, `claim_matches` and all but read on `dynamic_urls`.
12. `20261223000000_match_rally_shots.sql` — `matches.rally_shots`, how many shots each rally had, by the id of its point; `update_match` changes only the counts given, and they leave `updated_at` as it was.

### 4.5 Sync flow *(refined 2026-05-22 — E1.11 done: IDB-backed offline-first)*

The event log (`packages/sync/src/event-log.ts`) is IDB-first + Supabase-synced, one key per match (`sb:events:{matchId}`).

```
Score tap (any device)
  └──► append() — push event into memory (synchronous, UI repaints)
      ├──► persist to IndexedDB via idb-keyval (async, non-blocking)
      ├──► postMessage to BroadcastChannel `sb-match-{id}` (same-device cross-tab)
      ├──► reportPending() — bump global useSyncStatus count
      └──► fire-and-forget upsert into Supabase events
              ├──► ensureMatchRow() lazy-creates the match row if missing
              │    (owner_id = auth.uid() if signed in, null otherwise)
              ├──► supabase.from('events').upsert(row, { onConflict: 'id',
              │      ignoreDuplicates: true }) — idempotent, retry-safe
              └──► on success: markRemote(id) → pending count decrements

Realtime subscriber (every device that has the URL open)
  └──► supabase.channel(`match:{id}`)
      ├──► on INSERT → upsertLocal(event) + markRemote(id)
      └──► on DELETE → removeLocal(event.id) — handles cross-device undo

replace() (used by undo)
  └──► trim local events
      ├──► persist to IndexedDB
      ├──► broadcast on BroadcastChannel
      ├──► unmarkRemote() the removed ids
      └──► DELETE the diff from Supabase (so OBS overlay on a separate laptop also rolls back)

Initial mount
  └──► readEvents(matchId) — load from IDB → paint
      └──► subscribeBroadcast() + subscribeRealtime()
          └──► reconcile():
              ├──► fetchRemote() — pull events from Supabase
              ├──► pull: merge any remote-only events into local
              ├──► remoteIds = set from fetch; pending = local − remote
              └──► push: upsert local-only events sequentially; stop on
                   first failure (back off until next retry tick)
          └──► startRetryLoop() — every 10s while pending, re-run reconcile()
          └──► watch(online) — re-run reconcile() when the network returns
```

**Why diff-based reconciliation (no per-event sync state).** The "pending queue" is computed: `localEvents − remoteIds`. We never persist a `synced` flag — IDB has the events, Supabase has the canonical set, the diff is the queue. Self-healing across reloads: a fresh mount fetches Supabase, recomputes the diff, pushes whatever is missing. Survives tab crashes, race conditions, and partial writes without invariant bookkeeping.

**Idempotent inserts.** Both write paths are safe to retry on the same event id:
- Direct path: `.upsert(row, { onConflict: 'id', ignoreDuplicates: true })`.
- RPC path (`append_event_with_token`): server-side `on conflict (id) do nothing`.

**Same-device cross-tab sync** still uses BroadcastChannel — faster than going through Supabase Realtime when both tabs are on the same machine. Lifted from OpenScoreboard's `getBroadcastChannelName.ts` pattern.

**Cross-device undo in `@sb/sync` (React port).** A filtered postgres_changes DELETE never arrives (without `REPLICA IDENTITY FULL` the old record holds only the id, so `match_id=eq.…` can't match), so the deleting device announces the ids on a Realtime broadcast (`events-deleted` on `match-events:{id}`) once the delete lands; receivers re-check the ids against the server before dropping anything, since anyone with the URL can broadcast.

**Stable per-browser device id** (`localStorage:sb:device-id`) is included on every event row (`device_id` column) for provenance + debugging. Kept in localStorage (not IDB) because it must be readable synchronously at module init.

**Global pending pill.** `useSyncStatus` is a module-scoped reactive store fed by `useEvents.reportPending()`. `AppHeader` renders a `SyncStatusPill` showing "Syncing N…" (online with pending) or "Offline — N queued" (offline with pending). The pill hides when `total === 0`.

**Native storage.** The Capacitor app runs the web build, so the event log stays in the WebView's IndexedDB as in a browser; the diff-based reconciliation logic is unchanged.

## 5. The three rendering surfaces

All three surfaces:
- Subscribe to the same `match-{id}` data
- Run the same engine reducer
- Render different *views* of the resulting state

### 5.1 Control (`/m/[id]/control`)
- Scorekeeper's phone, full-screen (`layout: false`). Desktop caps width at `max-w-md` with side scrim.
- **Two team rows.** Each row: centered header strip (team label · score · games-won pips · `MATCH PT`/`GAME PT` badge) above a 2-cell tap area (left court | right court). Tap any cell of a team to add a point. Whole-row inset ring for game/match point or last-point winner.
- **Doubles:** each cell shows whichever partner is currently in that court, via `state.partnerOnRight` (see §5.1.1). Pill on the cell whose court matches `state.serverCourt`.
- **Singles:** name shown in only the active cell — server's court for the serving team, diagonal opposite for the receiver. Other cell is empty but tappable.
- **Sub-bar** above the rows: previous-game scorelines, `INTERVAL` badge, tap-to-edit format chip.
- **Sheets** (open via `⋯` or specific affordances): events list, match-state actions (timeout / walkover / retirement / default), format pickers (points-per-game + match length), score correction.
- Wake-lock + haptics. Writes events; reads its own writes via the same Realtime subscription as overlays.

#### 5.1.1 BWF doubles partner tracking
`state.partnerOnRight: { a: 1 | 2; b: 1 | 2 }` records which slot of each team is currently in their right service court. Initial state: both teams' slot-1 in right court (BWF Law 8). On a "won on serve" point, the serving team's flag toggles (partners swap courts). On a "won as receiver" point, no swap. A new game starts each team as it started the last one (`state.startsOnRight`). Partners who trade places once the match has begun are logged (`partners.swap`), so the slots stay the same people all match; before that, and under tennis scoring, the scorer trades their names in the `matches` row instead. The current server's slot is derived as `serverCourt === 'right' ? partnerOnRight[team] : (partnerOnRight[team] === 1 ? 2 : 1)` — exactly the canonical rotation `a1 → b2 → a2 → b1 → a1` from BWF docs.

#### 5.1.2 Per-match metadata flow
`/new` writes `localStorage:sb:meta:{id}` (`{ sport, isDoubles, teamNames, players: { a1, a2, b1, b2 } }`) and `localStorage:sb:format:{id}` (`{ preset, gamesToWin }`). The control surface reads both on mount; the format key is also written when the operator changes format mid-match.

### 5.2 Overlay (`/m/[id]/overlay`)
- OBS / Streamlabs / Streamyard browser source
- Transparent background
- Renders one of the OSS overlay themes (e.g., Broadcast Classic)
- Read-only; subscribes to events, never writes
- Designed for 1920×1080 output; theme handles smaller sizes

### 5.3 Watch link in landscape (`/m/[id]`)
- The watch link on a landscape viewport (venue TV, laptop, a tablet or phone on its side) renders one fixed board, the Chair TV board (`TvBoard` from `@sb/themes-react`); themes and `matches.scoreboard_theme_id` are overlay-only since #43
- Opaque background, fullscreen, screen kept awake
- Read-only

### 5.4 Theme runtime

A theme is `index.html` + `index.css` + `theme.manifest.json`. The HTML uses two attribute conventions:

```html
<span data-bind="games.last.a">0</span>
<div data-show="servingSide==A,serverCourt==right">⬤</div>
```

*(Superseded: themes are React components in `packages/themes-react`.)* The original plan was a ~50-line runtime that:
1. Loads the theme HTML into the page
2. Walks the DOM for `data-bind` and `data-show` attributes
3. Subscribes those nodes to reactive state changes
4. Updates `textContent` (for `data-bind`) or `display` (for `data-show`)

Themes never load JavaScript. CSP forbids external font/image loads in v1 to prevent malicious themes.

## 6. The dynamic-URL feature

**Inspired by OpenScoreboard.** A single URL (e.g., `/d/abc123`) that resolves to whichever match is currently bound. The OBS browser source URL never changes; the operator binds the next match from the dashboard.

Schema:
```sql
dynamic_urls(
  id text primary key,                 -- ULID
  owner_id uuid not null,              -- signed-in only
  name text not null,                  -- operator-facing label
  current_match_id text?,
  first_bound_at timestamptz?,         -- null = never bound
  created_at, updated_at
);
```

**Signed-in only**, unlike the rest of the app: a permanent URL whose id lives only in localStorage is not recoverable if site data is cleared, and an ownerless row would need a permissive rebind policy — acceptable for a throwaway anonymous match URL, not for one that is reused on air. Anonymous scoring and `/m/{id}/overlay` are unaffected.

RLS is deliberately asymmetric: **read is public-by-id** (OBS's browser is never authenticated), **writes are owner-only**. Middleware gates `/d/*` but keeps `/d/*/overlay` public.

Resolution: `/d/[id]/overlay` reads `dynamic_urls.current_match_id` and subscribes to Realtime UPDATE. Rebinding double-buffers — the outgoing match stays on air until the incoming one's events, meta, and theme have all loaded, then they crossfade — because the overlay inherits each match's own theme, and themes differ in size and anchor position. `first_bound_at` gates one-time auto-bind on match creation.

## 7. Multi-tenancy strategy (v3 forward-compat)

The container is the **club** (2026-12-11, #41), which replaces the planned `networks` table:
- `clubs`: owner, name, the sports it plays and the player list as jsonb (`[{ id, name, isRemoved? }]`). Only the owner reads or writes the rows; anyone with the id reads one club through `get_club()` (security definer). Club ids are on their matches, which anyone can read, so a club link is as public as a match link.
- `matches.club_id` (cascade) and `matches.club_players` (the club player id per slot). A club match is an ordinary match owned by the club's owner, so the anonymous sweep never touches it; a trigger refuses a `club_id` whose club the match's owner doesn't own.
- A typed-in result is `create_match` plus two events (`match.start`, `score.correct`) and `ended_at`; replay summarizes it like any match.
- `club_members` (2026-12-12, #64): an account linked to one club player (`(club_id, user_id)` and `(club_id, player_id)` unique), with a `role`: `player` or `admin` (set by the owner with `set_club_role()`, #67). Players link through `join_club()`, or add their own name with `join_club_as_new()` (once per account per club, kept in `club_added_names` through unlinking), with the club's join key, kept in `club_keys` (no table grants; the owner reads or resets it with `club_join_key()`). `get_club_members()` shows anyone the links (name and avatar); only the club's owner also gets the start of each email (`ra•••@gmail.com`). Removing a name from `clubs.players` drops its link (trigger). Linking alone grants no write.
- Club roles (2026-12-12, #67) are read live from the database, never put in the login token: `club_role(club)` is `owner` (`clubs.owner_id`), `admin` or `player`. `match_role()` gives a club's owner and admins `owner` on its matches, so the event RPCs, `update_match`, `delete_match` and `scorer_key` follow; owner keys count for nothing on club matches (a removed admin's device keeps no rights), the scorer key still does. `create_match` takes a club match only from the club's owner or an admin and makes the club's owner its owner. Admins add names through `add_club_players()` (only adds); the client writes a club match's events through the RPCs with an empty key and asks the server for its role, re-checking when a write is refused.
- Later: more roles through `club_members.role`; subdomain routing would map to a club.

## 8. Performance targets (from PRD §3.10)

| Metric | Target |
|---|---|
| p95 score-tap-to-overlay-update (local) | < 300ms |
| p95 cross-device latency (Supabase Realtime) | < 800ms |
| Initial page load on 4G | < 2.5s TTI |
| Engine reducer over a 200-event match | < 5ms |
| Bundle size for engine + control critical path | < 200KB gzipped |
| Lighthouse PWA score (mobile) | ≥ 90 |

**Optimization budget:** if the reducer ever exceeds 5ms for a typical match, we cache the latest reduced state in Dexie keyed on the last event ID. Don't pre-optimize.

## 9. Security model

### 9.1 Threat model

| Threat | v1 mitigation |
|---|---|
| Match URL leaked → unauthorized read | Not a threat; matches are public-by-URL by design |
| Match URL leaked → unauthorized writes | The URL is watch-only; writes need the owner key, the signed-in owner, or the scorer key |
| Owned match URL leaked → unauthorized writes | Owner-only writes via RLS; co-scorer access requires a separate `?wt=` scorer key that the owner can reset |
| Co-scorer link leaked → unauthorized writes | Owner resets the scorer key (`scorer_key(…, p_reset => true)`); old links fail at once |
| Removed club admin keeps scoring from a device that started a match | Owner keys count for nothing on club matches; every write checks the account's role live (`club_role`), so it is refused on the next tap |
| Club invite link leaked → a stranger links or adds a name | It grants no writes, and each account adds at most one name; the owner unlinks or removes it and resets the join key (`club_join_key(…, p_reset => true)`); old links fail at once |
| Concurrent scorers double-count a rally | Handoff lock — `matches.active_scorer_device_id` (kept current by trigger on events); only the active device can write events. Inactive devices see a "Score from this device" overlay. Local `POINT_DEDUP_WINDOW_MS` is a same-device fat-finger backstop. |
| Malicious theme code (XSS) | Themes are HTML+CSS only; no `<script>` allowed; CSP forbids external resources; PR review before merge |
| SQL injection | Not a threat; Supabase client uses parameterized queries; we don't write raw SQL |
| Account takeover (v2+) | Supabase Auth handles password hashing, OAuth, MFA |
| Payment fraud (v3) | The payment provider handles PCI; we never see card numbers |
| DDoS on free tier | Supabase tier limits act as natural shedding; Cloudflare in front of `scoreboard.app` |
| PII leakage in error tracking | Sentry configured with no-PII default scope; team names sanitized before send |

### 9.2 What we explicitly do not protect against in v1

- Determined attackers reverse-engineering match URLs (don't put sensitive data in matches)
- Same-device clipboard sniffing (browser security model handles this)
- Targeted social-engineering of an academy admin (v3 adds 2FA)

## 10. Observability

- **Errors:** Sentry, free tier, no PII in default scope
- **Analytics:** Plausible (cookieless), tracks page views + funnel events
- **Performance:** Web Vitals → Plausible custom events
- **Uptime:** UptimeRobot or BetterStack on `scoreboard.app` and Supabase

If `p75 LCP > 4s` for 30 minutes → alert. If error rate > 1% of sessions for 30 minutes → alert. Otherwise stay quiet.

## 11. Deployment

| Component | Where | Why |
|---|---|---|
| `apps/web` | Cloudflare Workers | TanStack Start deployed by Void from GitHub Actions; pages render in the browser and the Worker serves the shell (Netlify serves the static build until the domain moves) |
| `apps/mobile-native` | App Store + Play Store (built in Xcode / Android Studio) | Capacitor 8 shell around `apps/web`'s `vp build --mode native` bundle; see its README |
| Ball tracking files | Cloudflare R2, a private bucket | The model and its runtime, in neither the repo nor a build: the Worker sends them to admins only (`/api/tracking/*` checks the sign-in), and a device keeps them |
| Supabase project | Supabase managed | Postgres + Realtime + Auth as one service |
| `@sb/engine` | npm | Public consumption from third-party apps |
| og:image rendering | Netlify Edge Functions or Supabase Edge Functions | Satori-based PNG generation |
| Stale-match cleanup cron | Supabase Edge Function, nightly | Cost containment |

## 12. Auth + roles

Auth is **optional**. Anonymous scoring is the default; sign-in unlocks ownership, profile, history-eligibility, and primes the `pro` role for v2.

**Stack:** `supabase-js` with its default localStorage session. Email confirmation on, branded templates in `supabase/templates/`. Google OAuth wired but `enabled = false` (UI button rendered disabled).

**Client:** the Zustand auth store (`apps/web/src/stores/auth.ts`) holds the user, role and permissions; route guards (`beforeLoad`, `lib/access.ts`) are allowlist-based — anonymous-OK on `/`, `/m/*`, `/d/*`, `/auth/*`; everything else requires sign-in.

**SQL** (migration `20260505000001_roles_and_permissions`):
- `app_role` ENUM: `admin`, `free`, `pro`. `app_permission` ENUM (8 perms).
- `user_roles` + `role_permissions` tables, seeded.
- `custom_access_token_hook(event jsonb)` injects `user_role` into JWT claims.
- `authorize(permission)` — RLS helper reading `auth.jwt() ->> 'user_role'`.
- `get_my_permissions()` RPC — returns the role's permission list for the client.
- `handle_new_user()` trigger — creates `public.users` row + grants default `free` role; pulls `display_name` + `avatar_url` from `raw_user_meta_data` (Google auto-populates).

**Account deletion:** `/profile` → `DeleteAccountCard` removes the avatar files, then calls the `delete_my_account()` RPC (security definer, caller-only), which deletes the user's matches (events cascade) and the `auth.users` row in one transaction; profile, roles and dynamic URLs cascade. Required by App Store 5.1.1(v) / Play.

**Avatar upload:** the profile card → `browser-image-compression` (≤200KB / ≤512px / WebP) → `supabase.storage.from('avatars').upload(`{userId}/{ts}.{ext}`)` → `public.users.avatar_url`. Bucket is public-read, owner-write under `{user_id}/...` (folder-prefix RLS in migration `20260505000002_avatars_storage`).

## 13. Monorepo + apps split

`apps/web` (Vite + TanStack Start + shadcn/ui with the `ui-sdk` base) replaced the Nuxt app `apps/app` at the 2026-12 cutover. `apps/mobile-native` (Capacitor 8) is the native app: it wraps `apps/web`'s `--mode native` build (assets in the binary, no service worker, production backend from `apps/web/native.env`), behind the `isNative` build-time constant that gates every `@capacitor/*` import. URLs that leave the phone use `publicOrigin()`, `https://usescoreboard.app`, since the WebView's own origin is the phone. New web bundles reach the phones as live updates (`@capgo/capacitor-updater` in manual mode, nothing sent to Capgo): the app reads `/ota/{nativeVersion}.json` from that origin, downloads the zip and switches to it on its next cold start, or at once when the user taps Update now; only builds with the same native dependencies (`nativeVersion` in `native-build.json`, a hash of the shell's installed packages: a change to native source or config alone leaves it as it was) are offered a bundle. So the web and the phones share one copy of the screens. Framework-free code (`packages/engine`, `packages/shared`) is shared by all of them. `apps/web`'s match data layer is `packages/sync` (`@sb/sync`): a framework-free core with injected storage, channel and connectivity seams (so a native app can reuse it) plus React bindings; it merges the per-match row composables into one store with one realtime channel. Court geometry (each sport's lines to scale, service stations, who stands where, serve arrow) is `packages/court` (`@sb/court`), plain TypeScript so the web court and the broadcast themes draw the same court. The app's behaviour (preferences, the scorer's actions, the viewer, links, layout rules, auth form rules) is `packages/app` (`@sb/app`): React hooks behind an `AppPlatform` adapter `apps/web` provides (storage, toast, haptics, share, public origin), with no DOM imports; a lint rule keeps platform imports out of the shared packages. The match's video can show the ball's path, found on the device by the RacketVision tracking model in a worker (ONNX Runtime on WebGPU, `features/tracking/ball-tracker.worker.ts`): for admins only, until the licence of the model's weights is settled. Shots are counted from that path by plain rules, with no second model (`features/tracking/count-shots.ts`): a shot is where the shuttle's flight suddenly turns up or back the other way, and the court is worked out from where the shuttle was seen.

## 14. Open architectural questions

1. **Where does the og:image render?** Netlify Edge Function (closer to user) vs Supabase Edge Function (closer to data). Recommendation: Netlify, since most reads are anonymous and don't need DB context beyond the match row.
2. **Bundle splitting strategy.** Each surface (match page / overlay) is its own route; the router code-splits them. The match's video loads with the first file picked. Verify after v1 implementation that the overlay route doesn't pull in control-only code (it shouldn't need haptics, wake-lock, etc.).
3. **Realtime subscription cost at scale.** Supabase Realtime free tier: 200 concurrent connections. Each viewer of an overlay is a connection. For a match with 1,000 viewers, we'd hit limits. Mitigation: read-only viewers can poll the match-card og:image cache (1Hz) instead of subscribing. Implement only if a real match exceeds 100 concurrent viewers.
