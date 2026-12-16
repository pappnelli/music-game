"use client";

import RevealFixPanel from "@/components/game-fx/RevealFixPanel";
import { toast } from "@/components/ui/use-toast";
import { correctRound, type Song } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { messageOf } from "@/lib/playerClient";
import { useT } from "@/lib/i18n/client";
import { saveSongToCatalog, useIsAdmin } from "./AdminSongDialog";

/** The revealed round's verdict and year, open for correction until the next round starts. */
export default function RoundFixes({ song }: { song: Song }) {
  const tx = useT();
  const dispatch = useAppDispatch();
  const admin = useIsAdmin();
  const { teams, roundWinnerId, reached } = useAppSelector((s) => s.game);
  const inCatalog = admin && !song.audioSrc && !song.id.startsWith("spotify:");

  async function fixYear(year: number) {
    // The game first: the table does not wait for the server, and keeps the fix if saving fails.
    dispatch(correctRound({ year }));
    if (!inCatalog) return void toast(tx("Az év javítva ebben a játékban."));
    try {
      await saveSongToCatalog(song.id, { year }, tx);
      toast(tx("Az év javítva, a daltárban is."));
    } catch (problem) {
      toast(tx("Az év ebben a játékban javítva, de a daltárba nem került be: {0}", { "0": messageOf(problem) }));
    }
  }

  return (
    <RevealFixPanel
      teams={teams.filter((team) => reached?.[team.id] === undefined)}
      winnerId={roundWinnerId}
      onWinner={(winnerId) => dispatch(correctRound({ winnerId }))}
      year={song.year}
      onYear={fixYear}
      yearNote={inCatalog ? tx("Admin vagy: az év a daltárban is átíródik.") : undefined}
      hint={tx("Félrenyomás volt? Húzd át a tokent az idővonalon, és újraszámoljuk a kört.")}
    />
  );
}
