"use client";

import { Button } from "@/components/ui/button";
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
      />

      <Button type="button" size="icon" onClick={handleAdd} disabled={!teamName.trim()} aria-label={tx("Csapat hozzáadása")}>
        <Plus size={18} />
      </Button>
    </div>
  );
}
