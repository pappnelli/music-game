import { shelfLabels, type ShelfDeck } from "@/lib/playerTypes";
import { useT } from "@/lib/i18n/client";
import type { SelectOptionGroup } from "@/components/ui/select";

/** The player's lists grouped by shelf, for a Select. */
export function useShelfOptions(decks: ShelfDeck[]): SelectOptionGroup[] {
  const tx = useT();
  return (Object.keys(shelfLabels) as ShelfDeck["shelf"][]).map(shelf => ({
    group: tx(shelfLabels[shelf]),
    options: decks.filter(deck => deck.shelf === shelf)
      .map(deck => ({ value: deck.id, label: shelf === "own" ? deck.name : `${deck.name} · ${deck.creator}` })),
  }));
}
