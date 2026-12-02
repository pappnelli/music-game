"use client";

import { useState } from "react";
import ShareResultButton from "@/components/ShareResultButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describeScore, sameDeck } from "@/lib/gameResults";
import { messageOf, playerApi, privateKey, saveProgress } from "@/lib/playerClient";
import { loadSongs } from "@/lib/songLoader";
import { loadSavedGame, shuffleSongs, startGame, type GameState } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { useAppNavigate } from "@/lib/useAppNavigate";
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
  const scores = [...game.teams].sort((a, b) => b.cards.length - a.cards.length).map(team => ({
    name: team.name,
    cardsWon: Math.max(0, team.cards.length - 1),
    score: game.completedRounds === undefined
      ? describeScore(Math.max(0, team.cards.length - 1), undefined, tx)
      : describeScore(game.hitsByTeam?.[team.id] ?? 0, game.roundsByTeam?.[team.id] ?? 0, tx),
  }));

  async function rematch() {
    setBusy(true);
    setError("");
    try {
      if (game.launch) {
        await saveProgress(game);
        const next = await playerApi<GameState>("decks", { action: "rematch", id: game.launch.id });
        sessionStorage.setItem(privateKey("party"), next.launch!.id);
        dispatch(loadSavedGame(next));
      } else {
        const catalog = previousDeck.some(song => !song.audioSrc) ? await loadSongs() : game.catalog;
        const songs = sameDeck(ids, catalog.length ? catalog : previousDeck);
        dispatch(startGame({ ...game, songs: shuffleSongs(songs), catalog,
          startingTokens: game.startingTokens ?? setup.startingTokens }));
      }
      navigate("/game", tx("A visszavágó indul…"));
    } catch (err) { setError(messageOf(err)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="gap-3 p-4">
      <ul className="grid gap-1 text-sm">
        {scores.map(({ name, score }, index) => <li key={index}><strong>{name}</strong> · {score}</li>)}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button onClick={rematch} disabled={busy}>{tx("Visszavágó ugyanazzal a listával")}</Button>
        <ShareResultButton scores={scores.map(({ name, cardsWon }) => ({ name, score: tx("{0} szerzett kártya", { "0": cardsWon }) }))} />
      </div>
      {error && <p role="alert">{error}</p>}
    </Card>
  );
}
