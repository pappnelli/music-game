"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Disc from "@/components/Disc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckboxField } from "@/components/ui/checkbox";
import { Collapsible } from "@/components/ui/collapsible";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Library, Plus, Users } from "lucide-react";
import SplitView, { scrollColumn, stagger } from "@/components/layout/split-view";
import VirtualList from "@/components/VirtualList";
import { cn } from "@/lib/utils";
import { playerApi, playerHome, messageOf } from "@/lib/playerClient";
import { shelfLabels, type DeckView, type PlayerHome, type ShelfDeck } from "@/lib/playerTypes";
import DeckDraft from "./DeckDraft";
import DeckMembers from "./DeckMembers";
import { useT } from "@/lib/i18n/client";

/** Brings the editor that just opened into view. */
const reveal = (node: HTMLElement | null) => node?.scrollIntoView({ block: "start" });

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
  const shelfColors: Record<ShelfDeck["shelf"], string> = { own: "var(--primary)", shared: "var(--secondary)", friends: "var(--secondary)", saved: "var(--accent)" };
  const shelves = home && (Object.keys(shelfLabels) as ShelfDeck["shelf"][]).map(shelf => {
    const choices = home.decks.filter(deck => deck.shelf === shelf);
    if (!choices.length && !(shelf === "friends" && friends && home.profile)) return null;
    return <Card key={shelf} className="gap-3 p-4">
      <h2 className="text-sm font-black uppercase tracking-wide">{tx(shelfLabels[shelf])}</h2>
      {choices.length ? <ul className="grid gap-2 md:max-lg:grid-cols-2 3xl:grid-cols-2">
        {choices.map((deck, index) => <li key={deck.id} style={stagger(index)} className="min-w-0 animate-item-in">
          <a href={"/paklik?id=" + deck.id} aria-current={view?.id === deck.id ? "page" : undefined}
            className="flex min-h-14 items-center gap-3 rounded-md border-2 border-border bg-muted/40 px-3 py-2 outline-none transition-[translate,border-color,background-color] hover:-translate-y-0.5 hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:border-primary aria-[current=page]:bg-primary/10">
            <Disc size={32} colorA={view?.id === deck.id ? `var(--${view.label})` : shelfColors[shelf]} />
            <span className="min-w-0">
              <span className="block truncate font-black">{deck.name}</span>
              {shelf !== "own" && <span className="block truncate t-caption">{deck.creator}</span>}
            </span>
          </a>
        </li>)}
      </ul> : <EmptyState compact icon={Users} title={tx("Még nincs megosztott lista")} description={tx("Itt jelennek meg a barátaid veled megosztott listái.")} />}
    </Card>;
  });

  const years = view?.songs.map(song => song.year) ?? [];
  const content = <>
    {message && <p role="status" className="font-bold">{message}</p>}
    {!message && (detail ? profiles && !view : !home) && <SkeletonCard label={detail ? tx("Lista betöltése…") : tx("Listák betöltése…")} />}
    {view && <>
      <Card className="gap-3 p-5">
        <div className="flex items-center gap-3"><Disc size={56} colorA={`var(--${view.label})`} spin spinDuration="12s" />
          <div className="min-w-0"><h2 className="text-2xl font-black wrap-anywhere">{view.name}</h2><p className="t-caption">{tx("{0} · {1}. verzió", { "0": view.creator, "1": view.version })}</p></div></div>
        {view.description && <p className="max-w-[65ch]">{view.description}</p>}
        <p className="font-bold">{tx("{0} játszható dal", { "0": view.songs.length })}{" "}{years.length > 0 && `· ${Math.min(...years)}–${Math.max(...years)}`}</p>
        <div className="flex flex-wrap gap-2"><Button asChild><a href={"/setup?pakli=" + view.id}>{tx("Játékest beállítása")}</a></Button>
          <Button variant="outline" asChild><a href={"/solo?pakli=" + view.id}>{tx("Szóló beállítása")}</a></Button></div>
        <Collapsible title={tx("Dallista megnyitása")}>
          <VirtualList count={view.songs.length} label={tx("Dallista megnyitása")} rowClassName="flex h-10 items-center gap-3 border-b border-border">
            {index => { const song = view.songs[index]; return <>
              <span className="w-12 shrink-0 font-black tabular-nums">{song.year}</span>
              <span className="min-w-0 truncate">{song.artist} – {song.title}</span>
            </>; }}
          </VirtualList>
        </Collapsible>
      </Card>
      {(view.owner || view.editable || view.canCopy) && <Card className="gap-3 p-5">
        {view.owner ? <>
          <p className="font-bold">{view.shared ? tx("Meghívólinkkel elérhető.") : view.friendsShared ? tx("Az elfogadott barátaid elérik.") : tx("Privát · csak te éred el.")}</p>
          <div className={cn("grid gap-x-6", friends && "xl:grid-cols-2")}>
            {friends && <CheckboxField checked={view.friendsShared} disabled={busy}
              onCheckedChange={checked => void action("shareFriends", { allowed: checked === true })}>
              {tx("Megosztás az elfogadott barátaimmal")}
            </CheckboxField>}
            <CheckboxField checked={view.copyable} disabled={busy}
              onCheckedChange={checked => void action("allowCopy", { allowed: checked === true })}>
              {tx("Saját másolat engedélyezése")}
            </CheckboxField>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditing(!editing)}>{editing ? tx("Szerkesztés bezárása") : tx("Lista szerkesztése")}</Button>
            <Button disabled={busy} variant="outline" onClick={() => action("share")}>{view.shared ? tx("Meghívólink cseréje") : tx("Meghívólink létrehozása")}</Button>
            {view.shared && <Button disabled={busy} variant="outline" onClick={() => action("revoke")}>{tx("Meghívó visszavonása")}</Button>}
          </div>
          {invite && <label className="grid gap-1 text-sm font-bold">{tx("Meghívólink")}<Input readOnly value={invite} onFocus={e => e.target.select()} /></label>}
          <DeckMembers deck={view.id} />
        </> : <>
          {view.editable && <p className="font-bold">{tx("Ezt a listát társszerkesztőként éred el.")}</p>}
          <div className="flex flex-wrap gap-2">
            {view.editable && <Button variant="secondary" onClick={() => setEditing(!editing)}>{editing ? tx("Szerkesztés bezárása") : tx("Lista szerkesztése")}</Button>}
            {view.canCopy && (home?.profile ? <Button variant={view.editable ? "outline" : "default"} disabled={busy} onClick={() => action("copy")}>{tx("Saját másolat készítése")}</Button>
              : <Link className="underline" href="/profil">{tx("Belépés saját másolat készítéséhez")}</Link>)}
          </div>
        </>}
      </Card>}
      {editing && view.editable && <div ref={reveal} className="scroll-mt-20"><DeckDraft saved={view} signedIn importEnabled={importEnabled} /></div>}
    </>}
    {!detail && home && <>
      {home.profile && !home.decks.some(deck => deck.shelf === "own") && <EmptyState icon={Library} title={tx("Még nincs saját listád")}
        description={tx("Válogass dalokat a szerkesztőben, majd mentsd el a listáid közé.")} />}
      <DeckDraft signedIn={!!home.profile} profiles={profiles} importEnabled={importEnabled} />
    </>}
  </>;

  // Without a profile there are no shelves, so the editor gets the whole page.
  if (home && !home.profile && !home.decks.length && !detail)
    return <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap) fit:flex-1")}>{content}</div>;

  return <SplitView detailOpen={detail} detail={content} master={<>
    {detail && <Button asChild variant="outline"><a href="/paklik"><Plus aria-hidden />{tx("Új lista")}</a></Button>}
    {shelves}
  </>} />;
}
