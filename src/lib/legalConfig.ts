import { msg } from "@/lib/i18n/core";
/**
 * Every fact the legal pages cannot derive from the code lives here, in one place.
 * A field with `value: null` is hidden on the pages, so nothing there shows that it is missing.
 * TODO: fill in every field marked below and have the texts reviewed before a public release;
 * only then set `approved` to true (hides the draft notice).
 */
export const legalStatus = { approved: false, draftDate: "2026-11-30" };

const field = (label: string, value: string | null = null) => ({ label, value });

export const legalFields = {
  controllerName: field(msg("adatkezelő / üzemeltető neve")), // TODO
  controllerAddress: field(msg("adatkezelő postai címe vagy székhelye")), // TODO
  contactEmail: field(msg("kapcsolati e-mail-cím")), // TODO
  privacyEmail: field(msg("adatvédelmi kérések e-mail-címe")), // TODO
  registration: field(msg("nyilvántartási és adószám, vagy annak jelzése, hogy magánszemély üzemelteti")), // TODO
  publicUrl: field(msg("a szolgáltatás nyilvános webcíme")), // TODO
  hostingProvider: field(msg("tárhelyszolgáltató neve, címe, elérhetősége és az adatkezelés helye")), // TODO
  databaseProvider: field(msg("adatbázis-szolgáltató (a konfigurációs minta Neon Postgrest nevez meg): szerződő fél és régió")), // TODO
  mailProvider: field(msg("e-mail-küldő (SMTP) szolgáltató neve és az adatkezelés helye")), // TODO
  transfers: field(msg("EGT-n kívüli adattovábbítások és azok garanciái")), // TODO
  legalBasis: field(msg("adatkezelési célonként a jogalap")), // TODO
  retention: field(msg("megőrzési idő az automatikusan nem törlődő adatokra (játékmentések, szobák, daljelzések)")), // TODO
  logs: field(msg("szervernaplók és biztonsági mentések tartalma és megőrzési ideje")), // TODO
  authority: field(msg("illetékes adatvédelmi felügyeleti hatóság neve és elérhetősége")), // TODO
  minimumAge: field(msg("alsó korhatár és a kiskorúakra vonatkozó szabály")), // TODO
  fees: field(msg("díjazás (ingyenes vagy fizetős)")), // TODO
  liability: field(msg("felelősségkorlátozás szövege")), // TODO
  governingLaw: field(msg("irányadó jog és jogviták rendezése")), // TODO
  complaints: field(msg("panaszkezelés módja és válaszadási határidő")), // TODO
  effectiveDate: field(msg("hatálybalépés dátuma")), // TODO
};

/** Drafts stay out of search engines (noindex, not in the sitemap) until approved. */
export const legalRobots = legalStatus.approved ? undefined : { index: false };

export type LegalFieldKey = keyof typeof legalFields;

export const legalLinks = [
  { href: "/adatvedelem", label: msg("Adatvédelem") },
  { href: "/feltetelek", label: msg("Feltételek") },
  { href: "/kapcsolat", label: msg("Kapcsolat") },
];
