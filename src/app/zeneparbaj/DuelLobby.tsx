"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useShelfOptions } from "@/components/shelfOptions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Swords, UserPlus } from "lucide-react";
import type { DuelSummary } from "@/lib/duelTypes";
import type { FriendsView } from "@/lib/friendTypes";
import { messageOf, playerApi, playerHome, RequestError } from "@/lib/playerClient";
import type { ShelfDeck } from "@/lib/playerTypes";
import { useT } from "@/lib/i18n/client";

type Options = { version: number; available: number };
type Lobby = { friends: FriendsView["friends"]; decks: ShelfDeck[]; duels: DuelSummary[] };

export default function DuelLobby({ friend }: { friend: string }) {
  const tx = useT();
  const router = useRouter();
  const [lobby, setLobby] = useState<Lobby>();
  const [guest, setGuest] = useState(false);
  const [opponent, setOpponent] = useState(friend);
  const [deck, setDeck] = useState("");
  const [length, setLength] = useState("");
  const [options, setOptions] = useState<Options>();
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [retry, setRetry] = useState(0);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const choices = lobby?.decks.filter(d => d.friendsShared && (d.owner || (d.shelf === "friends" && d.ownerId === opponent))) ?? [];
  const shelfChoices = useShelfOptions(choices);

  useEffect(() => {
    let active = true;
    void Promise.all([playerApi<FriendsView>("friends"), playerHome(), playerApi<DuelSummary[]>("duels")])
      .then(([people, home, duels]) => {
        if (!active) return;
        setLobby({ friends: people.friends, decks: home.decks, duels });
        setOpponent(people.friends.some(person => person.id === friend) ? friend : "");
      })
      .catch(e => {
        if (!active) return;
        if (e instanceof RequestError && e.status === 401) setGuest(true);
        else setError(messageOf(e));
      });
    return () => { active = false; };
  }, [friend]);

  useEffect(() => {
    if (!deck || !opponent) return;
    let active = true;
    void playerApi<Options>("duels", { action: "options", deck, opponent }).then(data => {
      if (!active) return;
      setOptions(data);
      setLength(data.available ? String(Math.min(5, data.available)) : "");
    }).catch(e => { if (active) setError(messageOf(e)); })
      .finally(() => { if (active) setLoadingOptions(false); });
    return () => { active = false; };
  }, [deck, opponent, retry]);

  async function create() {
    if (!options) return;
    setWorking(true);
    setError("");
    try {
      const { id } = await playerApi<{ id: string }>("duels", { action: "create", deck, opponent, length: Number(length), version: options.version });
      router.push("/zeneparbaj?id=" + id);
    } catch (e) {
      setError(messageOf(e));
      setOptions(undefined);
      setLoadingOptions(true);
      setRetry(retry + 1);
      setWorking(false);
    }
  }

  return <>
    {error && <p role="alert">{error}</p>}
    {guest ? <EmptyState icon={Swords} title={tx("Hívd ki a barátaidat")} description={tx("A Zenepárbajhoz lépj be a játékprofilodba.")}
      action={<Button asChild><Link href="/profil">{tx("Belépés a játékprofilba")}</Link></Button>} />
      : !lobby && !error ? <SkeletonCard rows={4} label={tx("Párbajok betöltése…")} /> : null}
    {/* From a laptop up: the new challenge on the left, the ongoing ones beside it. */}
    {lobby && <div className="grid gap-5 fit:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] fit:items-start">
      <Card className="gap-4 p-5">
        <h2 className="text-sm font-black uppercase tracking-wide">{tx("Új kihívás")}</h2>
        {lobby.friends.length ? <form className="grid gap-4" onSubmit={e => { e.preventDefault(); void create(); }}>
          <Field label={tx("Barát")}>
            <Select value={opponent} required disabled={working} placeholder={tx("Válassz barátot")}
              options={lobby.friends.map(person => ({ value: person.id, label: person.name }))}
              onValueChange={next => {
                setOpponent(next);
                setDeck("");
                setOptions(undefined);
                setLoadingOptions(false);
                setError("");
              }} />
          </Field>
          <Field label={tx("Lejátszási lista")}>
            <Select value={deck} required disabled={!opponent || working} placeholder={tx("Válassz listát")}
              options={shelfChoices}
              onValueChange={next => {
                setDeck(next);
                setOptions(undefined);
                setLoadingOptions(!!next);
                setError("");
              }} />
          </Field>
          {opponent && !choices.length && <p className="text-sm">{tx("A párbajhoz oszd meg valamelyik listádat az elfogadott barátaiddal.")}{" "}<Link className="underline" href="/paklik">{tx("Megnyitom a listákat")}</Link></p>}
          {loadingOptions && <p role="status">{tx("A lejátszható dalok ellenőrzése…")}</p>}
          {options && (options.available ? <label className="grid gap-1 text-sm font-bold">{tx("Dalok száma")}
            <Input type="number" min={1} max={options.available} step={1} required
              disabled={working} value={length} onChange={e => setLength(e.target.value)} />
            <span className="text-muted-foreground">{tx("Legfeljebb {0} lejátszható dal", { "0": options.available })}</span>
          </label> : <p>{tx("Ebben a listában nincs lejátszható dal a párbajhoz.")}</p>)}
          <Button className="min-h-11 w-fit" disabled={working || !options?.available}>{tx("Kihívás küldése")}</Button>
        </form> : <EmptyState icon={UserPlus} title={tx("Még nincs barátod")} description={tx("A kihíváshoz előbb jelölj be egy barátot.")}
          action={<Button asChild variant="outline"><Link href="/baratok">{tx("Barátok megnyitása")}</Link></Button>} />}
      </Card>
      <Card className="gap-3 p-5">
        <h2 className="text-sm font-black uppercase tracking-wide">{tx("Párbajaim")}</h2>
        {lobby.duels.length ? <ul className="grid gap-2">
          {lobby.duels.map(({ id, challenge, result }) => <li key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-border p-3">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-black">{challenge?.name ?? tx("Korábbi párbaj")}</p>
              <p className="text-sm text-muted-foreground">{challenge && `${challenge.sent ? tx("Kimenő") : tx("Bejövő")} · ${challenge.opponent} · `}
                {result ? tx("{0} / {1} pont", { "0": result.score, "1": result.length }) : tx("{0} / {1} tipp", { "0": challenge?.played, "1": challenge?.length })}
              </p>
            </div>
            <Button asChild variant="outline"><Link href={"/zeneparbaj?id=" + id}>{result ? tx("Eredmény") : tx("Megnyitás")}</Link></Button>
          </li>)}
        </ul> : <EmptyState compact title={tx("Még nincs kihívásod")} description={tx("Az elküldött és kapott párbajok itt jelennek meg.")} />}
      </Card>
    </div>}
  </>;
}
