"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { BellRing, Languages, Monitor, Moon, Sparkles, Sun, Tv, Vibrate, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { scrollColumn, stagger } from "@/components/layout/split-view";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Slider } from "@/components/ui/slider";
import { haptic } from "@/lib/device";
import { useProfileSync } from "@/lib/profileSyncState";
import { playSound } from "@/lib/sounds";
import { tvModeOn, updateSettings, useSettings } from "@/lib/settings";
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

  const column = "flex min-w-0 flex-col gap-(--page-gap) animate-item-in";

  return (
    <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap) fit:flex-1")}>
      <p role="status" className="text-sm font-semibold text-muted-foreground">
        {tx(where[sync])}
        {sync === "guest" && <> <Link href="/profil" className="text-primary underline underline-offset-4">{tx("Játékprofillal")}</Link>{" "}{tx("több eszközön is megmaradnak.")}</>}
      </p>

      <div className="grid items-start gap-(--page-gap) md:grid-cols-2 lg:grid-cols-3">
      <div className={column} style={stagger(0)}>
      <Section title={tx("Nyelv")} icon={Languages}>
        <SegmentedControl label={tx("Nyelv")} value={locale} onValueChange={chooseLocale}
          options={locales.map(value => ({ value, label: localeNames[value], lang: value }))} />
        <p className="text-sm text-muted-foreground">{tx("A felület és az e-mailek nyelve.")}</p>
      </Section>

      <Section title={tx("Téma")} icon={Sun}>
        <SegmentedControl label={tx("Téma")} value={theme} onValueChange={setTheme}
          options={themes.map(({ value, label, icon: Icon }) => ({ value, label: tx(label), icon: <Icon className="lg:max-2xl:hidden tv:hidden" aria-hidden /> }))} />
      </Section>

      <Section title={tx("TV mód")} icon={Tv}>
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">
          {tx("Nagyobb felület tévéhez")}
          <Switch checked={tvModeOn(settings)} onCheckedChange={tvMode => updateSettings({ tvMode })} />
        </label>
        <p className="text-sm text-muted-foreground">{tx("Nagyobb betűk és gombok, hogy a szoba másik végéből is jól látszódjanak. Csak ezen az eszközön érvényes.")}</p>
      </Section>

      </div>

      <div className={column} style={stagger(1)}>
      <Section title={tx("Hangerő")} icon={Volume2}>
        {volumeControl ? (
          <>
            <div className="grid gap-1 text-sm font-bold">
              <span className="flex justify-between"><span>{tx("Lejátszás hangereje")}</span><span className="tabular-nums">{settings.volume}%</span></span>
              <Slider labels={[tx("Lejátszás hangereje")]} step={5} value={[settings.volume]} format={volume => volume + "%"}
                onValueChange={([volume]) => updateSettings({ volume })} />
            </div>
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

      </div>

      <div className={column} style={stagger(2)}>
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
      </div>
      </div>
    </div>
  );
}
