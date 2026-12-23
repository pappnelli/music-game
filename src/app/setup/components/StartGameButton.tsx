"use client";

import { Button } from "@/components/ui/button";
import { PlayCircle } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface StartGameButtonProps {
  disabled?: boolean;
  onClick: () => void;
}

export default function StartGameButton({ disabled = false, onClick }: StartGameButtonProps) {
  const tx = useT();
  return (
    <Button type="button" size="lg" disabled={disabled} onClick={onClick} className="min-w-44 max-sm:flex-1">
      <PlayCircle className="size-5" />
      {tx("Kezdődjön a buli!")}
    </Button>
  );
}
