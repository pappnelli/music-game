# Terv: teljes UI/UX átdolgozás – minden képernyőméretre

Állapot: 2026-12-02, jóváhagyásra vár. A vizuális nyelv marad a **Candy Neon** (`DESIGN_SYSTEM.md`): színek, Sora betűtípus, kemény „press” árnyék, lemez/token motívum. Nem új stílust tervezek, hanem azt, hogy **ugyanez a stílus mindenhol egységesen, saját komponensekkel, animáltan és minden képernyőn kényelmesen** működjön.

**Célok röviden**

1. Mobil, tablet, laptop, monitor és TV: mindegyiken jól használható, nem csak „nem törik szét”.
2. Nagy képernyőn a hely ki legyen használva: **minél kevesebb görgetés és „Még több” lapozás**.
3. Sok, de játékos és értelmes animáció (a „csökkentett mozgás” beállítást tiszteletben tartva).
4. Minden vezérlő saját komponens a meglévő stílusban (lenyíló lista, jelölőnégyzet, csúszka stb.), nincs több natív böngésző-vezérlő.
5. Egységes, ellenőrzött stílus: egy forrásból jövő méretek, sarkok, árnyékok, mozgás.

---

## 1. Mit találtam (audit a kódban)

### 1.1 Képernyőméret, helykihasználás
| Probléma | Hol |
|---|---|
| A tartalom szélessége fixen kicsi: a legtöbb oldal `max-w-3xl` (768px), a széles is csak `max-w-5xl`, a főoldal `max-w-xl`. 1920px-es monitoron/TV-n a képernyő ~60%-a üres. | `AppShell.tsx` (`main`), `HomeClient.tsx` |
| Nincs TV/nagy kijelző méretezés: a szöveg és a kártyák px-ben fixek, 3–4 méterről (parti a tévén!) túl kicsik. | mindenhol, főleg `/game`, `/buliszoba` |
| A játék idővonala egy sorban, vízszintesen görgetve fut (`h-36 sm:h-40`), a kártyák mérete fix, nem zsugorodik, ha gyűlnek. | `GameClient.tsx`, `GameplayTimeline.tsx` |
| A játék alsó része laptopon három oszlop (`lg:w-60` fix oldalsávok), alatta mobilon minden egymás alá kerül és hosszan kell görgetni a csapatok és a gombok között. | `GameClient.tsx` |
| „Még X sor megjelenítése” / „Korábbi játékok” gombos lapozás. | `DeckDraft.tsx`, `PlayerHistoryCard.tsx` |
| A Beállítás oldal desktopon jól kitölt (3 oszlop), de mobilon egy nagyon hosszú oszlop, a Start gomb csak a végén. | `SetupClient.tsx` |
| Profil, Barátok, Beállítások, Súgó: egyoszlopos kártyalista monitoron is. | `profil/`, `baratok/`, `beallitasok/`, `sugo/` |

### 1.2 Saját komponensek hiánya – natív vezérlők
- **11 natív `<select>`** a projekt saját stílusától eltérő, böngészőfüggő lenyíló listával: `SetupClient`, `SoloClient` (2), `DuelLobby` (2), `RoomClient` (2), `DeckDraft` (2), `PlayerAccountForm`, `PlayerProfileForm`, `SongReportForm`.
- Natív `checkbox`: `DeckDraft`, `DeckLibrary` (2).
- Natív `range` csúszka: `SettingsForm` (hangerő).
- Natív `<details>/<summary>` lenyíló: `SetupClient` (mentett beállítások), `demo`, `DeckLibrary`, `PlayerHistoryCard`, `RoomClient` stb.
- Natív `input` kézzel stílusozva, oldalanként másképp (`rounded-lg border-2 … p-2` vs `min-h-11 px-3`).
- A `ui/select.tsx` (Radix) létezik, de csak a Backstage használja, és még a shadcn alapkinézetű.

### 1.3 Stílus-következetlenség
| Eltérés | Részlet |
|---|---|
| **Sarkok**: 5 különböző sugár keveredik: `rounded-lg` (37×, ami nálunk 1.1rem), `rounded-xl` (15×, 0.75rem – *kisebb* mint az lg!), `rounded-2xl` (10×), `rounded-3xl` (5×), `rounded-[1.1rem]` (14×). | a design system 4 fokozatot ír elő: sm .6 / lg 1.1 / xl 1.6 / full |
| **Árnyékok**: 8 különböző eltolás (1,2,3,4,5,6,7,8px) ad-hoc `shadow-[0_Npx…]` osztályokkal, 50+ helyen kézzel írva. | nincs token |
| **Card**: `border` (1px) és `rounded-2xl`, a design system szerint 2px és 1.1rem. | `ui/card.tsx` |
| **Button**: méretek a shadcn alapból maradtak (`default` = 32px magas, `sm` = 28px) – érintésre túl kicsi; ezért oldalanként felülírják (`h-11`, `h-14`, `min-h-14`). Az `outline`, `ghost`, `destructive` változatnak nincs press-árnyéka, a design system szerint minden gombnak van. | `ui/button.tsx` |
| **Három külön fejléc**: az `AppShell` fejléce, a `/game`, a `/setup` és az `/end` saját, kézzel másolt fejléce (eltérő magasság, padding, betűméret, logóméret 22/26px). | `GameClient`, `SetupClient`, `EndClient` |
| Szekciócímek kézzel ismételve (`text-sm font-black uppercase tracking-wide` vs `text-[0.85rem] font-extrabold`). | Setup, Home, Profil |
| Animációk inline `[animation:pop-in_0.4s_cubic-bezier(...)]` stringként, nincs közös időzítés/easing. | Home, Setup, SongCard |
| Az Avatar, Table, Sheet, ScrollArea, DropdownMenu, Toast még részben shadcn-alapkinézetű. | `components/ui/` |

---

## 2. Képernyőméret-stratégia

### 2.1 Töréspontok (eszközosztályok)
| Osztály | Szélesség | Jellemző | Elrendezési elv |
|---|---|---|---|
| **Mobil** | < 640px | álló telefon, hüvelykujj | egy oszlop, alsó tab bar, fontos gomb alul (hüvelykujj-zóna), alsó lap (bottom sheet) a másodlagos panelekhez |
| **Tablet** | 640–1023px | álló/fekvő tablet, kis laptop | 2 oszlop, a tab bar marad álló tableten, fekvőben felső menü |
| **Laptop** | 1024–1439px | 13–15" | 2–3 oszlop, felső menü, a játék **görgetés nélkül** elfér |
| **Monitor** | ≥ 1440px | 24–32" | 3–4 oszlop, kártyarácsok |
| **TV mód** (nem szélesség, hanem állapot) | bármekkora | tévé, projektor, távolról nézve | felnagyított tipográfia és elemek, nagyobb célpontok, nincs hover-függés |

**TV mód bekapcsolása**: alapból **kézi** kapcsoló (Beállítások + játék fejléce). Automatikusan csak akkor, ha biztosan nem monitor: a böngésző tévé-böngészőnek azonosítja magát (Samsung Tizen, LG webOS, Android TV stb.). A képernyőszélesség önmagában nem kapcsolja be (4K és ultraszéles monitor is lehet nagy). A kézi választás mindig felülírja az automatikát. Tévére kötött laptopnál kézzel kell bekapcsolni.

Tailwind 4-ben új töréspont: `3xl: 1920px` (az `sm/md/lg/xl/2xl` marad); a TV mód `html[data-tv]` attribútum.

### 2.2 Folyékony méretezés (fluid scale)
- A gyökér betűméret `clamp()`-pel enyhén nő a nézettel (mobil 16px → nagy monitor ~18px).
- **TV módban** (`html[data-tv]`) a gyökér betűméret jóval nagyobb (~24–28px), és mivel minden `rem`-ben van, a teljes UI arányosan nő.
- Kártyák, idővonal-elemek mérete CSS változóból (`--card-w`, `--slot-w`) és **container query**-ből jön: a játéktábla a saját szélességéhez igazodik, nem az ablakéhoz.

### 2.3 Szélességek oldaltípusonként (a fix `max-w-3xl` helyett)
| Oldaltípus | Mobil | Laptop | Monitor/TV |
|---|---|---|---|
| Játéktábla (Parti, Szóló, Bemelegítés, Párbaj, Buliszoba-host) | teljes | teljes | teljes, `100dvh`, görgetés nélkül |
| Hub/irányítópult (Főoldal, Profil, Barátok, Listák) | teljes | `max-w-6xl` | `max-w-[1600px]`, több oszlopos rács |
| Űrlap/beállítás (Setup, Beállítások) | teljes | 2–3 oszlop | 3–4 oszlop |
| Olvasós szöveg (Súgó, jogi oldalak) | teljes | szöveg `65ch` + oldalsó tartalomjegyzék | ugyanaz, nagyobb betűvel |

### 2.4 „Minél kevesebb lapozás” – konkrétan
- **Idővonal**: **mindig egyetlen sáv**, és mindig minél több kártya látszik – lásd 2.5.
- **Lejátszási lista szerkesztő** és **Játékelőzmények**: a „Még X sor” gomb helyett virtualizált lista (a `useVirtualRows` hook már létezik a Backstage-ben) – görgetésre töltődik, nincs gomb.
- **Rácsok monitoron** (pontosan ezek):
  | Oldal | Lista | Ma | Terv (laptop / monitor) |
  |---|---|---|---|
  | Főoldal | játékmódok | 1 oszlop | 2 / 2 nagy csempe |
  | Lejátszási listák | listapolcok (saját, megosztott stb.) | aláhúzott linkek egymás alatt | listakártyák 2 / 3–4 oszlopban |
  | Lejátszási listák | egy lista dalai, szerkesztő sorai | lenyíló / tábla | marad **1 oszlop** (tábla), virtualizálva |
  | Barátok | barát- és kéréscsoportok | 2 oszlop | 2 / 3 |
  | Zenepárbaj | „Párbajaim” | 1 oszlop | 2 / 3 |
  | Profil | játékelőzmények | 1 oszlop | 2 / 3 |
  | Játék, Végeredmény | csapatok (mindegyikhez idővonal tartozik) | 1 oszlop | marad **1 oszlop**, hogy az idővonalból minél több látsszon |
- **Master–detail**: Listák (paklik) laptoptól felfelé bal oldali lista + jobb oldali részletek.

### 2.5 Az idővonal elve (Parti, Szóló, Bemelegítés, Párbaj, csapatsorok, Végeredmény)
Ma: a Parti idővonala egy sáv, **két fix kártyamérettel** (128px, 640px alatt 112px), utána vízszintes görgetés; a Szóló idővonala nem kártyás, hanem tördelő szöveges gombsor.

Terv:
1. **Mindig egy sáv**, soha nem tördel.
2. Ha van hely, a kártyák nagyok; ahogy gyűlnek, **folyamatosan zsugorodnak**, hogy minél több látsszon.
3. **Nagy (játékban lévő) idővonal**: az **év, az előadó és a cím mindig látszik**. Zsugorodáskor előbb a lemez-jelvény és a belső térköz csökken, végül a legkisebb méret: kb. 88px széles kártya, előadó és cím legfeljebb 2–2 sorban, legalább 12px-es betűvel (a túl hosszú cím „…”-tal, koppintásra teljes). Ennél kisebb nem lesz.
4. **Kis idővonalak** (csapatsorok, Végeredmény): teljes → év + előadó → csak évszám (legalább 56px széles).
   Ha a minimumon sem fér el: vízszintes görgetés szélhalványítással; húzás közben automatikus görgetés a szélen, a legutóbb lerakott kártya középre ugrik. Az üres hely érintőcélja mobilon legalább 40px (telefonon a nagy idővonalon kb. 3 kártya látszik egyszerre).
5. A részletek koppintásra/hoverre nagy kártyán (mint ma).
6. Ugyanez a komponens mobilon, gépen és TV módban, és minden játékmódban.

### 2.6 Görgetési szabály: laptoptól **a képernyő sosem görög**
Minden oldal pontosan egy képernyőnyi (`100dvh`). Ha valami nem fér el, **csak az a lista vagy panel görög** a saját dobozában (ragadós fejléccel, szélhalványítással). A lábléc linkjei (súgó, jogi, kapcsolat) az oldalsávba kerülnek, hogy ne nyújtsák meg az oldalt.

| Képernyő | Elrendezés | Mi görög belül |
|---|---|---|
| Játéktáblák (Parti, Szóló, Bemelegítés, Párbaj, Buliszoba) | idővonal + hasábok | csapatlista, ha sok a csapat; idővonal vízszintesen, ha betelt |
| Főoldal | hős + játékmód-rács | – |
| Parti beállítás | 3 hasáb | csapatlista |
| Végeredmény | győztes + csapatlista | csapatlista |
| Lejátszási listák | bal: listák, jobb: kiválasztott lista | mindkét oszlop külön |
| Barátok | barátok + kérések + meghívás hasábjai | az egyes listák |
| Zenepárbaj-lobbi | bal: új párbaj, jobb: párbajaim | párbajlista |
| Profil | bal: profil és statisztika, jobb: fülek (előzmények, értesítések, fiók) | az aktív fül tartalma |
| Beállítások | kategóriamenü + kiválasztott kategória | a kategória tartalma, ha kell |
| Súgó, jogi oldalak | tartalomjegyzék + olvasópanel | az olvasópanel |
| Backstage | szűrők + tábla | tábla |

Mobilon és álló tableten az egyoszlopos oldalak a megszokott módon görögnek (a játéktábla ott sem). Kivétel: nagyon alacsony ablak vagy erős böngésző-nagyítás esetén az oldal görgethető marad, hogy semmi ne legyen elérhetetlen.

---

## 3. Design tokenek bővítése (egy forrás)

`globals.css` + `@theme`, és a `DESIGN_SYSTEM.md` frissítése:

- **Sugár**: `--radius-sm .6rem`, `--radius-md .85rem` (új, kis kártyákra), `--radius-lg 1.1rem`, `--radius-xl 1.6rem`, `full`. A Tailwind `rounded-xl/2xl/3xl` átírva ezekre, hogy ne legyen kilógó érték.
- **Árnyék**: `--press-1 … --press-4` (2 / 4 / 6 / 8px) és segédosztályok: `.press-sm|md|lg` + `.press-primary|secondary|accent|team` (a `color-mix` sötétítéssel), `.press-active` (benyomás). Így a ~50 kézzel írt `shadow-[0_Npx…]` megszűnik.
- **Mozgás**: `--ease-pop` (rugós), `--ease-out`, `--ease-in-out`, időtartamok `--dur-1 120ms`, `--dur-2 200ms`, `--dur-3 320ms`, `--dur-4 600ms`; minden animáció ezekből.
- **Rétegek (z-index)**: háttér, tartalom, ragadós fejléc, tab bar, lebegő (popover/select), dialog, toast, húzott elem – nevesítve.
- **Távolság**: oldal-padding és rácsköz eszközosztályonként (`--page-x`, `--gap`) folyékonyan.
- **Tipográfia segédosztályok**: `.t-display`, `.t-h1`, `.t-section` (a nagybetűs szekciócím), `.t-body`, `.t-caption`, `.team-name` – egyetlen definíció.

---

## 4. Saját komponenskönyvtár (`src/components/ui/`)

Elv: a **hozzáférhetőséget (billentyűzet, képernyőolvasó, fókusz) a Radix primitívek adják** (már függőségek), **a kinézet és az animáció teljesen saját**, Candy Neon. Így „saját” komponens, de nem kell újra feltalálni a billentyűzetkezelést. Minden komponens kap egy élő bemutatót egy belső `/demo/ui` (vagy `/backstage/ui`) oldalon, ahol az összes állapot egyszerre látszik – ez lesz a konzisztencia-ellenőrzés helye.

### 4.1 Új / átírt vezérlők
| Komponens | Leírás | Kiváltja |
|---|---|---|
| **Select** (lenyíló lista) | Pill-alakú trigger press-árnyékkal, nyíl ikon forog nyitáskor. A lista lebegő kártya (gradient csík a tetején, mint a dialogoknál), elemek rugós „lecsúszó” belépéssel egymás után (stagger), kijelölt elem lemez-pöttyel, billentyűzet + gépelve keresés. Opcionális ikon/szín elemenként (pl. csapatszín, avatar-lemez). **Mobilon alulról felcsúszó lapként** nyílik, nagy sorokkal. | 11 natív `<select>`, régi `ui/select` |
| **Combobox** (kereshető lista) | Mint a Select, de beírható szűrővel – hosszú listákhoz (pakli, ellenfél, dal-találat). | `DuelLobby`, `DeckDraft` dalkeresés |
| **Checkbox** | Lekerekített négyzet, pipa „rajzolódik” be (stroke animáció), pici pattanás. | natív checkbox, régi `ui/checkbox` |
| **Switch** | Pill sáv, a gomb rugósan átcsúszik, bekapcsolva primary press-árnyék. | `ui/switch` (frissítés) |
| **RadioCards** | Kártya-szerű választók (zenemód, döntő szabály), kijelöléskor keret + benyomódás. | `ui/radio-group` + kézi markup |
| **SegmentedControl** | 2–4 opció egy sávban, a kijelölő „pirula” animáltan csúszik (téma, nyelv, Setup-lépések, mobil játék-fülek). | `SettingsForm` sr-only rádiók |
| **Slider** + **RangeSlider** | Lemez-alakú fogantyú, kitöltött gradient sáv, értékbuborék húzás közben; két fogantyús változat az évtartományhoz. | natív `range`, `YearRangeSelector` |
| **Stepper** | Kerek +/− gombok, a szám „pörög” változáskor. | `SongsPerYear`, `WinnerCards`, `StartToken` |
| **ChipGroup** | Pill-kapcsolók (műfajok), be/ki animációval, „mind / egyik sem” gyorsgombbal. | `GenreSelector` |
| **Input / Textarea / Field** | Egy közös mező: címke, segítő szöveg, hibaüzenet (a `FieldError` beolvad), számláló; fókuszkor keret-szín átmenet. | kézi `<input>` osztályok |
| **Collapsible / Accordion** | Animált magasságú lenyíló, forgó chevron. | minden `<details>` |
| **Tabs** | Animált aláhúzó/pirula indikátor. | Profil, Barátok, mobil Setup |
| **Tooltip** | Kis lebegő címke ikon-gombokra (gépen), mobilon hosszú nyomásra. | `aria-label`-only ikon gombok |
| **Dialog** | Meglévő, de belépés: rugós skála + scrim elhalványul; kilépés gyorsabb. | `ui/dialog` |
| **Sheet / BottomSheet** | Mobilon alulról, lehúzható fogantyúval; gépen oldalról. Mobil játékban ide kerül a csapatlista / műveletek. | `ui/sheet` |
| **Toast** | Lemez-ikon, becsúszás oldalt/alul, elhúzható. | `ui/toast` (stílus) |
| **Menu (DropdownMenu)** | Ugyanaz a lebegő kártya-nyelv, mint a Select. | `ui/dropdown-menu` |
| **Button** | Új méretskála: `sm 36px`, `md 44px` (alap, érinthető), `lg 52px`, `xl 60px` (hős CTA, TV). **Minden változat** kap press-árnyékot (outline = border-színű, ghost = csak hoverre). `IconButton` külön, kötelező tooltippel. | `ui/button` |
| **Card** | 2px keret, `radius-lg`, változatok: `panel` (alap), `interactive` (kattintható, press), `hero` (gradient csík), `inset` (lista-elem, árnyék nélkül – a „box-unification” szabály szerint). | `ui/card` |
| **Badge / CountBadge / Tag** | Egy komponens, méretek és tónusok. | szétszórt `CountBadge`, kézi pillek |
| **Avatar** | A lemez-avatar (`Disc` + szín) egységesen, méretekkel. | `ui/avatar` |
| **EmptyState, Skeleton** | Skeleton „csillogó” sávval a pakli/barát/párbaj listákhoz, a lista elrendezését (rács) követve. | meglévő, frissítve |
| **Progress / StatTile / CountUp** | Pontszámok, statisztikák a profilon és a végeredményen, számláló animációval. | új |

### 4.2 Elrendezési (layout) komponensek
- **AppShell** – az egyetlen keret: **a Game, Setup és End is ezt használja** (`focus` módban), így egy fejléc-implementáció marad. Navigáció: lásd 6.1.
- **PageHeader** (cím, alcím, műveletek), **Section** (`.t-section` címmel), **ResponsiveGrid** (auto-fit oszlopok min. kártyaszélességgel), **SplitView** (master–detail, mobilon egymás utáni nézet), **StickyActionBar** (mobilon alsó, desktopon jobb felső fő gomb).

---

## 5. Animációs rendszer

Elv: **sok, de mindegyiknek jelentése van**: belépés, visszajelzés, állapotváltás, ünneplés. Ami csak „ott ül”, az nem mozog (design system szabály). Minden a mozgás-tokenekből, és a meglévő `prefers-reduced-motion` + az app „mozgáscsökkentés” beállítása mindent kikapcsol/lerövidít.

**Technika**: egyszerű belépés/hover/nyomás CSS-sel; oldalváltás React 19 `<ViewTransition>`-nel; a bonyolultabb mozgásokhoz (szétcsúszó kártyák, átrendeződő listák, kilépő animáció, rugós mozgás, átrepülő token) a **`motion`** könyvtár (volt framer-motion), takarékos `LazyMotion` betöltéssel. A dnd-kit által mozgatott elemet a `motion` nem animálja közvetlenül (különben ütköznek).

### 5.1 Általános UI
- **Oldalváltás**: tartalom halvány fel-csúszással jön be, a fejléc-logó lemeze közben gyorsabban pörög (betöltés-jelzés, a meglévő `NavigationLoadingOverlay` helyett vagy mellett).
- **Lista/rács belépés**: kártyák egymás után (stagger 40ms) rugósan.
- **Gombok**: benyomódás (meglévő), hoverre 2px emelkedés + árnyék nő; elsődleges CTA finom „hívogató” bólintás (meglévő `invite-bounce`).
- **Lebegő elemek** (Select, Menu, Tooltip, Popover): a trigger felől nyílnak (transform-origin), rugós skála.
- **Dialog/Sheet**: skála+fade, mobilon alulról felcsúszás, lehúzásra követi az ujjat.
- **Fülek / SegmentedControl**: csúszó indikátor.
- **Számok**: pontszám, darabszám, statisztika „felpörög” (count-up).
- **Toast**: becsúszás + a lemez-ikon egyet pördül.
- **Skeleton**: csillogó átfutás.
- **Háttér**: a meglévő lebegő ikonok maradnak; új: lassú, finom gradiens-elcsúszás (nagyon visszafogott, TV-n jól mutat).

### 5.2 Játékspecifikus (itt a legtöbb)
- **Kör eleje**: „Most: <csapat>” szalag átsuhan a képernyőn csapatszínben; a csapatlista aktív sora rugósan előre ugrik (FLIP átrendeződés).
- **Kártya húzása**: a misztikus kártya felemelkedik, árnyéka nő, a szabad helyek finoman „lélegeznek” jelezve hova lehet tenni; a célzott hely kitágul.
- **Lerakás**: a kártya rugósan „beül”, a szomszéd kártyák szétcsúsznak helyet adva.
- **Felfedés**: **3D kártyafordítás** (rotateY) – a hátoldal `?`, az előlap az év/előadó/cím; az évszám pörgő számlálóval érkezik.
- **Helyes tipp**: konfetti-zápor kis lemezekből és hangjegyekből a csapat színében + a token „berepül” a csapat sorába.
- **Rossz tipp**: a kártya megremeg és kiesik / elhalványul, rövid piros villanás a keretben.
- **Lopás (steal token)**: villám-ikon felvillan, a token ívben átrepül a másik csapathoz.
- **Győzelem (End)**: dobogó felemelkedik, trófea leesik és megpattan, konfetti, a csapatok összegzője egymás után csúszik be; a gyűjtött kártyák legyezőszerűen szétterülnek.
- **Szóló / Bemelegítés / Párbaj**: ugyanez a kártya-fordítás és helyes/rossz visszajelzés, plusz sorozat-számláló („3 egymás után!”) ugrással.
- **Buliszoba**: telefonon a tipp elküldésekor a kártya „felrepül” (a TV felé), a host képernyőn a beérkező tippek pötty-avatárként pattannak be.

---

## 6. Képernyőnként: új elrendezés

### 6.1 Közös keret (AppShell)
Egy navigáció, a méret szerint más alakban:

| Méret | Navigáció |
|---|---|
| Álló telefon, álló tablet | alsó tab bar (hüvelykujjal elérhető), a kijelölő pirula csúszik |
| Fekvő telefon | keskeny ikonos oldalsáv (a magasság kevés) |
| Fekvő tablet, laptop (1024–1439) | keskeny oldalsín: ikon + rövid felirat |
| Monitor (≥1440), TV mód | széles oldalsáv feliratokkal, alul fiók, téma, nyelv |
| Játék közben | nincs navigáció, csak vékony fejléc; mobilon a műveletek „⋯” menüben |

Indok: fekvő kijelzőn a magasság a szűk keresztmetszet (768px-es laptopon a 64px-es felső menü a hely 8%-a), szélességből viszont bőven van.

### 6.2 Főoldal
- **Mobil**: hős logó → „Parti indítása” nagy gomb → játékmód-kártyák → teendők.
- **Tablet**: játékmódok 2 oszlopban.
- **Laptop+**: két hasáb: bal oldalon a hős (logó, cím, fő CTA, folytatás), jobbra a játékmódok rácsa és a teendők; **egy képernyőn, görgetés nélkül**.
- **Monitor/TV**: játékmód-kártyák nagyobb, illusztrált csempék (ikon + leírás + kis animált előnézet hoverre).

### 6.3 Parti beállítás (Setup)
- **Mobil**: egy áttekintő képernyő: felül a **csapatok** (ezt kell mindig megadni), alatta „Zene” és „Szabályok” összefoglaló sor (pl. „Pop, Rock · 1980–2020 · QR” / „10 kártya · 2 token”), koppintásra alsó lap nyílik a beállításaival. Alul ragadós „Indítás” gomb. Alapbeállításokkal: csapatnevek → Indítás.
- **Tablet**: 2 oszlop (Zene+Szabályok | Csapatok).
- **Laptop+**: a mostani 3 oszlop, egységesített vezérlőkkel; a „Mentett beállítások” Collapsible helyett egy Select + „Mentés” gomb.
- Minden natív select → Select; évtartomány → RangeSlider; műfajok → ChipGroup.

### 6.4 Játék (Parti) – a legfontosabb
- **Laptop/Monitor/TV mód (≥1024)**: teljes `100dvh`, **nincs oldalgörgetés**. Fent az **egysávos** idővonal (2.5), alatta 3 hasáb: Csapatok | QR / felfedett dal | Műveletek. TV módban minden nagyobb, a QR nagyobb, a felfedett dal hős-kártya méretű.
- **Tablet fekvő**: idővonal fent; alatta 2 hasáb (QR/dal | Műveletek), a csapatok egy vízszintes „csapat-szalagon” fent.
- **Mobil**: egysávos, zsugorodó idővonal fent (2.5), középen a QR/dal, **alul ragadós műveleti sáv** (fő gomb: Felfedés / Következő kör), a csapatlista egy **alsó lapban** (fogantyúval felhúzható, a jelenlegi csapat összecsukva is látszik).
- Az elhelyezés helye (`A dal helye · …`) kis lebegő buborék lesz az idővonal felett, nem eltolja a layoutot.

### 6.5 Végeredmény (End)
- **Mobil**: győztes hős-kártya, alatta csapatok listája.
- **Laptop+**: bal oldalt dobogó (1–3. hely), jobb oldalt a csapatösszegzők, csapatonként egy sávos, zsugorodó idővonal (2.5), teljes szélességben, egymás alatt.

### 6.6 Szóló, Bemelegítés, Zenepárbaj
- Közös „játéktábla” elrendezés a Partival: ugyanaz az egysávos kártyás idővonal (a Szóló mai szöveges gombsora helyett) + aktuális kártya + műveletek. Laptoptól felfelé görgetés nélkül; a beállító űrlap (pakli, műfaj) Select-ekkel, a játék előtt egy kártyában.
- Párbaj-lobbi: laptoptól kétoszlopos (Új párbaj űrlap | Folyamatban lévő párbajok rácsa).

### 6.7 Buliszoba
- **Host (TV)**: kifejezetten 10-láb nézet: nagy QR a csatlakozáshoz, résztvevők avatar-rácsa, élő tipp-állapot; TV mód alapból bekapcsolva.
- **Játékos (telefon)**: egykezes nézet, nagy gombok alul, csapatszín-választó Select (színpöttyökkel).

### 6.8 Lejátszási listák (Paklik)
- **Laptop+**: master–detail (bal: listák, jobb: kiválasztott lista szerkesztése). A szerkesztő táblája virtualizált, nincs „Még 200 sor” gomb. Monitoron a listakönyvtár 3–4 oszlopos kártyarács.
- Natív checkbox/select → saját.

### 6.9 Profil
- **Laptop+**: egy képernyő: bal oldalt Profil kártya + statisztikák (count-up), jobb oldalt fülek (Előzmények · Értesítések · Fiók); csak az aktív fül tartalma görög, előzmények virtualizálva (monitoron 2–3 oszlop).
- **Mobil**: Tabs (Profil · Előzmények · Fiók).

### 6.10 Barátok
- **Laptop+**: egy képernyő hasábokban (Barátok | Kérések | Meghívás); a listák a saját dobozukban görögnek.

### 6.11 Beállítások
- Laptoptól kategóriamenü (Megjelenés, Hang, Mozgás, Nyelv, Kijelző/TV mód) + a kiválasztott kategória; mobilon csoportosított kártyák egymás alatt. Téma/nyelv: SegmentedControl, hangerő: Slider.

### 6.12 Súgó, jogi oldalak, hibaoldalak
- Olvasható szélesség (`65ch`), laptoptól tartalomjegyzék oldalt + olvasópanel (csak a panel görög), aktív szakasz kiemelésével. Hiba/404 oldal: animált „megkarcolt lemez” illusztráció a Disc komponensből.

### 6.13 Backstage (admin)
- Teljes szélességű tábla, ragadós fejléc, a meglévő virtualizálás; a szűrők saját Select/ChipGroup-ra. Alacsonyabb prioritás (csak admin látja).

---

## 7. Használhatóság, hozzáférhetőség, beviteli módok
- **Érintés**: minden célpont legalább 44×44px (mobilon a gombok alapmérete 44px lesz).
- **Hüvelykujj-zóna**: mobilon a fő műveletek alul.
- **Billentyűzet**: minden saját komponens teljes billentyűzetkezelés (Radix), látható, egységes fókuszgyűrű; a meglévő játék-gyorsbillentyűk maradnak.
- **TV-távirányító / nyilak**: TV módban a fókusz jól látható (vastag gyűrű + emelés), a nyílbillentyűkkel bejárható sorrend a játék fő gombjain.
- **Kontraszt**: mindkét témában WCAG AA ellenőrzés a muted szövegekre és a csapatszínekre (pl. sárga/lime világos témán).
- **Hover-függés nélkül**: ami csak hoverre jelenik meg, az érintésen és TV-n is elérhető legyen.
- **Mozgáscsökkentés**: minden új animáció a meglévő `data-reduce-motion` / `prefers-reduced-motion` alá kerül; ilyenkor átúszás helyett azonnali váltás.
- **Fekvő telefon**: a játéktábla fekvő mobilon is használható (alacsony magasságra külön szabály).

---

## 8. Megvalósítás – fázisok

Mindegyik fázis végén: `tsc --noEmit`, `eslint`, `npm test`, és **képernyőképek 5 méreten** (375×812, 820×1180, 1366×768, 1920×1080, 3840×2160 + TV mód) mindkét témában, Playwright-tal (a `playwright-core` már fent van) – a képek egy összehasonlító oldalra kerülnek, amit átnézhetsz.

| # | Fázis | Tartalom | Érintett fő fájlok |
|---|---|---|---|
| **1** | Alapok | Tokenek (sugár, árnyék, mozgás, z, távolság, tipográfia), töréspontok, fluid scale, TV mód kapcsoló, `viewTransition` bekapcsolása | `globals.css`, `next.config.ts`, `SettingsSync`, `settingsSchema` |
| **2** | Alap-komponensek | Button, Card, Badge, Input/Field, Checkbox, Switch, IconButton+Tooltip, **Select**, Combobox, Slider/RangeSlider, Stepper, ChipGroup, SegmentedControl, RadioCards, Collapsible, Tabs, Dialog, Sheet, Menu, Toast, Skeleton, StatTile/CountUp + a `/…/ui` bemutató oldal | `src/components/ui/*` |
| **3** | Keret | AppShell egységesítés (Game/Setup/End is), méretfüggő navigáció, PageHeader/Section/ResponsiveGrid/SplitView/StickyActionBar, oldalváltás-animáció | `AppShell.tsx`, `GameClient`, `SetupClient`, `EndClient` |
| **4** | Játék képernyők | Parti játék (egysávos zsugorodó idővonal, mobil alsó lap, TV mód), animációk (fordítás, konfetti, lerakás, kör eleje), Végeredmény, Szóló/Bemelegítés/Párbaj játéktábla | `game/**`, `end/**`, `solo/**`, `demo/**`, `zeneparbaj/**` |
| **5** | Beállító képernyők | Setup (mobil áttekintő + alsó lapok, új vezérlők), Buliszoba host/játékos | `setup/**`, `buliszoba/**` |
| **6** | Hub oldalak | Főoldal, Profil, Barátok, Listák (master–detail, virtualizálás), Beállítások, Súgó, jogi, hibaoldalak | `HomeClient`, `profil/**`, `baratok/**`, `paklik/**`, `beallitasok/**`, `sugo/**`, `legal/**` |
| **7** | Konzisztencia-söprés | Kódellenőrzés: nincs több kézi `shadow-[0_Npx…]`, nem engedélyezett `rounded-*`, natív `select/checkbox/range/details`, inline animáció; erre egy kis **lint-szkript** (`scripts/ui-consistency.test.ts`), hogy később se csússzon vissza. Backstage. `DESIGN_SYSTEM.md` frissítése. | egész `src/` |

Becsült méret: nagy munka (kb. 60–80 fájl érintett). Fázisonként tudok megállni és képernyőképekkel jóváhagyásra mutatni, mielőtt a következőbe kezdek.

**Mi nem változik**: a játékszabályok, Redux-állapot, API-k, adatbázis, a drag-and-drop logika (csak a megjelenése és a slot-méretezés), a fordítások szerkezete (új szövegek bekerülnek az `en.ts`-be is).

---

## 9. Döntések

| Téma | Állapot |
|---|---|
| TV mód | **eldöntve**: kézi; automatikus csak tévé-böngészőben |
| Idővonal | **eldöntve**: mindig egy sáv, zsugorodik, olvashatósági alsó határ |
| Animációs könyvtár (`motion`) | **eldöntve**: jöhet |
| Görgetés | **eldöntve**: laptoptól a képernyő nem görög, csak a listák/panelek (2.6) |
| Setup mobilon | javaslat: áttekintő képernyő + alsó lapok – jóváhagyásra vár |
| Navigáció | javaslat: méretfüggő (6.1) – jóváhagyásra vár |
| Fázissorrend | javaslat: marad 1→7 – jóváhagyásra vár |
