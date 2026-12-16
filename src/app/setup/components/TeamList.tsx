"use client";

import { IconButton } from "@/components/ui/icon-button";
import { TeamDisc } from "@/components/Disc";
import { Team } from "@/lib/store/setupSlice";
import { closestCenter, DndContext, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import EditTeamDialog from "./EditTeamDialog";
import { useState } from "react";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { useT } from "@/lib/i18n/client";

interface TeamListProps {
  teams: Team[];
  onRemoveTeam: (id: string) => void;
  reorderTeams: (newTeams: Team[]) => void;
}

export default function TeamList({ teams, onRemoveTeam, reorderTeams }: TeamListProps) {
  const tx = useT();
  const [editingId, setEditingId] = useState<string | null>(null);

  const editingTeam = teams.find((t) => t.id === editingId) || null;

  // Szenzorok beállítása (egér/touch és billentyűzet támogatás)
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Kezeli a leejtés (drop) eseményt
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = teams.findIndex((team) => team.id === active.id);
      const newIndex = teams.findIndex((team) => team.id === over.id);
      reorderTeams(arrayMove(teams, oldIndex, newIndex));
    }
  }

  if (teams.length === 0) {
    return (
      <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-border text-center">
        <Users className="size-8 text-muted-foreground/50" />
        <p className="text-sm font-semibold text-muted-foreground">{tx("Adj hozzá legalább két csapatot az induláshoz.")}</p>
      </div>
    );
  }

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={handleDragEnd}>
        <SortableContext items={teams} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {teams.map((team, index) => (
              <SortableTeamItem
                key={team.id}
                team={team}
                index={index}
                onEditTeam={() => setEditingId(team.id)}
                onRemoveTeam={onRemoveTeam}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <EditTeamDialog team={editingTeam} allTeams={teams} onClose={() => setEditingId(null)} />
    </>
  );
}

interface SortableTeamItemProps {
  team: Team;
  index: number;
  onEditTeam: () => void;
  onRemoveTeam: (id: string) => void;
}

function SortableTeamItem({ team, index, onEditTeam, onRemoveTeam }: SortableTeamItemProps) {
  const tx = useT();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: team.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
  };

  return (
    // The drag moves the outer box; the entrance animation lives on the inner one.
    <div ref={setNodeRef} style={style}>
    <div
      className={cn(
        "flex flex-wrap items-center gap-1 rounded-md border-2 border-border bg-muted/40 py-1.5 pr-1 pl-2 transition-shadow animate-pop-in-fast sm:gap-2 sm:pr-1.5 sm:pl-2.5",
        isDragging && "cursor-grabbing border-primary shadow-press-md shadow-primary-deep",
      )}
    >
      <span className="w-5 shrink-0 text-center text-xs font-black text-muted-foreground max-sm:sr-only">{index + 1}</span>

      <TeamDisc team={team} size={36} />

      <span className="ml-1 flex min-w-24 flex-1 flex-col">
        <span title={team.name} className={cn("line-clamp-2 text-sm leading-tight wrap-anywhere", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>
          {team.name}
        </span>
        {!!team.members?.length && <span className="line-clamp-2 text-xs font-semibold text-muted-foreground wrap-anywhere">{team.members.join(", ")}</span>}
      </span>

      {/* The actions wrap under the name together when the column is too narrow for both. */}
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
      <IconButton size="icon-sm" onClick={onEditTeam} label={tx("{0} tagjai", { "0": team.name })}>
        <UserPlus size={15} />
      </IconButton>
      <IconButton size="icon-sm" onClick={onEditTeam} label={tx("{0} szerkesztése", { "0": team.name })}>
        <Pencil size={15} />
      </IconButton>
      <IconButton
        size="icon-sm"
        onClick={() => onRemoveTeam(team.id)}
        label={tx("{0} eltávolítása", { "0": team.name })}
        className="hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 size={15} />
      </IconButton>
      <div
        {...attributes}
        {...listeners}
        className="flex touch-none cursor-grab items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
      >
        <GripVertical size={16} />
      </div>
      </div>
    </div>
    </div>
  );
}
