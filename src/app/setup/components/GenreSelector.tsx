"use client";

import { Chip, ChipGroup } from "@/components/ui/chip";
import { Label } from "@/components/ui/label";
import { genreLabel, isHungarianGenre, isOtherGenre } from "@/lib/genreLabels";
import { cn } from "@/lib/utils";
import { ChevronDown, Flag, Tags } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

interface GenreSelectorProps {
  genres: string[];
  selected: string[];
  onChange: (newList: string[]) => void;
  /** Only the chips, on one line that scrolls sideways. */
  row?: boolean;
}

export default function GenreSelector({ genres, selected, onChange, row = false }: GenreSelectorProps) {
  const tx = useT();
  const [isHunOpen, setIsHunOpen] = useState(false);

  // "B" is a stray data-quality flag in the catalog, not a real genre -- it's always shown last,
  // after the Hungarian group, rather than sorted in among the popularity-ordered main genres.
  // Looked up by value (not a hardcoded "B") so it still matches whatever casing the catalog
  // actually uses.
  const otherGenre = genres.find(isOtherGenre);
  const mainGenres = genres.filter((g) => !isHungarianGenre(g) && !isOtherGenre(g));
  const hunGenres = genres.filter(isHungarianGenre);

  const selectedHunCount = hunGenres.filter((g) => selected.includes(g)).length;
  const allHunSelected = hunGenres.length > 0 && selectedHunCount === hunGenres.length;
  const someHunSelected = selectedHunCount > 0 && !allHunSelected;

  const totalGenres = genres.length;

  function toggle(genre: string) {
    if (selected.includes(genre)) {
      onChange(selected.filter((g) => g !== genre));
    } else {
      onChange([...selected, genre]);
    }
  }

  function toggleAllHungarian() {
    if (allHunSelected) {
      onChange(selected.filter((g) => !hunGenres.includes(g)));
    } else {
      onChange([...selected.filter((g) => !hunGenres.includes(g)), ...hunGenres]);
    }
  }

  if (row) return (
    <div role="group" aria-label={tx("Műfajok")} className="flex gap-2 overflow-x-auto py-0.5 [scrollbar-width:none]!">
      {[...mainGenres, ...(otherGenre ? [otherGenre] : [])].map((genre) => (
        <Chip key={genre} className="shrink-0" selected={selected.includes(genre)} onClick={() => toggle(genre)}>{genreLabel(genre)}</Chip>
      ))}
      {hunGenres.length > 0 && (
        <Chip className="shrink-0" selected={allHunSelected || someHunSelected} aria-pressed={allHunSelected} onClick={toggleAllHungarian}>{tx("Magyar")}</Chip>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      <Label className="gap-1.5">
        <Tags className="size-4 text-primary" />
        {tx("Műfajok")}
      </Label>

      {totalGenres === 0 ? (
        <p className="text-sm text-muted-foreground">{tx("Műfajok betöltése…")}</p>
      ) : (
        <div className="flex flex-col gap-2 py-0.5">
          <ChipGroup
            label={tx("Műfajok")}
            options={mainGenres.map((genre) => ({ value: genre, label: genreLabel(genre) }))}
            selected={selected}
            onChange={onChange}
            allValues={genres}
            allLabel={tx("Mind")}
            noneLabel={tx("Egyik sem")}
          >
            {hunGenres.length > 0 && (
              <div className="flex items-center gap-1">
                <Chip selected={allHunSelected || someHunSelected} aria-pressed={allHunSelected} onClick={toggleAllHungarian}>
                  <Flag className="size-3" />
                  {tx("Magyar")}
                </Chip>

                <button
                  type="button"
                  onClick={() => setIsHunOpen((v) => !v)}
                  aria-expanded={isHunOpen}
                  aria-label={isHunOpen ? tx("Magyar műfajok elrejtése") : tx("Magyar műfajok külön megjelenítése")}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-border bg-muted/40 text-muted-foreground transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] hover:border-primary/40 hover:text-foreground active:scale-95"
                >
                  <ChevronDown className={cn("size-3.5 transition-transform duration-200", isHunOpen && "rotate-180")} />
                </button>
              </div>
            )}

            {otherGenre && (
              <Chip selected={selected.includes(otherGenre)} onClick={() => toggle(otherGenre)}>
                {genreLabel(otherGenre)}
              </Chip>
            )}
          </ChipGroup>

          {isHunOpen && hunGenres.length > 0 && (
            <div className="ml-1 flex flex-wrap gap-1.5 border-l-2 border-accent/30 py-0.5 pl-3 animate-pop-in-fast">
              {hunGenres.map((genre) => {
                const isChecked = selected.includes(genre);
                return (
                  <Chip key={genre} tone="accent" selected={isChecked} onClick={() => toggle(genre)}>
                    {genreLabel(genre)}
                  </Chip>
                );
              })}
            </div>
          )}
        </div>
      )}

      <p className="text-xs font-semibold text-muted-foreground">
        {selected.length === 0 ? tx("Válassz legalább egy műfajt a dalokhoz.") : tx("{0} / {1} műfaj kiválasztva.", { "0": selected.length, "1": totalGenres })}
      </p>
    </div>
  );
}
