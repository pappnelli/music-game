import { Team, TokenPlacement } from "@/lib/store/gameSlice";
import { describePosition } from "@/lib/timelinePosition";
import { TimelinePlace } from "@/components/timeline/Place";
import { useSelector } from "react-redux";
import { SelectedCard, SelectedToken } from "../../GameClient";
import Token from "../Token";
import { Active, useDroppable } from "@dnd-kit/core";
import { useT } from "@/lib/i18n/client";

interface SlotProps {
  index: number;
  active?: Active | null;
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
  active,
  selectedToken,
  selectedCard,
  isHovered,
  onTokenClick,
  onCardClick,
  onSlotClick,
  onSlotHover,
}: SlotProps) {
  const tx = useT();
  const { setNodeRef, isOver } = useDroppable({ id: `slot-${index}`, data: { type: "slot", index } });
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
  const isFilled = isCardPlaced || !!isTokenPlaced;

  // Where a piece can go now: under a drag, after a piece was picked up with a tap, and for the
  // round's card while it has no place yet (a tap on a place is enough for that one).
  const isTarget = !isFilled && (
    isDraggingCard ? !tokenAtPosition
      : isDraggingToken ? cardPosition !== index && (!tokenAtPosition || active?.data?.current?.teamId === tokenAtPosition.teamId)
      : selectedToken || selectedCard ? isSelectable
      : !showSolution && cardPosition === null && !tokenAtPosition
  );

  const piece = isCardPlaced ? (
    <Token
      team={teams.find((t) => t.id === currentTeamId)}
      type="timeline-guessing-card"
      onClick={() => onCardClick(index)}
    />
  ) : isTokenPlaced && tokenAtPosition ? (
    <Token
      team={teams.find((t) => t.id === tokenAtPosition.teamId)}
      type="timeline-token"
      onClick={() => onTokenClick(tokenAtPosition.teamId, index)}
    />
  ) : null;

  return (
    <TimelinePlace
      ref={setNodeRef}
      index={index}
      label={tx("Helyezd ide: {0}", { "0": describePosition(index, cards, tx) })}
      target={isTarget}
      open={isHighlighted}
      piece={piece}
      quiet
      onActivate={() => onSlotClick(index)}
    />
  );
}
