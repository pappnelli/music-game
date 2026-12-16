"use client";

import { useState } from "react";
import ShareResultButton from "@/components/ShareResultButton";
import { Button } from "@/components/ui/button";
import { rematchPool, sameDeck } from "@/lib/gameResults";
import { messageOf, playerApi, privateKey, saveProgress } from "@/lib/playerClient";
import { loadSongs } from "@/lib/songLoader";
import { loadSavedGame, shuffleSongs, startGame, type GameState } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { placesOf, ranked } from "@/lib/standings";
import { useT } from "@/lib/i18n/client";

export default function PartyResultActions() {
  const tx = useT();
  const { game, setup } = useAppSelector(state => state);
  const dispatch = useAppDispatch();
  const navigate = useAppNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previousDeck = [...game.usedSongs, ...game.songs];
  const ids = game.deckIds ?? [...new Set(previousDeck.map(song => song.id))];
  if (game.status !== "finished" || !ids.length) return null;
  const scores = ranked(game.teams, placesOf(game))
    .map(team => ({ name: team.name, score: tx("{0} szerzett kártya", { "0": Math.max(0, team.cards.length - 1) }) }));

  async function rematch() {
    setBusy(true);
    setError("");
    try {
      if (game.launch) {
        await saveProgress(game);
        const next = await playerApi<GameState>("decks", { action: "rematch", id: game.launch.id });
        localStorage.setItem(privateKey("party"), next.launch!.id);
        dispatch(loadSavedGame(next));
      } else {
        const catalog = previousDeck.some(song => !song.audioSrc) ? rematchPool(game, await loadSongs()) : game.catalog;
        const songs = sameDeck(ids, catalog.length ? catalog : previousDeck);
        dispatch(startGame({ ...game, songs: shuffleSongs(songs), catalog,
          startingTokens: game.startingTokens ?? setup.startingTokens }));
      }
      navigate("/game", tx("A visszavágó indul…"));
    } catch (err) { setError(messageOf(err)); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={rematch} disabled={busy}>{tx("Visszavágó ugyanazzal a listával")}</Button>
        <ShareResultButton scores={scores} />
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
