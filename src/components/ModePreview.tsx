import Disc from "@/components/Disc";
import { cn } from "@/lib/utils";

export type ModeKind = "solo" | "demo" | "room" | "duel";

const card = "h-8 w-6 roomy:h-10 roomy:w-8 rounded-sm border-2 transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] duration-300 ease-pop";
const phone = "h-8 w-5 roomy:h-9 rounded-sm border-2 border-border bg-card transition-transform duration-300 ease-pop";

/** A small picture of a game mode for the large tiles; it moves while the tile is hovered or focused. */
export default function ModePreview({ kind, className }: { kind: ModeKind; className?: string }) {
  return (
    <span aria-hidden className={cn("h-14 items-center justify-center gap-2 rounded-md border-2 border-border bg-muted/40 px-3", className)}>
      {kind === "solo" && <>
        <span className={cn(card, "border-border bg-card")} />
        <span className={cn(card, "-translate-y-1 roomy:-translate-y-2 border-primary bg-primary group-hover:translate-y-0 group-focus-visible:translate-y-0")} />
        <span className={cn(card, "border-border bg-card")} />
      </>}
      {kind === "demo" && [0, 1, 2].map(index => (
        <span key={index} className="transition-transform duration-300 ease-pop group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5" style={{ transitionDelay: `${index * 80}ms` }}>
          <Disc size={28} colorA={["var(--primary)", "var(--secondary)", "var(--accent)"][index]} />
        </span>
      ))}
      {kind === "room" && <>
        <span className={cn(phone, "-rotate-6 group-hover:-translate-y-1 group-focus-visible:-translate-y-1")} />
        <span className="flex h-9 w-16 roomy:h-10 items-center justify-center rounded-sm border-2 border-secondary bg-secondary/10"><Disc size={22} /></span>
        <span className={cn(phone, "rotate-6 group-hover:-translate-y-1 group-focus-visible:-translate-y-1")} />
      </>}
      {kind === "duel" && <>
        <span className="transition-transform duration-300 ease-pop group-hover:translate-x-2 group-focus-visible:translate-x-2"><Disc size={32} colorA="var(--primary)" /></span>
        <span className="text-xs font-black text-muted-foreground">VS</span>
        <span className="transition-transform duration-300 ease-pop group-hover:-translate-x-2 group-focus-visible:-translate-x-2"><Disc size={32} colorA="var(--accent)" /></span>
      </>}
    </span>
  );
}
