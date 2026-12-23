"use client";

import Link from "next/link";
import { ListMusic, Music, Play, PlayCircle, Tv, User, Zap, type LucideIcon } from "lucide-react";
import Disc from "@/components/Disc";
import { fillColumns, scrollColumn, stagger } from "@/components/layout/split-view";
import InstallOffer from "@/components/pwa/InstallOffer";
import AppShell from "@/components/shell/AppShell";
import { useNavFlags } from "@/components/shell/NavFlagsProvider";
import { Button } from "@/components/ui/button";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { useAppSelector } from "@/lib/store/hooks";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

interface Mode { href: string; title: string; description: string; icon: LucideIcon; tile: string; count?: number }

/** A game-mode entry: a slightly tilted candy tile with its icon, name and a few words. */
function ModeCard({ href, title, description, icon: Icon, tile, count = 0, index }: Mode & { index: number }) {
  const tx = useT();
  return (
    <Link href={href} style={stagger(index)}
      className={cn("relative flex min-h-29 flex-col justify-between gap-2 rounded-xl border-2 border-rim px-4 py-3.5 text-left text-candy-ink shadow-press-lg outline-none animate-item-in transition-[box-shadow,translate,rotate,filter] hover:-translate-y-0.5 hover:rotate-0 hover:brightness-105 focus-visible:ring-3 focus-visible:ring-ring/60 active:translate-y-1.5 active:shadow-none lg:min-h-40 lg:p-6", tile)}>
      <Icon className="size-8 lg:size-10" strokeWidth={2.4} aria-hidden />
      <span>
        <span className="block font-black lg:text-xl">{title}</span>
        <span className="block text-xs font-bold lg:text-sm">{description}</span>
      </span>
      {count > 0 && <span className="absolute -top-2 -right-1 rounded-full border-2 border-rim bg-field px-2 py-0.5 text-[0.65rem] font-black">{tx("{0} vár rád", { "0": count })}</span>}
    </Link>
  );
}

export default function HomeClient() {
  const tx = useT();
  const navigate = useAppNavigate();
  const flags = useNavFlags();
  const notes = useNotifications(flags.profiles);
  const status = useAppSelector((s) => s.game.status);
  const currentTeam = useAppSelector((s) => s.game.teams.find((team) => team.id === s.game.currentTeamId)?.name);
  const playing = status === "playing";

  const modes: Mode[] = [
    { href: "/solo", title: tx("Szóló"), description: tx("Saját tempóban"), icon: User, tile: "-rotate-[1.5deg] bg-candy-cool" },
    ...(flags.rooms ? [{ href: "/buliszoba", title: tx("Buliszoba"), description: tx("Mindenki telefonon"), icon: Tv, tile: "rotate-[1.5deg] bg-[linear-gradient(150deg,#7ae0e0,#a9e8b8)]" }] : []),
    ...(flags.duels ? [{ href: "/zeneparbaj", title: tx("Zenepárbaj"), description: tx("Hívd ki egy barátod"), icon: Zap, tile: "rotate-[1.2deg] bg-[linear-gradient(150deg,#ffe08a,#ffb38a_55%,#ff8fc4)]", count: notes.duels }] : []),
    { href: "/demo", title: tx("Bemelegítés"), description: tx("3 dal, 1 perc"), icon: Music, tile: "-rotate-[1.2deg] bg-[linear-gradient(150deg,#fde6f6,#e6b6ff)]" },
  ];
  const start = () => navigate(playing ? "/game" : "/setup");

  return (
    <AppShell width="hub" fill mainClassName="py-8">
      <div className={cn(fillColumns, "mx-auto w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-8 md:max-w-3xl lg:max-w-none lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10")}>
        <div className={cn(scrollColumn, "flex flex-col")}>
          <div className="my-auto flex w-full flex-col gap-6 lg:mx-auto lg:max-w-md">
            <section className="flex flex-col items-center gap-5 text-center animate-pop-in-slow">
              {/* The record is a second, bigger way into the button under it. */}
              <div aria-hidden className="relative flex items-center justify-center short:hidden">
                <span className="pointer-events-none absolute size-90 rounded-full bg-[repeating-conic-gradient(color-mix(in_oklch,var(--primary),transparent_88%)_0_12deg,transparent_12deg_30deg)] [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]" />
                <button type="button" tabIndex={-1} onClick={start} className="relative flex rounded-full transition-[scale] hover:scale-102 active:scale-97">
                  <Disc size={196} spin spinDuration="5s" />
                  <span className="absolute inset-[27%] z-2 flex items-center justify-center"><Play className="size-9 fill-primary-foreground text-primary-foreground" /></span>
                </button>
                <span className="absolute top-2 -right-10 rotate-9 rounded-full bg-[#ffe08a] px-3.5 py-1.5 text-xs font-black text-candy-ink shadow-press-sm">{tx("Buli van!")}</span>
              </div>
              <h1 className="text-3xl leading-tight font-black text-foreground xl:text-5xl">
                {tx("Melyik évből")}<br />
                <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent dark:from-[#ffb38a] dark:via-[#ff7ac6] dark:to-[#c98bff]">{tx("szól a dal?")}</span>
              </h1>
            </section>

            <section aria-label={tx("Csapatjáték")} className="flex flex-col gap-3">
              {playing && (
                <Button size="lg" onClick={() => navigate("/game")} className="min-h-14 w-full whitespace-normal px-4 py-2 text-base">
                  <ListMusic className="size-5" />
                  <span className="min-w-0 wrap-anywhere">{tx("Parti folytatása{0}", { "0": currentTeam ? ` · ${currentTeam}` : "" })}</span>
                </Button>
              )}
              <Button size="lg" variant={playing ? "outline" : "default"} onClick={() => navigate("/setup")} className="h-14 w-full text-base lg:tall:h-16 lg:tall:text-lg">
                <PlayCircle className="size-5" />
                {tx("Parti indítása")}
              </Button>
              {status === "finished" && (
                <Button asChild variant="outline" className="h-11"><Link href="/end">{tx("Utolsó parti eredménye")}</Link></Button>
              )}
            </section>
          </div>
        </div>

        <div className={cn(scrollColumn, "flex flex-col")}>
          <div className="my-auto flex w-full flex-col gap-5">
            <section aria-label={tx("További játékmódok")} className="grid grid-cols-2 gap-x-3.5 gap-y-4 lg:gap-5">
              {modes.map((mode, index) => <ModeCard key={mode.href} {...mode} index={index} />)}
            </section>

            <InstallOffer />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
