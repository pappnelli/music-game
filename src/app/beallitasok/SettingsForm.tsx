"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { BellRing, Languages, Monitor, Moon, Sparkles, Sun, Vibrate, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { haptic } from "@/lib/device";
import { useProfileSync } from "@/lib/profileSyncState";
import { playSound } from "@/lib/sounds";
import { updateSettings, useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { chooseLocale, useLocale, useT } from "@/lib/i18n/client";
import { localeNames, locales, msg } from "@/lib/i18n/core";

const where = {
  guest: msg("A beállítások azonnal érvényesek, és ezen az eszközön, ebben a böngészőben maradnak meg."),
  saved: msg("A beállítások azonnal érvényesek, és a játékprofilodba mentődnek: bejelentkezve a többi eszközödön is ezeket kapod."),
  error: msg("A profilba mentés most nem sikerült. A beállítások ezen az eszközön érvényesek, és később újra megpróbáljuk elmenteni őket."),
};

const themes = [
  { value: "light", label: msg("Világos"), icon: Sun },
  { value: "dark", label: msg("Sötét"), icon: Moon },
  { value: "system", label: msg("Rendszer"), icon: Monitor },
];

const never = () => () => {};
const canVibrate = () => typeof navigator.vibrate === "function";
// iOS leaves media volume to the hardware buttons: assigning it has no effect there.
const canSetVolume = () => {
  const probe = document.createElement("audio");
  probe.volume = 0.5;
  return probe.volume === 0.5;
};

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Sun; children: ReactNode }) {
  return (
    <Card className="gap-3 p-5">
      <h2 className="flex items-center gap-2 text-[0.85rem] font-extrabold tracking-wide uppercase">
        <Icon className="size-4 text-primary" aria-hidden />
        {title}
      </h2>
      {children}
    </Card>
  );
}

export default function SettingsForm() {
  const tx = useT();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  const settings = useSettings();
  const sync = useProfileSync();
  // Everything here depends on this device, so the server renders only the placeholder.
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const vibration = useSyncExternalStore(never, canVibrate, () => false);
  const volumeControl = useSyncExternalStore(never, canSetVolume, () => true);

  if (!mounted) return <p role="status">{tx("Beállítások betöltése…")}</p>;

  return (
    <>
      <p role="status" className="text-sm font-semibold text-muted-foreground">
        {tx(where[sync])}
        {sync === "guest" && <> <Link href="/profil" className="text-primary underline underline-offset-4">{tx("Játékprofillal")}</Link>{" "}{tx("több eszközön is megmaradnak.")}</>}
      </p>

      <Section title={tx("Nyelv")} icon={Languages}>
        <div role="radiogroup" aria-label={tx("Nyelv")} className="grid grid-cols-2 gap-2">
          {locales.map(value => (
            <label key={value} lang={value} className={cn(
              "flex min-h-12 cursor-pointer items-center justify-center rounded-[1.1rem] border-2 p-2 text-sm font-bold has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              locale === value ? "border-primary bg-primary/10" : "border-border bg-muted/30")}>
              <input type="radio" name="language" value={value} checked={locale === value} onChange={() => chooseLocale(value)} className="sr-only" />
              {localeNames[value]}
            </label>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{tx("A felület és az e-mailek nyelve.")}</p>
      </Section>

      <Section title={tx("Téma")} icon={Sun}>
        <div role="radiogroup" aria-label={tx("Téma")} className="grid grid-cols-3 gap-2">
          {themes.map(({ value, label, icon: Icon }) => (
            <label key={value} className={cn(
              "flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-[1.1rem] border-2 p-2 text-sm font-bold has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              theme === value ? "border-primary bg-primary/10" : "border-border bg-muted/30")}>
              <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} className="sr-only" />
              <Icon className="size-5" aria-hidden />
              {tx(label)}
            </label>
          ))}
        </div>
      </Section>

      <Section title={tx("Hangerő")} icon={Volume2}>
        {volumeControl ? (
          <>
            <label className="grid gap-2 text-sm font-bold">
              <span className="flex justify-between"><span>{tx("Lejátszás hangereje")}</span><span>{settings.volume}%</span></span>
              <input type="range" min={0} max={100} step={5} value={settings.volume}
                onChange={event => updateSettings({ volume: Number(event.target.value) })}
                className="h-11 w-full cursor-pointer accent-primary" />
            </label>
            <p className="text-sm text-muted-foreground">{tx("A beépített hangrészletekre és az appban működő Spotify-lejátszóra hat. A Spotify appban megnyitott dal hangerejét ott állíthatod.")}</p>
          </>
        ) : (
          <p className="text-sm font-semibold">{tx("Ezen az eszközön a hangerőt az eszköz hangerőgombjaival lehet állítani.")}</p>
        )}
      </Section>

      <Section title={tx("Hangeffektek")} icon={BellRing}>
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
          {tx("Hangjelzések a játékban")}
          <Switch checked={settings.soundEffects} onCheckedChange={soundEffects => { updateSettings({ soundEffects }); if (soundEffects) playSound("success"); }} />
        </label>
        <p className="text-sm text-muted-foreground">{tx("Rövid jelzés tipp és felfedés után, valamint győzelemkor. A fenti hangerőt követi.")}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={!settings.soundEffects} onClick={() => playSound("success")}>{tx("Találat meghallgatása")}</Button>
          <Button type="button" variant="outline" disabled={!settings.soundEffects} onClick={() => playSound("error")}>{tx("Tévesztés meghallgatása")}</Button>
        </div>
      </Section>

      <Section title={tx("Rezgés")} icon={Vibrate}>
        {vibration ? (
          <>
            <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
              {tx("Rezgés a lépéseknél")}
              <Switch checked={settings.haptics} onCheckedChange={haptics => { updateSettings({ haptics }); if (haptics) haptic("tap"); }} />
            </label>
            <p className="text-sm text-muted-foreground">{tx("Szólóban, Bemelegítésben és a Buliszoba telefonos nézetében. Csökkentett animáció mellett nincs rezgés.")}</p>
          </>
        ) : (
          <p className="text-sm font-semibold">{tx("Ez az eszköz vagy böngésző nem tud rezegni.")}</p>
        )}
      </Section>

      <Section title={tx("Mozgás")} icon={Sparkles}>
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
          {tx("Animációk csökkentése")}
          <Switch checked={settings.reduceMotion} onCheckedChange={reduceMotion => updateSettings({ reduceMotion })} />
        </label>
        <p className="text-sm text-muted-foreground">{tx("Leállítja a lebegő és forgó elemeket és az átmeneteket. Ha az eszközödön be van kapcsolva a csökkentett mozgás, a díszítő animációk e kapcsoló nélkül is leállnak.")}</p>
      </Section>
    </>
  );
}
