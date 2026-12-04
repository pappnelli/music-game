import { motionAllowed } from "@/components/ui/motion";

/** A little record that flies in an arc from one element to another, e.g. the won card to its team. */
export function flyToken(from: Element | null, to: Element | null, color: string) {
  if (!from || !to || !motionAllowed()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const size = 36;
  const start = { x: a.left + a.width / 2 - size / 2, y: a.top + a.height / 2 - size / 2 };
  const end = { x: b.left + Math.min(b.width / 2, 40) - size / 2, y: b.top + b.height / 2 - size / 2 };
  // The top of the arc stays on the screen, also when the target is at the very top.
  const apex = Math.max(8, Math.min(start.y, end.y) - 120);
  const dot = document.createElement("span");
  dot.setAttribute("aria-hidden", "true");
  dot.className = "fx-token";
  dot.style.setProperty("--fx-color", color);
  document.body.append(dot);
  const flight = dot.animate(
    [
      { transform: `translate(${start.x}px, ${start.y}px) scale(1.4) rotate(0deg)`, opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { transform: `translate(${(start.x + end.x) / 2}px, ${apex}px) scale(1.2) rotate(240deg)`, offset: 0.5 },
      { transform: `translate(${end.x}px, ${end.y}px) scale(0.6) rotate(540deg)`, opacity: 1 },
    ],
    { duration: 900, delay: 450, easing: "cubic-bezier(0.45, 0, 0.35, 1)", fill: "both" },
  );
  flight.onfinish = () => dot.remove();
  flight.oncancel = () => dot.remove();
}
