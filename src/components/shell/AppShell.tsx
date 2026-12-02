"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, CircleHelp, CircleUserRound, Download, Gamepad2, Library, LogIn, LogOut, Settings, Users, type LucideIcon } from "lucide-react";
import AppBackground from "@/components/AppBackground";
import Disc from "@/components/Disc";
import ThemeToggle from "@/components/ThemeToggle";
import HelpDialog from "@/components/help/HelpDialog";
import type { HelpMode } from "@/components/help/helpModes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useInstallOffer } from "@/lib/installPrompt";
import { legalLinks } from "@/lib/legalConfig";
import type { NavFlags } from "@/lib/notificationTypes";
import { leaveProfile, playerApi } from "@/lib/playerClient";
import { useNotifications, type NotificationState } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import { useNavFlags } from "./NavFlagsProvider";
import { useT } from "@/lib/i18n/client";
import { msg, type Translate } from "@/lib/i18n/core";
import LanguageToggle from "@/components/LanguageToggle";
import { dropBrowserSubscription } from "@/lib/pushClient";

type BadgeKey = "duels" | "friendRequests";
interface NavItem { href: string; label: string; icon: LucideIcon; badge?: BadgeKey; match: string[] }

/** Routes that belong to the "Játék" tab: the home hub and every game mode's lobby. */
const GAME_ROUTES = ["/", "/solo", "/demo", "/zeneparbaj", "/buliszoba", "/setup", "/end"];

function navItems(flags: NavFlags): NavItem[] {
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

function CountBadge({ count, className }: { count: number; className?: string }) {
  if (!count) return null;
  return (
    <span className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[0.65rem] leading-none font-black text-primary-foreground", className)}>
      {count > 9 ? "9+" : count}
    </span>
  );
}

const badgeText = (tx: Translate, key: BadgeKey, count: number) =>
  tx(key === "duels" ? msg("{0} rád váró párbaj") : msg("{0} új barátkérés"), { "0": count });

function DesktopNav({ items, pathname, notes }: { items: NavItem[]; pathname: string; notes: NotificationState }) {
  const tx = useT();
  return (
    <nav aria-label={tx("Fő navigáció")} className="hidden md:block">
      <ul className="flex items-center gap-1">
        {items.map(item => {
          const active = isActive(item, pathname);
          const count = item.badge ? notes[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={cn("relative flex h-10 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-black transition-colors",
                  active ? "border-primary bg-primary/10 text-primary" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground")}>
                <item.icon className="size-4" aria-hidden />
                {tx(item.label)}
                {count > 0 && <><CountBadge count={count} /><span className="sr-only">, {badgeText(tx, item.badge!, count)}</span></>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function TabBar({ items, pathname, notes }: { items: NavItem[]; pathname: string; notes: NotificationState }) {
  const tx = useT();
  return (
    <nav aria-label={tx("Fő navigáció")} className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(item => {
          const active = isActive(item, pathname);
          const count = item.badge ? notes[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-black transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
                <span className={cn("relative flex h-8 w-12 items-center justify-center rounded-full border-2 transition-colors",
                  active ? "border-primary/50 bg-primary/15" : "border-transparent")}>
                  <item.icon className="size-5" aria-hidden />
                  <CountBadge count={count} className="absolute -top-1.5 -right-1" />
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

function AccountMenu({ flags, notes }: { flags: NavFlags; notes: NotificationState }) {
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
  const { name, avatar } = notes.profile;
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
          className="relative flex h-10 max-w-48 shrink-0 items-center gap-2 rounded-full border-2 border-primary/30 bg-card pr-1 pl-1 text-sm font-black transition-colors hover:border-primary md:pr-3 data-[state=open]:border-primary">
          <Disc size={28} colorA={`var(--${avatar})`} />
          <span className="hidden truncate md:inline">{name}</span>
          <CountBadge count={alerts} className="absolute -top-1.5 -right-1.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate font-black">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-10 font-bold"><Link href="/profil"><CircleUserRound />{" "}{tx("Profil")}</Link></DropdownMenuItem>
        {flags.friends && <DropdownMenuItem asChild className="min-h-10 font-bold">
          <Link href="/baratok"><Users />{" "}{tx("Barátok")}<CountBadge count={notes.friendRequests} className="ml-auto" /></Link>
        </DropdownMenuItem>}
        {install.mode === "prompt" && <DropdownMenuItem className="min-h-10 font-bold" onSelect={() => void install.install()}>
          <Download />{" "}{tx("Alkalmazás telepítése")}
        </DropdownMenuItem>}
        <DropdownMenuItem asChild className="min-h-10 font-bold"><Link href="/beallitasok"><Settings />{" "}{tx("Beállítások")}</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-10 font-bold"><Link href="/sugo"><CircleHelp />{" "}{tx("Súgó")}</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10 font-bold" disabled={busy} onSelect={e => { e.preventDefault(); void logout(); }}>
          <LogOut />{" "}{tx("Kijelentkezés")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const FocusContext = createContext<(on: boolean) => void>(() => {});

/**
 * Switches the surrounding shell into its focused game layout (no tab bar, menu or footer) while
 * `on` is true -- e.g. during an active Solo round or an unfinished Music Duel.
 */
export function useShellFocus(on: boolean) {
  const setFocus = useContext(FocusContext);
  useEffect(() => {
    setFocus(on);
    return () => setFocus(false);
  }, [on, setFocus]);
}

export interface AppShellProps {
  /** Page heading shown in the header. Omit on the home page, which brings its own hero heading. */
  title?: string;
  /** Where the back arrow leads. Omit on top-level destinations; the logo always leads home. */
  back?: string;
  backLabel?: string;
  /** Game screens: header only, no navigation chrome. */
  focus?: boolean;
  /** Extra header controls, placed before the theme toggle. */
  actions?: ReactNode;
  /** Game screens: adds the "?" button that explains this mode without leaving the page. */
  help?: HelpMode;
  width?: "default" | "wide";
  mainClassName?: string;
  children: ReactNode;
}

/** The common frame of every non-game page: header, desktop menu, mobile tab bar and footer. */
export default function AppShell({ title, back, backLabel, focus: focusProp, actions, help, width = "default", mainClassName, children }: AppShellProps) {
  const tx = useT();
  const flags = useNavFlags();
  const pathname = usePathname();
  const [childFocus, setChildFocus] = useState(false);
  const setFocus = useCallback((on: boolean) => setChildFocus(on), []);
  const focus = focusProp || childFocus;
  const notes = useNotifications(flags.profiles);
  const items = navItems(flags);
  const showNav = !focus && items.length > 1;
  const Heading = title ? "h1" : "span";

  // Lets fixed elements outside the shell (toasts) clear the mobile tab bar.
  useEffect(() => {
    if (!showNav) return;
    document.documentElement.setAttribute("data-tabbar", "");
    return () => document.documentElement.removeAttribute("data-tabbar");
  }, [showNav]);

  return (
    <FocusContext.Provider value={setFocus}>
      <div className={cn("relative flex min-h-dvh flex-col", showNav && "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0")}>
        <AppBackground />
        <header className="sticky top-0 z-30 border-b-2 border-border bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
            {back && (
              <Button asChild variant="ghost" size="icon" className="size-10 shrink-0">
                <Link href={back} aria-label={backLabel ?? tx("Vissza")}><ArrowLeft className="size-5" /></Link>
              </Button>
            )}
            <Link href="/" aria-label={tx("Music Game – főoldal")} className="shrink-0 rounded-full p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Disc size={26} spin spinDuration="6s" shadow="0 2px 0 0 color-mix(in oklch, var(--primary), black 30%)" />
            </Link>
            <Heading className="min-w-0 truncate text-lg font-black tracking-tight sm:text-xl">{title ?? "Music Game"}</Heading>
            <div className="ml-auto flex items-center gap-2">
              {showNav && <DesktopNav items={items} pathname={pathname} notes={notes} />}
              {actions}
              {help && <HelpDialog mode={help} />}
              {!focus && <LanguageToggle />}
              <ThemeToggle />
              {!focus && <AccountMenu flags={flags} notes={notes} />}
            </div>
          </div>
        </header>
        <main className={cn("relative mx-auto flex w-full flex-1 flex-col gap-5 px-4 py-6 sm:px-6", focus && "pb-[calc(1.5rem+env(safe-area-inset-bottom))]", width === "wide" ? "max-w-5xl" : "max-w-3xl", mainClassName)}>
          {children}
        </main>
        {!focus && <AppFooter />}
        {showNav && <TabBar items={items} pathname={pathname} notes={notes} />}
      </div>
    </FocusContext.Provider>
  );
}

const appLinks = [{ href: "/sugo", label: msg("Súgó") }, { href: "/beallitasok", label: msg("Beállítások") }];

/** Footer: credit plus the help, settings, legal and contact links, on every non-game page (mobile included). */
export function AppFooter({ links = legalLinks }: { links?: { href: string; label: string }[] }) {
  const tx = useT();
  return (
    <footer className="relative border-t-2 border-border bg-background/60 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-4 text-xs md:pb-[calc(1rem+env(safe-area-inset-bottom))] font-bold text-muted-foreground sm:px-6">
        <span className="flex items-center gap-2"><Disc size={16} /> Music Game by Nelli</span>
        <nav aria-label={tx("Súgó és beállítások")}>
          <ul className="flex flex-wrap gap-x-4">
            {appLinks.map(link => <li key={link.href}><Link className="inline-flex min-h-10 items-center hover:text-foreground hover:underline" href={link.href}>{tx(link.label)}</Link></li>)}
          </ul>
        </nav>
        {links.length > 0 && (
          <nav aria-label={tx("Jogi és kapcsolati linkek")}>
            <ul className="flex flex-wrap gap-x-4">
              {links.map(link => <li key={link.href}><Link className="inline-flex min-h-10 items-center hover:text-foreground hover:underline" href={link.href}>{tx(link.label)}</Link></li>)}
            </ul>
          </nav>
        )}
      </div>
    </footer>
  );
}
