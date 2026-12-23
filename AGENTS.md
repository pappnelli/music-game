<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Design system

The app's visual design ("Candy Neon") is locked in and documented in [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) — colors, typography, the shadow system, the disc/token component language, and per-screen patterns. Read it before writing or editing any UI, styling, or component markup so new work matches the approved system instead of improvising.
# UX rules

Shared with the user's other apps (NAPI5, Party Games). Apply them to new and changed UI; do not mass-refactor for them. Where `DESIGN_SYSTEM.md` says otherwise, the design system wins.

- No emoji in the UI, only icons.
- One short line on screen; longer explanations go behind a tap-to-read info control.
- Chip and filter rows stay on one line (scroll sideways), never wrap to two or three.
- Delete or replace offers a one-tap undo.
- No toast when the screen already shows the change or the loading.
- Never show old data while new data is loading; show a skeleton, then the final values at once.
- Reordering is drag and drop (`@dnd-kit`), never up/down arrows.
- Dates and times are picked, not typed.
- What the user set up is used as set; the app may suggest, not change it.
- A reported problem is fixed as a general rule, after checking the whole area around it.
- Check your own visual output at phone and desktop size before showing it.
