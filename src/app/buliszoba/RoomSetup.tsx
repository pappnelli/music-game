"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { ArrowRight, MailOpen, Smartphone, Tv } from "lucide-react";
import setup from "@/lib/store/setupSlice";
import game from "@/lib/store/gameSlice";
import AppShell from "@/components/shell/AppShell";
import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import LookPicker from "@/components/LookPicker";
import { profileLook, type PlayerLook } from "@/lib/playerLook";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { lastRoomKey, roomApi, setRoomCreateOptions } from "@/lib/roomClient";
import type { RoomInvitation, RoomMode } from "@/lib/roomTypes";
import { TEAM_COLORS } from "@/lib/teamColors";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { useNotifications } from "@/lib/useNotifications";
import { cn } from "@/lib/utils";
import SetupClient from "../setup/SetupClient";

const modes = [
  { value: "display" as const, icon: Tv, title: msg("Közös képernyő"),
    text: msg("Egy tévé vagy laptop vezeti a játékot és játssza a zenét. Mindenki a telefonjáról csatlakozik. Belépés nem kell.") },
  { value: "phones" as const, icon: Smartphone, title: msg("Mindenki a telefonján"),
    text: msg("Nincs szükség nagy képernyőre: te is játszol, a többiek akár másik városból, és a zene mindenki telefonján szól.") },
];

const never = () => () => {};

/** The first screen of a party room: with or without a shared screen. The rules come after it. */
export default function RoomSetup() {
  const tx = useT();
  const navigate = useAppNavigate();
  const [store] = useState(() => configureStore({ reducer: { setup, game } }));
  const [chosen, setChosen] = useState(false);
  const [mode, setMode] = useState<RoomMode>("display");
  const [typed, setTyped] = useState<string | null>(null);
  const [picked, setPicked] = useState<PlayerLook | null>(null);
  const [invitations, setInvitations] = useState<RoomInvitation[]>([]);
  const { profile } = useNotifications();
  const name = typed ?? profile?.name ?? "";
  const look = picked ?? (profile ? profileLook(profile) : { color: TEAM_COLORS[0] });
  const last = useSyncExternalStore(never, () => localStorage.getItem(lastRoomKey), () => null);

  useEffect(() => {
    let live = true;
    void roomApi<RoomInvitation[]>("").then(list => { if (live && Array.isArray(list)) setInvitations(list); }).catch(() => {});
    return () => { live = false; };
  }, []);

  if (chosen) return <Provider store={store}><SetupClient roomMode /></Provider>;

  function proceed() {
    setRoomCreateOptions(mode === "phones" ? { mode, player: { name: name.trim(), ...look } } : { mode });
    setChosen(true);
  }

  return (
    <AppShell focus title={tx("Buliszoba")} help="room" back="/" backLabel={tx("Kilépés a főoldalra")} mainClassName="gap-4 py-4">
      {invitations.length > 0 && <Card className="gap-3 p-4">
        <h2 className="flex items-center gap-2 t-section"><MailOpen className="size-4 text-primary" aria-hidden />{tx("Ide hívtak")}</h2>
        <ul className="grid gap-2">
          {invitations.map(invitation => <li key={invitation.id}>
            <Link href={"/buliszoba/" + invitation.id} className="flex min-h-11 items-center gap-3 rounded-md border-2 border-border bg-muted/40 px-3 py-2 outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring">
              <span className="min-w-0 flex-1">
                <span className="block font-black wrap-anywhere">{tx("{0} szobája", { "0": invitation.from })}</span>
                <span className="block text-sm font-semibold text-muted-foreground">{tx(invitation.deckName)}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-primary" aria-hidden />
            </Link>
          </li>)}
        </ul>
      </Card>}

      <h2 className="text-center text-2xl font-black text-balance fit:text-3xl">{tx("Hogyan játszotok?")}</h2>
      <div role="radiogroup" aria-label={tx("Hogyan játszotok?")} className="grid gap-3 sm:grid-cols-2">
        {modes.map(({ value, icon: Icon, title, text }) => (
          <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)}
            className={cn("flex flex-col items-center gap-3 rounded-xl border-2 bg-card p-5 text-center outline-none transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] focus-visible:ring-3 focus-visible:ring-ring",
              mode === value ? "border-primary bg-primary/10 shadow-press-md shadow-primary-deep" : "border-border hover:border-primary/60")}>
            <span aria-hidden className={cn("flex size-16 items-center justify-center rounded-full border-2 transition-colors",
              mode === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/40 text-muted-foreground")}>
              <Icon className="size-8" />
            </span>
            <span className="text-lg font-black">{tx(title)}</span>
            <span className="text-sm font-semibold text-muted-foreground text-balance">{tx(text)}</span>
          </button>
        ))}
      </div>

      <form className="mx-auto flex w-full max-w-md flex-col gap-4" onSubmit={event => { event.preventDefault(); proceed(); }}>
        {mode === "phones" && <Card className="gap-4 p-4 animate-pop-in">
          <div className="flex items-center gap-3">
            <TeamDisc team={{ name, ...look }} size={48} />
            <h3 className="font-black">{tx("Te is játszol")}</h3>
          </div>
          <Field label={tx("Neved vagy a csapatneved")}>
            <Input value={name} maxLength={120} onChange={event => setTyped(event.target.value)} required />
          </Field>
          <LookPicker value={look} onChange={setPicked} colorLabel={tx("Színed")} />
        </Card>}
        <Button type="submit" size="xl" disabled={mode === "phones" && !name.trim()}>{tx("Tovább")}<ArrowRight /></Button>
        {last && <Button type="button" variant="outline" onClick={() => navigate("/buliszoba/" + last)}>{tx("Vissza a szobába")}</Button>}
      </form>
    </AppShell>
  );
}
