# @sb/mobile

The Scoreboard iOS and Android app: Expo (React Native) with Expo Router,
built from the same design as `apps/web` and sharing `@sb/engine`,
`@sb/sync` and `@sb/court`. It ships as an update to the store listings the
Capacitor shell used.

| | |
|---|---|
| Bundle / application id | `com.beejaysoft.scoreboard` (the existing listings) |
| Apple team | `QWB397TGN2` |
| App links | `https://scoreboard.beejaysoft.com/m/{id}` (watch and co-scorer links) and `/m/*/control` (`app.json`; the web app serves the AASA and assetlinks files). Other `/m/{id}/…` pages stay in the browser. |

## Develop

```bash
cp .env.example .env            # local Supabase (pnpm supabase:start at the root)
pnpm --filter @sb/mobile ios    # or android: a development build on a simulator
```

## Release

EAS builds with the `production` profile in `eas.json`, which carries the
production Supabase and web URLs (all public values). `app.json` holds the
marketing version (`version`); build numbers live on EAS
(`appVersionSource: remote`) and go up on every build.

Before the first EAS build, once:

1. **Build numbers above the Capacitor uploads.** Both stores already hold
   build 4 (iOS `CURRENT_PROJECT_VERSION`, Android `versionCode`), so set the
   remote counters to 4 and let `autoIncrement` take the next build to 5:
   `eas build:version:set -p ios` and `eas build:version:set -p android`.
2. **Android signing.** Play only accepts the existing upload key. Give EAS
   the keystore from `~/.config/beejaysoft/keys/` (`eas credentials -p android`
   → upload a keystore) instead of letting it generate one. The app signing
   key stays with Play, so `assetlinks.json` keeps verifying.
3. **iOS.** EAS signs with the same team and bundle id; the Associated
   Domains capability is already on the App ID.

Store copy, privacy form answers and review notes are in [`store/`](./store/).
Ship to TestFlight and Play internal testing first.
