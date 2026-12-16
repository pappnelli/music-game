"use client";

import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch } from "@/lib/store/hooks";
import { editTeam, Team } from "@/lib/store/setupSlice";
import { TEAM_COLORS } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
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
  const [members, setMembers] = useState<string[]>([]);
  const [member, setMember] = useState("");

  const [prevTeamId, setPrevTeamId] = useState<string | null>(null);

  if (team && team.id !== prevTeamId) {
    setPrevTeamId(team.id);
    setName(team.name);
    setColor(team.color);
    setMembers(team.members ?? []);
    setMember("");
  }

  if (!team) return null;

  const usedColorsByOthers = allTeams.filter((t) => t.id !== team.id).map((t) => t.color);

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
    dispatch(editTeam({ ...team, name: name.trim(), color, members: all.length ? all : undefined }));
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

          <div className="flex flex-col gap-1.5">
            <Label>{tx("Csapatszín")}</Label>

            <div className="flex flex-wrap gap-2">
              {TEAM_COLORS.map((c) => {
                const isUsedByOther = usedColorsByOthers.includes(c);
                const isSelected = color === c;

                if (isUsedByOther) return null;

                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={tx("Csapatszín kiválasztása")}
                    aria-pressed={isSelected}
                    className={cn(
                      "rounded-full transition-all",
                      isSelected ? "scale-100 opacity-100 ring-2 ring-ring ring-offset-2 ring-offset-background" : "scale-90 opacity-40 hover:opacity-70"
                    )}
                  >
                    <TeamDisc team={{ ...team, name, color: c }} size={40} />
                  </button>
                );
              })}
            </div>
          </div>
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
