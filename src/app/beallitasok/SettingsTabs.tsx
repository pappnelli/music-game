"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { scrollColumn } from "@/components/layout/split-view";
import InstallOffer from "@/components/pwa/InstallOffer";
import { useNavFlags } from "@/components/shell/NavFlagsProvider";
import { useT } from "@/lib/i18n/client";
import { legalLinks } from "@/lib/legalConfig";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import MailSettingsCard from "./MailSettingsCard";
import PushSettingsCard from "./PushSettingsCard";
import SettingsForm from "./SettingsForm";
import SpotifyCard from "./SpotifyCard";

type SettingsTab = "altalanos" | "ertesitesek" | "spotify";

/** Everything that can be switched or connected. The profile page only says who the player is. */
export default function SettingsTabs({ initial }: { initial: SettingsTab }) {
  const tx = useT();
  const { profiles } = useNavFlags();
  const notes = useNotifications(profiles);
  const panel = cn(scrollColumn, "flex flex-col gap-(--page-gap) fit:flex-1");

  const general = <>
    <SettingsForm />
    <InstallOffer permanent />
    {legalLinks.length > 0 && <nav aria-label={tx("Jogi és kapcsolati linkek")} className="shrink-0">
      <ul className="flex flex-wrap gap-x-4 text-sm font-bold text-muted-foreground">
        {legalLinks.map(link => <li key={link.href}><Link className="inline-flex min-h-10 items-center hover:text-foreground hover:underline" href={link.href}>{tx(link.label)}</Link></li>)}
      </ul>
    </nav>}
  </>;
  if (!profiles) return <div className={panel}>{general}</div>;

  /** Notifications and Spotify belong to a profile, so a guest is told how to get them. */
  const forPlayers = (content: ReactNode) => !notes.loaded ? <p role="status">{tx("Beállítások betöltése…")}</p>
    : notes.profile ? <div className="grid items-start gap-(--page-gap) lg:grid-cols-2">{content}</div>
    : <Card className="gap-3 p-5">
        <p className="font-semibold">{tx("Ehhez lépj be a játékprofilodba.")}</p>
        <Button asChild className="w-fit"><Link href="/profil">{tx("Belépés a játékprofilba")}</Link></Button>
      </Card>;

  return (
    <Tabs defaultValue={initial} className="fit:flex-1">
      <TabsList>
        <TabsTrigger value="altalanos">{tx("Általános")}</TabsTrigger>
        <TabsTrigger value="ertesitesek">{tx("Értesítések")}</TabsTrigger>
        <TabsTrigger value="spotify">Spotify</TabsTrigger>
      </TabsList>
      <TabsContent value="altalanos" className={panel}>{general}</TabsContent>
      <TabsContent value="ertesitesek" className={panel}>{forPlayers(<><MailSettingsCard /><PushSettingsCard /></>)}</TabsContent>
      <TabsContent value="spotify" className={panel}>{forPlayers(<SpotifyCard />)}</TabsContent>
    </Tabs>
  );
}
