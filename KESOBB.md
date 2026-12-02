# Későbbre halasztott feladatok

Egy helyen minden, amit elnapoltunk (2026-12-02). Most a **Google-belépés** a fő út.

## Most hátravan (a te teendőd a Google-belépéshez)
- [x] Google Cloud Console: OAuth consent screen (External, „In production”), OAuth web kliens.
      Átirányítási címek: `<éles cím>/api/jatekos-auth/callback/google` és `http://127.0.0.1:3000/api/jatekos-auth/callback/google`.
- [x] Helyi `.env.local`: megvan.
- [ ] Vercel: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PLAYER_APP_URL`, `PLAYER_AUTH_SECRET`.
- [ ] Ellenőrizni, hogy a Vercel `DATABASE_URL`-je ugyanarra a Neon-adatbázisra mutat, amelyen a 0000–0009 migrációk lefutottak.
- [x] Google-belépés helyben kipróbálva (2026-12-02).
- [ ] Commit, próbacím, beolvasztás a `main` ágba.

## Levélküldés (e-mailes regisztráció a nem Google-felhasználóknak)
Levélküldő nélkül csak a Google-gomb látszik; ha beállítod, az e-mailes űrlap magától visszajön.
- [ ] Gmail alkalmazásjelszó: a fiókban jelenleg nem elérhető (az ok ismeretlen).
- [ ] Alternatíva: Brevo ingyenes SMTP igazolt saját címmel (spamba kerülhet): `PLAYER_SMTP_URL`, `PLAYER_MAIL_FROM`.
- [ ] Resend csak saját, igazolt domainnel küld másoknak.
- [ ] Vagy Microsoft-/Discord-belépés (levél nélkül, kódot kell írni).

## Fejlesztések, amiket jóváhagytál későbbre
- [ ] Közös eszköz: kijelentkezéskor és fióktörléskor álljanak vissza az alapbeállítások (a vendégként beállítottak regisztrációkor maradjanak).
- [x] Admin a saját fiókodhoz kötve: kész, az `ADMIN_EMAILS` változó dönti el (Vercelen is be kell állítani; az `ADMIN_PASSWORD` törölhető).
- [ ] Játékosok javasolhassanak új dalt a daltárba, admin jóváhagyással.
- [ ] Három saját dal és személyes emlékszöveg a Bemelegítéshez (nem kötelező, csak jogosan használható hangfelvétel).

## Nem kötelező szolgáltatások
- [ ] Push értesítés: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (generálás: `.env.example`).
- [ ] Hibafigyelés és mérés: Sentry, Umami fiók; `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID`, `NEXT_PUBLIC_UMAMI_HOST` (build időben kellenek).
- [ ] CSP éles bekapcsolása (most csak `Report-Only`): előtte a Spotify-lejátszó kipróbálása.

## Ellenőrzések és karbantartás
- [ ] A `TESZT_TODO.md` kézi tesztjei (valódi telefonon is).
- [ ] A daltár fájljai (`hits.xlsx`) kikerültek a `public/` mappából, de a régi commitokban és a jelenlegi éles telepítésben még elérhetők, amíg az új változat nem megy ki.
- [ ] `npm audit`: 40 jelzés a függőségekben (4 kritikus), átnézendő.
- [ ] Régi lint-hibák a meglévő kódban (`npx eslint src scripts`).
