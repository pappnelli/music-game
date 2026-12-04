"use client";

import { createContext, useCallback, useContext, useEffect, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, CircleHelp, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import AppBackground from "@/components/AppBackground";
import Disc from "@/components/Disc";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageToggle from "@/components/LanguageToggle";
import HelpDialog from "@/components/help/HelpDialog";
import { helpModes, type HelpMode } from "@/components/help/helpModes";
import PageHeader from "@/components/layout/page-header";
import { IconButton } from "@/components/ui/icon-button";
import { legalLinks } from "@/lib/legalConfig";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import { useNavFlags } from "./NavFlagsProvider";
import { ToolButtons, ToolMenu, type HeaderTool } from "./headerTools";
import { AccountMenu, appLinks, navItems, SideNav, TabBar } from "./Navigation";

const FocusContext = createContext<(on: boolean) => void>(() => {});

/**
 * Switches the surrounding shell into its focused game layout (no navigation or footer) while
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
  /** Page heading shown in the header. Omit where the page brings its own h1 (home, end). */
  title?: string;
  /** Where the back arrow leads. Omit on top-level destinations; the logo always leads home. */
  back?: string;
  backLabel?: string;
  /** Game screens: header only, no navigation chrome. */
  focus?: boolean;
  /** false where leaving by a stray tap on the logo would be wrong (a running party). */
  homeLink?: boolean;
  /** Extra header content, such as a labelled button. */
  actions?: ReactNode;
  /** Icon controls of the header; on a phone they fold into a "⋯" menu. */
  tools?: (HeaderTool | null)[];
  /** Game screens: adds the "?" control that explains this mode without leaving the page. */
  help?: HelpMode;
  /** Content width: "default" for forms and reading, "wide" for dashboards, "hub" for the multi-column
   * overview pages, "full" for boards. */
  width?: "default" | "wide" | "hub" | "full";
  /** From a laptop up the page is exactly one screen high: only boxes inside it scroll. "board"
   * does so on every screen tall enough, phones included (the game board). */
  fill?: boolean | "board";
  mainClassName?: string;
  mainRef?: Ref<HTMLElement>;
  mainStyle?: CSSProperties;
  /** Rendered under the content, e.g. a StickyActionBar. */
  bottomBar?: ReactNode;
  children: ReactNode;
}

const widths = { default: "max-w-3xl", wide: "max-w-5xl", hub: "max-w-6xl 2xl:max-w-[100rem] tv:max-w-[110rem]", full: "max-w-none" };

/** The one frame of every screen: header, navigation (bottom or side) and footer. */
export default function AppShell({
  title, back, backLabel, focus: focusProp, homeLink = true, actions, tools, help,
  width = "default", fill, mainClassName, mainRef, mainStyle, bottomBar, children,
}: AppShellProps) {
  const tx = useT();
  const flags = useNavFlags();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [childFocus, setChildFocus] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const setFocus = useCallback((on: boolean) => setChildFocus(on), []);
  const focus = focusProp || childFocus;
  const notes = useNotifications(flags.profiles);
  const items = navItems(flags);
  const showNav = !focus && items.length > 1;

  // Lets fixed elements outside the shell (toasts) clear the bottom tab bar.
  useEffect(() => {
    if (!showNav) return;
    document.documentElement.setAttribute("data-tabbar", "");
    return () => document.documentElement.removeAttribute("data-tabbar");
  }, [showNav]);

  const headerTools: HeaderTool[] = [
    ...(help ? [{
      id: "help", icon: CircleHelp, opensDialog: true, onSelect: () => setHelpOpen(true),
      label: tx("Súgó · {0}", { "0": tx(helpModes[help].title) }),
    }] : []),
    ...(tools ?? []).filter(tool => tool !== null),
  ];
  // Game screens fold their controls on phones; the theme switch goes along, to leave room for the title.
  const fold = focus && headerTools.length > 1;
  const themeTool: HeaderTool = {
    id: "theme", icon: resolvedTheme === "dark" ? Sun : Moon, label: tx("Világos és sötét téma váltása"),
    onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
  };
  // The way out of a game stays last in the menu.
  const menuTools = [...headerTools.filter(tool => !tool.destructive), themeTool, ...headerTools.filter(tool => tool.destructive)];

  const mark = <Disc size={26} spin spinDuration="6s" shadow="0 2px 0 0 color-mix(in oklch, var(--primary), black 30%)" />;
  // The side bar carries the logo itself, so the header drops it there.
  const logoClass = cn("shrink-0 rounded-full p-1", showNav && "nav-side:hidden");
  const emptyOnWide = showNav && !title && !back && !actions && headerTools.length === 0;

  return (
    <FocusContext.Provider value={setFocus}>
      <div className={cn("relative flex min-h-dvh", fill === "board" ? "tall:h-dvh tall:overflow-hidden" : fill && "fit:h-dvh fit:overflow-hidden")}>
        <AppBackground />
        {showNav && <SideNav items={items} pathname={pathname} notes={notes} flags={flags} />}
        <div className={cn("relative flex min-w-0 flex-1 flex-col", showNav && "pb-[calc(4rem+env(safe-area-inset-bottom))] nav-side:pb-0")}>
          <PageHeader
            className={cn(emptyOnWide && "nav-wide:hidden")}
            innerClassName={showNav ? widths[width] : "max-w-none"}
            heading={title ? "h1" : "span"}
            title={title ?? "Music Game"}
            leading={<>
              {back && (
                <IconButton asChild label={backLabel ?? tx("Vissza")} side="bottom" className="size-10 shrink-0">
                  <Link href={back}><ArrowLeft className="size-5" aria-hidden /></Link>
                </IconButton>
              )}
              {homeLink
                ? <Link href="/" aria-label={tx("Music Game – főoldal")} className={cn(logoClass, "outline-none focus-visible:ring-3 focus-visible:ring-ring/50", back && "max-sm:hidden")}>{mark}</Link>
                : <span className={logoClass}>{mark}</span>}
            </>}
            actions={<>
              {actions}
              {headerTools.length > 0 && <ToolButtons tools={headerTools} className={cn(fold && "max-sm:hidden")} />}
              {fold && <ToolMenu tools={menuTools} className="sm:hidden" />}
              <div className={cn("flex items-center gap-2", fold && "max-sm:hidden", showNav && "nav-wide:hidden")}>
                {!focus && <LanguageToggle />}
                <ThemeToggle />
                {!focus && <AccountMenu flags={flags} notes={notes} />}
              </div>
            </>}
          />
          <main ref={mainRef} style={mainStyle}
            className={cn("relative mx-auto flex w-full flex-1 flex-col gap-5 py-6 pr-[max(var(--page-x),env(safe-area-inset-right))] pl-[max(var(--page-x),env(safe-area-inset-left))] short:py-3",
              focus && !bottomBar && "pb-[calc(1.5rem+env(safe-area-inset-bottom))]", fill === "board" ? "tall:min-h-0" : fill && "fit:min-h-0", widths[width], mainClassName)}>
            {children}
          </main>
          {bottomBar}
          {!focus && <AppFooter className={cn(showNav && "nav-side:hidden")} />}
        </div>
        {showNav && <TabBar items={items} pathname={pathname} notes={notes} />}
      </div>
      {help && <HelpDialog mode={help} open={helpOpen} onOpenChange={setHelpOpen} />}
    </FocusContext.Provider>
  );
}

/** Footer: credit plus the help, settings, legal and contact links, where no side bar carries them. */
export function AppFooter({ links = legalLinks, className }: { links?: { href: string; label: string }[]; className?: string }) {
  const tx = useT();
  return (
    <footer className={cn("relative border-t-2 border-border bg-background/60 backdrop-blur-xl", className)}>
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-xs font-bold text-muted-foreground sm:px-6">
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
