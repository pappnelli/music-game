import { Team, TokenPlacement } from "@/lib/store/gameSlice";
import { describePosition } from "@/lib/timelinePosition";
import { cn } from "@/lib/utils";
import { useSelector } from "react-redux";
import { SelectedCard, SelectedToken } from "../../GameClient";
import Token from "../Token";
import { Active } from "@dnd-kit/core";
import { useT } from "@/lib/i18n/client";

interface SlotProps {
  index: number;
  isOver: boolean;
  active?: Active | null;
  ref: (element: HTMLElement | null) => void;
  selectedToken: SelectedToken | null;
  selectedCard: SelectedCard | null;
  /** Whether the cursor is currently over this slot while something is armed for click-to-place. */
  isHovered: boolean;
  onTokenClick: (teamId: string, fromPosition: number) => void;
  onCardClick: (fromPosition: number) => void;
  onSlotClick: (index: number) => void;
  onSlotHover: (index: number | null) => void;
}

interface GameState {
  game: {
    teams: Team[];
    currentTeamId: string | null;
    cardPosition: number | null;
    showSolution: boolean;
    tokens: TokenPlacement[];
  };
}

export default function TimelineSlot({
  index,
  isOver,
  active,
  ref,
  selectedToken,
  selectedCard,
  isHovered,
  onTokenClick,
  onCardClick,
  onSlotClick,
  onSlotHover,
}: SlotProps) {
  const tx = useT();
  const teams = useSelector((state: GameState) => state.game.teams ?? []);
  const currentTeamId = useSelector((state: GameState) => state.game.currentTeamId);
  const cardPosition = useSelector((state: GameState) => state.game.cardPosition);
  const showSolution = useSelector((state: GameState) => state.game.showSolution);
  const tokens = useSelector((state: GameState) => state.game.tokens ?? []);

  const cards = [...(teams.find(team => team.id === currentTeamId)?.cards ?? [])].sort((a, b) => a.year - b.year);
  const tokenAtPosition = tokens.find((t) => t.position === index);

  const isDraggingCard = active?.data.current?.type === "guessing-card";
  const isDraggingToken = active?.data.current?.type === "token";

  const isCardOver = isOver && isDraggingCard && !tokenAtPosition;
  const isTokenOver =
    isOver &&
    isDraggingToken &&
    cardPosition !== index &&
    (!tokenAtPosition || (tokenAtPosition && active?.data?.current?.teamId === tokenAtPosition.teamId));

  // Same eligibility a live drag-hover would use, but driven by the click-armed token instead of
  // an actual drag -- this slot is a *legal* target for it.
  const isTokenSelectableHere =
    !!selectedToken &&
    index !== cardPosition &&
    (!tokenAtPosition || tokenAtPosition.teamId === selectedToken.teamId);

  // Same idea for the click-armed guessing card -- any slot without a token in it is a legal
  // drop target, including the card's own current slot (clicking that just cancels the pickup).
  const isCardSelectableHere = !!selectedCard && !tokenAtPosition;

  const isSelectable = isTokenSelectableHere || isCardSelectableHere;

  // Legal isn't the same as lit up: like an actual drag, only the slot the cursor is physically
  // over should show the "drop here" treatment -- the rest of the legal slots stay quiet until
  // hovered, mirroring isCardOver/isTokenOver's own isOver gate above.
  const isSelectedAndHovered = isSelectable && isHovered;

  // A card/token reads as "picked up" -- and its origin slot as empty, same as every other empty
  // slot -- whether it's actually being dragged or just armed via click-to-place. Same state,
  // just a different input method, so the origin slot should shrink back down the same way either way.
  const isCardPickedUpHere = isDraggingCard || (!!selectedCard && selectedCard.fromPosition === index);
  const isTokenPickedUpHere =
    !!tokenAtPosition &&
    ((isDraggingToken && active?.data?.current?.teamId === tokenAtPosition.teamId) ||
      (!!selectedToken && selectedToken.teamId === tokenAtPosition.teamId && selectedToken.fromPosition === index));

  const isCardPlaced = cardPosition === index && !isCardPickedUpHere;
  const isTokenPlaced = tokenAtPosition && !isTokenPickedUpHere;

  const isHighlighted = isCardOver || isTokenOver || isSelectedAndHovered;
  const isFilled = isCardPlaced || isTokenPlaced;

  const baseClasses = "h-full min-h-16 rounded-lg transition-all duration-200 flex items-center justify-center relative shrink-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

  const stateClasses = isHighlighted || isFilled
    ? "w-16"
    : "w-11 before:absolute before:h-3/4 before:w-1 before:rounded-full before:bg-border/60";

  const slotClasses = isHighlighted
    ? "w-14 h-3/4 border-2 border-dashed border-primary bg-primary/15 animate-pulse"
    : isFilled
      ? "w-14 h-3/4 border-none bg-transparent"
      : "w-4 h-3/4";

  return (
    <div
      ref={ref}
      data-token-ui=""
      role={!showSolution && !isFilled ? "button" : undefined}
      tabIndex={!showSolution && !isFilled ? 0 : undefined}
      aria-label={!showSolution && !isFilled ? tx("Helyezd ide: {0}", { "0": describePosition(index, cards, tx) }) : undefined}
      onKeyDown={e => {
        if (!showSolution && !isFilled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSlotClick(index);
        }
      }}
      onClick={() => onSlotClick(index)}
      onMouseEnter={() => isSelectable && onSlotHover(index)}
      onMouseLeave={() => isSelectable && onSlotHover(null)}
      className={cn(baseClasses, stateClasses, isSelectable && "cursor-pointer")}
    >
      <div
        className={cn(
          "h-full min-h-16 rounded-lg transition-all duration-200 flex items-center justify-center relative shrink-0",
          slotClasses,
        )}
      >
        {isCardPlaced && (
          <div>
            <Token
              team={teams.find((t) => t.id === currentTeamId)}
              type={showSolution ? null : "timeline-guessing-card"}
              onClick={showSolution ? undefined : () => onCardClick(index)}
              isSelected={!!selectedCard && selectedCard.fromPosition === index}
            />
          </div>
        )}
        {isTokenPlaced && tokenAtPosition && (
          <div>
            <Token
              team={teams.find((t) => t.id === tokenAtPosition?.teamId)}
              type={showSolution ? null : "timeline-token"}
              onClick={showSolution ? undefined : () => onTokenClick(tokenAtPosition.teamId, index)}
              isSelected={selectedToken?.teamId === tokenAtPosition?.teamId && selectedToken?.fromPosition === index}
            />
          </div>
        )}
      </div>
    </div>
  );
}
