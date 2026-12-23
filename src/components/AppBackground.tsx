import { Disc3, Music2, Radio, Sparkles } from "lucide-react";

/**
 * The app's shared screen backdrop: three soft washes of colour over the
 * theme's base background, plus a handful of big,
 * low-opacity, gently animated icons -- nothing else. Every screen (Home, Setup, Game, End)
 * uses this same recipe so the app feels consistent from the first screen to the last.
 *
 * Render as the first child of a `relative` page container; it's absolutely positioned with a
 * negative z-index, so it never needs the rest of the page's content to be repositioned.
 */
export default function AppBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-background bg-[radial-gradient(120%_60%_at_0%_0%,var(--blob-1)_0%,transparent_70%),radial-gradient(90%_55%_at_100%_30%,var(--blob-2)_0%,transparent_70%),radial-gradient(120%_60%_at_20%_100%,var(--blob-3)_0%,transparent_70%)]"
    >
      <Disc3 className="absolute -left-10 top-16 size-40 animate-spin [animation-duration:18s] text-primary/10" />
      <Music2 className="absolute right-6 top-24 size-16 rotate-12 text-secondary/20 animate-float [--anim-duration:4s]" />
      <Radio className="absolute bottom-16 left-10 size-20 -rotate-12 text-accent/20 animate-float [--anim-duration:5s] [animation-delay:0.6s]" />
      <Sparkles className="absolute right-16 bottom-28 size-10 text-primary/25 animate-twinkle [--anim-duration:2.4s]" />
      <Music2 className="absolute top-1/2 left-8 size-8 -rotate-6 text-primary/15 animate-float [--anim-duration:3.6s] [animation-delay:1.2s]" />
    </div>
  );
}
