---
name: app-review
description: Full review-then-fix pass on one screen or game mode of Music Game (bugs, text amount, buttons, layout on phone and shared screen). Use when the user asks to review, audit or polish a page or mode.
---

# Screen / mode review

Three rounds. Each ends with a message to the user; start the next one only when the user says so.

Always: keep intentional logic (a threshold or rule that looks odd may be deliberate, so say so and leave it), follow `DESIGN_SYSTEM.md` and the "UX rules" in `AGENTS.md`, and do not commit unless asked.

## Round 1: review, no edits

1. Read the page under `src/app/…` and every component and `src/lib` function it uses.
2. Look at it live (`preview_start`), at the mobile preset and at desktop width. Games for a shared screen must be checked at both.
3. Report in chat: bugs seen live (what shows, why with `file:line`, fix), then text amount, buttons and access, layout and spacing, then bigger ideas, then the order to fix them in.

## Round 2: bugs, then polish

Fix by severity with the narrowest change. Check each on the live page before calling it fixed. Write the rule for every case (all modes, deck types and both languages), not only the one reported.

## Round 3: the open items

Decide each remaining item (keep, move, unify, polish) and give the reason in one line.

## Before reporting a round as done

```
npx tsc --noEmit
npm test
```

New text goes through the translation function and has an English entry in `src/lib/i18n/en.ts`. Say what was verified live and what was not (real phone, TV, Spotify playback; see `TESZT_TODO.md`).
