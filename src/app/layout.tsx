import { NavigationLoadingProvider } from "@/components/NavigationLoadingProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import ProfileBoundary from "@/components/ProfileBoundary";
import SettingsSync from "@/components/SettingsSync";
import ProfileSettingsSync from "@/components/ProfileSettingsSync";
import OfflineBanner from "@/components/pwa/OfflineBanner";
import OfflineReady from "@/components/pwa/OfflineReady";
import ThemeColorSync from "@/components/pwa/ThemeColorSync";
import { NavFlagsProvider } from "@/components/shell/NavFlagsProvider";
import { navFlags } from "@/lib/server/navFlags";
import { ToastProvider } from "@/components/ui/toast";
import { Toaster } from "@/components/ui/toaster";
import { MotionProvider } from "@/components/ui/motion";
import type { Metadata, Viewport } from "next";
import { ReactNode } from "react";
import { siteUrl } from "@/lib/siteUrl";
import "@fontsource-variable/sora";
import "@fontsource-variable/unbounded";
import "../styles/globals.css";
import { I18nProvider } from "@/lib/i18n/client";
import { msg, translate } from "@/lib/i18n/core";
import { getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    metadataBase: siteUrl(),
    title: { default: "Music Game", template: "%s | Music Game" },
    description: translate(locale, msg("Zenei idővonaljáték szólóban és csapatokkal.")),
    applicationName: "Music Game",
    appleWebApp: { capable: true, title: "Music Game", statusBarStyle: "default" },
    formatDetection: { telephone: false },
    // Pages must not redefine these two: it would drop the generated preview image.
    openGraph: { type: "website", locale: locale === "hu" ? "hu_HU" : "en_GB", siteName: "Music Game" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Matches --background in each theme, so the browser bar blends into the app.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdf0fb" },
    { media: "(prefers-color-scheme: dark)", color: "#1e0a2e" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <I18nProvider locale={locale}>
        <ThemeProvider>
          <ProfileBoundary />
          <SettingsSync />
          {navFlags().profiles && <ProfileSettingsSync />}
          <ThemeColorSync />
          <OfflineBanner />
          <OfflineReady />
          <NavFlagsProvider flags={navFlags()}>
            <NavigationLoadingProvider>
              <ToastProvider>
                <MotionProvider>
                  {children}
                  <Toaster />
                </MotionProvider>
              </ToastProvider>
            </NavigationLoadingProvider>
          </NavFlagsProvider>
        </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
