# Music Game by Nelli

A music timeline game for a shared screen. Place tracks in chronological order, use tokens to steal a round, then compare your teams’ timelines. The three-track warm-up plays in the browser and requires no account or second device.

<img src="docs/media/mobile-gameplay.png" width="240" alt="The running Music Game warm-up in a 390-pixel mobile viewport, showing its timeline and playback button">

[Warm-up recording](docs/media/warmup.gif) · [Backstage recording with sample data](docs/media/backstage.gif) · [English portfolio](docs/PORTFOLIO.md)

Run the app locally to open [the warm-up at /demo](http://127.0.0.1:3000/demo) or [the sample editor](http://127.0.0.1:3000/demo/backstage). The GIFs are silent browser captures.

Nelli (Git author `pappnelli`) built the Backstage catalog editor ([commit 682c8d7](https://github.com/pappnelli/music-game/commit/682c8d71c59e8ca9d90ecd8a5a801b3b1e7be161)) and extended the team timeline, controls and catalog filters ([commit 4c9534c](https://github.com/pappnelli/music-game/commit/4c9534cdca8289fccf79827724493556c0ce05f8)). [Expansion plan](JATEK_BOVITESI_TERV.md)

## Run locally

```sh
npm ci
npm run dev
npm test
```

Open [the local warm-up](http://127.0.0.1:3000/demo). The featured sample deck also works in Solo and Game Night without a database. For the full party catalog and Backstage, configure the appropriate environment variables from `.env.example`. Existing party saves use the Redux persistence key. Solo games using the featured or public catalog deck are saved locally. The warm-up lives in memory.

Spotify-linked recordings are playable in Solo and Music Duel by default; `ENABLE_SOLO_SPOTIFY_CATALOG=false` turns them off (read at build time). Check that the intended game use is permitted. The warm-up and sample deck play local audio. [Spotify Developer Policy](https://developer.spotify.com/policy)

## Player accounts and private decks

Open `/paklik`, assemble or import a guest draft, then select **Mentés a paklijaim közé**. After verifying your e-mail, sign in with your password in the draft's browser. Better Auth manages the credentials and sessions in Neon. Players from the earlier passwordless version can set a password through **Fiók helyreállítása** and keep their original profile. Recovery invalidates previous sessions. Profile names are unique without regard to case. The public creator label uses the player name.

New decks start private. Saving an edit creates a new version. An invitation opens a deck for a guest in another browser. Rotating or revoking the invitation invalidates its previous grants. Enabling **Saját másolat** lets a signed-in recipient create an independent private deck. Both Game Night and Solo bind the deck version, recordings and initial rules at launch. Private game progress is stored on the server. The tab holds a launch ID and the server checks access again on resume and memory reveal.

| Environment variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection used by the application. A Neon pooled URL works here. |
| `DATABASE_URL_UNPOOLED` | Direct connection for Drizzle migrations. Set both database URLs to the same development or test database when migrating. |
| `PLAYER_APP_URL` | External origin for player mail links and same-origin mutation checks. Use HTTPS in deployment and the exact local origin during development, e.g. `http://127.0.0.1:3000`. |
| `PLAYER_AUTH_SECRET` | A random secret of at least 32 characters for Better Auth. Generate separate values for local development and Production. Changing it invalidates existing cookies and outstanding verification links. |
| `RESEND_API_KEY`, `PLAYER_MAIL_FROM` | Resend key with Sending access and an address on its verified domain, such as `Music Game <jatek@pelda.hu>`. Used for account mail and optional notifications. |
| `PLAYER_SMTP_URL` | Optional SMTP instead of Resend, e.g. `smtps://user%40gmail.com:APP_PASSWORD@smtp.gmail.com:465` for a Gmail app password. `PLAYER_MAIL_FROM` is still the sender. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google sign-in. Create an OAuth web client with the redirect URI `<PLAYER_APP_URL>/api/jatekos-auth/callback/google`. Without them the button is hidden. |
| `PLAYER_TRUSTED_IP_HEADER` | Client IP header overwritten by your reverse proxy. Defaults to `x-forwarded-for` for Vercel. Better Auth rate limits are stored in Postgres. |
| `ENABLE_PLAYER_PROFILES`, `ENABLE_DECK_IMPORT` | Each defaults to enabled. Set either to `false` to disable player features or the pasted/file import, respectively. |
| `ADMIN_EMAILS` | Confirmed e-mail addresses (comma separated) of the head administrators. They may open the admin page at `/backstage` (song reports, the catalog editor and the admin list), cannot lose the role and cannot delete their profile. Admins add and remove further admins at `/backstage/admins` (needs migration 0014). |

Use `npm run db:migrate` after pointing the local configuration at the intended development database. Seeding now matches recordings by Spotify track ID or by artist, title and album, preserves existing catalog IDs, and retains recordings missing from a subsequent workbook. Spotify playlist import is disabled.

### Deploying player accounts

1. In Resend, open **Domains** and use a Verified domain. If necessary, add a domain you own and add Resend's DNS records at the DNS provider. Create an API key with **Sending access** for that domain. Keep the key private.
2. Create a test branch from the intended Neon database branch. In Neon **Connect**, select the test branch, role and database. Put the pooled connection in `DATABASE_URL` and the direct connection (pooling off) for that same branch in `DATABASE_URL_UNPOOLED` in your local `.env.local`.
3. Generate an auth secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Add it as `PLAYER_AUTH_SECRET` alongside `PLAYER_APP_URL=http://127.0.0.1:3000`, `RESEND_API_KEY` and `PLAYER_MAIL_FROM`. Run `npm run db:migrate`, then `npm run dev`. Test sign-up, confirmation, sign-in, password recovery, and a confirmed address change using addresses you control.
4. In Vercel, open the project under **Settings → Environment Variables**. For **Production**, set `PLAYER_APP_URL` to the canonical HTTPS origin from **Settings → Domains**, and add the Resend key, sender and a fresh `PLAYER_AUTH_SECRET`. Set the key and secret as sensitive. The deployed app uses `DATABASE_URL`. The direct connection is needed where you run migrations.
5. Before deploying the new code, compare the Production database host (ignoring the `-pooler` suffix) and database name to the intended Neon branch. Create a Neon backup branch from Production. Apply the same migrations to Production using the corresponding pooled and direct URLs, then deploy the new code to Vercel. Switch your local configuration back to the test branch after migrating Production.
6. Open `/profil` on the canonical Production domain and test the full email flow. Older players should use **Fiók helyreállítása** on their first visit after the update. A previous private in-progress launch was bound to its old session and needs to be started again. Finished results, profiles and saved decks retain their IDs.

### Reproducing the acceptance run

`npm test` runs the game rules and content checks. After `npm run build`, set `TEST_DATABASE_URL` to a dedicated loopback PostgreSQL database whose name ends in `_test` and run `npm run test:players`. This command applies migrations, starts Next.js and captures Resend requests locally. Set `TEST_ACCOUNT_FLOW_ONLY=true` to run the account and e-mail change checks without the rest of the game suite. It uses installed Chrome by default. Set `TEST_CHROMIUM_PATH` to choose another Chromium executable or `TEST_APP_PORT` to change the local app port.

### Phase 2 acceptance results

The production build, all seven rule tests and the browser/API acceptance suite passed on 30 November 2026. The suite used local PostgreSQL 16, a capture-only SMTP server and separate Chrome contexts for the owner, recipient and outsider. The recipient used a 390 × 844 mobile viewport with reduced motion. Physical phones and delivery through a production mail provider were outside this run.

| Trial | Observed result |
| --- | --- |
| Guest to owner | A five-song pasted draft and its memories survived e-mail verification. The owner saved a private deck and the browser removed the guest draft. Reusing the verification link failed. |
| Profile and presets | A duplicate player name was rejected. The profile and preferences survived sign-in. A named preset restored both teams. Private Solo revealed the memory and resumed after refresh. |
| Cross-browser Game Night | A guest opened the invitation and started a two-team game. The memory appeared after placing the card and revealing the answer. Refresh restored the round. The outsider could neither read the deck nor resume that game. A player session alone received HTTP 401 from Backstage. |
| Versioning and catalog identity | Editing the deck produced version 2 while the running game kept version 1. A stale edit returned HTTP 409. Reordering a workbook and correcting a year preserved both recording IDs. |
| Copy and revocation | Copying was rejected until enabled. Revocation then denied the old link, another start and a fresh read of the old game. The independent private copy remained accessible to its owner. |
| Account lifecycle | Recovery invalidated the other signed-in browser. Logout removed access in a second open tab on the shared device. Account deletion removed access to the deleted player's deck. A sixth login-link request within the limit window returned HTTP 429. |
| Legacy save | Chrome resumed the fixture generated with the reducer from commit `dd0b533`, including the placed card and steal token. Reveal, advancing to the next team, scoring and another refresh succeeded. |

## Friends and Music Duel

Open [Barátok](/baratok) to send a request by exact, verified e-mail address or friend invitation link. Each profile can try ten requests per 15 minutes. A new request appears in the recipient’s list even if the notification e-mail fails. The recipient can accept it there or send a request back. A pair receives at most one friend-request email per 24 hours. Generating a new friend invitation replaces the previous link.

On a deck you own, select **Megosztás az elfogadott barátaimmal**. Accepted friends see it on **Barátoktól** in the library and deck pickers. Removing the friendship removes this access. A separate deck invitation remains valid until the owner revokes it. Blocking also denies signed-in deck-invitation access between the two profiles. Unblocking allows a new request.

Open [Zenepárbaj](/zeneparbaj), choose a friend and one of your shared decks or a deck they have shared with you, and select up to the number of playable songs. Both players get the same deck revision, shuffled recordings, two starting year cards and one point for each correct placement. Each player can resume on sign-in. After both have submitted, the results show the two tips for each song. Losing access leaves each player's saved score available.

Apply the Drizzle migrations for this release with `npm run db:migrate`. Signed-in players' theme and sound settings need migration 0007. Set `ENABLE_FRIENDS=false` to disable sharing with friends and Music Duel. Set `ENABLE_MUSIC_DUEL=false` to disable only Music Duel. Both default to enabled when player profiles are enabled.

The local `npm run test:players` acceptance suite uses verified accounts in separate Chrome sessions, including a mobile viewport. It checks e-mail and link requests, duplicates and withdrawals, a mail delivery rejection, the attempt limit, and the effects of removing or blocking a friend. The two players finish the same five-song challenge at different times after its deck has been edited. The test checks the frozen version, order, starting cards and scoring, verifies that the server hides the opponent’s tips until submission, and compares the result of parallel submissions.

## Statistics, history and e-mail settings

The profile page lists finished games. Solo and Music Duel results make up the player’s own statistics; a percentage appears from ten rounds. Parties and rooms finished on the signed-in player’s screen are listed with team standings and stay out of the personal score. Each run is stored once. When an opponent deletes their account, a player keeps their own submitted duel result without the opponent’s name or the deck name. Games finished while signed out are not recorded, and games finished before this release are not backfilled, except submitted duels.

Friend-request e-mails are on by default. New-duel e-mails are off until the recipient enables them. Apply migration `0006` with `npm run db:migrate` **before** deploying this release: sign-up reads the new player columns and the history table.

## Language, notifications and monitoring

The interface is available in Hungarian (the base language) and English. A first visit follows the browser's `Accept-Language`; the header button and **Beállítások** set the choice, which is kept in the `mg_lang` cookie for a year. The Hungarian text in the code is the dictionary key, and `src/lib/i18n/en.ts` holds the English text. Page text goes through `tx()` (components and `await getT()` on the server), text defined outside components through `msg()`. `npm test` fails if a key is missing from `en.ts`, an entry is unused or a `{0}` placeholder differs. E-mails use the language of the request, or the recipient's last visit for notifications.

All three services below are off until their variables are set (see `.env.example`), and none uses a cookie.

| Feature | Setup | What leaves the app |
| --- | --- | --- |
| Error reports | `NEXT_PUBLIC_SENTRY_DSN` at build time | Error type, message cleaned of e-mail addresses, links, codes and quoted values, code locations and a masked page path. No cookies, headers, user or request data. |
| Visit counting | `NEXT_PUBLIC_UMAMI_WEBSITE_ID` (and `NEXT_PUBLIC_UMAMI_HOST` for your own Umami) at build time | Masked page path, language, screen size and an external referrer. Skipped for Do Not Track, Global Privacy Control and `/backstage`. |
| Push notifications | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | An empty push signal. The service worker (`public/sw.js`) asks the app for the text, so the browser vendor's push service learns nothing about players. |

Push registrations belong to a sign-in, so signing out, account recovery and deleting the account remove them; an address the push service reports as gone is deleted on the next send. On iPhone and iPad the app must be installed to the Home Screen first. Generate the VAPID key pair once and keep the private key out of version control. Apply the migration with `npm run db:migrate`.

## Buliszoba

Open **További játékmódok → Buliszoba** on the shared display, choose a deck and rules, then select **Szoba megnyitása**. **Játékosok meghívása** opens the **Scan to Join** QR. Each team chooses a name and color on its phone. The host starts the game once two teams have joined, plays the clip or shows the song QR, reveals the answer and awards the bonus token. The phones can place, move and withdraw their own pieces.

Rooms require PostgreSQL and the Drizzle migrations (`npm run db:migrate`). Set `ENABLE_PARTY_ROOMS=false` to disable the mode. For a LAN trial, open the host screen at the same LAN address the phones can reach. The invite uses that origin. A reload restores the room from the server. On the same browser, **Buliszoba → Vissza a szobába** also reopens the most recent room.

The `npm run test:players` suite includes the shared display and two isolated mobile Chrome sessions. It synchronizes two conflicting UI submissions, compares all three timelines, disconnects a mobile client, and reopens the host screen. Camera scanning and physical phone behavior require a separate device trial.

### Interface and review acceptance

The production build and seven game-rule tests passed on 30 November 2026. A 390 × 844 Chromium touchscreen session played the first clip, revealed the correct answer, downloaded a PNG containing only score labels, and started a rematch. A 320-pixel session checked playback recovery, the text rules, 200% text and keyboard focus. The sample Backstage flow used a fictional recording.

On a separate local PGlite database, the acceptance suite applied the migrations and checked that a mobile player could submit a report, unauthorized review was rejected, a duplicate pending report was collapsed, and a Backstage editor could approve the year and the recording change. A reloaded game kept the old recording and year. A same-deck rematch received both corrections.

`node scripts/portfolio-acceptance.mjs` verifies the warm-up and sample Backstage review against an already running local app. Set `TEST_APP_PORT` to its port (3317 by default). Set `PORTFOLIO_CAPTURE_DIR` to save the browser frames.

## Sample deck audio

The clips are synthesized in this repository from public-domain compositions. Each reveal states which historical date the game uses. Regenerate the clips with `node scripts/generate-warmup-audio.mjs`.

- Für Elise, 1810 composition. [IMSLP score and composition date](https://imslp.org/wiki/F%C3%BCr%20Elise%2C%20WoO%2059%20%28Beethoven%2C%20Ludwig%20van%29)
- The Entertainer, 1902 first edition. [IMSLP first edition](https://imslp.org/wiki/The_Entertainer_%28Joplin%2C_Scott%29)
- Ode to Joy from Symphony No. 9, 1824 premiere. [Beethoven-Haus](https://www.beethoven.de/en/press/view/5715431570538496/BTHVN2024%2B-%2B200%2Byears%2Bof%2BBeethoven%26%2339%3Bs%2BNinth)
- Eine kleine Nachtmusik, 1787 composition. [Mozarteum catalogue](https://kv.mozarteum.at/de/work/eine-kleine-nachtmusik-6049)
- Wiegenlied, 1868 first edition. [Brahms portal first edition](https://www.brahms-portal.de/objekt/dc00008243/1/)
