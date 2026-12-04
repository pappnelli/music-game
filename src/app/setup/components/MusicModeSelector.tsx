"use client";

import { Label } from "@/components/ui/label";
import { RadioCards } from "@/components/ui/radio-cards";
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

      <RadioCards value={value} onValueChange={onChange} label={tx("Zenelejátszás")}
        options={MODES.map(({ id, label, hint, icon: Icon }) => ({ value: id, label, hint: tx(hint), icon: <Icon /> }))} />

      {value === "spotify" && (
        <div className="pt-1">
          <SpotifyConnectButton isLoggedIn={isSpotifyLoggedIn} onConnect={() => signIn("spotify")} />
        </div>
      )}
    </div>
  );
}
