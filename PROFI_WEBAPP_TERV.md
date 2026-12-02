# Terv: profi webes app gépen és mobilon

Állapot: 2026-11-30. A játékmódok (Parti, Szóló, Bemelegítés, Zenepárbaj, Buliszoba), a paklik, a profil és a barátok már működnek. Ami hiányzik, az főleg **az app „kerete”**: közös navigáció, mobil/PWA-alapok, jogi oldalak, súgó, beállítások, megosztási előnézetek és néhány biztonsági háló. A vizuális rendszer marad a `DESIGN_SYSTEM.md` szerinti Candy Neon.

---

## 1. Mit találtam (hiányok a kódban)

### Navigáció
| Hiány | Hol látszik |
|---|---|
| Nincs közös app-fejléc / navigáció. A `SoloShell` fejlécében nincs vissza- vagy főoldal-gomb, a logó nem kattintható. | `src/app/solo/SoloShell.tsx` (ezt használja a Paklik, Profil, Barátok, Szóló) |
| A navigáció aláhúzott szöveges linkekből áll, oldalanként mást mutat („Főoldal · Barátok · Paklik”). | `DuelLobby.tsx`, `DuelGame.tsx`, `DeckLibrary.tsx` |
| A **Profil** a főoldalról nem érhető el; a főoldal nem mutatja, be vagy-e jelentkezve. | `HomeClient.tsx` |
| A játékmódok egy `<details>` lenyíló mögé vannak rejtve, leírás és ikon nélkül. | `HomeClient.tsx` |
| Nincs jelzés (badge) új barátkérésre vagy rád váró párbajra. | főoldal, Barátok |
| Mobilon nincs alsó tab bar, gépen nincs felső menü. | mindenhol |

### Biztonsági hálók a játékban
| Hiány | Hol |
|---|---|
| **A „Játék befejezése” gomb megerősítés nélkül azonnal törli a futó partit.** Egy véletlen koppintás = elveszett buli. | `GameClient.tsx` `handleAbortGame` |
| Nincs „visszavonás” az utolsó lépésre (rossz csapatnak adott token, rossz kártya). | `ActionsPanel.tsx` |
| Játék közben nincs elérhető szabályleírás / súgó. | `/game` |

### Mobil és telepíthetőség (PWA)
- Nincs `manifest` (`app/manifest.ts`), nincs `apple-icon`, nincs `viewport` / `themeColor` export a `layout.tsx`-ben → nem telepíthető a kezdőképernyőre, a böngészősáv színe nem illik a témához.
- Nincs **Wake Lock**: a tévén / laptopon futó parti közben elsötétül a kijelző.
- Nincs **teljes képernyő** gomb a közös kijelzős módokhoz (Parti, Buliszoba host).
- Nincs `safe-area-inset` kezelés (iPhone notch, alsó home-sáv) – a fix gombok alá csúszhatnak.
- Nincs rezgés (haptika) a telefonos lépéseknél, nincs offline jelzés/újracsatlakozás-üzenet.
- Nincs billentyűparancs gépen (pl. Szóköz = lejátszás, Enter = felfedés, N = következő kör).

### Megosztás, SEO
- Több oldalnak nincs saját `metadata`-ja (setup, game, end, profil, buliszoba, főoldal csak az alap).
- **Nincs Open Graph / előnézeti kép.** A baráti, pakli- és párbaj-meghívólinkek Messengeren/WhatsAppon üres előnézettel jelennek meg – ez a legtöbbet látott „kirakat”.
- Nincs `robots.ts`, `sitemap.ts`; a Backstage-et és a meghívó-URL-eket ki kell zárni az indexelésből.

### Jogi és bizalmi elemek (fiókok + e-mail miatt kötelező)
- Nincs **Adatvédelmi tájékoztató** (GDPR), **Felhasználási feltételek**, **Impresszum/kapcsolat**.
- Nincs „Adataim letöltése” (GDPR hozzáférési jog) – a fióktörlés már megvan.
- Nincs lábléc, ahonnan ezek elérhetők.

### Súgó, beállítások, profil
- Nincs „Hogyan játssz?” oldal / onboarding (csak a `/demo` szöveges példája).
- Nincs globális **Beállítások**: hangerő, hangeffektek, rezgés, animációcsökkentés, nyelv. (A téma váltó megvan.)
- A profil nem mutat statisztikát és előzményt (a bővítési terv „legerősebb évtized” ötlete még nincs kész).
- Vegyes nyelv: magyar felület, de angol feliratok (pl. „Scan to Join”). Nincs i18n réteg, pedig a portfólió angol közönségnek szól.

### Üzemeltetés, minőség
- `next.config.ts` üres: nincsenek **biztonsági fejlécek** (CSP, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Nincs hibafigyelés (pl. Sentry) és nincs adatvédelmi szempontból barátságos analitika (pl. Plausible/Umami).
- **A `public/hits.xlsx` és `public/hits-clean.xlsx` nyilvánosan letölthető** – a teljes dalkatalógus a megoldásokkal együtt. Csak scriptek használják, ki kell vinni a `public/`-ból (pl. `data/`).
- Maradék sablonfájlok: `public/next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`; gyökérben `qr_test.mjs`, nagy xlsx-ek.

---

## 2. Célállapot: navigációs szerkezet

```
Mobil (< 768px)                       Gép (≥ 1024px)
┌──────────────────────────┐          ┌──────────────────────────────────────────────┐
│ ‹ Vissza   Cím     ☾  👤 │          │ ◉ Music Game  Játék  Paklik  Barátok(2)  ☾ 👤 │
│                          │          ├──────────────────────────────────────────────┤
│        tartalom          │          │                 tartalom                      │
│                          │          │                                               │
├──────────────────────────┤          ├──────────────────────────────────────────────┤
│ 🎮Játék 🃏Paklik 👥Barátok 👤│          │ Súgó · Adatvédelem · Feltételek · Kapcsolat     │
└──────────────────────────┘          └──────────────────────────────────────────────┘
```

- **Tab bar / felső menü:** Játék (főoldal), Paklik, Barátok (badge), Profil. Feature flag szerint rejtett elemekkel.
- **Fejléc:** vissza-gomb (al-oldalakon), cím, téma, profil-avatar menü (Profil, Beállítások, Súgó, Kijelentkezés).
- **Játékképernyőkön** (Parti, Szóló, Buliszoba, Párbaj) nincs tab bar – fókuszált „immerzív” fejléc: Kilépés (megerősítéssel), Súgó, Beállítások, Teljes képernyő.
- **Főoldal:** nagy „Parti indítása/folytatása” + játékmód-kártyák ikonnal és egysoros leírással (Szóló, Bemelegítés, Buliszoba, Zenepárbaj) a `<details>` helyett; ha be vagy jelentkezve, „Rád vár 1 párbaj” típusú kártya.

---

## 3. Ütemezett terv

### 0. fázis – Gyors javítások (½ nap)
1. Megerősítő dialógus a „Játék befejezése” gombra (Radix Dialog, a meglévő `ui/dialog`).
2. `public/hits*.xlsx` áthelyezése `data/`-ba, scriptek útvonalának frissítése; sablon SVG-k és `qr_test.mjs` törlése.
3. Biztonsági fejlécek a `next.config.ts`-ben.

### 1. fázis – App-keret és navigáció (2–3 nap)
1. Közös `AppShell` komponens (fejléc + mobil tab bar + gépi felső menü + lábléc), a `SoloShell` kiváltása.
2. Profil-avatar menü a fejlécben; bejelentkezési állapot a főoldalon.
3. Főoldal átrendezése: módkártyák, folyamatban lévő dolgok (parti, párbaj, buliszoba) kártyán.
4. Badge-ek: bejövő barátkérés, rád váró párbaj (egy könnyű `/api/player/notifications` végpont).
5. Egységes „üres állapot” és betöltő-csontváz (skeleton) komponensek.

### 2. fázis – Mobil és PWA (2 nap)
1. `app/manifest.ts`, ikonok (192/512/maskable, `apple-icon`), `viewport` + `themeColor` (világos/sötét).
2. „Telepítés a kezdőképernyőre” ajánlat (Android `beforeinstallprompt`, iOS rövid útmutató).
3. Wake Lock hook a Parti / Buliszoba host / Szóló idejére.
4. Teljes képernyő gomb a közös kijelzős módokhoz.
5. `env(safe-area-inset-*)` a fejlécre, tab barra és fix gombokra.
6. Haptika (`navigator.vibrate`) Androidon a telefonos lépéseknél; offline/újracsatlakozás sáv a Buliszobában.
7. Opcionális: service worker a statikus elemek és a Bemelegítés offline futtatásához.

### 3. fázis – Megosztás és láthatóság (1 nap)
1. Oldalankénti `metadata` + `title.template` („%s | Music Game”).
2. Dinamikus OG-képek (`opengraph-image.tsx`) a főoldalhoz, a pakli-, barát- és párbajmeghívókhoz, valamint az eredményhez.
3. `robots.ts` és `sitemap.ts` (Backstage, API és meghívó-URL-ek kizárva).

### 4. fázis – Jogi és bizalmi oldalak (1 nap + szöveg jóváhagyása)
1. `/adatvedelem`, `/feltetelek`, `/kapcsolat` (impresszum) oldalak, láblécből és a regisztrációnál elérhetően.
2. „Adataim letöltése” (JSON export) a profilban a meglévő törlés mellé.
3. Süti-tájékoztató csak akkor, ha analitika nem süti nélküli – különben elég a tájékoztató szövege.

### 5. fázis – Súgó, beállítások, játékélmény (2–3 nap)
1. `/sugo` – „Hogyan játssz?” módonként, rövid animált példával; a játékban „?” gomb, ami ezt dialógusban nyitja.
2. `/beallitasok` – hangerő, hangeffektek, rezgés, animációcsökkentés, téma, (később) nyelv; localStorage + profilba mentés bejelentkezve.
3. Visszavonás (undo) az utolsó lépésre a csapatjátékban.
4. Billentyűparancsok gépen + rövid „Billentyűk” súgó (`?` billentyű).
5. Első belépéses onboarding: 3 lépéses tooltip a Bemelegítés után.

### 6. fázis – Profil és visszatérés (2 nap)
1. Profil-statisztika: lejátszott játékok, találati arány (10 kör alatt csak darabszám), legerősebb évtized.
2. Játékelőzmények (szóló, párbaj, parti eredmények) visszanézhető listában.
3. E-mail értesítési beállítások (barátkérés, párbaj).

### 7. fázis – Nyelv és üzemeltetés (2–3 nap)
1. i18n réteg (pl. `next-intl`): magyar alap + angol; a vegyes angol feliratok egységesítése.
2. Hibafigyelés (Sentry) és süti nélküli analitika.
3. Lighthouse-cél: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95 mobilon; akadálymentességi átnézés (fókuszgyűrűk, kontraszt, `aria-live` a felfedésnél).
4. Fizikai eszközteszt: iOS Safari, Android Chrome, tablet, tévé böngésző.

---

## 4. Prioritás röviden

| Fontosság | Tétel |
|---|---|
| **Azonnal** | Kilépés-megerősítés, `public/hits.xlsx` eltávolítása, biztonsági fejlécek |
| **Magas** | AppShell + navigáció, főoldal-kártyák, PWA-alapok, Wake Lock, OG-előnézetek, jogi oldalak |
| **Közepes** | Súgó, Beállítások, undo, billentyűparancsok, badge-ek, profil-statisztika |
| **Később** | i18n angol, offline service worker, push értesítések, analitika/Sentry |

## 5. Döntést igénylő kérdések
- Legyen-e angol nyelv már az első publikus verzióban (a portfólió angol)?
- Milyen analitika fér bele (süti nélküli Plausible/Umami vagy semmi)?
- Ki az adatkezelő / impresszumban szereplő személy, és milyen kapcsolati e-mail kerüljön ki?
- Kell-e valódi push értesítés a párbajokhoz, vagy elég az e-mail + badge?
