# Scoreboard — repo guide for Claude

This file is loaded automatically into every Claude session in this repo. Treat it as durable instructions, not a single-conversation note.

## Project at a glance

Scoreboard is a free, open-source live scoring tool for racquet sports (badminton first; tennis / padel / pickleball / table tennis / squash share the engine). Anonymous scoring is allowed; sign-in is optional and unlocks ownership and history.

- **`apps/web`** — the web app (Vite + React + TanStack Start + shadcn/ui on the `ui-sdk` base), deployed to Cloudflare through Void. The landing page at `/`, setup at `/new`, the match page `/m/[id]` (court, watch link, TV board, result and its video), `/m/[id]/overlay` and `/d/[id]/overlay` for OBS, `/profile`, `/obs` (the account's OBS links), `/auth/*`.
- **`apps/mobile-native`** — the iOS and Android app: a Capacitor 8 shell around `apps/web`'s native build (`pnpm build:native`; see its README). No UI code lives there. URLs that leave the phone use `publicOrigin()` (`apps/web/src/lib/native.ts`), never the page origin, which in the shell is the phone itself.

Packages:

- `packages/engine` — pure TS scoring engine: rally, side-out and tennis-tier scoring for every racquet preset. Sport-pluggable, fully tested.
- `packages/sync` — local-first match data (event log in IndexedDB, Supabase sync, the `matches` row), with React hooks in `@sb/sync/react`.
- `packages/themes-react` — the OBS overlay themes and the watch link's TV board.
- `packages/court` — court geometry shared by the web court and the broadcast themes.
- `packages/app` — the app's behaviour (`@sb/app`): React hooks for preferences, the scorer, the viewer and links, behind an `AppPlatform` adapter `apps/web` provides. No DOM imports.
- `packages/shared` — shared types (including the generated Supabase types).

Backend: Supabase (Postgres + Auth + Realtime + Storage). RLS-gated. Anonymous matches (`owner_id IS NULL`) are written only through key-checked RPCs (`create_match`, `update_match`, the event RPCs); see ARCHITECTURE §4.4.

## Dev server

`pnpm --filter @sb/web dev` runs through [portless](https://portless.sh) (Node 24+, see `.nvmrc`) at the stable URL **https://sb-web.localhost** (portless injects `PORT`). In a git worktree the branch name is prepended (`https://<branch>.sb-web.localhost`). The machine-wide 443 proxy is a one-time global install (`portless service install`); `portless list` shows who holds a hostname. The auth redirect allow-list for these origins lives in `supabase/config.toml` (`[auth].additional_redirect_urls`); restart local Supabase after editing it.

## Tooling

[Vite+](https://viteplus.dev) (`vp`, docs in `node_modules/vite-plus/docs`) on pnpm 10. The root `vite.config.ts` holds the repo-wide Oxlint, Oxfmt and pre-commit rules; each app keeps its own build and test config. `pnpm typecheck` / `test` / `build` run every package through `vp run -r`, cached: a package whose inputs haven't changed replays its last result (`--no-cache` forces a run). `pnpm build:native` builds the app's bundle (`vp build --mode native`) and runs `cap sync`. Type checks stay `tsc --noEmit` per package. CI (`.github/workflows/ci.yml`) runs format check, lint with warnings as errors, typecheck, test and build. Tests import from `vite-plus/test`. `pnpm format` formats (Oxfmt, Prettier-compatible). The pre-commit hook is `.vite-hooks/pre-commit`: it regenerates the Supabase types when a migration is staged and formats staged files; `vp config` installs it on `pnpm install`. `apps/web`'s version moves only with `pnpm release`. Lint is type-aware (`no-floating-promises` is an error). A dependency used by more than one package takes its version from the `catalog:` in `pnpm-workspace.yaml`, and pnpm won't install a release younger than a day (`minimumReleaseAge`).

## Authoritative docs

Read these before doing substantial work:

- `docs/BRD.md` — business goals + locked decisions.
- `docs/PRD.md` — surface inventory + behavior specs.
- `docs/ARCHITECTURE.md` — technical structure, threat model, data flow.
- `docs/ROADMAP.md` — phase / epic sequencing.

## Doc maintenance policy

**BRD/PRD are the spec — code follows them, not vice versa. Update docs only when you pivot.**

If the work in front of you is "implement what BRD/PRD already say," the docs don't change. Iterating on layout, alignment, classes, animations, label text, button positions — none of that is a pivot, it's implementation. Don't touch the docs.

A pivot is:

- A locked business decision changing → `BRD.md` (rare; a few times a year).
- A surface added, removed, or fundamentally repurposed → `PRD.md`.
- A new technical concept (new package, new schema, new auth flow, new sync strategy, new third-party service) → `ARCHITECTURE.md`.
- An epic added, completed, moved between phases, or rescoped → `ROADMAP.md`.

If you're not sure whether something is a pivot, default to **no doc update**. Over-updated docs become a changelog no one reads; that's worse than slightly stale docs.

When you do update, do it in the same commit as the code, and keep the entry concise (one sentence per decision, not a paragraph of implementation detail). Implementation details live in code.

## Engine & sync

- **Engine config** is in `packages/engine/src/registry.ts` — every shipped preset maps to `{ config, reducer, sport, displayName, official }`; each sport has its governing body's ruleset (`official: true`) plus shorter club variants. `RacquetConfig.scoring` picks `rally` / `side-out` / `tennis`. Adding a racquet sport = registry entries. New family = sibling reducer + entries. **Preset ids are data** (stored per match, the log is replayed against them) — add ids, never repurpose one.
- **Reducer shape:** event handlers change only what the event decides; `seat()` (who serves/receives, from which court) and `flags()` (game/set/match point) are recomputed after every event. Don't carry derived serve state forward in a handler. `isDoubles` lives on `match.start`.
- **Source of truth = the `matches` row in Supabase.** Meta (team names, players, tournament fields), format (sport_preset + config.gamesToWin) and the overlay theme live in the row and sync across devices via Realtime UPDATE.
- **The event log lives in IndexedDB first** (offline-first: venue WiFi flakes and points must not be lost), then BroadcastChannel for other tabs, then Supabase. Never move it to localStorage.
- **Always run `pnpm --filter @sb/engine test`** after engine or registry changes — it covers every sport's rule set (BWF, ITTF incl. doubles order, USAP side-out, ITF/FIP point tiers and tiebreaks) + match-state events.

## apps/web conventions

Routes: `/` is the landing page (`/?rematch=` forwards to setup with the query), `/new` is setup (`?rematch=` prefills; the Home tab, with the phone tab bar under it like every page but the match; a phone on its side has a Menu instead), `/history` is past matches (a page beside Clubs and Profile), `/m/$id` is the one match page — the court on a device that created or scored the match (`sb:scored`) or presents `?wt=`, the read-only viewer elsewhere (the full-screen TV board on a landscape screen; there is no separate TV scoreboard and themes are overlay-only), the result once over, with the match's video on it (`features/video`, admins only while it's new: a file from the device, never uploaded, lined up with the log by one point per game). `/m/$id` must stay an index route (`routes/m/$id/index.tsx`): a `m/$id.tsx` would become the layout of `/overlay`. `/m/$id/control`, `/m/$id/saved`, `/m/$id/render` and `/d/$id` are redirects that keep the query; `/m/$id/overlay` and `/d/$id/overlay` are unchanged. `/clubs` lists clubs and `/c/$id` is a club's page (an index route, `routes/_app/c/$id/index.tsx`; `?join=` is the owner's invite, which links an account to a name, `?player=` opens a player's stats); `/new?club=` starts a match in a club you own or are an admin of.

**Stack:** Vite + React 19 + TanStack Start (file routes in `src/routes`; Void deploys it to a Cloudflare Worker) · TanStack Query · Zustand · react-hook-form + Zod · shadcn/ui on the `ui-sdk` base + Tailwind 4 · lucide-react · `@sb/sync` (match data) · `@sb/themes-react` (broadcast themes) · `@sb/engine`. Use the `shadcn`, `ui-sdk`, `tanstack-router` and `tanstack-query` skills (user-scope installs, not in the repo: `npx skills add shadcn-ui/ui --skill shadcn -g`, `npx skills add vercel-labs/ui --skill ui-sdk -g`).

**Layout (`apps/web/src`):**
- `routes/` — thin: params, guards (`beforeLoad`), compose a feature screen. No business logic.
- `features/<area>/` — a surface's screen, components and hooks (`control`, `match`, `clubs`, `new-match`…).
- `components/ui/` — generated by the shadcn CLI (`pnpm dlx shadcn@latest add <name>` from `apps/web`). Never hand-edit.
- `components/` — app-wide components (header, footer, tab bar, sport glyph, avatars, sync pill…).
- `hooks/` — generic hooks (`use-local-storage`, `use-wake-lock`, `use-clipboard`, `use-media-query`…; `useOnline` is in `@sb/sync/react`). No hooks library: write new generic hooks here.
- `app/` — the app's wiring to the browser: the `AppPlatform` adapter for `@sb/app` and the services the root layout starts (analytics, the service worker).
- `lib/` — framework-free helpers; logic gets a colocated `*.test.ts`.
- `stores/` — Zustand stores (auth, …). `data/` — Supabase client, query client, query keys, typed queries and mutations. `lib/env.ts` — the only reader of `import.meta.env` (Zod-validated `VITE_*`; `apps/web/env.ts` declares them for Void).

**Code:**
- Files kebab-case (`team-row.tsx`, `use-wake-lock.ts`); components PascalCase, named exports only (route files export `Route`). Booleans `is`/`has`. `import type` for types. No `any`.
- Small function components; split hooks and sub-components out of screens (aim for files under ~250 lines). Prefer composition to boolean-prop piles.
- shadcn primitives over raw HTML (exceptions: full-area tap zones, decorative elements). Use component variants, not ad-hoc classes, for states. Icons from lucide-react; sport icons only via `SportIcon` from `@sb/themes-react`. Toasts via `toast()` from `@/components/ui/toast`; the toaster and tooltip provider live in `routes/__root.tsx`.
- State: server data → TanStack Query (keys in `data/query-keys.ts`); live match data → `@sb/sync/react` hooks; local UI → `useState`/`useReducer`; app-wide client state → Zustand; per-device prefs → `useLocalStorage` (JSON values, keys listed below).
- No `useEffect` for derived state (compute in render or `useMemo`); effects only sync with external systems and always clean up.
- Pages render in the browser (`defaultSsr: false` in `src/start.ts`); the server only sends the document shell (`routes/__root.tsx`), and to admins the tracking files (`routes/api/tracking`), but it imports every route's modules to do so. So no module may touch `window`, `localStorage`, `document` or make random values or timers when it is imported (Workers refuse the last two): do it inside a function or guard with `typeof window`.
- Components never call `supabase.from()` directly — go through `data/` or `@sb/sync`. Only setup (`/new`) and a club's Add result (`saveTypedResult` in `data/clubs.ts`, through `SyncClient.addFinishedMatch`: the row, its two events and its times wait on the device without a connection) create `matches` rows (`createMatch`, the `create_match` RPC); everything else changes the columns it owns through `update_match`.
- URLs that leave the device use `publicOrigin()` (`lib/native.ts`). Native-only code (`@capacitor/*`) sits behind the `isNative` build constant via dynamic import.
- Errors: `catch (error: unknown)`; user-facing failures → toast; background sync → `console.warn`.

**Device storage (all localStorage values JSON):** `sb:device-id`, `sb:theme` (`'light' | 'dark' | 'system'`), `sb:account` (the account last signed in here, with its profile, role and permissions: shown while the session can't be checked offline, forgotten when the server says it is gone; see `stores/saved-account.ts`), `sb:control-sides-swapped:{matchId}` (a view-only device's own turn of the court; the match's ends are the logged `sides.swap` events), `sb:last-format`, `sb:recent-players`, `sb:recent-clubs` (`{ id, name }` of clubs this device opened, for `/clubs`), `sb:last-club` (the club the last match here was started in, or null; setup starts in it), `sb:club-cleared:{clubId}` (the id of the club's latest match when its players were cleared here, on setup's court or in Add result: both start empty until another match is the latest), `sb:render-anchors:{matchId}` (where the match's video lines up with its log, per file and game; null for a game that isn't in it), `sb:rally-shots:{matchId}` (how many shots each point's rally had, counted in the match's video: the result's stats show them without it), `sb:video-player` (what the player of a match's video shows and plays, and so what's in the videos it saves: score, its size, tracking, sound, breaks skipped), `sb:court-color`, `sb:console-panel` (boolean, desktop: the match panel shown or hidden, P), `sb:court-view` (`'side' | 'end'`, desktop only: the scorer's seat, beside the net or behind a baseline; phones and tablets follow how they're held), `sb:live-update` (app only: the plugin's id of a downloaded bundle waiting for the next cold start; `app/live-update.ts`). sessionStorage: `sb:wt:{matchId}` (the scorer key from `?wt=`, see `usePresentedToken`), `sb:club-view:{clubId}` (the club page's filters last shown in this tab, restored when it is opened without a query). Private file storage: `match-video-{id}.mp4` (a match being saved as a video, too big for memory; one per save, deleted some minutes after the next one or after its page is left, `lib/scratch-file.ts`). IndexedDB `sb-query-cache` (`sb:query-cache`: the TanStack Query data history, clubs and the profile last loaded, with the account it was loaded as, so they show offline and never for another account; see `data/query-persist.ts`). IndexedDB `sb-ball-tracks` (`sb:ball-track:2:{name|size}`: where the ball was seen in a match's video, per point, so a video is tracked once on a device). IndexedDB `sb-tracking-files` (`sb:tracking-files:v1`: the model that finds the ball and its runtime, 28 MB from a private bucket, downloaded when an admin first switches tracking on; see `data/tracking-files.ts`). IndexedDB (`@sb/sync`): `sb:events:{matchId}`, `sb:tombstones:{matchId}`, `sb:confirmed:{matchId}` (ids of local events seen on the server; a reopened device drops a confirmed event the server no longer has instead of pushing back a point undone elsewhere), `sb:owner-key:{matchId}` (the match's owner key, made on this device before `create_match` is called so the call can be sent again: this device owns the match; ignored on a club match, where the server decides by account), `sb:match-row:{matchId}` (the last `matches` row seen, so names, format and theme survive a reload offline), `sb:pending-create:{matchId}` (the row of a match started offline, waiting for `create_match`; its events are held until the server has it, and it leaves the device only then), `sb:pending-update:{matchId}` (edits to a match's names, format or theme, and its end, that the server couldn't be reached for: the latest value of each field, shown over the row and sent through `update_match` once back online), `sb:scored:{matchId}` (created or scored on this device; gives it the court on `/m/$id`, and feeds history and claim-on-sign-in).

**Checks before handing work over:** `pnpm typecheck && pnpm test && pnpm build && pnpm lint` (every package; `pnpm --filter <pkg> …` for one). Then run `pnpm --filter @sb/web dev` (https://sb-web.localhost; local Supabase via `pnpm supabase:start`, API http://127.0.0.1:54421, Studio :54423, Mailpit :54424; put the `VITE_*` values listed in `apps/web/env.ts` in `apps/web/.env`) and use the surface you changed.

## When in doubt

Ask one question at a time when scope is ambiguous. The user prefers incremental decisions over batched plans on architecture-level forks.

## Git

Never commit or stage; leave changes unstaged for the owner.
