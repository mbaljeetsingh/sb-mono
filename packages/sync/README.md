# @sb/sync

Local-first match data for Scoreboard: the per-match event log (store → cross-tab → Supabase), the live `matches` row, dynamic-URL bindings and the global sync status. The core is framework-free TypeScript with injected dependencies, so the web app and a future native app share it; React bindings live in `@sb/sync/react`.

| Entry point      | Contents                                                    |
| ---------------- | ----------------------------------------------------------- |
| `@sb/sync`       | `createSyncClient`, the stores, pure helpers, types         |
| `@sb/sync/react` | `SyncProvider` and hooks (`useSyncExternalStore`)           |
| `@sb/sync/idb`   | `createIdbStore()` — IndexedDB `KeyValueStore` (idb-keyval) |
| `@sb/sync/web`   | `broadcastChannelFactory`, `browserConnectivity`            |

## Setup (web)

```tsx
import { createIdbStore } from '@sb/sync/idb';
import { SyncProvider } from '@sb/sync/react';
import { broadcastChannelFactory, browserConnectivity } from '@sb/sync/web';

<SyncProvider
  supabase={supabase} // SupabaseClient<Database>
  store={createIdbStore()}
  deviceId={deviceId} // stable per install (sb:device-id)
  channelFactory={broadcastChannelFactory}
  connectivity={browserConnectivity}
>
  <App />
</SyncProvider>;
```

Seams: `KeyValueStore` (async `get/set/del/keys`; `createMemoryStore()` for tests), `CrossTabChannelFactory` (optional), `Connectivity` (`isOnline()`, `subscribe(cb)`). Nothing in the core touches DOM globals.

## Hooks

Every hook takes a match id (or `null` → an idle, empty snapshot). Components on the same id share one instance and one realtime channel, ref counted; an unused instance lingers 1 s before disposal so StrictMode and route changes don't restart it.

- `useEventLog(matchId, { writeToken? })` → `{ events, loaded, pendingCount, append, replace, clear }`. Pass `writeToken` (from `access.writeToken`) on /control; leave it undefined on read-only surfaces.
- `useMatchState(matchId, { writeToken? })` → the above plus `state`, `config`, `preset`. Reduced with the row's preset, match length and doubles flag, so every surface computes the same score. `loaded` waits for the events _and_ the row.
- `useMatchRow(matchId, { presentedToken? })` → `{ status, loaded, row, meta, format, theme, scorer, isEnded, startedAt, authUid, deleted, access, names, updateMeta, updateFormat, updateTheme, setEnded, claimScoring, regenerateWriteToken, refresh }`.
- `useSyncStatus()` → `{ total, hasPending, byMatch }` for the header pill.
- `useDynamicBinding(dynamicId)` → `{ matchId, loaded }`.
- `useSyncClient()` → the client, for `markCreated`, `listScoredMatchIds`, `claimAnonymousMatches(uid)`, `deleteMatch`, `loadReplayEvents`.

## Event log semantics

- **Local first.** `append` updates memory synchronously, then the store (`sb:events:{id}`), sibling tabs, and a fire-and-forget idempotent push (upsert `ignoreDuplicates`, or `append_event_with_token` with a write token). Ids are monotonic ULIDs; the log is sorted by id.
- **Reconcile** diffs ids with Supabase: merges remote-only events, pushes local-only ones sequentially (a retryable error stops the pass, a terminal SQLSTATE error skips the event). A local event that was confirmed on the server before and is missing from the fetch was undone on another device while this one missed the announcement: it is checked by id, then dropped and tombstoned, never pushed back. A failed fetch or check changes nothing, and the check is retried until it gets through. It runs on start, on every realtime (re)join, when connectivity returns, when the write token changes, every 10 s while anything is unconfirmed, and once a minute otherwise (a lost broadcast is caught even while the socket stays up). Overlapping triggers coalesce.
- **`loaded`** turns true after the first reconcile, even offline. Gate "is this match fresh?" decisions (the /control `match.start` bootstrap) on it.
- **`pendingCount`** = local events Supabase hasn't confirmed (0 until loaded); also reported to the global sync status. The confirmed ids of local events persist (`sb:confirmed:{id}`), so after a reload, offline, only never-confirmed events count and "undone elsewhere" stays distinguishable from "never pushed".
- **Undo** (`replace`/`clear`) tombstones removed ids (`sb:tombstones:{id}`, persisted) before deleting them remotely. Tombstoned ids are never merged back from a fetch, realtime or a sibling tab; a tombstoned id that reappears remotely is deleted again; failed deletes retry until a fetch confirms them.
- **Cross-device deletes** travel as a realtime broadcast (`events-deleted` on `match-events:{id}`) sent once the delete lands. Anyone who can open a match can broadcast on its topic, so receivers treat an announcement as a hint: they re-check the ids against the server and drop only events that are gone and were confirmed (never an unpushed local one). Postgres-changes DELETEs can't be filtered by `match_id` without `REPLICA IDENTITY FULL`, and unfiltered ones would reach every viewer of every match.
- **Fat-finger guard:** a same-side `point` within 250 ms (absolute difference) of another is dropped and the kept event returned.
- **`sb:scored:{id}`** is set by `append` and `markCreated` only — never by realtime — so watch-only screens don't list or claim the match.

## Match row semantics

One fetch plus one realtime channel (INSERT / UPDATE / DELETE) per match. Writers UPDATE only their own columns and never upsert (only /new creates rows): `updateMeta` (names, players, doubles, tournament fields; trimmed, blanks → null), `updateFormat` (`sport_preset`, `config.gamesToWin`), `updateTheme`, `setEnded` (`ended_at`). Edits apply optimistically and stay applied against unrelated realtime rows until their UPDATE settles; a failed or RLS-filtered update rolls back and rejects with `MatchUpdateError`. Rows older than the one held (by `updated_at`) are ignored.

`resolveWriteAccess(snapshot, presentedToken)` (exposed as `access`) mirrors the server rules: anonymous match → anyone; owner → direct writes, even after the end; token holder → RPC path until the token rotates or the match ends; deleted → nobody; loading → optimistic. `scorer.isActive` is true while nobody holds the active-scorer slot or when this device does; `claimScoring(token)` calls `claim_scoring`.

## Not here

UI copy and display (theme names, toasts), `?wt=` parsing and its `sessionStorage` mirror, debouncing form input, and app-level device prefs (e.g. clearing `sb:control-layout:{id}` after `deleteMatch`) belong to the app.

## Tests

`pnpm --filter @sb/sync test` runs against an in-memory fake Supabase (`src/testing/fake-supabase.ts`: tables, RLS-ish rules, RPCs, realtime echo and broadcast, injectable failures and latency). `SB_INTEGRATION=1 pnpm --filter @sb/sync test` also runs a two-device test against the local stack (`pnpm supabase:start`).
