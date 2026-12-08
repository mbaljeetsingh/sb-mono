# @sb/mobile-native

Capacitor 8 shell that wraps `apps/web` for the App Store and Play Store
(ROADMAP E2.9). No UI code lives here — `apps/web` is the product; this
package holds only the native projects and the tooling that builds them.
The Expo app (`apps/mobile`) replaces it next.
Modeled on `~/Code/np-mono/apps/mobile-native`, single-brand.

| | |
|---|---|
| Bundle / application id | `com.beejaysoft.scoreboard` (permanent after first store upload) |
| iOS project | `ios/App/App.xcodeproj` (Swift Package Manager, no CocoaPods) |
| Android project | `android/` (JDK 21) |

## Workflow

The web bundle and the native copy must move together — `cap sync` copies
whatever `apps/web/dist-native` currently holds. Use the paired script:

```bash
pnpm --filter @sb/mobile-native sync:app       # vite build --mode native → cap sync
pnpm --filter @sb/mobile-native open:ios       # then ⌘R in Xcode
pnpm --filter @sb/mobile-native open:android
```

`capacitor.config.ts` refuses to sync a web build or a bundle pointed at a
local Supabase (checked via the `native-build.json` stamp). For an on-device
loop against local Supabase, build with `NATIVE_DEV=1` on both steps.

Icons and splash come from `assets/` (`pnpm assets` regenerates them). The
current sources were upscaled from the 512px PWA icon — replace
`assets/icon-*.png` and `splash*.png` with 1024px / 2732px masters before
submission.

## Release

Native versions move only on store uploads, never with the web
`package.json`: iOS `MARKETING_VERSION` + `CURRENT_PROJECT_VERSION` (Xcode
project), Android `versionName` + `versionCode` (`android/app/build.gradle`).
Build number / versionCode must go up on every upload.

```bash
pnpm --filter @sb/mobile-native sync:app     # always: clean production bundle

# iOS: Product → Archive (scheme App, "Any iOS Device") → Distribute → App Store Connect
pnpm --filter @sb/mobile-native open:ios

# Android: signed AAB → Play Console
cd apps/mobile-native/android && JAVA_HOME=$(/usr/libexec/java_home -v 21) ./gradlew bundleRelease
# → app/build/outputs/bundle/release/app-release.aab
```

Release builds on both platforms refuse a bundle that isn't a production
native build (`verify-native-bundle` — Gradle task and Xcode run-script
phase), since neither path goes through `cap`. Android release builds also
refuse to run unsigned (`android/release-signing.gradle`): the upload
keystore lives outside the repo at
`~/.config/beejaysoft/keys/scoreboard-keystore.properties` (setup in
`android/keystore.properties.example`), so it survives worktrees.

Ship to TestFlight / Play internal testing first; real-device QA happens there.
Store form answers and review notes live in [`store/`](./store/).

## How the native build differs from web

`vite build --mode native` (`apps/web/vite.config.ts`), into `dist-native`:

- No service worker: assets are in the binary, and WKWebView can't register
  one on `capacitor://` anyway.
- Production Supabase / PostHog / app URL from `apps/web/.env.native`;
  `NATIVE_DEV=1` builds `--mode native-dev` against `.env` instead.
- `__NATIVE__` gates every `@capacitor/*` import, so the web bundle stays
  Capacitor-free.
- `native-build.json` records the backend the bundle points at.

## App behavior in the shell

- **Shareable URLs** (watch, overlay, scorer QR codes, auth emails) use
  `publicOrigin()` → `https://scoreboard.beejaysoft.com`. The WebView's own
  origin is the phone itself, useless to OBS on another machine.
- **Screen stays on** on the scoring court and the TV board via
  `@capacitor-community/keep-awake` (OS idle-timer flag), through
  `useWakeLock()`. On web the same hook uses the Wake Lock API.
- **Deep links** — `/m/*/control` links on
  `scoreboard.beejaysoft.com` open the app when it's installed (iOS Universal
  Links, Android App Links), and the website otherwise. Claimed in
  `apps/web/public/.well-known/` (served by Netlify), `App.entitlements` and
  `AndroidManifest.xml`; routed by `deepLinkRoute()` in `apps/web/src/lib/native.ts`.
  Overlay and `/auth/*` links are deliberately left to the browser. iOS ignores
  Universal Links typed into Safari's address bar — test from Messages, Notes
  or a camera QR scan.
- **Splash** is held until the app has rendered (`NativeShellEffects`),
  which also matches status-bar icons to the color mode.

## Open items

- **iOS Associated Domains** must be enabled on the App ID in the Apple
  Developer portal for Universal Links to work.
- **Signing + store listings** — Apple team / provisioning, Play upload key.
  Signing material is gitignored; never commit it.
- **Social sign-in is out of scope for v1** — email/password only; Google and
  Apple buttons are hidden in the native build (disabled on web). Enabling them needs np-mono's
  `native-auth.ts` deep-link flow (`@capacitor/browser` +
  `com.beejaysoft.scoreboard://auth/callback`, allow-listed in Supabase).
- **Password reset** in the app opens the web `/auth/forgot-password` in the
  system browser: the PKCE verifier lives in the WebView, so a reset link
  (which opens in the browser) can only be completed if it started there.
- **Real-device QA** — keep-awake, keyboard resize on setup, landscape
  control layout, offline scoring through a venue WiFi drop.
