"use client";

import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

interface NewTeamInputProps {
  onAddTeam: (name: string) => void;
}

export default function NewTeamInput({ onAddTeam }: NewTeamInputProps) {
  const tx = useT();
  const [teamName, setTeamName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function handleAdd() {
    const trimmed = teamName.trim();
    if (!trimmed) return;

    onAddTeam(trimmed);
    setTeamName("");

    // fókusz vissza az inputra
    inputRef.current?.focus();
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        ref={inputRef}
        placeholder={tx("Új csapat neve…")}
        value={teamName}
        onChange={(e) => setTeamName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleAdd();
          }
        }}
        aria-label={tx("Új csapat neve")}
        className="min-w-0 flex-1"
      />

      <IconButton variant="default" onClick={handleAdd} disabled={!teamName.trim()} label={tx("Csapat hozzáadása")}>
        <Plus size={18} />
      </IconButton>
    </div>
  );
}
