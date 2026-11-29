# App Review notes

## App Store Connect "App Review Information" (Play "App access" takes the same text)

> Scoreboard is a live scoring tool for racquet sports (badminton, tennis,
> padel, pickleball, table tennis, squash). An umpire or player keeps score
> on the phone; the same match can be shown on a second screen or as a
> broadcast overlay in OBS.
>
> No account is needed. Tap "New match", pick a sport, enter player names
> and tap Start, then tap the left or right half of the court to award
> points. An account only adds match history across devices.
>
> Demo account (email + password on the Sign in screen):
> **<demo email>** / **<password>**
>
> - **Works offline**: points are saved on the device first and sync when
>   the connection returns, so scoring survives venue Wi-Fi drops.
> - **Screen stays on** while scoring (control and scoreboard screens).
> - **Camera / microphone**: only requested if the user chooses "Take
>   Photo/Video" from a file picker (profile photo, or the match-video
>   overlay tool). Videos are processed on the device and never uploaded.
> - **Account deletion** (5.1.1(v)): Profile → Delete account, or
>   https://scoreboard.beejaysoft.com/delete-account without the app.
> - **No purchases, no ads.** The app is free and open source (MIT).

The demo account must exist on production and be signed into once before
submitting — a dead login is an instant rejection.

## Play Console declarations

- Ads: **No**
- App access: all functionality available without login; still list the
  demo account
- Target audience: 13+ (accounts need an email; nothing child-directed)
- Content rating (IARC): utility/sports, no UGC sharing to the public
  (match pages are reachable only by link), no violence or gambling
- Data safety: from [privacy-answers.md](./privacy-answers.md)
- News app: No · Government app: No · Financial features: None · Health: No
- Privacy policy: `https://scoreboard.beejaysoft.com/privacy`
- Account deletion: `https://scoreboard.beejaysoft.com/delete-account`
