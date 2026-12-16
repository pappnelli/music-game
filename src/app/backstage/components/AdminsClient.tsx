"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Crown, ShieldMinus, ShieldPlus } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import FieldError from "@/components/FieldError";
import PlayerAvatar from "@/components/PlayerAvatar";
import { scrollColumn, stagger } from "@/components/layout/split-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { SkeletonCard } from "@/components/ui/skeleton";
import type { AdminsView } from "@/lib/adminTypes";
import type { Friend } from "@/lib/friendTypes";
import { handleProblem, normalizeHandle } from "@/lib/handle";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { fieldsOf, messageOf, playerApi } from "@/lib/playerClient";
import { cn } from "@/lib/utils";
import { z } from "zod";

function PersonRow({ person, index, badge, action }: { person: Friend; index: number; badge?: ReactNode; action?: ReactNode }) {
  return (
    <li style={stagger(index)} className="flex flex-wrap items-center gap-2 rounded-md border-2 border-border p-3 animate-item-in">
      <PlayerAvatar size={26} color={person.avatar} icons={person.icons} />
      <span className="min-w-0 flex-1 basis-32 wrap-anywhere font-black">{person.name} <span className="font-bold text-muted-foreground">@{person.handle}</span></span>
      {badge}
      {action}
    </li>
  );
}

export default function AdminsClient() {
  const tx = useT();
  const [view, setView] = useState<AdminsView>();
  const [target, setTarget] = useState("");
  const [targetError, setTargetError] = useState("");
  const [removing, setRemoving] = useState<Friend | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void playerApi<AdminsView>("backstage/admins").then(data => { if (active) setView(data); })
      .catch(e => { if (active) setError(messageOf(e)); });
    return () => { active = false; };
  }, []);

  async function change(body: object, done: string) {
    setBusy(true);
    setError("");
    setNotice("");
    setTargetError("");
    try {
      const result = await playerApi<AdminsView | { left: true }>("backstage/admins", body);
      if ("left" in result) return location.replace("/profil");
      setView(result);
      setTarget("");
      setNotice(done);
    } catch (e) {
      if (fieldsOf(e).target) setTargetError(fieldsOf(e).target);
      else setError(messageOf(e));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  function add() {
    const value = target.trim();
    // "anna@posta.hu" is an address, "@anna" or "anna" is a handle.
    const email = value.indexOf("@") > 0;
    const handle = normalizeHandle(value);
    const problem = email ? (z.string().email().safeParse(value).success ? null : msg("Ez nem érvényes e-mail-cím.")) : handleProblem(handle);
    if (problem) return setTargetError(tx(problem));
    void change({ action: "add", target: email ? { email: value } : { handle } }, tx("Az új admin mentve."));
  }

  const self = !!removing && removing.id === view?.me;

  return (
    <AppShell focus fill width="hub" title={tx("Backstage · Adminok")} back="/backstage" backLabel={tx("Vissza a daltárhoz")}>
      <div className={cn(scrollColumn, "flex flex-col gap-(--page-gap) fit:flex-1")}>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
        {view ? <div className="grid items-start gap-(--page-gap) lg:grid-cols-2">
          <Card className="gap-3 p-4">
            <h2 className="text-sm font-black uppercase tracking-wide">{tx("Jelenlegi adminok")}</h2>
            <ul className="grid gap-2">
              {view.admins.map((admin, index) => <PersonRow key={admin.id} person={admin} index={index}
                badge={admin.head
                  ? <Badge><Crown aria-hidden />{tx("Főadmin")}</Badge>
                  : admin.id === view.me && <Badge variant="outline">{tx("Te")}</Badge>}
                action={!admin.head && <Button variant="destructive" size="sm" disabled={busy} onClick={() => setRemoving(admin)}>
                  <ShieldMinus aria-hidden />{admin.id === view.me ? tx("Lemondok róla") : tx("Eltávolítás")}
                </Button>} />)}
            </ul>
          </Card>
          <div className="grid gap-(--page-gap)">
            <Card className="gap-4 p-5">
              <h2 className="text-sm font-black uppercase tracking-wide">{tx("Új admin hozzáadása")}</h2>
              <form className="grid gap-3" onSubmit={e => { e.preventDefault(); add(); }}>
                <label className="grid gap-1 text-sm font-bold">{tx("@azonosító vagy e-mail-cím")}
                  <Input maxLength={254} required value={target} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    aria-invalid={!!targetError} aria-describedby="target-error" onChange={e => { setTarget(e.target.value); setTargetError(""); }} />
                  <FieldError id="target-error" message={targetError} />
                </label>
                <Button className="w-fit" disabled={busy || !target.trim()}><ShieldPlus aria-hidden />{tx("Adminná teszem")}</Button>
              </form>
              <p className="text-sm text-muted-foreground">{tx("Az adminok szerkeszthetik a daltárat, elbírálják a jelzéseket, és adminokat adhatnak hozzá vagy távolíthatnak el. A főadmint senki nem távolíthatja el.")}</p>
            </Card>
            <Card className="gap-3 p-4">
              <h2 className="text-sm font-black uppercase tracking-wide">{tx("A barátaid közül")}</h2>
              {view.friends.length ? <ul className="grid gap-2">
                {view.friends.map((friend, index) => <PersonRow key={friend.id} person={friend} index={index}
                  action={<Button variant="secondary" size="sm" disabled={busy}
                    onClick={() => void change({ action: "add", target: { id: friend.id } }, tx("{0} mostantól admin.", { "0": friend.name }))}>
                    <ShieldPlus aria-hidden />{tx("Adminná teszem")}
                  </Button>} />)}
              </ul> : <EmptyState compact title={tx("Nincs olyan barátod, aki még nem admin.")} />}
            </Card>
          </div>
        </div> : !error && <SkeletonCard label={tx("Adminok betöltése…")} />}
      </div>
      <Dialog open={!!removing} onOpenChange={next => { if (!next && !busy) setRemoving(null); }}>
        {removing && <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-destructive bg-destructive/10 shadow-press-sm shadow-destructive-deep">
                <ShieldMinus className="size-4 text-destructive" />
              </span>
              {tx("Admin eltávolítása")}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm font-semibold text-muted-foreground">
            {self ? tx("Lemondasz az admin szerepről? Utána csak egy másik admin tud visszatenni.")
              : tx("{0} elveszíti az admin jogosultságát. A profilja megmarad.", { "0": removing.name })}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setRemoving(null)}>{tx("Mégse")}</Button>
            <Button type="button" variant="destructive" disabled={busy}
              onClick={() => void change({ action: "remove", id: removing.id }, tx("{0} már nem admin.", { "0": removing.name }))}>
              {self ? tx("Lemondok róla") : tx("Eltávolítás")}
            </Button>
          </DialogFooter>
        </DialogContent>}
      </Dialog>
    </AppShell>
  );
}
