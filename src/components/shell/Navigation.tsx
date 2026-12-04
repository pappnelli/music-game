"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp, CircleUserRound, Download, Ellipsis, Gamepad2, Library, LogIn, LogOut, Settings, Users, type LucideIcon } from "lucide-react";
import PlayerAvatar from "@/components/PlayerAvatar";
import Disc from "@/components/Disc";
import LanguageToggle from "@/components/LanguageToggle";
import ThemeToggle from "@/components/ThemeToggle";
import { CountBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { useT } from "@/lib/i18n/client";
import { msg, type Translate } from "@/lib/i18n/core";
import { useInstallOffer } from "@/lib/installPrompt";
import { legalLinks } from "@/lib/legalConfig";
import type { NavFlags } from "@/lib/notificationTypes";
import { leaveProfile, playerApi } from "@/lib/playerClient";
import { dropBrowserSubscription } from "@/lib/pushClient";
import type { NotificationState } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";

// One navigation in the shape the screen has room for (globals.css: nav-side, nav-rail, nav-wide):
// a bottom bar on upright screens, an icon strip on a phone held sideways, a rail with short
// labels on tablets and laptops, and a full sidebar on monitors and in TV mode.

type BadgeKey = "duels" | "friendRequests";
export interface NavItem { href: string; label: string; icon: LucideIcon; badge?: BadgeKey; match: string[] }

/** Routes that belong to the "Játék" tab: the home hub and every game mode's lobby. */
const GAME_ROUTES = ["/", "/solo", "/demo", "/zeneparbaj", "/buliszoba", "/setup", "/end"];

export function navItems(flags: NavFlags): NavItem[] {
  return [
    { href: "/", label: msg("Játék"), icon: Gamepad2, badge: flags.duels ? "duels" : undefined, match: GAME_ROUTES },
    ...(flags.decks ? [{ href: "/paklik", label: msg("Lejátszási listák"), icon: Library, match: ["/paklik"] }] : []),
    ...(flags.friends ? [{ href: "/baratok", label: msg("Barátok"), icon: Users, badge: "friendRequests" as const, match: ["/baratok"] }] : []),
    ...(flags.profiles ? [{ href: "/profil", label: msg("Profil"), icon: CircleUserRound, match: ["/profil"] }] : []),
  ];
}

function isActive(item: NavItem, pathname: string) {
  return item.match.some(route => route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(route + "/"));
}

const badgeText = (tx: Translate, key: BadgeKey, count: number) =>
  tx(key === "duels" ? msg("{0} rád váró párbaj") : msg("{0} új barátkérés"), { "0": count });

export const appLinks = [{ href: "/sugo", label: msg("Súgó") }, { href: "/beallitasok", label: msg("Beállítások") }];

interface NavProps { items: NavItem[]; pathname: string; notes: NotificationState }

/** The marker behind the current item. Named, so it slides to the next one on a page change. */
function Pill({ className }: { className: string }) {
  return <span aria-hidden className={cn("absolute inset-0 border-2 border-primary/50 bg-primary/15", className)} />;
}

export function TabBar({ items, pathname, notes }: NavProps) {
  const tx = useT();
  return (
    <nav aria-label={tx("Fő navigáció")} className="fixed inset-x-0 bottom-0 z-(--z-tabbar) border-t-2 border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl [view-transition-name:site-tabbar] nav-side:hidden">
      <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(item => {
          const active = isActive(item, pathname);
          const count = item.badge ? notes[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-center text-[0.7rem] font-black transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
                <span className="relative flex h-8 w-14 items-center justify-center">
                  {active && <Pill className="rounded-full [view-transition-name:nav-pill-bottom]" />}
                  <item.icon className="relative size-5" aria-hidden />
                  <CountBadge count={count} className="absolute -top-1.5 -right-1 border-2 border-background" />
                </span>
                {tx(item.label)}
                {count > 0 && <span className="sr-only">, {badgeText(tx, item.badge!, count)}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The help, settings and legal links, which the footer carries where there is no side bar. */
function MoreMenu({ className }: { className?: string }) {
  const tx = useT();
  return (
    <DropdownMenu>
      <Tooltip label={tx("Súgó és beállítások")} side="right">
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={tx("Súgó és beállítások")}
            className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted", className)}>
            <Ellipsis className="size-5" aria-hidden />
          </button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent side="right" align="end" className="w-56">
        {appLinks.map(link => <DropdownMenuItem key={link.href} asChild>
          <Link href={link.href}>{link.href === "/sugo" ? <CircleHelp aria-hidden /> : <Settings aria-hidden />}{" "}{tx(link.label)}</Link>
        </DropdownMenuItem>)}
        {legalLinks.length > 0 && <DropdownMenuSeparator />}
        {legalLinks.map(link => <DropdownMenuItem key={link.href} asChild><Link href={link.href}>{tx(link.label)}</Link></DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SideNav({ items, pathname, notes, flags }: NavProps & { flags: NavFlags }) {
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
                  className={cn("group relative mx-auto flex min-h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-center text-[0.65rem] leading-tight font-black transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 nav-rail:w-20 nav-wide:w-full nav-wide:flex-row nav-wide:justify-start nav-wide:gap-3 nav-wide:rounded-full nav-wide:px-4 nav-wide:text-left nav-wide:text-sm",
                    active ? "text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                  {active && <Pill className="rounded-lg [view-transition-name:nav-pill-side] nav-wide:rounded-full" />}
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

      <div className="mt-auto flex flex-col items-center gap-2 nav-wide:items-stretch">
        <MoreMenu className="nav-wide:hidden" />
        <nav aria-label={tx("Súgó és beállítások")} className="hidden nav-wide:block">
          <ul className="px-3 text-xs font-bold text-muted-foreground">
            {[...appLinks, ...legalLinks].map(link => <li key={link.href}>
              <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}
                className="flex min-h-8 items-center rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-primary">{tx(link.label)}</Link>
            </li>)}
          </ul>
        </nav>
        <div className="hidden items-center gap-2 border-t-2 border-border pt-3 nav-wide:flex">
          <AccountMenu flags={flags} notes={notes} side="top" />
          <div className="ml-auto flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccountMenu({ flags, notes, side = "bottom" }: { flags: NavFlags; notes: NotificationState; side?: "top" | "bottom" }) {
  const tx = useT();
  const [busy, setBusy] = useState(false);
  const install = useInstallOffer();
  if (!flags.profiles || !notes.loaded) return flags.profiles ? <div className="size-10 shrink-0" aria-hidden /> : null;
  if (!notes.profile) {
    return (
      <Button asChild variant="outline" className="h-10 px-3.5">
        <Link href="/profil"><LogIn className="size-4" aria-hidden /><span className="hidden sm:inline">{tx("Belépés")}</span><span className="sr-only sm:hidden">{tx("Belépés a játékprofilba")}</span></Link>
      </Button>
    );
  }
  const { name, avatar, icons } = notes.profile;
  const alerts = (flags.friends ? notes.friendRequests : 0);
  async function logout() {
    setBusy(true);
    try {
      await playerApi("player", { action: "logout" });
      await dropBrowserSubscription();
      leaveProfile("/");
    } catch {
      setBusy(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={tx("Fiókmenü · {0}{1}", { "0": name, "1": alerts ? `, ${badgeText(tx, "friendRequests", alerts)}` : "" })}
          className="relative flex h-10 max-w-48 min-w-0 shrink-0 items-center gap-2 rounded-full border-2 border-primary/30 bg-card pr-1 pl-1 text-sm font-black transition-colors hover:border-primary data-[state=open]:border-primary md:pr-3">
          <PlayerAvatar size={28} color={avatar} icons={icons} />
          <span className={cn("hidden truncate md:inline", side === "top" && "max-w-20")}>{name}</span>
          <CountBadge count={alerts} className="absolute -top-1.5 -right-1.5 border-2 border-background" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={side === "top" ? "start" : "end"} className="w-56">
        <DropdownMenuLabel className="truncate font-black">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/profil"><CircleUserRound />{" "}{tx("Profil")}</Link></DropdownMenuItem>
        {flags.friends && <DropdownMenuItem asChild>
          <Link href="/baratok"><Users />{" "}{tx("Barátok")}<CountBadge count={notes.friendRequests} className="ml-auto" /></Link>
        </DropdownMenuItem>}
        {install.mode === "prompt" && <DropdownMenuItem onSelect={() => void install.install()}>
          <Download />{" "}{tx("Alkalmazás telepítése")}
        </DropdownMenuItem>}
        <DropdownMenuItem asChild><Link href="/beallitasok"><Settings />{" "}{tx("Beállítások")}</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/sugo"><CircleHelp />{" "}{tx("Súgó")}</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={busy} onSelect={e => { e.preventDefault(); void logout(); }}>
          <LogOut />{" "}{tx("Kijelentkezés")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
