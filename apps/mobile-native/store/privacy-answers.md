# Privacy form answers — derived from code

Fill Apple's App Privacy section and Play's Data safety form from this file.
Each row cites the code that makes it true; change this file in the same PR as
the code. The public policy is `apps/web/src/features/legal/privacy-screen.tsx` and must agree.

## What the app collects

| Data | Where it goes | Code |
| --- | --- | --- |
| Email address | Supabase auth + `public.users` | `composables/useAuth.ts`; only if the user signs up — scoring needs no account |
| Display name (optional) | `public.users` | sign-up form / profile |
| Profile photo (optional) | Supabase Storage `avatars` bucket (public URL) | `components/common/ProfilePhotoUpload.vue`, `lib/storage.ts` |
| Match data: team and player names, scores, tournament fields | Supabase `matches` + `events` | the product itself. Owned by the account when signed in; anonymous matches are readable by anyone with the match URL |
| Usage analytics | PostHog (us.i.posthog.com) | `plugins/posthog.client.ts`: pageviews, autocapture with text and attributes masked. `lib/posthog-privacy.ts` strips match ids, query strings, emails and hrefs. No `identify()` call anywhere, `person_profiles: 'identified_only'` — events are never tied to the account |
| Crash / diagnostics | PostHog | JavaScript exceptions only: type, script frames, and a known phrase or `[message withheld]` (`lib/posthog-privacy.ts`) |
| Pseudonymous IDs | PostHog distinct_id (posthog-js), `sb:device-id` ULID on events in Supabase | not an advertising ID |
| Approximate location | PostHog | derived from IP on PostHog's servers. Drop the location rows only if "Discard client IP data" is on in the PostHog project |

**Not collected — do not declare:**

- **Match videos.** `/m/[id]/render` reads a video picked on the device and
  renders it in the WebView; it is never uploaded (the page says so). Camera
  and microphone permission strings exist only because iOS offers "Take
  Video" in the file picker.
- Precise location, contacts, health, financial info, purchases, browsing
  history, advertising ID. No ads, no ATT prompt (`NSUserTrackingUsageDescription`
  must stay absent).

Deletion: in-app (Profile → Delete account) and
`https://scoreboard.beejaysoft.com/delete-account`.

## Apple — App Privacy

Data used to track you: **None.**

Data linked to you:

| Category | Items | Purpose |
| --- | --- | --- |
| Contact Info | Email Address, Name | App Functionality |
| User Content | Photos (profile photo), Other User Content (matches, player names) | App Functionality |
| Identifiers | User ID | App Functionality |

Data not linked to you:

| Category | Items | Purpose |
| --- | --- | --- |
| Usage Data | Product Interaction | Analytics |
| Diagnostics | Crash Data | App Functionality, Analytics |
| Identifiers | Device ID (PostHog distinct_id, `sb:device-id`) | Analytics, App Functionality |
| Location | Coarse Location (from IP) | Analytics |

(Not linked because nothing calls `posthog.identify()`. If that ever changes,
move Usage Data, Diagnostics and Location to "linked".)

## Play — Data safety

- Collects data: **Yes** · Shares data: **No** (Supabase and PostHog are
  processors; nothing is sent to a third party for its own use)
- Encrypted in transit: **Yes**
- Users can request deletion: **Yes** →
  `https://scoreboard.beejaysoft.com/delete-account`
- Account creation: optional ("Users can create an account, but it's optional"
  isn't a Play option — choose username/password, and note scoring works
  without one)

| Play category | Type | Collected | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Personal info | Email address | Yes | Yes | Account management |
| Personal info | Name | Yes | Yes | Account management, App functionality |
| Personal info | User IDs | Yes | Yes | Account management |
| Photos and videos | Photos | Yes (profile photo) | Yes | Account management |
| App activity | App interactions | Yes | No | Analytics |
| App activity | Other user-generated content | Yes (matches, player names) | No | App functionality |
| App info and performance | Crash logs | Yes | No | App functionality, Analytics |
| Device or other IDs | Device or other IDs | Yes | No | App functionality, Analytics |
| Location | Approximate location | Yes (from IP) | No | Analytics |
| Photos and videos | Videos | **No** — stays on device | — | — |

Processing is not ephemeral for any row.

## Export compliance, ratings

- `ITSAppUsesNonExemptEncryption=false` is in `Info.plist` (HTTPS only).
- Age rating: 4+ / Everyone. No violence, gambling, mature content. User
  content is team and player names on a scoreboard, visible only to people
  with the match link — no public feed, no chat, no discovery.
