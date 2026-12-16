import { TeamDisc } from "@/components/Disc";
import Timeline from "@/components/timeline/Timeline";
import { spring } from "@/components/ui/motion";
import * as m from "motion/react-m";
import { Card } from "@/components/ui/card";
import { Team, TokenPlacement } from "@/lib/store/gameSlice";
import { useAppSelector } from "@/lib/store/hooks";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { Active } from "@dnd-kit/core";
import { ChevronDown, ChevronUp, Coins, DiscAlbum, Medal, Mic2, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SelectedCard, SelectedToken } from "../../GameClient";
import Token from "../Token";
import { useT } from "@/lib/i18n/client";
import { activeMember } from "@/lib/partyStats";

interface TeamsStatusProps {
  teams: Team[];
  currentTeamId: string | null;
  cardPosition: number | null;
  showSolution: boolean;
  usedTokens: TokenPlacement[];
  active: Active | null;
  selectedToken: SelectedToken | null;
  selectedCard: SelectedCard | null;
  onTokenClick: (teamId: string) => void;
  onCardClick: () => void;
}

export default function TeamsStatus({
  teams,
  currentTeamId,
  cardPosition,
  showSolution,
  usedTokens,
  active,
  selectedToken,
  selectedCard,
  onTokenClick,
  onCardClick,
}: TeamsStatusProps) {
  const tx = useT();
  const reached = useAppSelector(state => state.game.reached);
  // Phones and upright tablets: the teams are a strip that pulls up into the whole list.
  const [open, setOpen] = useState(false);
  const pulledFrom = useRef<number | null>(null);

  if (teams.length === 0) {
    return (
      <Card className="h-full items-center justify-center gap-2 border-dashed p-6 text-center">
        <Users className="size-6 text-muted-foreground/50" />
        <p className="text-xs font-semibold text-muted-foreground">{tx("Ehhez a játékhoz még nincs csapat.")}</p>
      </Card>
    );
  }

  const draggingCard = active?.data.current?.type === "guessing-card";
  const guessingCardShows = cardPosition === null && !draggingCard;

  return (
    <Card className="flex min-w-0 flex-col gap-1.5 p-2 fit:h-full fit:gap-2.5 fit:p-2.5">
      {/* The handle: tap it, or drag it up and down. */}
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        onPointerDown={(event) => { pulledFrom.current = event.clientY; }}
        onPointerUp={(event) => {
          const pulled = pulledFrom.current === null ? 0 : event.clientY - pulledFrom.current;
          pulledFrom.current = null;
          if (Math.abs(pulled) > 24) { event.preventDefault(); setOpen(pulled < 0); }
        }}
        className="flex min-h-8 shrink-0 touch-none flex-col items-center justify-center gap-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:hidden tablet-land:hidden fit:hidden"
      >
        <span aria-hidden className="h-1.5 w-12 rounded-full bg-primary/40" />
        <span className="flex items-center gap-1 text-xs font-black tracking-wide uppercase">
          {tx("Csapatok")} · {teams.length}
          <ChevronUp className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
        </span>
      </button>
      <h2 className="hidden shrink-0 items-center gap-2 px-1 text-xs font-black tracking-wide text-foreground uppercase max-sm:flex fit:flex">
        <Users className="size-4 text-primary" />
        {tx("Csapatok")}
      </h2>

      <m.div
        layoutScroll
        className={cn(
          "flex min-w-0 gap-2 pb-1.5 pr-0.5",
          open ? "max-h-[27dvh] flex-col overflow-y-auto" : "flex-row items-start overflow-x-auto",
          // A phone shows them two to a row and scrolls the page, never sideways.
          "max-sm:grid max-sm:max-h-none max-sm:grid-cols-2 max-sm:items-start max-sm:overflow-visible",
          "tablet-land:max-h-none tablet-land:flex-row tablet-land:items-start tablet-land:overflow-x-auto tablet-land:overflow-y-hidden",
          "fit:min-h-0 fit:flex-1 fit:flex-col fit:items-stretch fit:gap-2.5 fit:overflow-x-hidden fit:overflow-y-auto",
        )}
      >
        {teams.map((team) => {
          const isActive = team.id === currentTeamId;

          const hasToken = team.tokens > 0;
          const usedToken = usedTokens.some((t) => t.teamId === team.id);
          const draggingToken = active?.data.current?.teamId === team.id;
          const done = reached?.[team.id] !== undefined;
          const canUseToken = !done && !isActive && hasToken && !usedToken && cardPosition !== null && !showSolution && !draggingToken;

          const actionSlotVisible = isActive ? !showSolution && guessingCardShows : canUseToken;

          return (
            <TeamStatusRow
              key={team.id}
              team={team}
              wide={open}
              isActive={isActive}
              done={done}
              actionSlotVisible={actionSlotVisible}
              isTokenSelected={selectedToken?.teamId === team.id}
              isCardSelected={!!selectedCard}
              onTokenClick={onTokenClick}
              onCardClick={onCardClick}
            />
          );
        })}
      </m.div>
    </Card>
  );
}

interface TeamStatusRowProps {
  team: Team;
  /** The row takes the whole width (pulled-up list). */
  wide: boolean;
  isActive: boolean;
  /** Already has the winning number of cards while the podium is still played for. */
  done: boolean;
  actionSlotVisible: boolean;
  isTokenSelected: boolean;
  isCardSelected: boolean;
  onTokenClick: (teamId: string) => void;
  onCardClick: () => void;
}

function TeamStatusRow({
  team,
  wide,
  isActive,
  done,
  actionSlotVisible,
  isTokenSelected,
  isCardSelected,
  onTokenClick,
  onCardClick,
}: TeamStatusRowProps) {
  const tx = useT();
  const sortedCards = [...team.cards].sort((a, b) => a.year - b.year);
  const member = useAppSelector(state => isActive ? activeMember(team, state.game.roundsByTeam?.[team.id] ?? 0) : undefined);

  // The active team's timeline is already the big drag-and-drop timeline up top, so only other
  // teams get a collapsible history strip here.
  const canExpand = !isActive && sortedCards.length > 0;

  const rowRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Collapses the strip on any click/tap outside this team's row -- opening a different team's
  // strip naturally closes this one too, since that click also lands outside this row.
  useEffect(() => {
    if (!isExpanded) return;

    function handlePointerDown(event: PointerEvent) {
      if (rowRef.current && !rowRef.current.contains(event.target as Node)) {
        setIsExpanded(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isExpanded]);

  return (
    <m.div
      ref={rowRef}
      layout="position"
      transition={spring}
      data-team-row={team.id}
      className={cn(
        "flex min-w-0 shrink-0 flex-col gap-2 rounded-md border-2 p-2 max-sm:w-auto fit:w-full fit:p-2.5",
        wide ? "w-full tablet-land:w-64" : "w-60 tablet-land:w-64",
        // An opened timeline needs the whole row.
        isExpanded && "max-sm:col-span-2",
        isActive
          ? "border-primary bg-primary/10 shadow-press-md shadow-primary-deep"
          : "border-border bg-card/60",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {/* The disc is sized in pixels, so TV mode enlarges it by hand. */}
        <span className="flex shrink-0 max-sm:hidden tv:[zoom:1.8]"><TeamDisc team={team} size={40} /></span>

        <div className="flex min-w-0 flex-1 flex-col">
          {isActive && (
            <span className="flex items-center gap-1 text-xs font-black tracking-wide text-primary uppercase">
              <Mic2 className="size-3" />
              {tx("Aktív csapat")}
            </span>
          )}
          {done && (
            <span className="flex items-center gap-1 text-xs font-black tracking-wide text-secondary uppercase">
              <Medal className="size-3" />
              {tx("Célban")}
            </span>
          )}
          <span className={cn("truncate text-base", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>
            {team.name}
          </span>
          {member && <span className="text-xs font-bold text-foreground wrap-anywhere">{tx("Most: {0}", { "0": member })}</span>}
          <span className="flex items-center gap-2.5 text-xs font-bold text-muted-foreground">
            <span className="flex items-center gap-1 text-secondary">
              <Coins className="size-3" />
              {team.tokens}
            </span>
            {canExpand ? (
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                aria-expanded={isExpanded}
                aria-label={tx("{0} idővonala: {1}", { "0": team.name, "1": isExpanded ? tx("elrejtés") : tx("megnyitás") })}
                className="flex items-center gap-0.5 text-primary transition-colors hover:text-primary/70"
              >
                <DiscAlbum className="size-3" />
                {team.cards.length}
                <ChevronDown className={cn("size-3 transition-transform duration-200", isExpanded && "rotate-180")} />
              </button>
            ) : (
              <span className="flex items-center gap-1 text-primary">
                <DiscAlbum className="size-3" />
                {team.cards.length}
              </span>
            )}
          </span>
        </div>

        <div
          className={cn(
            "flex size-12 shrink-0 items-center justify-center transition-opacity duration-300 sm:size-14",
            actionSlotVisible ? "opacity-100" : "invisible opacity-0",
          )}
        >
          {isActive ? (
            <Token
              team={team}
              type="guessing-card"
              compact
              onClick={actionSlotVisible ? onCardClick : undefined}
              isSelected={isCardSelected}
            />
          ) : (
            <Token
              team={team}
              type="token"
              compact
              onClick={actionSlotVisible ? () => onTokenClick(team.id) : undefined}
              isSelected={isTokenSelected}
            />
          )}
        </div>
      </div>

      {canExpand && isExpanded && (
        <Timeline size="mini" enlarge cards={sortedCards} color={team.color} className="animate-pop-in-fast" />
      )}
    </m.div>
  );
}
