import Link from "next/link";
import { useId, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import ReadingLayout from "@/components/layout/reading-layout";
import { Card } from "@/components/ui/card";
import { legalFields, legalLinks, legalStatus, type LegalFieldKey } from "@/lib/legalConfig";
import { getT } from "@/lib/i18n/server";

/** True once any of these `legalConfig` values is filled in. */
export const filled = (...keys: LegalFieldKey[]) => keys.some(key => !!legalFields[key].value);

/** "Label: value", or nothing while the value is still a TODO in `legalConfig`. */
export function entry(k: LegalFieldKey, label: string) {
  const { value } = legalFields[k];
  return value ? <>{label}: {value}</> : null;
}

export function Field({ k, label }: { k: LegalFieldKey; label: string }) {
  return filled(k) ? <p>{entry(k, label)}</p> : null;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section id={id} data-toc className="grid max-w-[65ch] gap-3">
      <h2 className="text-lg font-black">{title}</h2>
      {children}
    </section>
  );
}

export function List({ items }: { items: ReactNode[] }) {
  return <ul className="grid list-disc gap-2 pl-5">{items.filter(Boolean).map((item, index) => <li key={index}>{item}</li>)}</ul>;
}

export default async function LegalPage({ title, path, children }: { title: string; path: string; children: ReactNode }) {
  const tx = await getT();
  return (
    <AppShell title={title} back="/" backLabel={tx("Vissza a főoldalra")} width="hub" fill>
      <ReadingLayout>
      {!legalStatus.approved && (
        <div role="note" className="flex gap-3 rounded-lg border-2 border-primary bg-primary/10 p-4 text-sm font-semibold shadow-press-md shadow-primary-deep">
          <TriangleAlert className="size-5 shrink-0 text-primary" aria-hidden />
          <p><strong className="font-black">{tx("Jóváhagyásra váró vázlat ({0}).", { "0": legalStatus.draftDate })}</strong>{" "}{tx("A szöveg még nem hatályos, és nem jogi tanácsadás. Éles kiadás előtt ki kell egészíteni, és szakemberrel ellenőriztetni kell.")}</p>
        </div>
      )}
      <Card className="gap-7 p-5 text-sm leading-relaxed font-semibold wrap-anywhere sm:p-7">
        {children}
        <Field k="effectiveDate" label={tx("Hatályos")} />
      </Card>
      <nav aria-label={tx("További tájékoztatók")}>
        <ul className="flex flex-wrap gap-4 text-sm font-black">
          {legalLinks.filter(link => link.href !== path).map(link =>
            <li key={link.href}><Link className="text-primary underline underline-offset-4" href={link.href}>{tx(link.label)}</Link></li>)}
        </ul>
      </nav>
      </ReadingLayout>
    </AppShell>
  );
}
