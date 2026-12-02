import { msg } from "@/lib/i18n/core";
// Rule texts of every game mode, shared by the /sugo page and the in-game help dialogs.
// They describe the code: gameSlice.ts (Parti), soloGame.ts (Szóló, Bemelegítés),
// server/musicDuel.ts (Zenepárbaj) and server/partyRoom.ts (Buliszoba). Update them together.

export type HelpMode = "party" | "solo" | "demo" | "duel" | "room";

export interface HelpEntry {
  title: string;
  summary: string;
  steps: string[];
  tips: string[];
  /** Two known years and the year of the example card that belongs between them. */
  example: { before: number; card: number; after: number };
}

export const helpModes: Record<HelpMode, HelpEntry> = {
  party: {
    title: msg("Parti"),
    summary: msg("Csapatjáték egy közös kijelzőn: minden csapat a saját idővonalát építi."),
    steps: [
      msg("Vegyetek fel legalább két csapatot, és állítsátok be a dalokat és a szabályokat. Minden csapat egy ismert évű kártyával indul."),
      msg("Játsszátok le a dalt. Az aktív csapat húzással vagy koppintással a saját idővonalára teszi a rejtélyes kártyát."),
      msg("A többi csapat egy-egy lopótokent tehet egy másik, szabad helyre, ha szerinte oda tartozik a dal."),
      msg("Fedjétek fel a megfejtést. Ha az aktív csapat jól tippelt, övé a kártya. Ha nem, az a csapat kapja, amelyiknek a lopótokenje jó helyen van."),
      msg("Jelöljétek meg, ki mondta meg a címet és az előadót (egy bónusztoken jár érte), majd jöhet a következő kör."),
    ],
    tips: [
      msg("Azonos évű kártya mellett mindkét oldal helyes."),
      msg("A lehelyezett lopótoken a felfedésnél elhasználódik. A felfedés előtt visszavehető, dalcserénél is visszajár."),
      msg("Az a csapat nyer, amelyik eléri a beállított kártyaszámot: azonnal, vagy a kör végigjátszása után, a szabálytól függően. Egyenlő kártyaszámnál döntetlen. Ha előbb elfogynak a dalok, a parti győztes nélkül ér véget."),
      msg("Visszavonás: a felfedés előtt a lépések sorban visszavonhatók. A felfedett megoldás nem rejthető el újra. A „Következő kör” visszavonásakor a kör felfedett állapotban tér vissza, így csak a bónusztoken módosítható. Dalcsere, felfedés, dalinformáció javítása és beállításváltás után a korábbi lépések már nem vonhatók vissza."),
    ],
    example: { before: 1980, card: 1992, after: 2005 },
  },
  solo: {
    title: msg("Szóló"),
    summary: msg("Egyedül építed az idővonaladat a választott listából."),
    steps: [
      msg("Válassz listát, és ha szeretnéd, szűkítsd műfajra vagy évkörre. Egy ismert évvel indulsz."),
      msg("Hallgasd meg a dalt, majd koppints arra a helyre, ahová időrendben szerinted kerül."),
      msg("A helyes elhelyezés egy pont, és a dal éve rákerül az idővonaladra. A téves tipp után is jön a következő dal."),
    ],
    tips: [
      msg("Dalcsere: a kihagyott dal nem számít tippnek, és nem tér vissza."),
      msg("A „Befejezem” gombbal bármikor lezárhatod a játékot; akkor is véget ér, ha elfogynak a dalok."),
      msg("A félbehagyott szólójáték folytatható."),
    ],
    example: { before: 1975, card: 1984, after: 1999 },
  },
  demo: {
    title: msg("Bemelegítés"),
    summary: msg("Háromdalos próbakör regisztráció nélkül."),
    steps: [
      msg("Két ismert évvel indulsz: 1800 és 1900."),
      msg("Játszd le a hangrészletet, és koppints arra a helyre, ahová a dal szerinted kerül."),
      msg("A helyes tipp egy pont, és a dal rákerül az idővonalra. A harmadik dal után látod az eredményt."),
    ],
    tips: [msg("A „Dal kihagyása” nem számít tippnek."), msg("A bemelegítés nem ment állást: újratöltéskor elölről indul.")],
    example: { before: 1800, card: 1824, after: 1900 },
  },
  duel: {
    title: msg("Zenepárbaj"),
    summary: msg("Te és egy barátod ugyanazokat a dalokat rakjátok sorrendbe, akár külön időpontban."),
    steps: [
      msg("Válassz egy elfogadott barátot, egy megosztott listát (a tiédet vagy az övét) és a dalok számát."),
      msg("Mindketten ugyanazt a két kezdőévet és ugyanazokat a dalokat kapjátok, azonos sorrendben."),
      msg("Dalonként egy helyet választasz. A helyes elhelyezés egy pont, és a dal az idővonaladon marad."),
      msg("Az utolsó dal után küldd be az eredményt."),
    ],
    tips: [
      msg("A tipp nem módosítható, és dal nem cserélhető."),
      msg("Az ellenfél eredményét és tippjeit akkor látod, amikor mindketten beküldtétek."),
      msg("A párbaj a küldéskori listaverziót használja; a lista későbbi szerkesztése nem változtat rajta."),
    ],
    example: { before: 1960, card: 1971, after: 1990 },
  },
  room: {
    title: msg("Buliszoba"),
    summary: msg("A parti szabályai, de minden csapat a saját telefonján tippel a közös kijelzőhöz."),
    steps: [
      msg("A házigazda szobát nyit, a csapatok a meghívó QR-kódjával csatlakoznak, nevet és színt választanak."),
      msg("Legalább két csapatnál a házigazda elindítja a játékot, és minden körben lejátssza a dalt."),
      msg("Az aktív csapat a telefonján kiválasztja a dal helyét, a többiek lopótokent tehetnek egy másik szabad helyre."),
      msg("A házigazda felfedi a megoldást, kiosztja a bónusztokent, és indítja a következő kört."),
    ],
    tips: [
      msg("A felfedésig a csapat a saját tippjét vagy tokenjét visszaveheti, a tokenjét át is teheti."),
      msg("A házigazda cserélhet dalt, vagy visszaveheti az összes tippet."),
      msg("A kártyaszerzés és a győzelem szabályai ugyanazok, mint a partiban."),
    ],
    example: { before: 1990, card: 2001, after: 2015 },
  },
};
