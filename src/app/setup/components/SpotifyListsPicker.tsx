"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ListMusic } from "lucide-react";
import { messageOf, playerApi } from "@/lib/playerClient";
import type { SpotifyList } from "@/lib/store/setupSlice";
import { useT } from "@/lib/i18n/client";

type Playlist = SpotifyList & { count: number | null };

/** Picks any number of the player's own Spotify playlists; the party draws from all of them together. */
export default function SpotifyListsPicker({ value, onChange }: { value: SpotifyList[]; onChange: (value: SpotifyList[]) => void }) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<Playlist[]>();
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<SpotifyList[]>(value);

  useEffect(() => {
    if (!open || lists) return;
    let active = true;
    playerApi<{ playlists: Playlist[] }>("decks/spotify", { action: "playlists" })
      .then(result => { if (active) setLists(result.playlists); })
      .catch(e => { if (active) setError(messageOf(e)); });
    return () => { active = false; };
  }, [open, lists]);

  const search = query.trim().toLowerCase();
  const shown = lists?.filter(list => !search || list.name.toLowerCase().includes(search));

  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" onClick={() => { setPicked(value); setError(""); setOpen(true); }}>
        <ListMusic aria-hidden />{tx("Spotify-lejátszólisták választása")}
      </Button>
      <p className="text-xs font-semibold text-muted-foreground wrap-anywhere">
        {value.length ? value.map(list => list.name).join(", ") : tx("Még nem választottál lejátszólistát.")}
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tx("Spotify-lejátszólistáid")}</DialogTitle></DialogHeader>
          <p className="t-caption">{tx("Több listát is választhatsz, a dalok mindegyikből jönnek. A Spotify-mappákat a Spotify nem adja át, ezért a listák mappák nélkül látszanak. Ami nincs a daltárban, az az album kiadási évével játszik.")}</p>
          {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
          {!lists && !error && <p role="status" className="text-sm">{tx("Listák betöltése…")}</p>}
          {shown && <>
            <Input value={query} aria-label={tx("Keresés a listáid között")} placeholder={tx("Keresés a listáid között")} onChange={event => setQuery(event.target.value)} />
            <div className="grid max-h-[40dvh] gap-1 overflow-y-auto">
              {shown.map(list => <CheckboxField key={list.id} checked={picked.some(item => item.id === list.id)}
                disabled={picked.length >= 20 && !picked.some(item => item.id === list.id)}
                onCheckedChange={checked => setPicked(checked === true ? [...picked, { id: list.id, name: list.name }] : picked.filter(item => item.id !== list.id))}>
                {list.name}{list.count !== null && ` · ${tx("{0} dal", { "0": list.count })}`}
              </CheckboxField>)}
            </div>
            {!shown.length && <p className="text-sm">{tx("Nincs ilyen lejátszólista.")}</p>}
          </>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{tx("Mégse")}</Button>
            <Button disabled={!lists} onClick={() => { onChange(picked); setOpen(false); }}>{tx("{0} lista használata", { "0": picked.length })}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
