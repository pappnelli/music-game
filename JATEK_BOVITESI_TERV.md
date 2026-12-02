# A Music Game bővítési terve

A játék főbejárata továbbra is a közös, egy képernyős parti. A visszatérő társaság a megszokott helyen indítja vagy folytatja a játékot. Aki a CV-ből érkezik, ugyanennek az appnak egy háromdalos szólókörébe léphet be. A saját profil akkor kap szerepet, amikor valaki elmentené a kedvenc beállításait, összeválogatná a következő házibuli zenéit, vagy elküldené a pakliját egy barátnak.

## 1. Játékest

A főoldalon a **Parti indítása** a jelenlegi beállításokhoz vezet. Aktív mentés esetén jól látható a **Parti folytatása**, lehetőleg az aktuális csapat nevével. A többi mód külön „További játékmódok” belépőt kap. A CV közvetlenül a javasolt `/demo` címre mutathat, így egyik közönségnek sem kell a másik útját végigjárnia.

A csapatjáték alapcsomagja a mostani katalógus. Megmarad a csapatsorrend és -szín, az év- és műfajszűrés, az évenkénti dalszám, a kezdőtokenek, a győzelmi határ, az utolsó kör szabálya, a kártya elhelyezése, a lopás, a felfedés és a kör utáni tokenkiosztás. Az eredményoldal továbbra is megmutatja a csapatok összegyűjtött idővonalát. Aki gyorsan indulna, választhat előre beállított partit. Aki tegnap kézzel állított össze mindent, ma is ugyanott találja a részleteket.

**Egy pakli bármelyik alkalmas játékmódban használható.** A mód határozza meg a szabályokat, a pakli a dalokat, a lejátszási beállítás a hang megszólaltatását, a profil pedig a mentést és a személyes beállításokat. Például a *Gimis házibulik* ugyanaz a pakli marad egy kétcsapatos partiban és egy egyéni játékban.

## 2. Módok és az első játékperc

A főoldalról a Játékest indítható. A Szóló egyéni játékhoz, a Zenepárbaj baráti kihíváshoz választható. A CV-link közvetlenül a Bemelegítéshez vezet. A Buliszobában a társaság közös kijelzőn követi a partit, és minden csapat a saját telefonján tippel. A házigazda az **Invite Players** (Játékosok meghívása) gombbal nyitja meg a csatlakozási QR-kódot.

| Lehetőség | Mit csinál a játékos? | Első kiadásának feltétele |
|---|---|---|
| Game Night / Játékest | A csapatok felváltva illesztik a dalokat az idővonalra, és tokenekkel lopnak. | A jelenlegi szabályok és a régi mentések próbája sikeres. |
| Solo Session / Szóló | A játékos a választott pakliból építi az idővonalát. Minden kör után folytathatja a következő dallal, vagy lezárhatja a játékot. Ha elfogynak a szűrőknek megfelelő dalok, megjelenik az összesítés. Minden helyes elhelyezés egy pont, a hibás tipp után is jön a következő dal. | Tíznél több elérhető dallal az ötödik után is jön a következő kör. A mentett játék folytatható, a kézi befejezés és a pakli végigjátszása is eredményt ad. |
| Warm Up / Bemelegítés | Az egyéni játék háromdalos bemutatója. Két ismert év, rövid hangrészlet, egy érintés az idővonalon, majd felfedés. | Fiók, második készülék és hosszú szabályleírás nélkül egy percen belül elérhető az első megfejtés. |
| Music Duel / Zenepárbaj | A feladó választja ki a kihívás hosszát az elérhető dalok számáig. A feladó és a címzett külön időpontban ugyanazokat a dalokat, kezdőkártyákat és szabályokat kapja. A végén dalonként összevethetik a tippeket. | Rögzített pakliverzió, sorrend és pontozás. A megosztott oldal a játék végéig elfedi a másik tippsorát. |
| Party Room / Buliszoba | A csapatjáték szabályaival a tévén fut az idővonal. A csapatok a szoba QR-kódjával csatlakoznak, telefonról helyeznek és lopnak. | Valódi társasággal próbált újracsatlakozás, egyszerre beadott lépések kezelése és házigazda-visszatérés. |

A demó végén két érdemi választás elég: „Indítok egy csapatjátékot” és „Megnézem Nelli pakliját”. A már futó csapatjáték közben megnyitott demó után a házigazda ugyanazt a kört folytathassa. A közös képernyőn a csatlakozási QR-kód fölé a **Scan to Join** (Olvasd be a csatlakozáshoz) felirat kerül.

## 3. Saját profil és barátok

**Vendégként** elérhető a csapatjáték, a demó és az erre megosztott pakli. A játékos akár vendégként össze is válogathat dalokat. A „Mentés a paklijaim közé” műveletnél létrehozhatja a profilját, majd a már összeállított listához tér vissza. Egy házibulihoz elég a házigazda profilja, a vendégcsapatoknak a név és a szín továbbra is elég.

**A profil első változata** egyedi játékosnevet, lemezavatart, kedvenc műfajokat és korszakokat, mentett paklikat és névvel elmenthető partibeállításokat ad. Például a „Péntek este” visszahozhatja a társaság csapatait és kedvelt szabályait. Az alkalmazás indulás előtt megmutatja, melyik beállítás aktív. Egy későbbi profiloldalon a játékos a saját lezárt köreiből láthatja a legerősebb évtizedét. Kevés kör után a felület a találatok számát mutassa, százalékos rangsor helyett.

**Barátjelöléshez** érdemes átvenni a Daily Glow-ban működő bejövő és kimenő kérelmeket, az elfogadást, a visszavonást és az ismételt jelölés kezelését. Itt játékosnév vagy meghívólink legyen a belépő. Elfogadás után rögtön felajánlható egy saját pakli. Az értesítés kézbesítési hibája mellett is maradjon érvényes a sikeres jelölés. A webes játék saját felhasználói és jogosultságai a zenei szolgáltatótól függetlenül működjenek. [Daily Glow barátkezelés](https://github.com/pappnelli/daily-glow/blob/master/src/hooks/useFriends.ts) · [Bejelentkezés](https://github.com/pappnelli/daily-glow/blob/master/app/%28auth%29/sign-in.tsx)

**Fiókbiztonság.** Ellenőrzött e-mail-cím, fiók-helyreállítás, kijelentkezés, törlés és blokkolás tartozzon az első megosztható verzióhoz. A cím maradjon privát. Bejelentkezés és jelölés kapjon próbálkozási korlátot. A szerver minden olvasásnál és módosításnál ellenőrizze a paklihoz való hozzáférést. Az adminisztrátori katalógusszerkesztés maradjon külön jogosultság. Közös eszközön kijelentkezés után más vendég ne lássa az előző profil privát pakliját.

## 4. Paklitár és import

A beállítások **Zene** részében a műfaj fölé kerül a **Pakli** választó. Alapértéke a jelenlegi teljes katalógus. A polcok neve **Kiemeltek**, **Saját**, **Barátoktól** és **Mentettek**. A kiválasztott paklin belül működik a már ismert évkör- és műfajszűrés. Egy dal több paklihoz is tartozhat. Ha három dal marad egy nagy társaságnak, az app még indítás előtt mutassa meg, hogyan bővíthető a választék.

1. **Összeállítás.** Név, rövid leírás, Candy Neon lemezcímke, majd keresés a katalógusban, előadó–cím lista beillesztése vagy CSV/XLSX-import. A meglévő Excel-olvasó kiindulópont. A pakliba felvett dal tartós katalógusazonosítót kapjon, hogy egy újrarendezett táblázatban is felismerhető legyen.
2. **Importelőnézet.** Külön látszódjanak a biztos és a többértelmű találatok, a duplumok, a hiányzó évszámok és a lejátszhatatlan tételek. A „42 sorból 35 játszható, 4 egyeztetendő, 3 ismétlés” összegzés után egyenként lehessen javítani. Megszakítás után maradjon piszkozat. Újraimportálás előtt az app mutassa a hozzáadásokat és eltávolításokat.
3. **Zenei pontosság.** A leleplezés mutassa a pontozásra használt felvételt és annak évét. Az újrakiadás, feldolgozás és eredeti változat kétes párosítását a készítő ellenőrizheti. A dallistához adott személyes emlék csak a felfedés után jelenjen meg.
4. **Megosztás.** Egy új pakli privát. A készítő választhat baráti hozzáférést vagy visszavonható meghívólinket. A címzett a készítőt, borítót, évkört és játszható dalszámot látja. A teljes dallista külön nyitható meg. A mentett kedvenc követi az elérhető frissítéseket. Külön engedélyezett „Saját másolat” önállóan szerkeszthető.
5. **Verziózás.** A megkezdett parti induláskor rögzíti a paklit és a szabályokat. Egy későbbi évjavítás az új partikra érvényes. Barátság törlése vagy link visszavonása után az adott hozzáféréssel új parti már nem indítható. A korábbi eredményben a saját pontszám megőrizhető, a privát dallista és a személyes emlék újbóli lekéréséhez érvényes hozzáférés kell.

### A már regisztrált Spotify alkalmazás

A megadott fejlesztői regisztráció a meglévő integráció kiindulópontja. A döntéshez annak az appnak az aktuális Dashboard-státusza és a konkrét játékhasználatra vonatkozó jogosultsága számít. A Spotify nyilvános szabályzata tiltja a játék- és kvízhasználatot. Development Mode esetén legfeljebb öt előzetesen engedélyezett Spotify-felhasználó férhet hozzá. A játékszabályokra és a produkciós hozzáférésre külön kell döntést hozni. [Spotify Developer Policy, III.2](https://developer.spotify.com/policy) · [Spotify hozzáférési módok](https://developer.spotify.com/documentation/web-api/concepts/quota-modes)

A közvetlen import tervezett útja megfelelő külön jogosultság esetén: a játékos a saját profilján kapcsolja a Spotify-fiókját, kiválaszt egy számára elérhető playlistet, átnézi a katalógustalálatokat, majd saját pakliként menti őket. A frissítés kézi és előnézetes legyen. A Spotify-kapcsolat bontása után a játékprofil és annak szolgáltatófüggetlen adatai megmaradnak. A kapcsolt fiók tokenjeit a szerver kezelje a szükséges legszűkebb hozzáféréssel.

A nyilvános kiadás külön döntési pontja az eddigi Spotify SDK-s lejátszás és a daloldalra mutató QR használatának áttekintése is. A Dashboard tényleges státusza és egyedi engedély tartalma itt nincs igazolva. A CV-demó már ettől függetlenül elkészülhet játékhoz engedélyezett felvételekkel és ellenőrzött évszámokkal. Erre személyes bemutató lehet egy magyar előadóval közösen válogatott minipakli. A dallista egyeztetése és a hang lejátszhatósága két külön állapot a felületen.

## 5. Felület, adminisztráció és portfólió

- **Kezdőlap és beállítások.** Maradjon a Candy Neon lemez, a Sora tipográfia, a világos és sötét téma és a meglévő gombhierarchia. A személyes lemezcímke illeszkedjen a már használt Disc komponenshez. A ritkábban szükséges lehetőségek a paklitárban és a profilban kapjanak helyet.
- **Játékkör.** Mobilon az idővonal két éve közé koppintva is lehessen helyet választani, a húzás és billentyűzetes kezelés mellett. A kiválasztott rés és az aktív csapat szöveggel is azonosítható legyen. Kipróbálandó a hosszú csapatnév, keskeny telefon, hosszú idővonal, nagyított szöveg, látható fókusz és csökkentett mozgás. Csendes környezethez külön, szöveges példán is érthető szabálybemutató készüljön.
- **Hanghiba.** Mobilon az első érintés indítsa a hangot. Megszakadáskor jelenjen meg újrapróbálás és pontvesztés nélküli dalcsere. A rövid demó csak a szükséges adatokat és lejátszót töltse be.
- **Eredmény.** A csapatok idővonala mellé kerülhet visszavágó ugyanazzal a paklival, megosztható eredménykártya és a megfelelő számú kör után egy érdekes statisztika. Az eredménykártya ne fedje fel a következő játékosnak a megfejtéseket.
- **Backstage.** A játékos a felfedés után hibás évszámot vagy dalváltozatot jelezhet. A szerkesztő az érintett felvétellel és az indoklással együtt látja a jelzést. A jóváhagyott javítás az új partikba kerül. Ez az adminfelület bemutatható egy rövid, mintaadatokkal felvett videón.
- **CV és bemutatkozás.** Közvetlen demólink, mobilos előnézeti kép, felismerhető ikon, angol bemutatás és magyar játékosszövegek következetes fordítással. A README első képernyőjén legyen játék közbeni kép, rövid videó, élő link és Nelli saját hozzájárulása. Esettanulmányhoz jó példa a verziózott pakli vagy egy hálózatvesztés után folytatott kör. Publikálás előtt néhány első látogatóval mérhető a nyitástól az első önálló megfejtésig eltelt idő.

## 6. Megvalósítási sorrend és elfogadási próbák

| Ütem | Átadható eredmény | Kiadás előtti próba |
|---|---|---|
| 0. A Játékest szabályainak rögzítése | A jelenlegi működésből mentésminták és ellenőrzött játékhelyzetek. | Két csapattal végigjátszott parti, lopás, token visszavétele, azonos év, utolsó kör, holtverseny, dalok elfogyása, kör közbeni frissítés és folytatás. Az elvárt eredményeket a mai játék adja. |
| 1. Szóló és Bemelegítés | Közvetlen demólink, engedélyezett mintapakli, mobilos irányítás, README és eredményoldal. | A látogató egyedül célba ér. Előtte és utána ugyanaz a csapatjáték mentése folytatható. Ez az első CV-be linkelhető mérföldkő. |
| 2. Profil és saját pakli | Vendégből profil, saját katalógusválogatás, importelőnézet, emlék és visszavonható megosztás. | Egy házigazda elmenti a paklit, egy másik készüléken a barát megnyitja és csapatjátékot indít vele. Kívülálló privát paklit nem ér el. |
| 3. Barátok és Zenepárbaj | Jelölések, baráti polc, azonos dallista, összevethető tippek. | Két fiók külön napon teljesíti ugyanazt a kihívást. Ismételt beküldésből egy eredmény keletkezik. |
| 4. Buliszoba | Egy közös kijelző, telefonos csatlakozás, szobánként hitelesített lépések. | Két telefon egyszerre ugyanarra a helyre tesz. A szerver egy lépést fogad el, minden képernyő ugyanazt látja, és frissítés után folytatható a kör. |

**Technikai bevezetés.** A mai Redux-mentésben a setup és a game állapot is tárolódik. A mód nélküli régi mentést az új verzió csapatjátékként olvassa. Az új módok kapjanak külön mentési helyet, a demó pedig saját rövid életű állapotot. Első körben az új módok csak a szükséges közös részeket használják újra, például az idővonal megjelenítését és a helyes pozíció eldöntését. A csapatjáték teljes állapotkezelésének átírása fölöslegesen megnövelné az első kiadás kockázatát.

A profilok, paklik, paklidalok, megosztások és baráti kapcsolatok új adatbázistáblákkal bevezethetők a meglévő dalkatalógus mellé. Később ezekre épülhet a kihívás és a szoba. Minden bővítés külön bekapcsolható legyen. Ha például az import hibás, csak az importot kell lekapcsolni. Kiadás előtt minden ütemben fusson le a produkciós build, a szabály- és jogosultsági teszt, a mobilos próbakör és egy korábbi verzióval mentett csapatjáték folytatása.

**Az első bemutató tartalma:** a főoldalról induló csapatjáték és mellette Nelli háromdalos szólóválogatása. A harmadik dal felfedésekor megjelenik egy személyes emlék. Ez már megmutatja, milyen élményt kap később bárki, amikor elkészíti a saját pakliját.

## 7. A felületi és portfóliókiadás állapota

A jelenlegi appban a Bemelegítés külön mentés nélkül indul, a Szóló saját mentést használ. A paklitárban az import, a privát verziók és a megosztás elérhetők. A Buliszobának már van közös kijelzője és telefonos csatlakozása. A mobilos idővonal érintéssel és billentyűzettel kezelhető, a szöveges szabálypélda a /demo útvonalon nyitható ki.

A daltári felvételekre felfedés után jelzés küldhető. A Backstage megőrzi az indoklást, a játékban megjelent évet és a felvétel hivatkozását. A jóváhagyott változtatást a következő indítás és a visszavágó olvassa a daltárból. A csapatjáték és a szóló eredményképe csak összesített adatokat tesz a PNG-re. A százalék tíz lejátszott körtől jelenik meg. Korábbi, körszámláló nélküli partimentésnél a megszerzett kártyákból számított találatszám látszik.

Az angol bemutatás a [portfólióban](docs/PORTFOLIO.md) található. A /demo/backstage útvonal fiktív jelentéssel mutatja be a szerkesztői döntést.

### Kiadás előtt szükséges

- **Nelli válogatása.** Három dal sorrendben, mindegyikhez az előadó, a cím, a pontos felvétel vagy kiadás, a játékban használt évszám és annak forrása. Kell három játékban felhasználható hangrészlet vagy az ezeket biztosító engedély és hozzáférés.
- **Nelli emléke.** A harmadik felfedés után megjelenő végleges magyar szöveg, valamint jóváhagyása a nyilvános használathoz és az esetleges személyes adatok megjelenítéséhez. A személyes paklihoz szükséges még a név és a rövid leírás, valamint az esetleges egyedi lemezcímke jóváhagyott anyaga.
- **Nyilvános cím.** A telepítési cél vagy a meglévő HTTPS-cím és publikálási jóváhagyás. A README-be csak a működő, ellenőrzött /demo cél kerüljön.
- **Éles szolgáltatások.** A 0005-ös Drizzle-migráció alkalmazása a kijelölt környezetben, szerkesztői hozzáférés, a Spotify-játékhasználat engedélyének és az alkalmazás Dashboard-státuszának ellenőrzése. A fiókfunkciók kiadásához éles levélküldési próba is kell.
- **Fizikai próba.** Mobil Safari és Android Chrome hangindítás és újrapróbálás, natív képmegosztás, QR-beolvasás és kéttelefonos Buliszoba a közös kijelzővel. Első látogatókkal mérendő a nyitástól az első önálló megfejtésig eltelt idő.
