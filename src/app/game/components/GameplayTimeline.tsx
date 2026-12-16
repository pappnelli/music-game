import Timeline from "@/components/timeline/Timeline";
import { Team, TokenPlacement } from "@/lib/store/gameSlice";
import { Active } from "@dnd-kit/core";
import { useSelector } from "react-redux";
import { SelectedCard, SelectedToken } from "../GameClient";
import TimelineSlot from "./gameplaytimeline/TimelineSlot";

interface GameState {
  game: {
    teams: Team[];
    currentTeamId: string | null;
    cardPosition: number | null;
    showSolution: boolean;
    tokens: TokenPlacement[];
  };
}

interface GameplayTimelineProps {
  teamId: string | null;
  active: Active | null;
  selectedToken: SelectedToken | null;
  selectedCard: SelectedCard | null;
  hoveredSlotIndex: number | null;
  onTokenClick: (teamId: string, fromPosition: number) => void;
  onCardClick: (fromPosition: number) => void;
  onSlotClick: (index: number) => void;
  onSlotHover: (index: number | null) => void;
}

export default function GameplayTimeline({
  teamId,
  active,
  selectedToken,
  selectedCard,
  hoveredSlotIndex,
  onTokenClick,
  onCardClick,
  onSlotClick,
  onSlotHover,
}: GameplayTimelineProps) {
  const teams = useSelector((state: GameState) => state.game.teams ?? []);
  const cardPosition = useSelector((state: GameState) => state.game.cardPosition);
  const targetTeam = teams.find((t) => t.id === teamId);
  const cards = [...(targetTeam?.cards ?? [])].sort((a, b) => a.year - b.year);

  return (
    <Timeline
      // A new team means a new row: its cards pop in together.
      key={teamId}
      cards={cards}
      enlarge
      stack
      edgeScroll={active !== null}
      color={targetTeam?.color ?? "var(--border)"}
      focus={cardPosition === null ? null : `slot-${cardPosition}`}
      slot={(index) => (
        <TimelineSlot
          key={`slot-${index}`}
          index={index}
          active={active}
          selectedToken={selectedToken}
          selectedCard={selectedCard}
          isHovered={hoveredSlotIndex === index}
          onTokenClick={onTokenClick}
          onCardClick={onCardClick}
          onSlotClick={onSlotClick}
          onSlotHover={onSlotHover}
        />
      )}
    />
  );
}
