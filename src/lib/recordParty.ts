import { teamResults } from "./gameResults";
import { newId } from "./newId";
import { recordResult } from "./resultRecorder";
import type { GameState } from "./store/gameSlice";
import { builtInDeck } from "./warmupDeck";

/** Adds a finished shared-screen game to the signed-in host's history. */
export function recordParty(game: GameState) {
  void recordResult({
    kind: "party", id: game.launch?.id ?? game.resultId ?? newId(),
    deck: game.launch?.deck ?? builtInDeck(game.deckIds),
    teams: teamResults(game),
  });
}
