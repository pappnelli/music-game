"use client";

import Link from "next/link";
import { CircleUserRound, Gamepad2, Library, LogIn, ScanLine, Settings, Users, type LucideIcon } from "lucide-react";
import Disc from "@/components/Disc";
import { CountBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { msg, type Translate } from "@/lib/i18n/core";
import type { NavFlags } from "@/lib/notificationTypes";
import type { NotificationState } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";

// One navigation in the shape the screen has room for (globals.css: nav-side, nav-rail, nav-wide):
// a bottom bar on upright screens, an icon strip on a phone held sideways, a rail with short
// labels on tablets and laptops, and a full sidebar on monitors and in TV mode.
//
// Every destination has this one way in, the same on every screen. Do not add a second one in a
// menu, the footer or the home page. Help is the "?" of the header (AppShell).

type BadgeKey = "duels" | "friendRequests";
export interface NavItem { href: string; label: string; icon: LucideIcon; badge?: BadgeKey; match: string[] }

/** Routes that belong to the "Játék" tab: the home hub and every game mode's lobby. */
const GAME_ROUTES = ["/", "/solo", "/demo", "/zeneparbaj", "/buliszoba", "/setup", "/end"];

export function navItems(flags: NavFlags): NavItem[] {
  return [
    { href: "/", label: msg("Játék"), icon: Gamepad2, badge: flags.duels ? "duels" : undefined, match: GAME_ROUTES },
    { href: "/szkenner", label: msg("Beolvasás"), icon: ScanLine, match: ["/szkenner"] },
    ...(flags.decks ? [{ href: "/paklik", label: msg("Lejátszási listák"), icon: Library, match: ["/paklik"] }] : []),
    ...(flags.friends ? [{ href: "/baratok", label: msg("Barátok"), icon: Users, badge: "friendRequests" as const, match: ["/baratok"] }] : []),
    ...(flags.profiles ? [{ href: "/profil", label: msg("Profil"), icon: CircleUserRound, match: ["/profil"] }] : []),
    { href: "/beallitasok", label: msg("Beállítások"), icon: Settings, match: ["/beallitasok"] },
  ];
}

function isActive(item: NavItem, pathname: string) {
  return item.match.some(route => route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(route + "/"));
}

const badgeText = (tx: Translate, key: BadgeKey, count: number) =>
  tx(key === "duels" ? msg("{0} rád váró párbaj") : msg("{0} új barátkérés"), { "0": count });

interface NavProps { items: NavItem[]; pathname: string; notes: NotificationState }

/** The marker behind the current item. Named, so it slides to the next one on a page change. */
function Pill({ className }: { className: string }) {
  return <span aria-hidden className={cn("absolute inset-0 bg-candy", className)} />;
}

export function TabBar({ items, pathname, notes }: NavProps) {
  const tx = useT();
  return (
    <nav aria-label={tx("Fő navigáció")} className="fixed inset-x-0 bottom-0 z-(--z-tabbar) px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] [view-transition-name:site-tabbar] nav-side:hidden">
      <ul className="mx-auto grid max-w-lg rounded-full border-2 border-panel-rim bg-panel p-1 shadow-press-md" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(item => {
          const active = isActive(item, pathname);
          const count = item.badge ? notes[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={cn("relative flex h-full min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-center text-[0.65rem] leading-tight font-black transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active ? "text-candy-ink" : "text-muted-foreground hover:text-foreground")}>
                {active && <Pill className="rounded-full [view-transition-name:nav-pill-bottom]" />}
                <span className="relative flex h-6 w-10 items-center justify-center">
                  <item.icon className="relative size-5" aria-hidden />
                  <CountBadge count={count} className="absolute -top-1.5 -right-1 border-2 border-background" />
                </span>
                <span className="relative">{tx(item.label)}</span>
                {count > 0 && <span className="sr-only">, {badgeText(tx, item.badge!, count)}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ items, pathname, notes }: NavProps) {
  const tx = useT();
  return (
    <div className="sticky top-0 z-(--z-tabbar) hidden h-dvh w-[calc(4rem+env(safe-area-inset-left))] shrink-0 flex-col items-center gap-2 overflow-y-auto border-r-2 border-border bg-background/80 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] backdrop-blur-xl [view-transition-name:site-sidebar] nav-side:flex nav-rail:w-[calc(5.5rem+env(safe-area-inset-left))] nav-wide:w-64 nav-wide:items-stretch nav-wide:gap-4 nav-wide:px-3 nav-wide:py-4">
      <Link href="/" aria-label={tx("Music Game – főoldal")} className="flex shrink-0 items-center gap-2.5 self-center rounded-full p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 nav-wide:self-start nav-wide:px-3">
        <Disc size={30} spin spinDuration="6s" shadow="0 2px 0 0 color-mix(in oklch, var(--primary), black 30%)" />
        <span className="hidden text-lg font-black tracking-tight nav-wide:inline">Music Game</span>
      </Link>

      <nav aria-label={tx("Fő navigáció")} className="w-full">
        <ul className="flex flex-col gap-1">
          {items.map(item => {
            const active = isActive(item, pathname);
            const count = item.badge ? notes[item.badge] : 0;
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined}
                  className={cn("group relative isolate mx-auto flex min-h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-center text-[0.65rem] leading-tight font-black transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 nav-rail:w-20 nav-wide:w-full nav-wide:flex-row nav-wide:justify-start nav-wide:gap-3 nav-wide:rounded-full nav-wide:px-4 nav-wide:text-left nav-wide:text-sm",
                    active ? "text-candy-ink" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                  {active && <Pill className="-z-10 rounded-lg [view-transition-name:nav-pill-side] nav-wide:rounded-full" />}
                  <item.icon className="relative size-5 shrink-0" aria-hidden />
                  <span className="relative sr-only max-w-full nav-rail:not-sr-only nav-rail:wrap-anywhere nav-wide:flex-1">{tx(item.label)}</span>
                  <CountBadge count={count} className="absolute top-0 right-0.5 border-2 border-background nav-wide:static" />
                  {count > 0 && <span className="sr-only">, {badgeText(tx, item.badge!, count)}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

    </div>
  );
}

/** Sign-in for guests. A signed-in player has the "Profil" item of the navigation instead. */
export function LoginButton({ flags, notes }: { flags: NavFlags; notes: NotificationState }) {
  const tx = useT();
  if (!flags.profiles || !notes.loaded || notes.profile) return null;
  return (
    <Button asChild variant="outline" className="h-10 px-3.5">
      <Link href="/profil"><LogIn className="size-4" aria-hidden /><span className="hidden sm:inline">{tx("Belépés")}</span><span className="sr-only sm:hidden">{tx("Belépés a játékprofilba")}</span></Link>
    </Button>
  );
}
