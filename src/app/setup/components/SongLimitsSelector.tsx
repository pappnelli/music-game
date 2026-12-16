"use client";

import { Label } from "@/components/ui/label";
import { Stepper } from "@/components/ui/stepper";
import { Disc3, Mic2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface SongLimitsSelectorProps {
  perArtist: number | null;
  perAlbum: number | null;
  onArtistChange: (value: number | null) => void;
  onAlbumChange: (value: number | null) => void;
}

export default function SongLimitsSelector({ perArtist, perAlbum, onArtistChange, onAlbumChange }: SongLimitsSelectorProps) {
  const tx = useT();
  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Mic2 className="size-4 text-primary" />
        {tx("Legfeljebb ennyi dal egy előadótól")}
      </Label>
      <Stepper value={perArtist} min={1} nullable onChange={onArtistChange} label={tx("Legfeljebb ennyi dal egy előadótól")} placeholder={tx("Nincs korlát")}
        decreaseLabel={tx("Előadónkénti dalszám csökkentése")} increaseLabel={tx("Előadónkénti dalszám növelése")} />

      <Label className="gap-1.5">
        <Disc3 className="size-4 text-primary" />
        {tx("Legfeljebb ennyi dal egy albumról")}
      </Label>
      <Stepper value={perAlbum} min={1} nullable onChange={onAlbumChange} label={tx("Legfeljebb ennyi dal egy albumról")} placeholder={tx("Nincs korlát")}
        decreaseLabel={tx("Albumonkénti dalszám csökkentése")} increaseLabel={tx("Albumonkénti dalszám növelése")} />

      <p className="text-xs font-semibold text-muted-foreground">{tx("Az albumkorlát csak azokra a dalokra vonatkozik, amelyeknek ismerjük az albumát.")}</p>
    </div>
  );
}
