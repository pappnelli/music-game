import { msg, type Translate } from "@/lib/i18n/core";
type Dated = { year: number };

export function isCorrectPosition(slot: number, cards: readonly Dated[], song: Dated | null) {
  if (!song || !Number.isInteger(slot) || slot < 0 || slot > cards.length) return false;
  const sorted = [...cards].sort((a, b) => a.year - b.year);
  return (sorted[slot - 1]?.year ?? -Infinity) <= song.year && song.year <= (sorted[slot]?.year ?? Infinity);
}

export function describePosition(slot: number, cards: readonly Dated[], say: Translate = msg) {
  const left = cards[slot - 1]?.year;
  const right = cards[slot]?.year;
  if (left === undefined && right === undefined) return say(msg("Üres idővonal"));
  if (left === undefined) return say(msg("{0} előtt"), { "0": right });
  if (right === undefined) return say(msg("{0} után"), { "0": left });
  return say(msg("{0} és {1} között"), { "0": left, "1": right });
}
