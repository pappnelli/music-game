import { legalRobots } from "@/lib/legalConfig";
import LegalPage, { filled, Section } from "@/components/legal/LegalPage";
import { legalFields, type LegalFieldKey } from "@/lib/legalConfig";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Kapcsolat és impresszum"),
    description: msg("A Music Game üzemeltetőjének és szolgáltatóinak adatai."),
    alternates: { canonical: "/kapcsolat" },
    robots: legalRobots,
  });
}

const groups: { title: string; rows: [string, LegalFieldKey][] }[] = [
  { title: msg("Üzemeltető"), rows: [[msg("Név"), "controllerName"], [msg("Cím|postal"), "controllerAddress"], [msg("Nyilvántartás"), "registration"], [msg("Webcím"), "publicUrl"]] },
  { title: msg("Elérhetőség"), rows: [[msg("Általános kapcsolat"), "contactEmail"], [msg("Adatvédelem"), "privacyEmail"], [msg("Panaszkezelés"), "complaints"]] },
  { title: msg("Szolgáltatók"), rows: [[msg("Tárhely"), "hostingProvider"], [msg("Adatbázis"), "databaseProvider"], [msg("E-mail-küldés"), "mailProvider"]] },
];

export default async function ContactPage() {
  const tx = await getT();
  const visible = groups.map(group => ({ ...group, rows: group.rows.filter(([, key]) => filled(key)) }))
    .filter(group => group.rows.length);
  return (
    <LegalPage title={tx("Kapcsolat")} path="/kapcsolat">
      {!visible.length && <p>{tx("Az üzemeltető elérhetőségei hamarosan itt lesznek.")}</p>}
      {visible.map(group => (
        <Section key={group.title} title={tx(group.title)}>
          <dl className="grid gap-3">
            {group.rows.map(([label, key]) => (
              <div key={key} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                <dt className="text-muted-foreground">{tx(label)}</dt>
                <dd>{legalFields[key].value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      ))}
    </LegalPage>
  );
}
