"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface BackButtonProps {
  onClick: () => void;
}

export default function BackButton({ onClick }: BackButtonProps) {
  const tx = useT();
  return (
    <Button type="button" variant="outline" size="lg" onClick={onClick} aria-label={tx("Vissza")} className="max-sm:px-4">
      <ArrowLeft className="size-4" />
      <span className="max-sm:sr-only">{tx("Vissza")}</span>
    </Button>
  );
}
