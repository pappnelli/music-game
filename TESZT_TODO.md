# Kézi tesztek – valódi eszközökön

Ezek a próbák nem automatizálhatók böngészőemulátorban, mert valódi telefon, tévé vagy hálózat kell hozzájuk. Pipáld ki, ami sikerült, és írd mellé az eszközt, a dátumot és az esetleges hibát.

**Eszközök:** iPhone (Safari) · Android telefon (Chrome) · Android tablet vagy iPad · laptop vagy tévé böngészővel (közös kijelző).
**Előfeltétel:** a telefonnak és a közös kijelzőnek el kell érnie az appot. Használj HTTPS-t (az ébren tartás és a telepítés csak biztonságos kapcsolaton működik), vagy ugyanazt a LAN-címet.

Jelölés: `[ ]` még nem próbált · `[x]` rendben · `[!]` hibás (írd mellé, mi történt)

---

## 1. Telepítés a kezdőképernyőre (PWA) – 2. fázis

- [ ] **Android Chrome:** a főoldalon megjelenik a „Tedd ki a kezdőképernyőre” kártya, a **Telepítés** gomb megnyitja a Chrome telepítési ablakát.
- [ ] **Android Chrome:** a profilmenüben (bejelentkezve) ott az „Alkalmazás telepítése” pont.
- [ ] **Android Chrome:** telepítés után az ikon a kezdőképernyőn rendesen ki van vágva (maskable ikon: korong a közepén, nincs levágott széle).
- [ ] **Android Chrome:** a telepített app böngészősáv nélkül indul, és a felső sáv színe illik a témához (világos/sötét).
- [ ] **iPhone Safari:** a kártya a „Megosztás → Főképernyőhöz adás” útmutatót mutatja.
- [ ] **iPhone Safari:** hozzáadás után az ikon a kezdőképernyőn nem fekete hátterű, a neve „Music Game”.
- [ ] **Mindkettő:** a kártya X gombja után újratöltéskor sem jön vissza az ajánlat.
- [ ] **Mindkettő:** telepített módban megnyitva nem látszik az ajánlat.

## 2. Ébren tartás (Wake Lock) – 2. fázis

- [ ] **Parti (`/game`) laptopon vagy tévén:** egy legalább 10 perces partin a kijelző nem sötétül el (az energiagazdálkodás elsötétítési ideje legyen rövidebb a próbánál).
- [ ] **Parti:** másik lapra vagy appra váltás, majd vissza → a kijelző továbbra sem alszik el (az ébren tartást újra kéri).
- [ ] **Buliszoba közös kijelző:** a várakozó szobában és játék közben sem alszik el.
- [ ] **Buliszoba telefon:** játék közben nem zárol le a telefon, a játék végén újra lezárhat.
- [ ] **Szóló telefonon:** a kör alatt ébren marad, az eredményképernyőn újra lezárhat.
- [ ] **Energiatakarékos mód bekapcsolva:** nincs hibaüzenet, a játék rendesen fut (ilyenkor a böngésző megtagadhatja az ébren tartást).

## 3. Teljes képernyő – 2. fázis

- [ ] **Parti laptopon vagy tévén:** a fejléc ⛶ gombja teljes képernyőre vált, újra megnyomva kilép. Az Esc billentyű is kilép, és a gomb ikonja visszavált.
- [ ] **Buliszoba közös kijelző:** ugyanez a fejlécben.
- [ ] **Android tablet:** a teljes képernyő működik.
- [ ] **iPhone:** a gomb nem jelenik meg (iPhone-on nincs ilyen funkció), és semmi nem törik el.

## 4. Rezgés (haptika) – 2. fázis

- [ ] **Android, Szóló vagy Bemelegítés:** helyes tippnél rövid dupla rezgés, rossz tippnél hosszabb, „hibás” rezgés.
- [ ] **Android, Buliszoba telefon:** elhelyezésnél, lopásnál és visszavételnél rövid koppintásszerű rezgés. Ha a szerver elutasítja a lépést, hosszabb rezgés.
- [ ] **Android, „Animációk eltávolítása” vagy csökkentett mozgás bekapcsolva:** nincs rezgés.
- [ ] **iPhone:** nincs rezgés (a Safari nem támogatja), és nincs hiba sem.

## 5. Kijelzőszélek (notch, alsó sáv) – 2. fázis

- [ ] **iPhone notch-csal, telepített módban, álló helyzetben:** a fejléc gombjai nem csúsznak a notch vagy az órasáv alá.
- [ ] **iPhone, alsó home-sáv:** az alsó menüsor (Játék / Paklik / Barátok / Profil) a home-sáv fölött van, minden gomb kényelmesen megnyomható.
- [ ] **iPhone fekvő helyzetben (`/game`):** a bal és jobb szélen a tartalom nem lóg a notch alá.
- [ ] **Setup oldal:** az alsó „Játék indítása” sáv a home-sáv fölött van.
- [ ] **Felugró üzenet (toast):** mobilon a menüsor fölött jelenik meg, nem takarja el.

## 6. Kapcsolat és offline – 2. fázis

- [ ] **Bármelyik oldalon repülőgép-üzemmód:** alul megjelenik a piros „Nincs internetkapcsolat…” sáv, és nem takarja a menüsort.
- [ ] **Visszakapcsolva:** röviden megjelenik az „Újra van kapcsolat” felirat, aztán eltűnik.
- [ ] **Buliszoba telefon, wifi ki játék közben:** feltűnő piros sáv („Nincs internet…”), a gombok tiltva vannak.
- [ ] **Buliszoba telefon, wifi vissza:** a sáv eltűnik, a szoba állapota frissül, és lehet tovább lépni.
- [ ] **Buliszoba, gyenge jel (pl. lift, pince):** ha a kapcsolat megvan, de a szerver nem válaszol, a „Újracsatlakozás a szobához…” szöveg jelenik meg.

## 7. Korábbról nyitott fizikai próbák (bővítési terv)

- [ ] **Hang:** a hangrészlet elindul és újrapróbálható mobil Safarin és Android Chrome-on (első érintés után).
- [ ] **Natív képmegosztás:** az eredménykép megosztása a telefon megosztási menüjével.
- [ ] **QR-beolvasás:** a dal-QR és a Buliszoba csatlakozási QR-kód beolvasása a telefon kamerájával, világos és sötét témában, tévéről is.
- [ ] **Kéttelefonos Buliszoba:** két csapat, két telefon, egy közös kijelző egy teljes játékon át, közben egy telefon újratöltése és a közös kijelző újranyitása.
- [ ] **Első látogatók:** mennyi idő telik el a nyitástól az első önálló megfejtésig a Bemelegítésben (cél: egy percen belül).

## 8. Súgó, beállítások, visszavonás, billentyűk – 5. fázis

- [ ] **Súgó telefonon:** a Szóló, Bemelegítés, Zenepárbaj és Buliszoba „?” gombja a megfelelő mód szabályait nyitja meg; bezárás után a félbehagyott kör ugyanott folytatható.
- [ ] **Súgó tévén (`/game`, `/buliszoba` közös kijelző):** a párbeszédablak olvasható és görgethető, a parti állása megmarad.
- [ ] **Súgó példa:** a kártya a helyére csúszik; a rendszer „Csökkentett mozgás” beállításával mozdulatlanul, a helyén látszik.
- [ ] **Hangerő, laptop és Android:** a Beállításokban 20%-ra állítva a beépített hangrészlet halkabb; a másik lapon futó partiban is azonnal érvényes.
- [ ] **Hangerő, Spotify (Premium fiókkal):** az appban szóló Spotify-lejátszás követi a hangerőt, induláskor és menet közben állítva is.
- [ ] **Hangerő, iPhone és iPad:** csúszka helyett a hangerőgombokra utaló szöveg jelenik meg.
- [ ] **Beállítások a profilban:** két eszközön ugyanazzal a profillal: az egyiken módosított téma, hangerő és kapcsolók a másikon az oldal megnyitásakor (vagy a lapra visszaváltva) megjelennek. Kijelentkezve a változás nem megy a profilba.
- [ ] **Beállítások offline:** bejelentkezve, net nélkül módosítva figyelmeztet; a kapcsolat visszatérése után a módosítás elmentődik, nem íródik felül.
- [ ] **Hangeffektek:** Szólóban, Zenepárbajban, partiban (felfedés, győzelem) és a Buliszoba közös kijelzőjén hallható, a zenénél halkabb; kikapcsolva és 0% hangerőnél néma. iPhone-on, néma módban is érdemes kipróbálni.
- [ ] **Rezgés, Android:** a kapcsolót kikapcsolva nincs rezgés Szólóban és Buliszobában; visszakapcsolva egy rövid rezgés jelzi.
- [ ] **Rezgés, iPhone:** kapcsoló helyett a „nem tud rezegni” szöveg látszik.
- [ ] **Animációk csökkentése:** a logó nem forog, a lebegő kártyák megállnak, a párbeszédablakok azonnal nyílnak és záródnak; újratöltés után is.
- [ ] **Téma:** „Rendszer” választásnál az app követi az eszköz világos/sötét váltását.
- [ ] **Visszavonás, valódi parti:** rossz helyre tett kártya és token visszavonása; „Következő kör” után a visszavonás a felfedett kört adja vissza, a bónusztoken újraosztható, és utána ugyanaz a dal jön.
- [ ] **Visszavonás, mentett paklival:** visszavonás után oldalfrissítéssel a parti a visszavont állapotból folytatódik.
- [ ] **Billentyűk, Windows és Mac (Chrome, Firefox, Safari):** Szóköz (lejátszás/szünet), Enter (felfedés), N, U és ? működik egérkattintás után is; Tabbal fókuszált gombon a Szóköz és az Enter azt a gombot nyomja meg; nyitott ablakban és mezőben nem történik semmi.
- [ ] **Billentyűk Spotify-módban:** a Szóköz szünetelteti és folytatja az aktuális dalt.
- [ ] **Bevezető:** az első befejezett Bemelegítés alatt megjelenik a 3 lépés, átugorható, és másodszorra nem jön elő.

---

## 9. Statisztika, előzmények, e-mail-értesítések – 6. fázis

Előfeltétel: a `0006` migráció lefutott a próbához használt adatbázison, és a profil működik (SMTP beállítva).

- [ ] **Szóló, belépve:** a befejezett játék megjelenik a Profil oldalon; a visszaszámolt találatok és évek egyeznek. Oldalfrissítés után nem duplázódik.
- [ ] **Szóló, kijelentkezve:** a befejezett játék belépés után sem jelenik meg.
- [ ] **Szóló, megszakadt hálózattal befejezve:** megjelenik a „Mentés újra” gomb, és visszatérő kapcsolattal egyszer menti az eredményt.
- [ ] **Parti a közös képernyőn:** a csapatok eredménye „Parti” címkével, a saját találatokba nem számítva jelenik meg.
- [ ] **Buliszoba:** a belépett házigazdánál a befejezett szoba egyszer szerepel.
- [ ] **Zenepárbaj:** beadás után látszik; a barát törlése után a pakli és az ellenfél neve eltűnik, a saját pontszám megmarad.
- [ ] **Ellenfél fióktörlése:** a saját beadott párbajeredmény az előzményekben és a statisztikában marad, név és paklinév nélkül.
- [ ] **10 kör alatt** nincs százalék, 10 körtől van.
- [ ] **Telefon (iPhone, Android):** a statisztika és a lista nem lóg ki, a kapcsolók ujjal jól kezelhetők, a „Körök” lenyitható.
- [ ] **Valódi levelezővel, saját tesztcímekre:** barátjelölés- és párbaj-levél megérkezik, a linkek jó helyre visznek; kikapcsolva nem jön levél.

---

## 10. Nyelv, push, mérés, hibajelentés – 7. fázis

Előfeltétel: a `0008` migráció lefutott a próbaadatbázison. Push: a VAPID-kulcspár be van állítva (lásd `.env.example`), és az app HTTPS-címen vagy `localhost`-on fut. Mérés és hibajelentés: csak saját tesztfiókkal, a teszt végén kapcsold ki.

- [ ] **Első látogatás angol böngészővel** (tiszta profil, nincs `mg_lang` süti): az app angolul nyílik; magyar böngészővel magyarul; más nyelvnél magyarul.
- [ ] **Nyelvváltás a fejléc gombjával és a Beállításokban:** a lap újratöltődik, a választás megmarad bezárás után is; a lapcím, a menü, a súgó, a hibaoldalak, a jogi oldalak és a megosztási kép (nyisd meg az `/opengraph-image` címet) a választott nyelven vannak. Vegyes nyelvű szöveg sehol sem maradt.
- [ ] **Mentett parti nyelvváltás után:** a futó parti, a Szóló és a Buliszoba folytatható, a meghívólinkek (barát, pakli, szoba) ugyanúgy működnek.
- [ ] **E-mailek:** a belépőlevél a kérés nyelvén érkezik; a barátjelölés- és a párbaj-levél a címzett utoljára használt nyelvén.
- [ ] **Push, Android Chrome (telepítve és böngészőben is):** a Profil oldalon a kapcsoló engedélyt kér, bekapcsolás után egy barátjelölés vagy kihívás értesítést küld, amely rákoppintva a megfelelő oldalra visz; kijelentkezés után nem jön értesítés; engedély megtagadása után érthető üzenet jelenik meg.
- [ ] **Push, iPhone:** a böngészőben a kapcsoló helyett a telepítési útmutató látszik; a kezdőképernyőről megnyitott appban a kapcsoló működik.
- [ ] **Push, Windows/Mac (Chrome, Edge, Firefox, Safari):** bekapcsolás, értesítés, kikapcsolás.
- [ ] **Zárolt képernyő:** az értesítés nem nevez meg játékost; nyelve a legutóbb használt nyelv.
- [ ] **Hibajelentés (ha a DSN be van állítva):** egy szándékos hiba a szolgáltatónál megjelenik, de nincs benne e-mail-cím, meghívókód vagy azonosító; a böngésző hálózati naplójában csak a beállított cím felé megy kérés.
- [ ] **Látogatottságmérés (ha be van állítva):** egy oldalmegnyitás látszik a szolgáltatónál, süti nélkül, lekérdezés és kód nélküli útvonallal; „Ne kövess” mellett nem megy kérés; a `/backstage` nem számít.

---

### Eredménynapló

| Dátum | Eszköz / böngésző | Szakasz | Eredmény, megjegyzés |
|---|---|---|---|
| | | | |
