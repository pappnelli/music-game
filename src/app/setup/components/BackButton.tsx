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
    <Button type="button" variant="outline" size="lg" onClick={onClick}>
      <ArrowLeft className="size-4" />
      {tx("Vissza")}
    </Button>
  );
}
