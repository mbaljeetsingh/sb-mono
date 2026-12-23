# @sb/mobile-native

Capacitor 8 shell that wraps `apps/web` for the App Store and Play Store
(ROADMAP E2.9). No UI code lives here: `apps/web` is the product, and this
package holds only the native projects and the tooling that builds them.
It replaced the previous app (1.1.x) on 2026-12-11, so the web and the
phones share one copy of the screens. Modeled on
`~/Code/np-mono/apps/mobile-native`, single-brand.

| | |
|---|---|
| Bundle / application id | `com.beejaysoft.scoreboard` (the existing listings, permanent) |
| Version | 1.2.4 |
| iOS project | `ios/App/App.xcodeproj` (Swift Package Manager, no CocoaPods) |
| Android project | `android/` (JDK 21) |
| App links | `https://usescoreboard.app`: `/m/{id}` (and the old `/control`, `/saved`), `/c/{id}`, `/new`, `/clubs`, `/history`, `/profile` |

## Workflow

The web bundle and the native copy must move together: `cap sync` copies
whatever `apps/web/dist-native` currently holds. Use the paired script:

```bash
pnpm build:native                              # at the root: vp build --mode native → cap sync
pnpm --filter @sb/mobile-native open:ios       # then ⌘R in Xcode
pnpm --filter @sb/mobile-native open:android
```

`capacitor.config.ts` refuses to sync a web build or a bundle pointed at a
local Supabase (checked via the `native-build.json` stamp). For an on-device
loop against local Supabase, build with `NATIVE_DEV=1` on both steps.

Icons and splash come from `assets/` (`pnpm assets` regenerates them).

## Release

Native versions move only on store uploads, never with the web
`package.json`: iOS `MARKETING_VERSION` + `CURRENT_PROJECT_VERSION` (Xcode
project), Android `versionName` + `versionCode` (`android/app/build.gradle`).
The build number / versionCode must go up on every upload.

**1.2.0 follows the previous app's builds**, whose last build was 7 on both
stores, so 1.2.0 starts at build 8.

**Updating from 1.1.x starts the phone fresh.** The previous app kept its
data in native storage (MMKV and the keychain), which the WebView can't read, so after the
update people are signed out, and what lived only on the phone stays behind:
anonymous matches (their owner keys and `sb:scored` history), recent
players, and any points not yet synced. Signing in brings an account's
matches back. Accepted for 1.2.0 with few users; a one-time native migration
reading the MMKV files is the fix if it ever matters.

```bash
pnpm release:native            # production bundle + signed .aab + iOS archive
pnpm release:native --upload   # the same, and the iOS build goes to TestFlight
```

It builds into `~/Desktop/sb-builds-<date>/` (`scripts/release.mjs`): the
`.aab` for Play Console (Internal testing → Create new release), the
`.xcarchive`, and the xcodebuild logs. Without `--upload` it prints the
command that uploads that archive later. `--skip-ios` / `--skip-android`
build one platform. By hand, the same is `pnpm build:native`, then Xcode
Product → Archive → Distribute, and `./gradlew bundleRelease` in `android/`
with `JAVA_HOME=$(/usr/libexec/java_home -v 21)`.

Release builds on both platforms refuse a bundle that isn't a production
native build (`verify-native-bundle`: Gradle task and Xcode run-script
phase), since neither path goes through `cap`. Android release builds also
refuse to run unsigned (`android/release-signing.gradle`): the upload
keystore lives outside the repo at
`~/.config/beejaysoft/keys/scoreboard-keystore.properties` (setup in
`android/keystore.properties.example`), so it survives worktrees. Play only
accepts that same upload key, the one the 1.1.x builds were signed with.

Ship to TestFlight / Play internal testing first; real-device QA happens there.

### Live updates

Web-only changes reach installed apps without a store release
(`@capgo/capacitor-updater`, manual mode, nothing sent to Capgo; see
`apps/web/src/app/live-update.ts`). The app asks
`https://usescoreboard.app/ota/{nativeVersion}.json` for
`{ id, url, checksum }` (sha256 of the zip), downloads the zip in the
background and switches to it on the next cold start, or when the user taps
Update now (never offered on the court; the page reloads where it is). A bundle whose JavaScript doesn't start
is rolled back. `nativeVersion` is a hash of this package's installed
dependencies (`native-build.json`): adding, removing or upgrading a plugin or
Capacitor needs a store release, and phones on an older build get no more
live updates until they install it.

The More sheet's version line shows where it stands: the short bundle id
(it changes with every update), "Up to date", or "Update ready" with an **Update now** button.

**Trying one without deploying** (iOS simulator; it reaches `127.0.0.1`):

```bash
pnpm live-update:bundle --origin http://127.0.0.1:8787   # version A, pointed at the local origin
LIVE_UPDATE_LOCAL=1 pnpm --filter @sb/mobile-native sync # copy it in, allowing http; then ⌘R in Xcode
# change something you can see in apps/web
pnpm live-update:bundle --origin http://127.0.0.1:8787 --serve   # version B, served until Ctrl-C
```

Send the app to the background and back: the More sheet shows **Update
now**; tap it, or quit and reopen the app, to load version B.
`--origin` also points share links at that origin, and `LIVE_UPDATE_LOCAL=1`
lets the app download updates over http, so run `pnpm build:native` before
anything else (`pnpm release:native` does it itself).
Store copy, privacy form answers and review notes live in [`store/`](./store/).

## How the native build differs from web

`vp build --mode native` (`apps/web/vite.config.ts` + `native-bundle.ts`)
writes `apps/web/dist-native` from TanStack Start's client build, with the
prerendered document shell as `index.html` (Capacitor serves it for every
path, as the Worker does on the web):

- No service worker: assets are in the binary, and WKWebView can't register
  one on `capacitor://` anyway.
- No analytics: PostHog never starts in the app (`app/client-services.ts`),
  which the store privacy answers rely on.
- Production Supabase and the public app URL from `apps/web/native.env`;
  `NATIVE_DEV=1` builds `--mode native-dev` against `.env` instead.
- `__NATIVE__` (`isNative` in `apps/web/src/lib/native.ts`) is a build-time
  constant that gates every `@capacitor/*` import, so the web bundle stays
  Capacitor-free.
- `native-build.json` records the backend the bundle points at.

## App behavior in the shell

- **Every web surface** is in the app (court, watch link, TV board, overlay,
  profile). It opens on setup (`/new`), not the landing page.
- **Shareable URLs** (watch, overlay, scorer QR codes, auth emails) use
  `publicOrigin()` → `https://usescoreboard.app`. The WebView's own
  origin is the phone itself, useless to OBS on another machine.
- **Screen stays on** on the scoring court and the TV board via
  `@capacitor-community/keep-awake` (OS idle-timer flag), through
  `useWakeLock()`. On web the same hook uses the Wake Lock API.
- **Haptics** on points and undo via `@capacitor/haptics` (the
  `AppPlatform` adapter, `apps/web/src/app/platform.ts`); the web vibrates.
- **Deep links**: on `usescoreboard.app`, `/m/{id}` (watch and co-scorer
  `?wt=` links, and the old `/control` and `/saved` links), a club's
  `/c/{id}`, and `/new`, `/clubs`, `/history` and `/profile` open the
  app when it's installed (iOS Universal Links, Android App Links), and the
  website otherwise. Claimed in `apps/web/public/.well-known/` (served by the
  Cloudflare Worker), `App.entitlements` and `AndroidManifest.xml`; matched by
  `apps/web/src/lib/deep-link.ts`. Change all of them together. The landing
  page, overlay, legal and `/auth/*` links are deliberately left to
  the browser. iOS ignores Universal Links typed into Safari's address bar:
  test from Messages, Notes or a camera QR scan. A page opened in Safari gets
  the Smart App Banner, whose Open hands the app that page (`app-argument`).
  The paths the server file lists reach phones without an app update; Android
  needs one for its manifest.
- **Splash** is held until the app has rendered (`NativeShellEffects`),
  which also matches status-bar icons to the color mode.
- **Social sign-in** (Google, Apple) and store badges are hidden; email and
  password only. Enabling social sign-in needs np-mono's `native-auth.ts`
  deep-link flow (`@capacitor/browser` +
  `com.beejaysoft.scoreboard://auth/callback`, allow-listed in Supabase).
- **Password reset** opens the web `/auth/forgot-password` in the system
  browser: the PKCE verifier lives in the WebView, so a reset link (which
  opens in the browser) can only be completed if it started there.

## Open items

- **Versions**: set 1.2.0 and build numbers above the last 1.1.x upload (see
  Release) in the Xcode project and `android/app/build.gradle`.
- **Signing**: Apple team / provisioning; the Android upload key above.
  Signing material is gitignored; never commit it. Associated Domains is
  already on the App ID.
- **Screenshots**: `store-screenshots/` holds the pre-redesign set; retake
  from 1.2.0.
- **Real-device QA**: keep-awake, haptics, keyboard resize on setup, landscape
  court, offline scoring through a venue WiFi drop, deep links, profile photo
  upload, and a match's video: picking a full-size recording, playing it, and
  saving a clip and the whole match through the share sheet.
