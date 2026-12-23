"use client";

import { useEffect, useState } from "react";
import { fillColumns, scrollColumn, stagger } from "@/components/layout/split-view";
import { cn } from "@/lib/utils";
import Link from "next/link";
import PlayerAvatar from "@/components/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { UserPlus } from "lucide-react";
import { refreshNotifications } from "@/lib/useNotifications";
import type { FriendsView } from "@/lib/friendTypes";
import { fieldsOf, messageOf, playerApi, playerHome, RequestError } from "@/lib/playerClient";
import { useT } from "@/lib/i18n/client";
import FieldError from "@/components/FieldError";
import { handleProblem, normalizeHandle } from "@/lib/handle";
import { z } from "zod";
import { msg } from "@/lib/i18n/core";
import { undoable } from "@/lib/undoable";

const inviteKey = "music-game:friend-invite";
const groups = [
  { key: "incoming", label: msg("Bejövő jelölések"), empty: msg("Nincs bejövő jelölés."), actions: ["accept", "decline", "block"] },
  { key: "outgoing", label: msg("Kimenő jelölések"), empty: msg("Nincs kimenő jelölés."), actions: ["withdraw", "block"] },
  { key: "friends", label: msg("Barátaim"), empty: msg("Még nincs elfogadott barátod."), actions: ["remove", "block"] },
  { key: "blocked", label: msg("Blokkolt játékosok"), empty: msg("Nincs blokkolt játékos."), actions: ["unblock"] },
] as const;
const actionLabels = { accept: msg("Elfogadás"), decline: msg("Elutasítás"), withdraw: msg("Visszavonás|friend"),
  remove: msg("Barátság törlése"), block: msg("Blokkolás"), unblock: msg("Blokkolás feloldása") };
const sendMessages = {
  sent: msg("Elküldted a jelölést."), outgoing: msg("A jelölésed már elfogadásra vár."),
  incoming: msg("Ez a játékos már bejelölt. A bejövő listában elfogadhatod."), friends: msg("Már barátok vagytok."),
};

export default function FriendsClient({ showDuels }: { showDuels: boolean }) {
  const tx = useT();
  const [view, setView] = useState<FriendsView>();
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState("");
  const [incomingToken, setIncomingToken] = useState("");
  const [invite, setInvite] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [targetError, setTargetError] = useState("");
  const [me, setMe] = useState("");
  /** Removed or blocked players whose request is still waiting out the undo time. */
  const [hidden, setHidden] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const token = new URLSearchParams(location.hash.slice(1)).get("meghivo");
    if (token && /^[a-f0-9]{64}$/.test(token)) sessionStorage.setItem(inviteKey, token);
    void playerHome().then(home => { if (active) setMe(home.profile?.handle ?? ""); }).catch(() => {});
    void playerApi<FriendsView>("friends").then(data => {
      if (active) setView(data);
    }).catch(e => {
      if (!active) return;
      if (e instanceof RequestError && e.status === 401) setGuest(true);
      else setError(messageOf(e));
    }).finally(() => {
      if (active) setIncomingToken(sessionStorage.getItem(inviteKey) ?? "");
    });
    return () => { active = false; };
  }, []);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    setTargetError("");
    try {
      await task();
    } catch (e) {
      if (e instanceof RequestError && e.status === 401) {
        setGuest(true);
        setView(undefined);
      }
      if (fieldsOf(e).target) setTargetError(fieldsOf(e).target);
      else setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setView(await playerApi<FriendsView>("friends"));
    void refreshNotifications();
  }

  function drop(action: "remove" | "block", friend: { id: string; name: string }) {
    const show = () => setHidden(ids => ids.filter(id => id !== friend.id));
    setNotice("");
    setHidden(ids => [...ids, friend.id]);
    undoable({
      text: action === "block" ? tx("{0} blokkolva.", { "0": friend.name }) : tx("{0} törölve a barátaid közül.", { "0": friend.name }),
      label: tx("Visszavonás"),
      undo: show,
      commit: () => void run(async () => {
        await playerApi("friends", { action, id: friend.id }, undefined, true);
        await refresh();
      }).finally(show),
    });
  }

  async function send(value: string, token?: string) {
    if (!token && /^https?:\/\//i.test(value)) {
      const url = new URL(value);
      token = new URLSearchParams(url.hash.slice(1)).get("meghivo") ?? undefined;
      if (url.origin !== location.origin || url.pathname !== "/baratok" || !token)
        throw new Error(tx("Illeszd be a Music Game barátmeghívóját."));
    }
    // "anna@posta.hu" is an address, "@anna" or "anna" is a handle.
    const email = !token && value.indexOf("@") > 0;
    const handle = normalizeHandle(value);
    const problem = token ? null : email ? (z.string().email().safeParse(value).success ? null : msg("Ez nem érvényes e-mail-cím.")) : handleProblem(handle);
    if (problem) return setTargetError(tx(problem));
    const result = await playerApi<{ status: keyof typeof sendMessages | "received" }>("friends", {
      action: "send", target: token ? { token } : email ? { email: value } : { handle },
    });
    setNotice(result.status === "received" ? tx("Ha ehhez a címhez elérhető profil tartozik, feldolgoztuk a jelölést.") : tx(sendMessages[result.status]));
    setTarget("");
    if (token && token === incomingToken) {
      sessionStorage.removeItem(inviteKey);
      history.replaceState(history.state, "", location.pathname + location.search);
      setIncomingToken("");
    }
    await refresh();
  }

  const group = ({ key, label, empty, actions }: typeof groups[number]) => {
    if (!view) return null;
    const people = view[key].filter(friend => !hidden.includes(friend.id));
    return <Card key={key} className="shrink-0 gap-3 p-4">
      <h2 className="text-sm font-black uppercase tracking-wide">{tx(label)}</h2>
      {people.length ? <ul className="grid gap-2">
        {people.map((friend, index) => <li key={friend.id} style={stagger(index)} className="grid gap-2 rounded-lg border-2 border-border p-3 animate-item-in">
          <div className="flex items-center gap-2">
            <PlayerAvatar size={26} color={friend.avatar} icons={friend.icons} />
            <span className="min-w-0 wrap-anywhere font-black">{friend.name} <span className="font-bold text-muted-foreground">@{friend.handle}</span></span>
          </div>
          <div className="flex flex-wrap gap-2">
            {actions.map(action => <Button key={action} disabled={busy}
              variant={action === "accept" ? "default" : action === "block" || action === "remove" ? "destructive" : "outline"}
              onClick={() => action === "remove" || action === "block" ? drop(action, friend) : void run(async () => {
                await playerApi("friends", { action, id: friend.id });
                setNotice(action === "accept" ? tx("{0} mostantól a barátod.", { "0": friend.name }) : tx("Mentve."));
                await refresh();
              })}>{tx(actionLabels[action])}</Button>)}
            {key === "friends" && showDuels && <Button asChild variant="secondary">
              <Link href={{ pathname: "/zeneparbaj", query: { barat: friend.id } }}>{tx("Kihívás")}</Link>
            </Button>}
            {key === "friends" && <Button asChild variant="outline"><Link href="/paklik">{tx("Lista megosztása")}</Link></Button>}
          </div>
        </li>)}
      </ul> : <EmptyState compact title={tx(empty)} />}
    </Card>;
  };
  const column = (...keys: typeof groups[number]["key"][]) => keys.map(key => group(groups.find(item => item.key === key)!));
  const columnClass = cn(scrollColumn, "flex flex-col gap-(--page-gap)");

  return <>
    {guest && <EmptyState icon={UserPlus} className="my-auto" title={tx("Barátok a játékprofilodhoz")}
      description={incomingToken ? tx("A meghívó használatához lépj be a játékprofilodba, majd térj vissza a Barátok oldalra.") : tx("A barátjelöléshez lépj be a játékprofilodba.")}
      action={<Button asChild><Link href="/profil">{tx("Belépés a játékprofilba")}</Link></Button>} />}
    {view && <div className={cn(fillColumns, "grid-cols-[minmax(0,1fr)] md:grid-cols-2 lg:grid-cols-3")}>
      <div className={cn(columnClass, "md:col-span-2 lg:order-3 lg:col-span-1")}>
        <Card className="shrink-0 gap-4 p-5">
          <h2 className="text-sm font-black uppercase tracking-wide">{tx("Barát hozzáadása")}</h2>
          {me && <p className="text-sm">{tx("A te azonosítód: {0}", { "0": "@" + me })}</p>}
          {incomingToken && <Button disabled={busy} className="w-fit" onClick={() => void run(() => send("", incomingToken))}>
            {tx("Jelölés küldése a meghívóval")}
          </Button>}
          <form className="grid gap-3" onSubmit={e => { e.preventDefault(); void run(() => send(target.trim())); }}>
            <label className="grid gap-1 text-sm font-bold">{tx("@azonosító, e-mail-cím vagy meghívólink")}
              <Input maxLength={500} required value={target} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                aria-invalid={!!targetError} aria-describedby="target-error" onChange={e => { setTarget(e.target.value); setTargetError(""); }} />
              <FieldError id="target-error" message={targetError} />
            </label>
            <Button className="w-fit" disabled={busy || !target.trim()}>{tx("Jelölés küldése")}</Button>
          </form>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
              const { token } = await playerApi<{ token: string }>("friends", { action: "invite" });
              setInvite(location.origin + "/baratok#meghivo=" + token);
              setNotice(tx("Az új link elkészült. A korábbi link már nem használható."));
            })}>{tx("Saját meghívólink létrehozása")}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => void run(async () => {
              await playerApi("friends", { action: "revokeInvite" });
              setInvite("");
              setNotice(tx("Visszavontad a meghívólinkedet."));
            })}>{tx("Meghívólink visszavonása")}</Button>
          </div>
          {invite && <label className="grid gap-1 text-sm font-bold">{tx("Saját meghívólink")}
            <Input readOnly value={invite} onFocus={e => e.target.select()} />
          </label>}
          {notice && <p role="status" className="text-sm">{notice}</p>}
          {error && <p role="alert" className="text-sm">{error}</p>}
        </Card>
        <Button className="w-fit shrink-0" variant="outline" disabled={busy} onClick={() => void run(refresh)}>{tx("Listák frissítése")}</Button>
      </div>
      <div className={cn(columnClass, "lg:order-2")}>{column("incoming", "outgoing")}</div>
      <div className={cn(columnClass, "lg:order-1")}>{column("friends", "blocked")}</div>
    </div>}
    {!view && !guest && !error && <SkeletonCard label={tx("Barátok betöltése…")} />}
    {!view && error && <p role="alert">{error}</p>}
  </>;
}
