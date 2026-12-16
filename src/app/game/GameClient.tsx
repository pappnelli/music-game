"use client";

import { abortGame, moveCard, moveToken, placeCard, placeToken } from "@/lib/store/gameSlice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/lib/store/hooks";
import { useAppNavigate } from "@/lib/useAppNavigate";
import { recordParty } from "@/lib/recordParty";
import { battleTeams } from "@/lib/standings";
import {
  Active,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  closestCenter,
  type CollisionDetection,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import GameplayTimeline from "./components/GameplayTimeline";

import { describePosition } from "@/lib/timelinePosition";
import { cn } from "@/lib/utils";
import { useWakeLock } from "@/lib/device";
import RoundEffects from "./components/RoundEffects";
import GameBuzzer from "./components/GameBuzzer";
import AppShell from "@/components/shell/AppShell";
import { useFullscreenTool, useTvModeTool } from "@/components/shell/headerTools";
import { LogOut, Settings } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import ActionsPanel from "./components/controldashboard/ActionsPanel";
import RoundSolutionMedia from "./components/controldashboard/RoundSolutionMedia";
import TeamsStatus from "./components/controldashboard/TeamsStatus";
import AbortGameDialog from "./components/AbortGameDialog";
import GameSettingsDialog from "./components/GameSettingsDialog";
import ShortcutsDialog from "./components/ShortcutsDialog";
import { useGameShortcuts } from "./components/useGameShortcuts";
import { TokenGhost } from "./components/Token";
import { useT } from "@/lib/i18n/client";

/** The place nearest to a point. The places sit between the cards, so the answer changes exactly
 * at the middle of each card; they need no visible or wide target of their own. */
function nearestSlot(x: number, y: number): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  for (const slot of document.querySelectorAll<HTMLElement>("[data-board-timeline] [data-slot-index]")) {
    const box = slot.getBoundingClientRect();
    const distance = Math.hypot(x - (box.left + box.width / 2), y - (box.top + box.height / 2));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = Number(slot.dataset.slotIndex);
    }
  }
  return best;
}

const slotUnderPointer: CollisionDetection = (args) => {
  const pointer = args.pointerCoordinates;
  if (!pointer) return closestCenter(args); // keyboard dragging
  const box = document.querySelector("[data-board-timeline]")?.getBoundingClientRect();
  if (!box || pointer.x < box.left - 16 || pointer.x > box.right + 16 || pointer.y < box.top - 16 || pointer.y > box.bottom + 16) return [];
  const index = nearestSlot(pointer.x, pointer.y);
  return index === null ? [] : [{ id: `slot-${index}` }];
};

/** A team's steal token "armed" for click-to-place, as an alternative to dragging it.
 * `fromPosition` is set when picking an already-placed token back up to move it. */
export interface SelectedToken {
  teamId: string;
  fromPosition?: number;
}

/** The mystery guessing card "armed" for click-to-place, as an alternative to dragging it.
 * `fromPosition` is set when picking the already-placed card back up to move it; undefined means
 * it's still unplaced and this is its first placement. */
export interface SelectedCard {
  fromPosition?: number;
}

export default function GameClient() {
  const tx = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const navigate = useAppNavigate();
  const dispatch = useAppDispatch();

  const { teams, status, currentTeamId, musicMode, tokens, cardPosition, showSolution, currentSong, roundWinnerId } = useAppSelector((s) => s.game);
  const isPlaybackActive = searchParams.get("playback") === "active";
  // A party runs on a shared TV/laptop: keep the screen from dimming between rounds.
  useWakeLock(status === "playing");

  // Default PointerSensor has no activation threshold, so a plain click was being read as a
  // zero-distance drag (briefly "picks up" the token, finds nothing to drop on, snaps back) and
  // the native click never reached our onClick handlers. Requiring 8px of movement before a drag
  // actually starts lets a stationary click pass through as a real click, while an intentional
  // drag still activates normally past that threshold.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );

  // A party that finishes on this screen goes into the signed-in host's history, once.
  const store = useAppStore();
  const previousStatus = useRef(status);
  useEffect(() => {
    const finishedNow = previousStatus.current === "playing" && status === "finished";
    previousStatus.current = status;
    if (!finishedNow) return;
    const game = store.getState().game;
    // With a play-off pending the winner is not known yet; the end screen records it.
    if (!battleTeams(game).length) recordParty(game);
  }, [status, store]);

  useEffect(() => {
    if (status === "finished") {
      navigate("/end", tx("Eredmények összesítése…"));
    } else if (status === "idle") {
      navigate("/setup");
    } else if (status === "aborted") {
      navigate("/");
    } else if (musicMode === "spotify" && !isPlaybackActive) {
      // Same-page query update, not a page navigation — no loading screen needed.
      // Guarded by isPlaybackActive so this can't re-fire into a navigate loop.
      router.push("/game?playback=active");
    }
  }, [status, router, navigate, musicMode, isPlaybackActive, tx]);

  const [active, setActive] = useState<Active | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAbortOpen, setIsAbortOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const tvTool = useTvModeTool();
  const fullscreenTool = useFullscreenTool();
  const openShortcuts = useCallback(() => setIsShortcutsOpen(true), []);
  // Paused during a drag, so a key press cannot change the board under the dragged piece.
  useGameShortcuts({ paused: status !== "playing" || active !== null, onHelp: openShortcuts });

  // Click-to-place alternative to dragging a steal token: arm it, then click a slot to drop it
  // there. Cancelled by clicking anywhere that isn't a token or a slot (see the effect below).
  const [selectedToken, setSelectedToken] = useState<SelectedToken | null>(null);

  // Same click-to-place pattern, for the mystery guessing card. Mutually exclusive with
  // selectedToken -- arming one disarms the other.
  const [selectedCard, setSelectedCard] = useState<SelectedCard | null>(null);

  // While something is armed, a floating copy follows the cursor (see the effect below) and only
  // the slot the cursor is actually over lights up -- the second click mimics a real drop instead
  // of every legal slot lighting up at once.
  const [pointerPosition, setPointerPosition] = useState<{ x: number; y: number } | null>(null);
  const [hoveredSlotIndex, setHoveredSlotIndex] = useState<number | null>(null);

  // Tracked continuously (not just while armed) purely so the arming click itself -- which
  // doesn't generate its own pointermove -- has a known position to seed the ghost with
  // immediately, instead of it only appearing once the cursor first moves afterward.
  const lastPointerPosition = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    function trackPointer(event: PointerEvent) {
      lastPointerPosition.current = { x: event.clientX, y: event.clientY };
    }

    document.addEventListener("pointermove", trackPointer);
    return () => document.removeEventListener("pointermove", trackPointer);
  }, []);

  const currentIndex = teams.findIndex((t) => t.id === currentTeamId);
  const reorderedTeams = [...teams.slice(currentIndex), ...teams.slice(0, currentIndex)];

  useEffect(() => {
    if (!selectedToken && !selectedCard) return;

    // Anything wearing data-token-ui (a token or a slot) handles its own click -- this only
    // needs to catch genuine clicks elsewhere (background, buttons, other cards, ...).
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-token-ui]")) {
        setSelectedToken(null);
        setSelectedCard(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [selectedToken, selectedCard]);

  // Floating ghost tracks the cursor for as long as something is armed -- purely visual, the
  // ghost itself has no drop logic (see TokenGhost).
  useEffect(() => {
    if (!selectedToken && !selectedCard) {
      setPointerPosition(null);
      return;
    }

    // Seed it right away from the last tracked position -- the click that armed this didn't fire
    // its own pointermove, so without this the ghost would stay invisible until the cursor moves.
    setPointerPosition(lastPointerPosition.current);

    function handlePointerMove(event: PointerEvent) {
      setPointerPosition({ x: event.clientX, y: event.clientY });
    }

    document.addEventListener("pointermove", handlePointerMove);
    return () => document.removeEventListener("pointermove", handlePointerMove);
  }, [selectedToken, selectedCard]);

  function handleTokenArm(teamId: string, fromPosition?: number) {
    setSelectedCard(null);
    setHoveredSlotIndex(null);
    setSelectedToken((current) => (current?.teamId === teamId ? null : { teamId, fromPosition }));
  }

  function handleCardArm(fromPosition?: number) {
    setSelectedToken(null);
    setHoveredSlotIndex(null);
    setSelectedCard((current) => (current ? null : { fromPosition }));
  }

  function handleSlotClick(index: number) {
    if (selectedToken) {
      const { teamId, fromPosition } = selectedToken;
      setSelectedToken(null);
      setHoveredSlotIndex(null);

      if (fromPosition === index) return; // clicking its own current slot just cancels the pickup

      // Same gate handleDragEnd uses for a token drop -- can't land on the guessing card's slot
      // or a slot any team (including this one) already occupies.
      if (index === cardPosition || tokens.some((t) => t.position === index)) return;

      if (fromPosition === undefined) {
        dispatch(placeToken({ teamId, position: index }));
      } else {
        dispatch(moveToken({ teamId, newPosition: index }));
      }
      return;
    }

    if (selectedCard) {
      const { fromPosition } = selectedCard;
      setSelectedCard(null);
      setHoveredSlotIndex(null);

      if (fromPosition === index) return; // clicking its own current slot just cancels the pickup

      // Same gate handleDragEnd uses for a card drop -- can't land on a slot any team's token
      // already occupies.
      if (tokens.some((t) => t.position === index)) return;

      if (fromPosition === undefined) {
        dispatch(placeCard({ position: index }));
      } else {
        dispatch(moveCard({ newPosition: index }));
      }
    } else if (!showSolution && cardPosition === null && !tokens.some(t => t.position === index)) {
      dispatch(placeCard({ position: index }));
    }
  }

  function handleDragStart(event: DragStartEvent) {
    document.body.style.cursor = "grabbing";
    setActive(event.active);
    setSelectedToken(null);
    setSelectedCard(null);
    setHoveredSlotIndex(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    document.body.style.cursor = "default";
    const { active: eventActive, over } = event;

    // Az active állapot kiürítése azonnal
    setActive(null);

    if (!over) return;

    const targetSlot = over.data?.current;
    if (targetSlot?.type !== "slot") return;

    const slotIndex = targetSlot.index as number;
    const dragId = eventActive.id as string;

    if (slotIndex === cardPosition || tokens.some((t) => t.position === slotIndex)) return;

    // 1. Új kártya lehelyezése a timeline-ra
    if (dragId.startsWith("guessing-card")) {
      dispatch(placeCard({ position: slotIndex }));
      return;
    }

    // 2. Már lehelyezett kártya mozgatása a timeline-on belül
    if (dragId.startsWith("timeline-guessing-card")) {
      dispatch(moveCard({ newPosition: slotIndex }));
      return;
    }

    // 3. Új rabló token lehelyezése
    if (dragId.startsWith("token")) {
      const teamId = active?.data.current?.teamId;
      if (teamId) dispatch(placeToken({ teamId, position: slotIndex }));
      return;
    }

    // 4. Már lehelyezett rabló token mozgatása
    if (dragId.startsWith("timeline-token")) {
      const teamId = active?.data.current?.teamId;
      if (teamId) dispatch(moveToken({ teamId, newPosition: slotIndex }));
      return;
    }
  }

  const activeCards = [...(teams.find(team => team.id === currentTeamId)?.cards ?? [])].sort((a, b) => a.year - b.year);

  const handleAbortGame = () => {
    dispatch(abortGame());
    navigate("/");
  };

  if (status === "idle" || status === "finished" || status === "aborted") {
    return null;
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={slotUnderPointer}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        // Horizontal auto-scroll threshold at 0 disables it: dragging near the left/right edge must
        // not pan the team strip (the timeline scrolls itself). Vertical stays at dnd-kit's default.
        autoScroll={{ threshold: { x: 0, y: 0.2 } }}
      >
        <AppShell
          focus
          homeLink={false}
          fill="board"
          width="full"
          title="Music Game"
          help="party"
          // Outside the tools, so a phone shows it in the header instead of folding it into the menu.
          actions={
            <IconButton label={tx("Játékbeállítások")} side="bottom" className="size-10 shrink-0" aria-haspopup="dialog" onClick={() => setIsSettingsOpen(true)}>
              <Settings className="size-5" aria-hidden />
            </IconButton>
          }
          tools={[
            tvTool,
            fullscreenTool,
            { id: "abort", icon: LogOut, label: tx("Játék befejezése"), opensDialog: true, destructive: true, onSelect: () => setIsAbortOpen(true) },
          ]}
          mainClassName="gap-3 py-3 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:py-4 sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:pl-[max(1rem,env(safe-area-inset-left))] tall:overflow-y-auto fit:overflow-hidden"
        >
            {/* Edge to edge: the strip takes back the page's side padding. */}
            <div className="relative -mr-[max(0.75rem,env(safe-area-inset-right))] -ml-[max(0.75rem,env(safe-area-inset-left))] shrink-0 sm:-mr-[max(1rem,env(safe-area-inset-right))] sm:-ml-[max(1rem,env(safe-area-inset-left))]">
              {/* With a piece picked up by a tap, a tap anywhere on the strip goes to the nearest place. */}
              <div
                data-board-timeline=""
                data-token-ui={selectedToken || selectedCard ? "" : undefined}
                onPointerMove={(event) => {
                  if ((selectedToken || selectedCard) && event.pointerType === "mouse") setHoveredSlotIndex(nearestSlot(event.clientX, event.clientY));
                }}
                onPointerLeave={() => setHoveredSlotIndex(null)}
                onClickCapture={(event) => {
                  if (!selectedToken && !selectedCard) return;
                  const target = event.target as HTMLElement;
                  if (event.detail === 0 || target.closest("[aria-pressed]")) return;
                  const index = nearestSlot(event.clientX, event.clientY);
                  if (index === null) return;
                  event.preventDefault();
                  event.stopPropagation();
                  handleSlotClick(index);
                }}
                className="border-y-2 border-primary/25 bg-card/60 shadow-press-md"
              >
                <GameplayTimeline
                  teamId={currentTeamId}
                  active={active}
                  selectedToken={selectedToken}
                  selectedCard={selectedCard}
                  hoveredSlotIndex={hoveredSlotIndex}
                  onTokenClick={handleTokenArm}
                  onCardClick={handleCardArm}
                  onSlotClick={handleSlotClick}
                  onSlotHover={setHoveredSlotIndex}
                />
              </div>
              {/* A bubble over the timeline's edge, so that placing the card does not move the board. */}
              {!showSolution && cardPosition !== null && (
                <p className="pointer-events-none absolute -top-2.5 left-1/2 z-10 max-w-[90%] -translate-x-1/2 animate-pop-in-fast truncate rounded-full border-2 border-primary bg-popover px-3 py-0.5 text-xs font-bold shadow-press-xs shadow-primary-deep" role="status">
                  {tx("A dal helye · {0}", { "0": describePosition(cardPosition, activeCards, tx) })}
                </p>
              )}
            </div>

            <GameBuzzer />

            {/* Phones: answer, teams, actions from top to bottom. A sideways tablet puts the teams
                above two columns; from a laptop up it is three columns side by side. */}
            <div className="flex min-h-0 flex-1 flex-col gap-3 max-sm:flex-none tablet-land:grid tablet-land:grid-cols-[minmax(0,1.2fr)_minmax(15rem,1fr)] tablet-land:grid-rows-[auto_minmax(0,1fr)] fit:grid-cols-[minmax(0,1fr)_minmax(18rem,1.15fr)_minmax(15rem,0.75fr)] fit:grid-rows-[minmax(0,1fr)] fit:pb-1.5">
              <div className={cn("order-2 min-h-0 min-w-0 shrink-0 tablet-land:order-1 tablet-land:col-span-2 fit:col-span-1", !showSolution && "max-sm:order-1")}>
                <TeamsStatus
                  teams={reorderedTeams}
                  currentTeamId={currentTeamId}
                  cardPosition={cardPosition}
                  showSolution={showSolution}
                  usedTokens={tokens}
                  active={active}
                  selectedToken={selectedToken}
                  selectedCard={selectedCard}
                  onTokenClick={handleTokenArm}
                  onCardClick={handleCardArm}
                />
              </div>

              <div key={showSolution ? `answer-${currentSong?.id}` : "question"}
                className={cn("order-1 flex min-h-80 min-w-0 flex-1 flex-col rounded-lg max-sm:min-h-0! max-sm:flex-none tall:min-h-32 tablet-land:order-2 tablet-land:min-h-64 tablet-land:tall:min-h-44", !showSolution && "max-sm:order-2", showSolution && !roundWinnerId && "fx-shake fx-flash-bad")}>
                <RoundSolutionMedia
                  showSolution={showSolution}
                  currentSong={currentSong}
                  teamColor={teams.find((t) => t.id === currentTeamId)?.color}
                />
              </div>

              <div className="order-3 min-h-0 min-w-0 shrink-0">
                <ActionsPanel
                  showSolution={showSolution}
                  currentSong={currentSong}
                  cardPosition={cardPosition}
                  teams={reorderedTeams}
                  usedTokens={tokens}
                  currentTeamId={currentTeamId}
                />
              </div>
            </div>
            <RoundEffects />
        </AppShell>

        {/* Same TokenGhost used by the click-to-place preview below -- one component, so a real
            drag and its two-click alternative are guaranteed to render identically instead of
            drifting apart. (Not the actual draggable Token: a second one here would register a
            second dnd-kit draggable source under the same id as the one already being dragged.) */}
        <DragOverlay dropAnimation={null}>
          {active && (
            <div className="pointer-events-none scale-110 rotate-3 opacity-90 transition-transform">
              {active.data.current?.type === "guessing-card" && (
                <TokenGhost team={teams.find((t) => t.id === currentTeamId)} type="guessing-card" />
              )}

              {active.data.current?.type === "token" && (
                <TokenGhost team={teams.find((t) => t.id === active.data.current?.teamId)} type="token" />
              )}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Click-to-place ghost -- follows the cursor while a token/card is armed, centered directly
          on it like it's being held right at the cursor rather than trailing below it. */}
      {(selectedToken || selectedCard) && pointerPosition && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 scale-110 rotate-3 opacity-90 [transition:transform_0.05s_linear]"
          style={{ left: pointerPosition.x, top: pointerPosition.y, transform: "translate(-50%, -50%)" }}
        >
          {selectedToken && <TokenGhost team={teams.find((t) => t.id === selectedToken.teamId)} type="token" />}
          {selectedCard && <TokenGhost team={teams.find((t) => t.id === currentTeamId)} type="guessing-card" />}
        </div>
      )}

      <GameSettingsDialog open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      <ShortcutsDialog open={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <AbortGameDialog open={isAbortOpen} onClose={() => setIsAbortOpen(false)} onConfirm={handleAbortGame} />
    </>
  );
}
