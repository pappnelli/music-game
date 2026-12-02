import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { warmupDeck } from "@/lib/warmupDeck";
import AppShell from "@/components/shell/AppShell";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { localizedMetadata } from "@/lib/i18n/server";

export function generateMetadata() {
  return localizedMetadata({
    title: msg("Klasszikus mintalista"),
    description: msg("Öt közkincs zenemű szintetizált részlete Szólóhoz és Játékesthez."),
  });
}

export default async function WarmupDeckPage() {
  const tx = await getT();
  return (
    <AppShell title={tx("Klasszikus mintalista")} back="/demo" backLabel={tx("Vissza a Bemelegítéshez")}>
      <Card className="gap-4 p-5">
        <p className="text-sm">{tx("Öt közkincs zenemű szintetizált részlete Szólóhoz és Játékesthez. A Bemelegítés ezekből hármat használ.")}</p>
        <ol className="grid gap-2 text-sm font-bold">
          {[...warmupDeck].sort((a, b) => a.year - b.year).map((song) => (
            <li key={song.id}>{song.year} · {song.artist} – {tx(song.title)}</li>
          ))}
        </ol>
        <Button asChild className="w-fit"><Link href="/solo">{tx("Játszom a listával")}</Link></Button>
      </Card>
    </AppShell>
  );
}
