"use client";

import Link from "next/link";
import { BellRing, ChevronRight, CircleUserRound, ListMusic, PlayCircle, Sparkles, Swords, Tv, User, UserPlus, type LucideIcon } from "lucide-react";
import PlayerAvatar from "@/components/PlayerAvatar";
import Disc from "@/components/Disc";
import ModePreview, { type ModeKind } from "@/components/ModePreview";
import { fillColumns, scrollColumn, stagger } from "@/components/layout/split-view";
import { Section } from "@/components/layout/section";
import InstallOffer from "@/components/pwa/InstallOffer";
import AppShell from "@/components/shell/AppShell";
import { useNavFlags } from "@/components/shell/NavFlagsProvider";
import { Button } from "@/components/ui/button";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { useAppSelector } from "@/lib/store/hooks";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

interface Mode { kind: ModeKind; href: string; title: string; description: string; icon: LucideIcon; tone: "primary" | "secondary" | "accent"; count?: number }

/** A game-mode entry: one raised card with a round icon badge, title and a one-line pitch. */
function ModeCard({ kind, href, title, description, icon: Icon, tone, count = 0, index }: Mode & { index: number }) {
  const tx = useT();
  return (
    <Link href={href} style={stagger(index)}
      className="group relative flex min-h-20 items-center gap-3 rounded-lg border-2 border-border bg-card p-3.5 text-left shadow-press-lg backdrop-blur-xl transition-all outline-none animate-item-in hover:border-primary/60 hover:-translate-y-0.5 lg:flex-row lg:flex-wrap lg:content-start lg:p-5 roomy:flex-col roomy:flex-nowrap roomy:items-start 3xl:p-6 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-1.5 active:shadow-none">
      <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full border-2",
        tone === "primary" && "border-primary/50 bg-primary/10 text-primary shadow-press-sm shadow-primary-deep",
        tone === "secondary" && "border-secondary/50 bg-secondary/10 text-secondary shadow-press-sm shadow-secondary-deep",
        tone === "accent" && "border-accent/60 bg-accent/10 text-accent-foreground shadow-press-sm shadow-accent-deep dark:text-accent")}>
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 lg:order-2 lg:basis-full roomy:flex-none roomy:basis-auto">
        <span className="flex flex-wrap items-center gap-2 font-black lg:text-lg">{title}
          {count > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[0.65rem] text-primary-foreground">{tx("{0} vár rád", { "0": count })}</span>}
        </span>
        <span className="block text-sm font-semibold text-muted-foreground">{description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 lg:hidden" aria-hidden />
      {/* Beside the icon on a low screen, so it costs no height; under the text where there is room. */}
      <ModePreview kind={kind} className="hidden min-w-0 lg:order-1 lg:flex lg:h-12 lg:flex-1 roomy:order-3 roomy:mt-auto roomy:h-14 roomy:w-full roomy:flex-none" />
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
    { kind: "solo", href: "/solo", title: tx("Szóló"), description: tx("Építsd egyedül az idővonaladat, a saját tempódban."), icon: User, tone: "primary" },
    { kind: "demo", href: "/demo", title: tx("Bemelegítés"), description: tx("Három dal, egy perc, regisztráció nélkül."), icon: Sparkles, tone: "accent" },
    ...(flags.rooms ? [{ kind: "room" as const, href: "/buliszoba", title: tx("Buliszoba"), description: tx("Közös kijelző, mindenki a saját telefonján tippel."), icon: Tv, tone: "secondary" as const }] : []),
    ...(flags.duels ? [{ kind: "duel" as const, href: "/zeneparbaj", title: tx("Zenepárbaj"), description: tx("Hívd ki egy barátodat ugyanarra a listára."), icon: Swords, tone: "primary" as const, count: notes.duels }] : []),
  ];

  const todos = (notes.duels > 0 || (flags.friends && notes.friendRequests > 0)) && (
    <section aria-label={tx("Rád váró teendők")} className="grid gap-2 sm:grid-cols-2">
      {flags.friends && notes.friendRequests > 0 && (
        <Link href="/baratok" className="flex items-center gap-3 rounded-lg border-2 border-secondary bg-secondary/10 p-3 font-black shadow-press-md shadow-secondary-deep transition-all animate-item-in active:translate-y-1 active:shadow-none">
          <UserPlus className="size-5 shrink-0 text-secondary" aria-hidden />
          <span className="flex-1">{tx("{0} új barátkérés", { "0": notes.friendRequests })}</span>
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      )}
      {notes.duels > 0 && (
        <Link href="/zeneparbaj" className="flex items-center gap-3 rounded-lg border-2 border-primary bg-primary/10 p-3 font-black shadow-press-md shadow-primary-deep transition-all animate-item-in active:translate-y-1 active:shadow-none">
          <BellRing className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="flex-1">{tx("{0} párbaj vár a tippjeidre", { "0": notes.duels })}</span>
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      )}
    </section>
  );

  return (
    <AppShell width="hub" fill mainClassName="py-8">
      <div className={cn(fillColumns, "mx-auto w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-8 md:max-w-3xl lg:max-w-none lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10")}>
        <div className={cn(scrollColumn, "flex flex-col")}>
          <div className="my-auto flex w-full flex-col gap-6 lg:mx-auto lg:max-w-md">
            <section className="flex flex-col items-center gap-4 text-center animate-pop-in-slow">
              <span className="relative flex size-20 items-center justify-center rounded-xl border-2 border-primary bg-primary/10 shadow-press-lg shadow-primary-deep animate-float [--anim-duration:4s] lg:tall:size-28">
                <Disc size={44} spin spinDuration="5s" shadow="0 2px 0 0 color-mix(in oklch, var(--primary), black 30%)" className="lg:tall:scale-150" />
                <Sparkles className="absolute -top-2 -right-2 size-5 text-secondary animate-twinkle [--anim-duration:2s]" aria-hidden />
              </span>
              <div>
                <h1 className="text-5xl font-black tracking-tight text-foreground xl:text-6xl">
                  MUSIC <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">GAME</span>
                </h1>
                <p className="mt-2 text-sm font-semibold text-muted-foreground lg:text-base">{tx("Hallgasd meg a dalt, és találd meg a helyét az idővonalon.")}</p>
              </div>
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
            <Section title={tx("További játékmódok")} titleClassName="text-muted-foreground">
              <div className="grid gap-3 md:grid-cols-2 lg:gap-4">
                {modes.map((mode, index) => <ModeCard key={mode.href} {...mode} index={index} />)}
              </div>
            </Section>

            {todos}

            <InstallOffer />

            {flags.profiles && notes.loaded && (
              <section aria-label={tx("Játékprofil")} className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-muted-foreground">
                {notes.profile ? <>
                  <PlayerAvatar size={22} color={notes.profile.avatar} icons={notes.profile.icons} />
                  <span>{tx("Belépve:")}{" "}<Link href="/profil" className="text-foreground underline-offset-4 hover:underline">{notes.profile.name}</Link></span>
                </> : <>
                  <CircleUserRound className="size-5" aria-hidden />
                  <span>{tx("Mentett listákhoz és barátokhoz")}{" "}<Link href="/profil" className="text-primary underline underline-offset-4">{tx("lépj be a profilodba")}</Link>.</span>
                </>}
              </section>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
