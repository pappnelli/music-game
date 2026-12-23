# Feladat: a Music Game by Nelli teljes újratervezése

Tervezd át és fejleszd tovább a csatolt appot: minden oldalt, minden képernyőállapotot és minden komponenst.

## Szabad kezet kapsz

Átrendezheted az elrendezéseket, a navigációt, a hierarchiát és a játékfolyamatokat, összevonhatsz vagy szétbonthatsz képernyőket, új komponenseket, mozgásokat és funkciókat javasolhatsz. A `DESIGN_SYSTEM.md` kiindulópont, nem korlát: a benne lévő szabályokat (árnyék, rádiusz, méretek, elrendezés) módosíthatod, ha jobbat találsz. A változtatásokat írd vissza az új design systembe.

## Ami maradjon: a vibe („Candy Neon”)

- rágógumi-rózsaszín, elektromos lila, neonciánkék; meleg törtfehér vagy mély ibolyafekete alap, világos és sötét téma;
- vastag, magabiztos tipográfia (Sora);
- a bakelitlemez mint identitásmotívum, a kétszínű zsetonok, a csapatszínek;
- lapos, színes, „benyomható” 3D árnyékok, játékos, de visszafogott mozgás;
- cuki, zenés, partihangulat.

## Az app

Zenei idővonal-játék: a játékosok megjelenési év szerint teszik sorba a dalokat, zsetonokkal elvehetik egymás körét, a végén összevetik az idővonalaikat. A felület magyar és angol.

## Tervezendő képernyők

| Terület | Útvonal | Állapotok, részek |
|---|---|---|
| Főoldal | `/` | módválasztó, futó parti, várakozó párbajok, vendég és belépett |
| Beállítás | `/setup` | zene, szabályok, csapatok, mentett beállítások, Spotify, csapatszerkesztő |
| Parti játék | `/game` | hallgatás, elhelyezés, lopás, felfedés, „ki találta el”, játékbeállítás, billentyűparancsok, kilépés |
| Végeredmény | `/end` | győztes, holtverseny, dobogó, csapatösszesítő, nincs több dal, megosztás |
| Buliszoba | `/buliszoba`, `/buliszoba/[id]` | létrehozás, meghívó, lobby, csapatok, tábla (közös kijelző), telefonos nézet, csengő, tippelés, csata, vége |
| Egyjátékos | `/solo` | idővonaljáték, Spotify-lejátszás, eredmény |
| Zenepárbaj | `/zeneparbaj` | lobby, játék, eredmény |
| Bemelegítő | `/demo` | háromdalos próbakör, bevezető |
| Paklik | `/paklik` | könyvtár, vázlat/import, tagok és meghívók |
| Barátok | `/baratok` | lista, meghívás, üres állapot |
| Profil | `/profil` | belépés, regisztráció, avatar, előzmények, fióktörlés |
| Beállítások | `/beallitasok` | Általános, Értesítések, Spotify |
| Szkenner | `/szkenner` | kamera, találat, hiba |
| Súgó és jogi | `/sugo`, `/kapcsolat`, `/adatvedelem`, `/feltetelek` | olvasóoldalak |
| Hibák | 404, `/error`, globális hiba | offline sáv, telepítési ajánló |
| Backstage (admin) | `/backstage`, `/backstage/reports`, `/backstage/admins` | táblázat, mobil kártyalista, szerkesztő és törlő dialógus |
| Megosztási képek | `opengraph-image` | főoldal, barátok, paklik, párbaj, végeredmény |

## Komponensek

Minden a `src/components/` és az `src/app/**/components/` alatt: gombok, mezők, select, stepper, slider, switch, chip, tabs, dialógus, bottom sheet, menü, tooltip, toast, skeleton, üres állapot, kártyák, lemez, zseton, avatar, idővonal és dalkártyák, lejátszó, effektek (konfetti, felfedés, sorozat), navigáció és keret. Mindegyiknek legyen: alap, hover, lenyomott, fókusz, letiltott, töltő és hiba állapota, ahol értelmezhető.

## Kötött feltételek

- Méretek: álló és fekvő telefon, tablet, laptop, monitor, TV mód (1280×720-on is elférjen).
- Akadálymentesség: olvasható kontraszt, billentyűzet, csökkentett mozgás.
- A játékszabályok és az adatok maradnak; ha szabályváltozást javasolsz, jelöld külön.
- Megvalósítás: Next.js, Tailwind, a meglévő `components/ui` alapokon.

## Sorrend

1. Frissített design system (tokenek, komponensek).
2. Fő játékfolyam: főoldal, beállítás, játék, végeredmény.
3. Buliszoba, egyjátékos, párbaj.
4. Minden egyéb oldal.

Az 1. lépés után mutasd meg az irányt, mielőtt a képernyőkre rátérsz.
