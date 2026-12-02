"use client";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { QrCode, Radio as RadioIcon, Wifi, LucideIcon } from "lucide-react";
import type { signIn as signInFn } from "next-auth/react";
import SpotifyConnectButton from "./SpotifyConnectButton";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";

interface MusicModeSelectorProps {
  value: "qr" | "spotify";
  onChange: (mode: "qr" | "spotify") => void;
  isSpotifyLoggedIn: boolean;
  signIn: typeof signInFn;
}

interface MusicModeOption {
  id: "qr" | "spotify";
  label: string;
  hint: string;
  icon: LucideIcon;
}

const MODES: MusicModeOption[] = [
  {
    id: "qr",
    label: msg("QR-kód"),
    hint: msg("Olvasd be a QR-kódot a saját készülékeden a dal lejátszásához."),
    icon: QrCode,
  },
  {
    id: "spotify",
    label: "Spotify Connect",
    hint: msg("A dal a kijelzőhöz kapcsolt Spotify-eszközön szól."),
    icon: Wifi,
  },
];

export default function MusicModeSelector({ value, onChange, isSpotifyLoggedIn, signIn }: MusicModeSelectorProps) {
  const tx = useT();
  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <RadioIcon className="size-4 text-accent" />
        {tx("Zenelejátszás")}
      </Label>

      <RadioGroup value={value} onValueChange={(v) => onChange(v as "qr" | "spotify")} className="flex flex-col gap-2">
        {MODES.map((mode) => {
          const isSelected = value === mode.id;
          const Icon = mode.icon;

          return (
            <div key={mode.id}>
              <RadioGroupItem id={`music-mode-${mode.id}`} value={mode.id} className="peer sr-only" />
              <Label
                htmlFor={`music-mode-${mode.id}`}
                className={cn(
                  "flex cursor-pointer flex-row items-start gap-2.5 rounded-xl border-2 px-3 py-2.5 transition-all",
                  isSelected ? "border-primary bg-primary/10" : "border-border bg-muted/40 hover:border-primary/30",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 bg-background",
                    isSelected ? "border-primary" : "border-border",
                  )}
                >
                  <span className={cn("size-2.5 rounded-full bg-primary transition-transform", isSelected ? "scale-100" : "scale-0")} />
                </span>

                <span className="flex flex-col gap-1">
                  <span className={cn("flex items-center gap-1.5 text-sm font-bold", isSelected ? "text-primary" : "text-foreground")}>
                    <Icon className="size-4" />
                    {mode.label}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">{mode.hint}</span>
                </span>
              </Label>
            </div>
          );
        })}
      </RadioGroup>

      {value === "spotify" && (
        <div className="pt-1">
          <SpotifyConnectButton isLoggedIn={isSpotifyLoggedIn} onConnect={() => signIn("spotify")} />
        </div>
      )}
    </div>
  );
}
