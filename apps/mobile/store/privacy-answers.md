# Privacy form answers, derived from code

Fill Apple's App Privacy section and Play's Data safety form from this file.
Each row cites the code that makes it true; change this file in the same PR as
the code. The public policy is `apps/web/src/features/legal/privacy-screen.tsx`
and must agree.

These answers cover the Expo app (`apps/mobile`). It replaced the Capacitor
shell, which wrapped the web app and so also sent PostHog analytics and could
upload a profile photo. The app does neither, so the store forms shrink: update
both when the Expo build goes out.

## What the app collects

| Data | Where it goes | Code |
| --- | --- | --- |
| Email address | Supabase auth + `public.users` | `src/lib/auth.ts`; only if the user signs up. Scoring needs no account |
| Display name (optional) | `public.users` | `src/features/profile/profile-card.tsx` |
| Match data: team and player names, scores, tournament fields | Supabase `matches` + `events` | the product itself. Owned by the account when signed in; anonymous matches are readable by anyone with the match URL |
| Pseudonymous ID | `sb:device-id` ULID on events in Supabase | `src/lib/device-id.ts`; tells devices' points apart when syncing. Not an advertising ID |

**Not collected, do not declare:**

- Analytics, crash reports, location: the app has no analytics or crash SDK.
- Photos and videos: the app shows a profile photo set on the web but never
  uploads one, and has no camera or microphone access.
- Contacts, health, financial info, purchases, browsing history, advertising
  ID. No ads, no ATT prompt (`NSUserTrackingUsageDescription` must stay absent).

Deletion: in-app (Profile → Delete account, `src/features/profile/use-delete-account.ts`)
and `https://scoreboard.beejaysoft.com/delete-account`.

## Apple: App Privacy

Data used to track you: **None.**

Data linked to you:

| Category | Items | Purpose |
| --- | --- | --- |
| Contact Info | Email Address, Name | App Functionality |
| User Content | Other User Content (matches, player names) | App Functionality |
| Identifiers | User ID | App Functionality |

Data not linked to you:

| Category | Items | Purpose |
| --- | --- | --- |
| Identifiers | Device ID (`sb:device-id`) | App Functionality |

## Play: Data safety

- Collects data: **Yes** · Shares data: **No** (Supabase is a processor;
  nothing is sent to a third party for its own use)
- Encrypted in transit: **Yes**
- Users can request deletion: **Yes** →
  `https://scoreboard.beejaysoft.com/delete-account`
- Account creation: optional ("Users can create an account, but it's optional"
  isn't a Play option: choose username/password, and note scoring works
  without one)

| Play category | Type | Collected | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Personal info | Email address | Yes | Yes | Account management |
| Personal info | Name | Yes | Yes | Account management, App functionality |
| Personal info | User IDs | Yes | Yes | Account management |
| App activity | Other user-generated content | Yes (matches, player names) | No | App functionality |
| Device or other IDs | Device or other IDs | Yes | No | App functionality |

Processing is not ephemeral for any row.

## Export compliance, ratings

- `usesNonExemptEncryption: false` is in `app.json` (HTTPS only).
- Age rating: 4+ / Everyone. No violence, gambling, mature content. User
  content is team and player names on a scoreboard, visible only to people
  with the match link: no public feed, no chat, no discovery.
