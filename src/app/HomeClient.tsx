"use client";

import Link from "next/link";
import { BellRing, ChevronRight, CircleUserRound, ListMusic, PlayCircle, Sparkles, Swords, Tv, User, UserPlus, type LucideIcon } from "lucide-react";
import Disc from "@/components/Disc";
import InstallOffer from "@/components/pwa/InstallOffer";
import AppShell from "@/components/shell/AppShell";
import { useNavFlags } from "@/components/shell/NavFlagsProvider";
import { Button } from "@/components/ui/button";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { useAppSelector } from "@/lib/store/hooks";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

interface Mode { href: string; title: string; description: string; icon: LucideIcon; tone: "primary" | "secondary" | "accent"; count?: number }

/** A game-mode entry: one raised card with a round icon badge, title and a one-line pitch. */
function ModeCard({ href, title, description, icon: Icon, tone, count = 0 }: Mode) {
  const tx = useT();
  return (
    <Link href={href}
      className="group relative flex min-h-20 items-center gap-3 rounded-[1.1rem] border-2 border-border bg-card p-3.5 text-left shadow-[0_6px_0_0_var(--border)] backdrop-blur-xl transition-all outline-none hover:border-primary/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-1.5 active:shadow-none">
      <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full border-2",
        tone === "primary" && "border-primary/50 bg-primary/10 text-primary shadow-[0_3px_0_0_color-mix(in_oklch,var(--primary),black_30%)]",
        tone === "secondary" && "border-secondary/50 bg-secondary/10 text-secondary shadow-[0_3px_0_0_color-mix(in_oklch,var(--secondary),black_30%)]",
        tone === "accent" && "border-accent/60 bg-accent/10 text-accent-foreground shadow-[0_3px_0_0_color-mix(in_oklch,var(--accent),black_30%)] dark:text-accent")}>
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-black">{title}
          {count > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[0.65rem] text-primary-foreground">{tx("{0} vár rád", { "0": count })}</span>}
        </span>
        <span className="block text-sm font-semibold text-muted-foreground">{description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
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
    { href: "/solo", title: tx("Szóló"), description: tx("Építsd egyedül az idővonaladat, a saját tempódban."), icon: User, tone: "primary" },
    { href: "/demo", title: tx("Bemelegítés"), description: tx("Három dal, egy perc, regisztráció nélkül."), icon: Sparkles, tone: "accent" },
    ...(flags.rooms ? [{ href: "/buliszoba", title: tx("Buliszoba"), description: tx("Közös kijelző, mindenki a saját telefonján tippel."), icon: Tv, tone: "secondary" as const }] : []),
    ...(flags.duels ? [{ href: "/zeneparbaj", title: tx("Zenepárbaj"), description: tx("Hívd ki egy barátodat ugyanarra a listára."), icon: Swords, tone: "primary" as const, count: notes.duels }] : []),
  ];

  return (
    <AppShell mainClassName="max-w-xl gap-8 py-8 sm:py-12">
      <section className="flex flex-col items-center gap-4 text-center [animation:pop-in_0.6s_cubic-bezier(0.34,1.56,0.64,1)]">
        <span className="relative flex size-20 items-center justify-center rounded-3xl border-2 border-primary bg-primary/10 shadow-[0_5px_0_0_color-mix(in_oklch,var(--primary),black_30%)] [animation:token-float_4s_ease-in-out_infinite]">
          <Disc size={44} spin spinDuration="5s" shadow="0 2px 0 0 color-mix(in oklch, var(--primary), black 30%)" />
          <Sparkles className="absolute -top-2 -right-2 size-5 text-secondary [animation:pop-in_2s_ease-in-out_infinite]" aria-hidden />
        </span>
        <div>
          <h1 className="text-5xl font-black tracking-tight text-foreground">
            MUSIC <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">GAME</span>
          </h1>
          <p className="mt-2 text-sm font-semibold text-muted-foreground">{tx("Hallgasd meg a dalt, és találd meg a helyét az idővonalon.")}</p>
        </div>
      </section>

      {(notes.duels > 0 || (flags.friends && notes.friendRequests > 0)) && (
        <section aria-label={tx("Rád váró teendők")} className="grid gap-2">
          {flags.friends && notes.friendRequests > 0 && (
            <Link href="/baratok" className="flex items-center gap-3 rounded-[1.1rem] border-2 border-secondary bg-secondary/10 p-3 font-black shadow-[0_4px_0_0_color-mix(in_oklch,var(--secondary),black_25%)] transition-all active:translate-y-1 active:shadow-none">
              <UserPlus className="size-5 shrink-0 text-secondary" aria-hidden />
              <span className="flex-1">{tx("{0} új barátkérés", { "0": notes.friendRequests })}</span>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          )}
          {notes.duels > 0 && (
            <Link href="/zeneparbaj" className="flex items-center gap-3 rounded-[1.1rem] border-2 border-primary bg-primary/10 p-3 font-black shadow-[0_4px_0_0_color-mix(in_oklch,var(--primary),black_25%)] transition-all active:translate-y-1 active:shadow-none">
              <BellRing className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="flex-1">{tx("{0} párbaj vár a tippjeidre", { "0": notes.duels })}</span>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          )}
        </section>
      )}

      <section aria-label={tx("Csapatjáték")} className="flex flex-col gap-3">
        {playing && (
          <Button size="lg" onClick={() => navigate("/game")} className="min-h-14 w-full whitespace-normal px-4 py-2 text-base">
            <ListMusic className="size-5" />
            <span className="min-w-0 wrap-anywhere">{tx("Parti folytatása{0}", { "0": currentTeam ? ` · ${currentTeam}` : "" })}</span>
          </Button>
        )}
        <Button size="lg" variant={playing ? "outline" : "default"} onClick={() => navigate("/setup")} className="h-14 w-full text-base">
          <PlayCircle className="size-5" />
          {tx("Parti indítása")}
        </Button>
        {status === "finished" && (
          <Button asChild variant="outline" className="h-11"><Link href="/end">{tx("Utolsó parti eredménye")}</Link></Button>
        )}
      </section>

      <section aria-labelledby="modes-heading" className="flex flex-col gap-3">
        <h2 id="modes-heading" className="text-[0.85rem] font-extrabold tracking-wide text-muted-foreground uppercase">{tx("További játékmódok")}</h2>
        <div className="grid gap-3">
          {modes.map(mode => <ModeCard key={mode.href} {...mode} />)}
        </div>
      </section>

      <InstallOffer />

      {flags.profiles && notes.loaded && (
        <section aria-label={tx("Játékprofil")} className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-muted-foreground">
          {notes.profile ? <>
            <Disc size={22} colorA={`var(--${notes.profile.avatar})`} />
            <span>{tx("Belépve:")}{" "}<Link href="/profil" className="text-foreground underline-offset-4 hover:underline">{notes.profile.name}</Link></span>
          </> : <>
            <CircleUserRound className="size-5" aria-hidden />
            <span>{tx("Mentett listákhoz és barátokhoz")}{" "}<Link href="/profil" className="text-primary underline underline-offset-4">{tx("lépj be a profilodba")}</Link>.</span>
          </>}
        </section>
      )}
    </AppShell>
  );
}
