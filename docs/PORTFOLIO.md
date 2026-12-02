# Music Game by Nelli

Music Game is a browser-based timeline game. A host plays a track and the active team decides where it belongs among the years already on its timeline. Other teams can spend a token to claim a different position. The three-track warm-up lets a visitor try the central interaction in one tap on a phone.

## Try it

- Run `npm ci` and `npm run dev`, then open `http://127.0.0.1:3000/demo`.
- Open `/demo/backstage` to work through an editor review using a fictional recording and report.
- [Mobile gameplay](media/mobile-gameplay.png) · [Warm-up recording](media/warmup.gif) · [Backstage recording](media/backstage.gif)

## Nelli’s contributions

Nelli (Git author `pappnelli`) built Backstage’s catalog editor, its password-protected routes and the responsive catalog table and contributed catalog updates, team timeline interactions, game controls and genre filters. [Backstage commit](https://github.com/pappnelli/music-game/commit/682c8d71c59e8ca9d90ecd8a5a801b3b1e7be161) · [Game and catalog commit](https://github.com/pappnelli/music-game/commit/4c9534cdca8289fccf79827724493556c0ce05f8)

## Case study · Correcting a recording during a party

A player hears a live version and spots a studio release year on the revealed card. The report carries the year, the recording reference and the player’s explanation. A Backstage editor checks the recording and approves the corrected year or replaces the recording reference. The catalog update and the report decision commit together. New games read the corrected catalog. A game already in progress keeps its original recording and score, so a correction cannot change the outcome of a round the teams played.

For a rematch, the game reuses the original recording IDs and shuffles the order. The results export is a PNG made from score labels. Song titles, artists, years and timelines stay on the in-app results page.

## Stack

Next.js App Router, React, TypeScript, Redux Toolkit, PostgreSQL and Drizzle. The interface uses the Candy Neon design system with Sora, vinyl discs, high-contrast controls, light and dark themes, and a reduced-motion setting inherited from the device.
