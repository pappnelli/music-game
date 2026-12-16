import { legalRobots } from "@/lib/legalConfig";
import LegalPage, { entry, Field, filled, List, Section } from "@/components/legal/LegalPage";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Adatvédelmi tájékoztató"),
    description: msg("Milyen adatokat kezel a Music Game, hol és meddig, és hogyan kérheted le vagy törölheted őket."),
    alternates: { canonical: "/adatvedelem" },
    robots: legalRobots,
  });
}

const cookies = [
  { name: "mg_auth.session_token", when: msg("belépés a játékprofilba"), what: msg("A bejelentkezés azonosítója."), until: msg("az utolsó használattól 400 nap; kijelentkezéskor törlődik") },
  { name: "mg_device", when: msg("játék indítása mentett listával"), what: msg("Ehhez a böngészőhöz köti a futó játékot."), until: msg("30 nap; kijelentkezéskor törlődik") },
  { name: "mg_invite_…", when: msg("lista megnyitása meghívólinkkel"), what: msg("A meghívott lista elérése."), until: msg("30 nap; kijelentkezéskor törlődik") },
  { name: "mg_lang", when: msg("nyelvválasztáskor"), what: msg("A választott nyelv (hu vagy en)."), until: msg("1 év") },
  { name: "mg_room", when: msg("Buliszoba nyitása vagy csatlakozás"), what: msg("A házigazda vagy a csapat helye a szobában."), until: msg("30 nap") },
  { name: msg("next-auth.* (HTTPS-en __Secure- vagy __Host- előtaggal)"), when: msg("a parti beállításának, a játéknak és a Buliszobának a megnyitása, illetve Spotify-összekapcsolás"), what: msg("A bejelentkezés védelme és visszairányítása; Spotify-belépés után a titkosított Spotify-munkamenet."), until: msg("a munkamenet-süti 30 nap; a többi rövidebb, legfeljebb a böngésző bezárásáig") },
];

const storage = [
  msg("A parti beállításai és a futó parti állása, a csapatnevekkel (persist:root)."),
  msg("A Szóló játék mentése (music-game:solo:v1)."),
  msg("A még nem mentett vendéglista, a személyes emlékekkel együtt (music-game:guest-deck-draft:v1)."),
  msg("A legutóbbi Buliszoba azonosítója, a mentett listával futó játék azonosítója (hogy a megszakadt játék folytatható legyen), a telepítési ajánlat elutasítása, a profilváltás jelzése a többi lapnak és a választott téma (theme)."),
  msg("Az eszközbeállítások: hangerő, hangeffektek, rezgés, animációk csökkentése (music-game:settings:v1), és hogy a rövid bevezető megjelent-e már (music-game:intro:v1). Bejelentkezve a beállítások (a témával együtt) a profilodba is mentődnek; bejelentkezés nélkül nem kerülnek a szerverre."),
  msg("A lap bezárásáig: a még el nem fogadott barátmeghívó (sessionStorage)."),
];

export default async function PrivacyPage() {
  const tx = await getT();
  // Optional services are described only while they are switched on.
  const analytics = !!process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
  const errorReports = !!process.env.NEXT_PUBLIC_SENTRY_DSN;
  const pushEnabled = !!process.env.VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY;
  return (
    <LegalPage title={tx("Adatvédelem")} path="/adatvedelem">
      {filled("controllerName", "controllerAddress", "privacyEmail") && (
        <Section title={tx("Az adatkezelő")}>
          <Field k="controllerName" label={tx("Név")} />
          <Field k="controllerAddress" label={tx("Cím|postal")} />
          <Field k="privacyEmail" label={tx("Adatvédelmi kérések")} />
        </Section>
      )}

      <Section title={tx("Fiók nélkül")}>
        <p>{tx("A játék nagy része profil nélkül is használható. A böngésződ ilyenkor a lent felsorolt helyi mentéseket tárolja. A szerverre a következő adatok kerülnek:")}</p>
        <List items={[
          tx("Buliszoba: a szoba szabályai, a csapatnevek és -színek, a játék állása, valamint a résztvevők helyét azonosító kódok lenyomata."),
          tx("Mentett (meghívóval megnyitott) lista indítása: a szabályok, a csapatnevek, a játék állása és a böngészőt azonosító süti lenyomata."),
          tx("Daljelzés: a dal azonosítója, a felvétel akkori adatai, a hiba típusa, az indoklásod szövege, a játékban hallott év és a Spotify-azonosító. A jelzéshez nem kapcsolunk profilt; az indoklásba ne írj személyes adatot."),
        ]} />
      </Section>

      <Section title={tx("Játékprofil és a benne tárolt adatok")}>
        <List items={[
          tx("E-mail-cím: a belépéshez, a pontos cím alapján küldött barátjelölésekhez és az értesítésekhez. Más játékosok a profilodon nem látják."),
          tx("Google-belépés (ha ezt választod): a Google-tól a nevedet, az e-mail-címedet és a fiókod azonosítóját tároljuk. A profilképedet és a Google belépési kulcsait nem mentjük el."),
          tx("Játékosnév, nyilvános @azonosító, lemezavatar, kedvenc műfajok és korszakok. A név és az azonosító megjelenik a barátoknál, a név a megosztott listáidnál is. Az azonosítód ismeretében bármely belépett játékos küldhet neked barátjelölést."),
          tx("Mentett partibeállítások, a csapatnevekkel."),
          tx("Játékelőzmények: belépve befejezett Szóló játéknál a dalonkénti évszám és találat; a saját képernyődön befejezett partinál és Buliszobánál a csapatnevek és az eredmény; mindegyiknél a lista neve (más játékos listájánál csak annyi, hogy megosztott lista) és az időpont. Ebből számoljuk a statisztikádat. Csak te látod."),
          tx("E-mail-értesítési beállítások: kérsz-e levelet barátjelölésről és új párbajról."),
          tx("Megjelenési és játékbeállítások: téma, hangerő, hangeffektek, rezgés, animációk csökkentése."),
          tx("Lejátszási listák és minden mentett verziójuk: név, leírás, dallista, személyes emlékek. A listát az éri el, akinek meghívólinket adtál, illetve ha bekapcsolod a megosztást, az elfogadott barátaid. Az emlék a játékban a dal felfedése után jelenik meg."),
          tx("Barátkapcsolatok: jelölések, elfogadás, letiltás és a barátmeghívó lenyomata."),
          tx("Zenepárbajok: a rögzített dallista, a tippjeid és az eredményed. Az ellenfél a tippjeidet akkor láthatja, amikor mindketten beadtátok az eredményt."),
          tx("Bejelentkezések: a munkamenet-azonosító lenyomata és lejárata."),
          pushEnabled && tx("Push értesítésre feliratkozott eszközök: a böngésző értesítési címe és a feliratkozás ideje."),
        ]} />
        <p>{tx("A belépési, meghívó- és munkamenet-kódokból az adatbázis csak egyirányú (SHA-256) lenyomatot tárol.")}</p>
      </Section>

      <Section title={tx("E-mailek")}>
        <p>{tx("Regisztrációnál és e-mail-cserénél megerősítő, jelszó-visszaállításnál visszaállító linket küldünk. Barátjelöléskor a címzett e-mailben értesítést kap a jelölő játékosnevével, ha ezt nem kapcsolta ki. Új zenepárbajról a kihívó nevével akkor küldünk levelet, ha a címzett ezt bekapcsolta. Mindkét értesítés a Beállítások oldalon állítható. A leveleket a Resend szolgáltatáson keresztül küldjük.")}</p>
        <p>{tx("A visszaélések korlátozására címenként számoljuk a levélkéréseket, és ha az üzemeltető ezt beállítja, a kérés IP-címe szerint is. A barátjelöléseket és a játékeredmények mentését profilonként, a párbaj-értesítéseket küldő–címzett páronként számoljuk. A számláló csak a cím, az IP-cím, illetve a profilhoz tartozó kulcs lenyomatát tárolja.")}</p>
      </Section>

      {(analytics || errorReports) && (
        <Section title={tx("Mérés és hibajelentés")}>
          {analytics && <p>{tx("A látogatottságot sütik nélkül számoljuk. Az oldal elérési útját (lekérdezés, meghívókód és azonosító nélkül), a nyelvet, a képernyőméretet és – külső oldalról érkezve – az oldal címét küldjük a mérőszolgáltatónak. Nem küldünk adatot, ha a böngésződ a „Ne kövess” vagy a Global Privacy Control jelzést küldi, és a daltárszerkesztőből sem.")}</p>}
          {errorReports && <p>{tx("Ha hiba történik, a hibajelentő szolgáltatónak elküldjük a hiba típusát, a személyes adatoktól megtisztított üzenetét, a kód helyét és az oldal elérési útját azonosítók nélkül. Sütit, e-mail-címet, profil- vagy meghívóadatot nem küldünk.")}</p>}
        </Section>
      )}

      {pushEnabled && (
        <Section title={tx("Push értesítések")}>
          <p>{tx("Ha bekapcsolod, a böngésződ értesítési címét (a böngésző gyártójának push-szolgáltatója: Google, Apple vagy Mozilla állítja ki) a bejelentkezésedhez kötve tároljuk. Az értesítés nem tartalmaz adatot: a szöveget az app kéri el megjelenéskor, ezért a push-szolgáltató csak azt látja, hogy jelzést küldtünk. Kijelentkezéskor, fiók-helyreállításkor és fióktörléskor, valamint a böngésző leiratkozásakor a cím törlődik.")}</p>
        </Section>
      )}

      <Section title={tx("Meddig őrizzük")}>
        <List items={[
          tx("Ellenőrző link: 15 percig érvényes. Felhasználáskor törlődik; a lejárt bejegyzést egy későbbi levélkérés törli."),
          tx("Kérésszámláló: 15 perces időablak; a lejártat egy későbbi levélkérés törli."),
          tx("Bejelentkezés: az utolsó használattól 400 napig érvényes. Kijelentkezés, fiók-helyreállítás és fióktörlés törli; a lejártat egy későbbi levélkérés."),
          tx("Profil, értesítési, megjelenési és játékbeállítások, játékelőzmények, partibeállítások, lejátszási listák és verzióik, barátkapcsolatok, párbajok: a fiók törléséig. Külön előzmény-, lista- vagy beállítástörlés jelenleg nincs. A barát eltávolítása után a két profil közötti, inaktív bejegyzés megmarad."),
          tx("Mentett játékok és Buliszobák: nincs automatikus lejárat. A lista tulajdonosának fióktörlésekor a listájához tartozók törlődnek."),
          tx("Daljelzések: nincs automatikus törlés."),
        ]} />
        <Field k="retention" label={tx("További megőrzési idő")} />
        <Field k="logs" label={tx("Naplók és mentések")} />
      </Section>

      <Section title={tx("Sütik")}>
        <p>{tx("Az app a működéshez szükséges sütiket használ. Analitikai vagy hirdetési sütit nem helyez el, ezért nincs süti-sáv.")}</p>
        <ul className="grid gap-2">
          {cookies.map(cookie => (
            <li key={cookie.name} className="rounded-lg border-2 border-border bg-muted/40 p-3">
              <p className="font-black">{tx(cookie.name)}</p>
              <p>{tx(cookie.what)}</p>
              <p className="text-muted-foreground">{tx("Mikor: {0}. Élettartam: {1}.", { "0": tx(cookie.when), "1": tx(cookie.until) })}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={tx("Helyi tárolás a böngésződben")}>
        <p>{tx("Ezek az adatok a te eszközödön maradnak, amíg az app vagy te nem törlöd őket (a böngésző webhelyadat-törlésével). A mentett listával futó játék állását a szerver is tárolja.")}</p>
        <List items={storage.map(item => tx(item))} />
      </Section>

      <Section title="Spotify">
        <p>{tx("A Spotify-összekapcsolás választható. A belépés a Spotify oldalán történik, és az app a lejátszáshoz, a lejátszás állapotának olvasásához és vezérléséhez, valamint az e-mail-cím és a fiókadatok olvasásához kér engedélyt. Játékprofil nélkül a kapott hozzáférési kódokat és az alapadatokat titkosított sütiben tároljuk a böngésződben (legfeljebb 1 évig). Ha bejelentkezett játékprofillal kapcsolod össze, a Spotify megújító kódját titkosítva a profilodhoz kötve az app adatbázisában is megőrizzük, hogy ne kelljen újra csatlakoznod; ezt a Játékprofil → Spotify-fiók részen bármikor leválaszthatod, a profil törlésekor pedig törlődik. A lejátszólisták importálásához az app a saját lejátszólistáid olvasására is engedélyt kér, és csak a megadott linkek dalait (előadó, cím, album évszáma) kéri le. A „Mentés Spotify-lejátszólistába” gombra privát lejátszólistát hoz létre a fiókodban a lista dalaival. Spotify-lejátszáskor a böngésződ betölti a Spotify lejátszóját (sdk.scdn.co), és közvetlenül a Spotify szolgáltatásaival kommunikál. A Spotify-linkek és QR-kódok megnyitásakor a Spotify saját tájékoztatója érvényes. Az összekapcsolást a Spotify-fiókod alkalmazásbeállításaiban vonhatod vissza; a sütit a böngészőben törölheted.")}</p>
      </Section>

      <Section title={tx("Szolgáltatók és adattovábbítás")}>
        <List items={[
          entry("hostingProvider", tx("Tárhely")),
          entry("databaseProvider", tx("Adatbázis")),
          entry("mailProvider", tx("E-mail-küldés")),
          analytics && tx("Látogatottságmérés: a Music Game által beállított mérőszolgáltató (lásd fent)."),
          errorReports && tx("Hibajelentés: a Music Game által beállított hibajelentő szolgáltató (lásd fent)."),
          tx("Spotify: csak ha összekapcsolod a fiókodat vagy megnyitsz egy Spotify-linket."),
          entry("transfers", tx("EGT-n kívüli továbbítás")),
        ]} />
      </Section>

      {filled("legalBasis") && (
        <Section title={tx("Jogalap")}>
          <Field k="legalBasis" label={tx("Jogalap")} />
        </Section>
      )}

      <Section title={tx("A jogaid")}>
        <List items={[
          tx("Hozzáférés és hordozhatóság: belépve a Profil oldalon az „Adataim letöltése” gombbal JSON-fájlban mented a profilodhoz kötött adatokat. A fájl nem tartalmaz belépési vagy meghívókódokat és mások privát adatait. Amit a megosztás visszavonása óta nem érsz el az appban, az a fájlban sincs benne."),
          tx("Helyesbítés: a profilodat és a listáidat te is szerkesztheted. A listák korábbi verziói a fiók törléséig megmaradnak."),
          tx("Törlés: a Profil oldalon a „Fiók törlése” véglegesen törli a profilt, a mentett beállításokat és partibeállításokat, a listákat és a velük mentett játékokat, a játékelőzményeket, a barátkapcsolatokat, a párbajokat és a profillal saját vagy megosztott listára nyitott szobákat. Megmaradhatnak a mások szobáiban vagy listájával mentett játékokban megadott csapatnevek, a mintalistával vagy a teljes katalógussal nyitott szobák, a daljelzések és a rövid ideig tárolt kérésszámláló. A közös párbajokból az ellenfél előzményeiben megmarad a saját, beadott eredménye: a dalonkénti évszám, a találat és az időpont, a neved és a lista neve nélkül."),
          filled("privacyEmail") && tx("Korlátozás, tiltakozás és minden egyéb kérés, a fiók nélkül tárolt adatokra is: írj az adatvédelmi címre."),
        ]} />
        <p>{tx("Panaszt tehetsz az adatvédelmi felügyeleti hatóságnál, és bírósághoz is fordulhatsz.")}</p>
        <Field k="authority" label={tx("Felügyeleti hatóság")} />
        <Field k="minimumAge" label={tx("Korhatár")} />
      </Section>
    </LegalPage>
  );
}
