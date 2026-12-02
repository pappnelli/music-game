"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Disc from "@/components/Disc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Library, Users } from "lucide-react";
import { playerApi, playerHome, messageOf } from "@/lib/playerClient";
import { shelfLabels, type DeckView, type PlayerHome, type ShelfDeck } from "@/lib/playerTypes";
import DeckDraft from "./DeckDraft";
import { useT } from "@/lib/i18n/client";

export default function DeckLibrary({ importEnabled, profiles, friends }: { importEnabled: boolean; profiles: boolean; friends: boolean }) {
  const tx = useT();
  const [home, setHome] = useState<PlayerHome>();
  const [view, setView] = useState<DeckView>();
  const [detail, setDetail] = useState(false);
  const [editing, setEditing] = useState(false);
  const [invite, setInvite] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const id = new URLSearchParams(location.search).get("id");
    const token = new URLSearchParams(location.hash.slice(1)).get("meghivo");
    if (id) setDetail(true);
    async function load() {
      if (id && profiles) {
        const deck = await playerApi<DeckView>("decks", { action: token ? "join" : "view", id, token });
        if (active) {
          setView(deck);
          if (token) history.replaceState(null, "", location.pathname + location.search);
        }
      }
      const data = profiles ? await playerHome() : { profile: null, presets: [], decks: [] };
      if (active) setHome(data);
    }
    void load().catch(e => { if (active) setMessage(messageOf(e)); });
    return () => { active = false; };
  }, [profiles]);
  async function action(action: string, extra?: object) {
    if (!view) return;
    setBusy(true);
    try {
      const result = await playerApi<{ token?: string; id?: string }>("decks", { action, id: view.id, ...extra });
      if (action === "copy") { location.assign("/paklik?id=" + result.id); return; }
      if (action === "share" || action === "revoke") setInvite(result.token ? location.origin + "/paklik?id=" + view.id + "#meghivo=" + result.token : "");
      setView(await playerApi("decks", { action: "view", id: view.id }));
      setMessage(action === "revoke" ? tx("A meghívólinket visszavontad.") : tx("Mentve."));
    } catch (e) { setMessage(messageOf(e)); }
    finally { setBusy(false); }
  }
  return <>
    {message && <p role="status">{message}</p>}
    {!message && (detail ? profiles && !view : !home) && <SkeletonCard label={detail ? tx("Lista betöltése…") : tx("Listák betöltése…")} />}
    {view && <>
      <Card className="gap-3 p-5">
        <div className="flex items-center gap-3"><Disc size={48} colorA={`var(--${view.label})`} />
          <div><h2 className="text-xl font-black">{view.name}</h2><p>{tx("{0} · {1}. verzió", { "0": view.creator, "1": view.version })}</p></div></div>
        {view.description && <p>{view.description}</p>}
        <p>{tx("{0} játszható dal", { "0": view.songs.length })}{" "}{view.songs.length > 0 && `· ${Math.min(...view.songs.map(s => s.year))}–${Math.max(...view.songs.map(s => s.year))}`}</p>
        <div className="flex flex-wrap gap-2"><Button asChild><a href={"/setup?pakli=" + view.id}>{tx("Játékest beállítása")}</a></Button>
          <Button variant="outline" asChild><a href={"/solo?pakli=" + view.id}>{tx("Szóló beállítása")}</a></Button></div>
        <details><summary className="cursor-pointer font-bold">{tx("Dallista megnyitása")}</summary>
          <ol>{view.songs.map(s => <li key={s.id}>{s.artist} – {s.title} ({s.year})</li>)}</ol></details>
        {view.owner ? <>
          <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? tx("Szerkesztés bezárása") : tx("Lista szerkesztése")}</Button>
          <p>{view.shared ? tx("Meghívólinkkel elérhető.") : view.friendsShared ? tx("Az elfogadott barátaid elérik.") : tx("Privát · csak te éred el.")}</p>
          {friends && <label className="flex items-center gap-2">
            <input type="checkbox" checked={view.friendsShared} disabled={busy} onChange={e => void action("shareFriends", { allowed: e.target.checked })} />
            {tx("Megosztás az elfogadott barátaimmal")}
          </label>}
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} variant="outline" onClick={() => action("share")}>{view.shared ? tx("Meghívólink cseréje") : tx("Meghívólink létrehozása")}</Button>
            {view.shared && <Button disabled={busy} variant="outline" onClick={() => action("revoke")}>{tx("Meghívó visszavonása")}</Button>}
          </div>
          {invite && <label>{tx("Meghívólink")}<Input readOnly value={invite} onFocus={e => e.target.select()} /></label>}
          <label><input type="checkbox" checked={view.copyable} disabled={busy} onChange={e => action("allowCopy", { allowed: e.target.checked })} />{" "}{tx("Saját másolat engedélyezése")}</label>
        </> : view.copyable && (home?.profile ? <Button disabled={busy} onClick={() => action("copy")}>{tx("Saját másolat készítése")}</Button>
          : <Link className="underline" href="/profil">{tx("Belépés saját másolat készítéséhez")}</Link>)}
      </Card>
      {editing && view.owner && <DeckDraft saved={view} signedIn importEnabled={importEnabled} />}
    </>}
    {!detail && home && <>
      {home.profile && !home.decks.some(deck => deck.shelf === "own") && <EmptyState icon={Library} title={tx("Még nincs saját listád")}
        description={tx("Válogass dalokat az alábbi szerkesztőben, majd mentsd el a listáid közé.")} />}
      {(Object.keys(shelfLabels) as ShelfDeck["shelf"][]).map(shelf => {
        const choices = home.decks.filter(deck => deck.shelf === shelf);
        if (!choices.length && !(shelf === "friends" && friends && home.profile)) return null;
        return <Card key={shelf} className="gap-3 p-5">
          <h2 className="text-sm font-black uppercase tracking-wide">{tx(shelfLabels[shelf])}</h2>
          {choices.length ? <ul className="grid gap-2">
            {choices.map(deck => <li key={deck.id}>
              <a className="font-bold underline" href={"/paklik?id=" + deck.id}>{deck.name}</a>
              {shelf !== "own" && <span className="text-sm text-muted-foreground"> · {deck.creator}</span>}
            </li>)}
          </ul> : <EmptyState compact icon={Users} title={tx("Még nincs megosztott lista")} description={tx("Itt jelennek meg a barátaid veled megosztott listái.")} />}
        </Card>;
      })}
      <DeckDraft signedIn={!!home.profile} profiles={profiles} importEnabled={importEnabled} />
    </>}
  </>;
}
