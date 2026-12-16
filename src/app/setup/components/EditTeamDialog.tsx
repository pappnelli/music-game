"use client";

import LookPicker from "@/components/LookPicker";
import { iconId, type PlayerIconId } from "@/lib/playerIcons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch } from "@/lib/store/hooks";
import { reorderTeams, Team } from "@/lib/store/setupSlice";
import { Pencil, Plus, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

interface EditTeamDialogProps {
  team: Team | null;
  allTeams: Team[];
  onClose: () => void;
}

export default function EditTeamDialog({ team, allTeams, onClose }: EditTeamDialogProps) {
  const tx = useT();
  const dispatch = useAppDispatch();

  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [icon, setIcon] = useState<PlayerIconId | undefined>();
  const [members, setMembers] = useState<string[]>([]);
  const [member, setMember] = useState("");

  const [prevTeamId, setPrevTeamId] = useState<string | null>(null);

  if (team && team.id !== prevTeamId) {
    setPrevTeamId(team.id);
    setName(team.name);
    setColor(team.color);
    setIcon(iconId((team as { icon?: string }).icon));
    setMembers(team.members ?? []);
    setMember("");
  }

  if (!team) return null;

  const withMember = () => {
    const added = member.trim();
    const known = members.some((other) => other.toLocaleLowerCase("hu") === added.toLocaleLowerCase("hu"));
    return added && !known && members.length < 30 ? [...members, added] : members;
  };

  const addMember = () => {
    setMembers(withMember());
    setMember("");
  };

  const close = () => {
    // The same team can be opened again: it has to start from what is saved.
    setPrevTeamId(null);
    onClose();
  };

  const handleSave = () => {
    if (!name.trim()) return;
    // A name still standing in the field counts too.
    const all = withMember();
    // The whole list is replaced: `editTeam` copies only the fields the slice knows, and the icon is not one.
    const edited = { ...team, name: name.trim(), color, icon, members: all.length ? all : undefined };
    dispatch(reorderTeams(allTeams.map((t) => (t.id === team.id ? edited : t))));
    close();
  };

  return (
    <Dialog open={!!team} onOpenChange={close}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-secondary bg-secondary/10 shadow-press-sm shadow-secondary-deep">
              <Pencil className="size-4 text-secondary" />
            </span>
            {tx("Csapat szerkesztése")}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="team-name">{tx("Csapatnév")}</Label>
            <Input
              id="team-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSave();
                }
              }}
              placeholder={tx("Add meg a csapat nevét…")}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="team-member">{tx("Csapattagok (nem kötelező)")}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="team-member"
                value={member}
                maxLength={60}
                onChange={(e) => setMember(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addMember();
                  }
                }}
                placeholder={tx("Tag neve…")}
                className="min-w-0 flex-1"
              />
              <IconButton variant="default" onClick={addMember} disabled={!member.trim()} label={tx("Tag hozzáadása")}>
                <Plus size={18} />
              </IconButton>
            </div>
            {members.length > 0 && (
              <ul className="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
                {members.map((one) => (
                  <li key={one} className="flex items-center gap-2 rounded-md border-2 border-border bg-muted/40 py-0.5 pr-1 pl-3">
                    <span className="min-w-0 flex-1 text-sm font-bold wrap-anywhere">{one}</span>
                    <IconButton size="icon-sm" onClick={() => setMembers(members.filter((other) => other !== one))} label={tx("{0} eltávolítása", { "0": one })}>
                      <X size={15} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
            <p className="t-caption">{tx("A tagok körönként váltják egymást, és a statisztikában külön is megjelennek.")}</p>
          </div>

          <LookPicker value={{ color, icon }} others={allTeams.filter((t) => t.id !== team.id)}
            onChange={(look) => { setColor(look.color); setIcon(look.icon); }} />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            {tx("Mégse")}
          </Button>

          <Button type="button" onClick={handleSave} disabled={!name.trim()}>
            {tx("Módosítások mentése")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
