/** A short wash of the winning team's colour over the whole screen. Off with reduced motion. */
export default function WinFlash({ color }: { color?: string }) {
  return (
    <div aria-hidden className="fx-win-flash pointer-events-none fixed inset-0 z-(--z-toast)"
      style={{ background: `color-mix(in oklch, ${color ?? "var(--primary)"}, transparent 35%)` }} />
  );
}
