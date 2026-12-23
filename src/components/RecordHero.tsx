import Disc from "@/components/Disc";

/** The big record with its rays, at the top of a screen that waits for the player. */
export default function RecordHero({ size = 144, spin = true }: { size?: number; spin?: boolean }) {
  return (
    <div aria-hidden className="relative flex shrink-0 items-center justify-center py-3 short:hidden">
      <span className="pointer-events-none absolute size-72 rounded-full bg-[repeating-conic-gradient(color-mix(in_oklch,var(--primary),transparent_88%)_0_12deg,transparent_12deg_30deg)] [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]" />
      <Disc size={size} spin={spin} className="relative" />
    </div>
  );
}
