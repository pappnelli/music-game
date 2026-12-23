"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from "@dnd-kit/core";
import { X } from "lucide-react";
import { TimelineFrame } from "@/components/timeline/Board";
import { CarriedPiece, placeAt } from "@/components/timeline/Place";
import { Button } from "@/components/ui/button";
import Timeline from "@/components/timeline/Timeline";
import { useT } from "@/lib/i18n/client";
import type { RoomView } from "@/lib/roomTypes";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { describePosition } from "@/lib/timelinePosition";
import { cn } from "@/lib/utils";
import Token, { TokenGhost } from "../game/components/Token";
import RoomSlot from "./RoomSlot";

interface Props {
  room: RoomView;
  disabled: boolean;
  onMove: (teamId: string, position: number, slot: Element | null) => void;
  /** After the reveal the host can also take a piece off: it was a mis-tap, or somebody else's. */
  onRemove: (teamId: string) => void;
}

/**
 * The timeline in play, on a phone and on the shared display alike. A phone moves its own team's
 * piece: it taps or clicks a place, or drags the piece there. The display first picks a team's piece.
 */
export default function RoomBoard({ room, disabled, onMove, onRemove }: Props) {
  const tx = useT();
  const board = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  // Without a distance, a plain tap on a piece would already count as a drag.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor));

  const display = room.host && !room.teamId;
  const active = room.teams.find(team => team.id === room.currentTeamId)!;
  const cards = [...active.cards].sort((a, b) => a.year - b.year);
  const passed = room.passed ?? [];
  const strict = room.settings?.order === "strict";
  const locked = !room.skipped && room.cardPosition !== null && (room.tokens.length > 0 || passed.length > 0);
  const stealing = room.skipped || room.cardPosition !== null;
  // After the reveal every piece is the host's to put right.
  const fixing = !!room.solution && room.host;
  const placedAt = (teamId: string) => teamId === active.id ? room.cardPosition : room.tokens.find(token => token.teamId === teamId)?.position ?? null;
  // In strict order only the token of the team that moved last may still move; the server says the same.
  const first = room.teams.findIndex(team => team.id === active.id);
  const lastToMove = room.teams.map((_, index) => room.teams[(first + index) % room.teams.length])
    .filter(team => team.id !== active.id && (passed.includes(team.id) || placedAt(team.id) !== null)).at(-1)?.id;
  const canMove = (teamId: string) => {
    const hasToken = (room.teams.find(team => team.id === teamId)?.tokens ?? 0) > 0 && !room.reached?.includes(teamId);
    if (room.solution) return fixing && (teamId === active.id || placedAt(teamId) !== null || hasToken);
    if ((!display && teamId !== room.teamId) || room.reached?.includes(teamId)) return false;
    if (teamId === active.id) return !locked && !(strict && room.skipped);
    if (!stealing) return false;
    if (placedAt(teamId) !== null) return !strict || lastToMove === teamId;
    return hasToken && (!strict || room.turn === teamId);
  };
  const movable = room.teams.filter(team => canMove(team.id));
  // A phone has one piece, so it needs no picking; neither does the display when only one team can move.
  const armed = movable.length === 1 ? movable[0].id : movable.find(team => team.id === picked)?.id ?? null;
  // Picked up with a click or a tap: the piece follows the pointer and its own spot is empty.
  const carried = !dragged && !disabled && picked !== null && picked === armed ? picked : null;
  // Places offer themselves to a piece in hand, and to one that has no place yet.
  const targeting = !!dragged || !!carried || (armed !== null && placedAt(armed) === null);
  const kind = (teamId: string) => teamId === active.id ? "guessing-card" as const : "token" as const;
  const pick = (teamId: string) => {
    setHovered(null);
    setPicked(current => current === teamId ? null : teamId);
  };

  // A tap anywhere else, or Escape, puts the piece back.
  useEffect(() => {
    if (picked === null) return;
    const away = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest?.("[data-token-ui], [data-board-timeline]")) setPicked(null);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setPicked(null); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [picked]);

  function move(teamId: string, position: number) {
    if (disabled || !canMove(teamId) || position === room.cardPosition || room.tokens.some(token => token.position === position)) return;
    setPicked(null);
    setHovered(null);
    onMove(teamId, position, board.current?.querySelector(`[data-slot-index="${position}"]`) ?? null);
  }

  const collision: CollisionDetection = args => {
    const pointer = args.pointerCoordinates;
    if (!pointer) return closestCenter(args);
    const box = board.current?.getBoundingClientRect();
    if (!box || pointer.x < box.left - 16 || pointer.x > box.right + 16 || pointer.y < box.top - 16 || pointer.y > box.bottom + 16) return [];
    const index = placeAt(board.current, pointer.x);
    return index === null ? [] : [{ id: `slot-${index}` }];
  };

  function dropped(event: DragEndEvent) {
    setDragged(null);
    const teamId = event.active.data.current?.teamId as string | undefined;
    const index = event.over?.data.current?.index as number | undefined;
    if (teamId && index !== undefined) move(teamId, index);
  }

  function placed(index: number): ReactNode {
    const token = room.tokens.find(candidate => candidate.position === index);
    const team = room.cardPosition === index ? active : room.teams.find(candidate => candidate.id === token?.teamId);
    if (!team || team.id === carried || team.id === dragged) return null;
    if (!canMove(team.id)) return <span role="img" aria-label={team.name} title={team.name}><TokenGhost team={team} type={kind(team.id)} /></span>;
    return <Token team={team} type={team.id === active.id ? "timeline-guessing-card" : "timeline-token"}
      onClick={() => pick(team.id)} />;
  }

  const unplaced = movable.filter(team => placedAt(team.id) === null);
  const removable = fixing ? movable.find(team => team.id === armed && placedAt(team.id) !== null) : undefined;

  return (
    <DndContext sensors={sensors} collisionDetection={collision}
      onDragStart={event => { setDragged(event.active.data.current?.teamId ?? null); setHovered(null); }}
      onDragCancel={() => setDragged(null)} onDragEnd={dropped}>
      {unplaced.length > 0 && <div className="flex flex-col items-center gap-2">
        <ul className="flex flex-wrap items-start justify-center gap-4" data-testid="room-pieces">
          {unplaced.map(team => <li key={team.id} className="flex w-20 flex-col items-center gap-1">
            <Token team={team} type={kind(team.id)} onClick={() => pick(team.id)} isSelected={carried === team.id} />
            {(display || fixing) && <span className={cn("w-full truncate text-center text-xs", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>}
          </li>)}
        </ul>
        <p className="t-caption text-center text-balance">
          {armed ? tx("Húzd a helyére az idővonalon.") : tx("Válaszd ki, melyik csapat tesz, vagy húzd az idővonalra.")}
        </p>
      </div>}

      <div ref={board} data-board-timeline=""
        onPointerMove={event => {
          if (event.pointerType !== "mouse" || !carried) return;
          setHovered(placeAt(board.current, event.clientX));
        }}
        onPointerLeave={() => setHovered(null)}
        onClickCapture={event => {
          // With a piece in hand, a tap on a card means the place on that side of it; pieces and
          // places answer for themselves.
          if (!carried || (event.target as Element).closest("[data-token-ui], [data-slot-index], [data-timeline-page]")) return;
          event.stopPropagation();
          const index = placeAt(board.current, event.clientX);
          if (index !== null) move(carried, index);
        }}>
        <TimelineFrame>
          <Timeline edgeScroll={dragged !== null} color={active.color} label={tx("Aktív idővonal")} cards={cards}
            focus={room.cardPosition === null ? null : `slot-${room.cardPosition}`}
            slot={index => <RoomSlot index={index} label={tx("Helyezd ide: {0}", { "0": describePosition(index, cards, tx) })}
              target={targeting} highlighted={!!carried && hovered === index} disabled={disabled} piece={placed(index)}
              onClick={() => { if (armed) move(armed, index); }} />} />
        </TimelineFrame>
      </div>

      {removable && <Button type="button" variant="outline" className="self-center" disabled={disabled} data-token-ui=""
        onClick={() => { setPicked(null); onRemove(removable.id); }}>
        <X aria-hidden />{tx("Token levétele: {0}", { "0": removable.name })}
      </Button>}

      {carried && <CarriedPiece>
        <TokenGhost team={room.teams.find(team => team.id === carried)} type={kind(carried)} />
      </CarriedPiece>}

      <DragOverlay dropAnimation={null}>
        {dragged && <TokenGhost team={room.teams.find(team => team.id === dragged)} type={kind(dragged)} />}
      </DragOverlay>
    </DndContext>
  );
}
