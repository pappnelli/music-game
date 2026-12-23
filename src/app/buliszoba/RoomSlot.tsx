import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { TimelinePlace } from "@/components/timeline/Place";

/** A place of the room's timeline: the shared place of the big timelines, as a drop target. */
export default function RoomSlot({ index, label, target, highlighted, disabled, piece, onClick }: {
  index: number;
  label: string;
  /** This device could put its piece here. */
  target: boolean;
  highlighted: boolean;
  disabled: boolean;
  piece?: ReactNode;
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot-${index}`, data: { index }, disabled: !target });
  return <TimelinePlace ref={setNodeRef} index={index} label={label} title={label} target={target}
    open={highlighted || isOver} disabled={disabled} piece={piece} quiet onActivate={onClick} />;
}
