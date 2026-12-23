"use client";

import Confetti from "@/components/game-fx/Confetti";
import WinFlash from "@/components/game-fx/WinFlash";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Disc from "@/components/Disc";
import { useAppDispatch } from "@/lib/store/hooks";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { resetGame, type Team } from "@/lib/store/gameSlice";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { Home, PartyPopper, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import Podium from "./Podium";

interface WinnerViewProps {
  winners: Team[];
  teams: Team[];
  places: Record<string, number>;
}

export default function WinnerView({ winners, teams, places }: WinnerViewProps) {
  const tx = useT();
  const navigate = useAppNavigate();
  const dispatch = useAppDispatch();

  const isTie = winners.length > 1;

  const handleBackToHome = () => {
    dispatch(resetGame());
    navigate("/");
  };

  return (
    <>
    {/* Outside the card, which is frosted and would keep the flash inside itself. */}
    <WinFlash color={winners[0]?.color} />
    <Card variant="hero" className="shrink-0 items-center gap-4 rounded-xl border-primary px-4 py-5 text-center shadow-press-lg shadow-primary-deep animate-pop-in-slow sm:px-6">
      <Confetti color={winners[0]?.color} />
      <Sparkles aria-hidden className="absolute top-6 left-6 size-4 text-accent/70 animate-twinkle" />
      <PartyPopper aria-hidden className="absolute top-8 right-8 size-5 text-primary/50 animate-float" />

      <div className="relative flex w-full items-center justify-center py-2">
        <span aria-hidden className="pointer-events-none absolute size-72 rounded-full bg-[repeating-conic-gradient(rgba(255,205,240,.14)_0_12deg,transparent_12deg_30deg)] [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]" />
        <span className="fx-drop relative flex -space-x-6">
          {winners.map(team => (
            <Disc key={team.id} size={isTie ? 104 : 148} spin icon={team.icon}
              colorA={team.color} colorB={team.color && `color-mix(in oklch, ${team.color}, black 25%)`} />
          ))}
        </span>
      </div>

      <h1 className="flex flex-col items-center gap-2">
        <span className="t-section text-muted-foreground">{isTie ? tx("Holtversenyben nyert") : tx("Győzött")}</span>
        <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {winners.map(team => (
            <span key={team.id} className="inline-flex min-w-0 items-center gap-2">
              <span className={`t-h1 wrap-anywhere ${TEAM_NAME_CLASS}`} style={teamNameGlowStyle(team.color)}>{team.name}</span>
            </span>
          ))}
        </span>
      </h1>

      <Podium teams={teams} places={places} />

      <Button type="button" size="lg" onClick={handleBackToHome}>
        <Home className="size-4" />
        {tx("Vissza a főoldalra")}
      </Button>
    </Card>
    </>
  );
}
