import Disc from "@/components/Disc";

/** The illustration of the error screens: a record that turns until the needle catches in a scratch. */
export default function ScratchedDisc() {
  return (
    <span aria-hidden className="relative inline-flex animate-pop-in-slow">
      <span className="inline-flex animate-wiggle [--anim-duration:2.4s]">
        <Disc size={144} spin spinDuration="9s" />
      </span>
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full text-card" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 24 34 36 31 43 47 52 52 49 70 66 68 72 84 82" strokeWidth="3.5" pathLength={1} className="animate-draw [animation-delay:200ms] [stroke-dasharray:1]" />
        <path d="M31 43 22 54M70 66 80 61" strokeWidth="2" />
      </svg>
    </span>
  );
}
