/**
 * The app's shared screen backdrop: three soft washes of colour over the theme's base background,
 * and nothing else, so the panels and records stand out from it.
 *
 * Render as the first child of a `relative` page container; it's absolutely positioned with a
 * negative z-index, so it never needs the rest of the page's content to be repositioned.
 */
export default function AppBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-background bg-[radial-gradient(120%_60%_at_0%_0%,var(--blob-1)_0%,transparent_70%),radial-gradient(90%_55%_at_100%_30%,var(--blob-2)_0%,transparent_70%),radial-gradient(120%_60%_at_20%_100%,var(--blob-3)_0%,transparent_70%)]"
    />
  );
}
