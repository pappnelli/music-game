"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { UserPlus, UserX } from "lucide-react";
import { messageOf, playerApi } from "@/lib/playerClient";
import type { DeckRole } from "@/lib/deckRights";
import { useT } from "@/lib/i18n/client";
import { undoable } from "@/lib/undoable";

type Member = { player: string; role: DeckRole; name: string; handle: string };

/** The people a list is shared with by name. Only its owner sees this. */
export default function DeckMembers({ deck }: { deck: string }) {
  const tx = useT();
  const [members, setMembers] = useState<Member[]>();
  const [handle, setHandle] = useState("");
  const [role, setRole] = useState<DeckRole>("view");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  /** Removed people whose request is still waiting out the undo time. */
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    playerApi<{ members: Member[] }>("decks", { action: "members", id: deck })
      .then(result => { if (active) setMembers(result.members); })
      .catch(e => { if (active) setMessage(messageOf(e)); });
    return () => { active = false; };
  }, [deck]);

  async function change(body: object, done?: () => void) {
    setBusy(true);
    setMessage("");
    try {
      await playerApi("decks", { id: deck, ...body });
      done?.();
      setMembers((await playerApi<{ members: Member[] }>("decks", { action: "members", id: deck })).members);
    } catch (e) { setMessage(messageOf(e)); }
    finally { setBusy(false); }
  }
  function remove(member: Member) {
    const show = () => setHidden(ids => ids.filter(id => id !== member.player));
    setHidden(ids => [...ids, member.player]);
    undoable({
      text: tx("{0} hozzáférése visszavonva.", { "0": member.name }),
      label: tx("Visszavonás"),
      undo: show,
      commit: () => void playerApi("decks", { id: deck, action: "removeMember", player: member.player }, undefined, true)
        .then(() => setMembers(current => current?.filter(item => item.player !== member.player)))
        .catch(e => setMessage(messageOf(e)))
        .finally(show),
    });
  }
  const shown = members?.filter(member => !hidden.includes(member.player));
  const roles = [
    { value: "view", label: tx("Megnézheti") },
    { value: "edit", label: tx("Szerkesztheti") },
  ];

  return <div className="grid gap-3 border-t-2 border-border pt-3">
    <h3 className="text-sm font-black uppercase tracking-wide">{tx("Megosztás személyekkel")}</h3>
    <p className="t-caption">{tx("Aki megnézheti, játszhat vele és saját másolatot menthet róla. Aki szerkesztheti, a dalokat is módosíthatja. A jogot bármikor átállíthatod vagy visszavonhatod.")}</p>
    {!!shown?.length && <ul className="grid gap-2">
      {shown.map(member => <li key={member.player} className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 basis-40">
          <span className="block truncate font-bold">{member.name}</span>
          <span className="block truncate t-caption">@{member.handle}</span>
        </span>
        <div className="w-44 max-w-full">
          <Select aria-label={tx("{0} jogosultsága", { "0": member.name })} value={member.role} disabled={busy} options={roles}
            onValueChange={next => void change({ action: "setMember", handle: member.handle, role: next })} />
        </div>
        <IconButton label={tx("{0} hozzáférésének visszavonása", { "0": member.name })} disabled={busy}
          onClick={() => remove(member)}><UserX aria-hidden /></IconButton>
      </li>)}
    </ul>}
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
      event.preventDefault();
      if (handle.trim()) void change({ action: "setMember", handle, role }, () => setHandle(""));
    }}>
      <div className="min-w-0 flex-1 basis-48"><Field label={tx("Játékos azonosítója")}>
        <Input value={handle} placeholder="@azonosito" maxLength={64} onChange={event => setHandle(event.target.value)} />
      </Field></div>
      <div className="w-44 max-w-full"><Field label={tx("Jogosultság")}>
        <Select value={role} options={roles} onValueChange={next => setRole(next as DeckRole)} />
      </Field></div>
      <Button type="submit" variant="outline" disabled={busy || !handle.trim()}><UserPlus aria-hidden />{tx("Hozzáadás")}</Button>
    </form>
    {message && <p role="alert" className="text-sm font-bold text-destructive">{message}</p>}
  </div>;
}
