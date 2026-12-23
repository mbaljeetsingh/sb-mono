# Privacy form answers, derived from code

Fill Apple's App Privacy section and Play's Data safety form from this file.
Each row cites the code that makes it true; change this file in the same PR as
the code. The public policy is `apps/web/src/features/legal/privacy-screen.tsx`
and must agree.

These answers cover the 1.2.0 app: `apps/web` in the Capacitor shell. Paths
below are under `apps/web/src` unless they say otherwise. The live listing
was filled for the previous app (1.1.x), which had no profile photo upload and no
camera or microphone access: update both stores' forms before 1.2.0 goes out
(the Photos row is new).

## What the app collects

| Data | Where it goes | Code |
| --- | --- | --- |
| Email address | Supabase auth + `public.users` | `stores/auth.ts`; only if the user signs up. Scoring needs no account |
| Display name (optional) | `public.users` | `features/auth/signup-form.tsx`, `features/profile/profile-card.tsx` |
| Profile photo (optional) | Supabase Storage `avatars` bucket (public URL) | `features/profile/profile-photo-field.tsx` → `data/avatars.ts`; compressed on the device, then uploaded when the profile is saved |
| Match data: team and player names, scores, tournament fields | Supabase `matches` + `events` | the product itself. Owned by the account when signed in; anonymous matches are readable by anyone with the match URL |
| Pseudonymous ID | `sb:device-id` ULID on events in Supabase | `lib/device-id.ts`; tells devices' points apart when syncing. Not an advertising ID |

**Not collected, do not declare:**

- **Analytics, crash reports, location.** The web app's PostHog never starts
  in the app: `app/client-services.ts` returns before `initAnalytics` when
  `isNative`, and `lib/posthog.ts`'s `trackEvent()` is a no-op without it.
  If the app ever starts PostHog, this file goes back to the web's answers
  (Usage Data, Diagnostics, Coarse Location, not linked).
- **Match videos.** Add video on a finished match (`features/video/`) reads
  a video picked on the device (`video-picker.tsx`, a file input), lays the
  score over it in the WebView and saves the result back to the device
  (`use-video-export.ts`). Nothing is uploaded; the page says so. The camera
  and microphone strings in `ios/App/App/Info.plist` exist only because the
  iOS file picker offers "Take Photo or Video" (a profile photo or a match
  video); the photo-library-add string covers saving a rendered video. The
  Android manifest asks for no camera or microphone permission.
- Contacts, health, financial info, purchases, browsing history, advertising
  ID. No ads, no ATT prompt (`NSUserTrackingUsageDescription` must stay absent).

Deletion: in-app (Profile → Delete account, `features/profile/delete-account-card.tsx`
→ `data/account.ts`, which removes the avatar files and calls
`delete_my_account()`) and `https://usescoreboard.app/delete-account`.

## Apple: App Privacy

Data used to track you: **None.**

Data linked to you:

| Category | Items | Purpose |
| --- | --- | --- |
| Contact Info | Email Address, Name | App Functionality |
| User Content | Photos or Videos (profile photo), Other User Content (matches, player names) | App Functionality |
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
  `https://usescoreboard.app/delete-account`
- Account creation: optional ("Users can create an account, but it's optional"
  isn't a Play option: choose username/password, and note scoring works
  without one)

| Play category | Type | Collected | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Personal info | Email address | Yes | Yes | Account management |
| Personal info | Name | Yes | Yes | Account management, App functionality |
| Personal info | User IDs | Yes | Yes | Account management |
| Photos and videos | Photos | Yes (profile photo) | Yes | Account management |
| App activity | Other user-generated content | Yes (matches, player names) | No | App functionality |
| Device or other IDs | Device or other IDs | Yes | No | App functionality |
| Photos and videos | Videos | **No**, stays on the device | — | — |

Processing is not ephemeral for any row.

## Export compliance, ratings

- `ITSAppUsesNonExemptEncryption=false` is in `ios/App/App/Info.plist`
  (HTTPS only).
- Age rating: 4+ / Everyone. No violence, gambling, mature content. User
  content is team and player names on a scoreboard and an optional profile
  photo, visible only to people with the match link: no public feed, no chat,
  no discovery.
