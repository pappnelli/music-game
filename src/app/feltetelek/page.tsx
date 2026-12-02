import { legalRobots } from "@/lib/legalConfig";
import Link from "next/link";
import LegalPage, { Field, filled, List, Section } from "@/components/legal/LegalPage";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Felhasználási feltételek"),
    description: msg("A Music Game használatának szabályai: játékprofil, saját lejátszási listák, megosztás és Spotify."),
    alternates: { canonical: "/feltetelek" },
    robots: legalRobots,
  });
}

export default async function TermsPage() {
  const tx = await getT();
  return (
    <LegalPage title={tx("Feltételek")} path="/feltetelek">
      <Section title={tx("A szolgáltatás")}>
        <p>{tx("A Music Game zenei idővonaljáték egyéni és csapatos játékmódokkal.")}</p>
        <Field k="controllerName" label={tx("Üzemeltető")} />
        <Field k="publicUrl" label={tx("Webcím")} />
        <Field k="fees" label={tx("Díjazás")} />
        <Field k="minimumAge" label={tx("Korhatár")} />
        <p>{tx("Egyes funkciók ki lehetnek kapcsolva, és a szolgáltatás változhat vagy átmenetileg elérhetetlen lehet.")}</p>
      </Section>
      <Section title={tx("Játékprofil")}>
        <List items={[
          tx("A belépés megerősített e-mail-címmel és jelszóval történik. A postafiókoddal új jelszót kérhetsz."),
          tx("Közös eszközön játék után jelentkezz ki. A fiók-helyreállítás a korábbi bejelentkezéseket lezárja."),
          tx("A játékosnév egyedi. Ne használd más személy nevét megtévesztő módon."),
          tx("A fiókodat a Profil oldalon bármikor törölheted."),
        ]} />
      </Section>
      <Section title={tx("A te tartalmaid")}>
        <List items={[
          tx("A játékosnevekért, csapatnevekért, lejátszási listákért, személyes emlékekért és daljelzésekért te felelsz. Ne adj meg jogsértő, sértő vagy mások személyes adatait engedély nélkül tartalmazó szöveget."),
          tx("A meghívólink birtokosa megnyithatja a listát. A linket visszavonhatod, a baráti megosztást kikapcsolhatod."),
          tx("Ha engedélyezed a saját másolatot, a címzett független példánya a visszavonás vagy a fiókod törlése után is megmaradhat."),
          tx("A tartalmaidat a szolgáltatás a működéshez tárolja, és azoknak jeleníti meg, akikkel megosztod."),
        ]} />
      </Section>
      <Section title={tx("Tisztességes használat")}>
        <p>{tx("Ne próbáld megkerülni a hozzáférés-korlátozásokat, ne terheld automatizált kérésekkel a szolgáltatást, és ne zaklass másokat jelölésekkel. A nem kívánt játékost letilthatod.")}</p>
      </Section>
      <Section title={tx("Zene és Spotify")}>
        <p>{tx("A zeneszámokhoz fűződő jogok a jogosultjaikat illetik. A Spotify-lejátszásra és -linkekre a Spotify saját feltételei is érvényesek. A Music Game nem a Spotify szolgáltatása.")}</p>
      </Section>
      {filled("liability", "complaints", "governingLaw") && (
        <Section title={tx("Felelősség, panasz, jogviták")}>
          <Field k="liability" label={tx("Felelősség")} />
          <Field k="complaints" label={tx("Panaszkezelés")} />
          <Field k="governingLaw" label={tx("Irányadó jog")} />
        </Section>
      )}
      <Section title={tx("Adatkezelés")}>
        <p>{tx("A személyes adatokról az")}{" "}<Link className="text-primary underline underline-offset-4" href="/adatvedelem">{tx("Adatvédelmi tájékoztató")}</Link>{" "}{tx("szól.")}</p>
        <Field k="contactEmail" label={tx("Kapcsolat")} />
      </Section>
    </LegalPage>
  );
}
