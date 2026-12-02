import { shelfLabels, type ShelfDeck } from "@/lib/playerTypes";
import { useT } from "@/lib/i18n/client";

export default function DeckShelfOptions({ decks }: { decks: ShelfDeck[] }) {
  const tx = useT();
  return (Object.keys(shelfLabels) as ShelfDeck["shelf"][]).map(shelf => {
    const choices = decks.filter(deck => deck.shelf === shelf);
    return choices.length ? <optgroup key={shelf} label={tx(shelfLabels[shelf])}>
      {choices.map(deck => <option key={deck.id} value={deck.id}>{deck.name}{shelf !== "own" && ` · ${deck.creator}`}</option>)}
    </optgroup> : null;
  });
}
