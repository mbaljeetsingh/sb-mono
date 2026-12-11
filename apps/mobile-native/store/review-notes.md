# App Review notes

## App Store Connect "App Review Information" (Play "App access" takes the same text)

> Scoreboard is a live scoring tool for racquet sports (badminton, tennis,
> padel, pickleball, table tennis, squash). An umpire or player keeps score
> on the phone; the same match can be shown on a second screen or as a
> broadcast overlay in OBS.
>
> No account is needed. The app opens on match setup: pick a sport, tap the
> court to add the players' names, and tap Start match. Then tap the left or
> right half of the court to award points. An account only adds match
> history across devices.
>
> Demo account (email + password on the Sign in screen):
> **<demo email>** / **<password>**
>
> - **Works offline**: the app's files are in the binary, and points are
>   saved on the device first and sync when the connection returns, so
>   scoring survives venue Wi-Fi drops.
> - **Built for the phone at the court**: the screen stays on while scoring,
>   points give haptic feedback, and match links (watch and co-scorer QR
>   codes) open straight in the app.
> - **Camera / microphone**: only used if the user chooses "Take Photo or
>   Video" in a file picker (a profile photo, or a match video for the
>   score-overlay tool). Match videos are processed on the device and never
>   uploaded.
> - **Account deletion** (5.1.1(v)): Profile → Delete account, or
>   https://usescoreboard.app/delete-account without the app.
> - **No purchases, no ads.** The app is free and open source (AGPL-3.0).

The demo account must exist on production and be signed into once before
submitting: a dead login is an instant rejection.

1.2.0 moves the listing from a native Expo app back to a WebView app, so
Guideline 4.2 ("just a website") is the realistic rejection. The bullets
above are the answer: offline scoring from bundled files, keep-awake,
haptics and app links. Keep them in the notes.

## Play Console declarations

- Ads: **No**
- App access: all functionality available without login; still list the
  demo account
- Target audience: 13+ (accounts need an email; nothing child-directed)
- Content rating (IARC): utility/sports, no UGC sharing to the public
  (match pages are reachable only by link), no violence or gambling
- Data safety: from [privacy-answers.md](./privacy-answers.md)
- News app: No · Government app: No · Financial features: None · Health: No
- Privacy policy: `https://usescoreboard.app/privacy`
- Account deletion: `https://usescoreboard.app/delete-account`
