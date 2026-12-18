# Plan v1 – Lightlock for CrazyGames Basic Launch

Goal: a complete, polished v1 ready for CrazyGames Basic Launch (submission from 10 Jan 2027, done by ~6 Jan). Integration branch `release/v1`, PR into `main`, nothing deployed.

## Acceptance criteria (whole)
1. Rule, elements, flames, campaign and daily as in docs/game/BRIEF.md; every shipped level and 45 consecutive dailies have exactly one solution (unit tests).
2. Curve: ≤3 levels 4×4; first trial deduction by level 10; mirror at 12–15; next elements 15–20 levels apart (unit test).
3. Wordless onboarding: new player lands in level 1, dark tiles = seals, pointer ring; level 1 solvable in <30 s (e2e).
4. Light is the hero: glowing animated beams, darkness as a black void with an ember, zones as muted patterned floor, the whole chamber lights up on a win (visual review).
5. Phone portrait: 7×7 cells ≥44 px at 390×844 (e2e); desktop up to 8×8; keyboard play on desktop (e2e); touch on mobile.
6. Rewards: coins, flames/gold, relic album (17), hints (limited, earnable, buyable, rewarded video only on Full Launch), undo, mark tool.
7. Daily treasure: UTC seed, streak, visible on home and every win, copyable result.
8. Save in localStorage behind try/catch, versioned, corrupt data → fresh save; game runs with storage blocked (unit + e2e).
9. EN default + CS; language from portal locale, browser, or settings.
10. CrazyGames adapter: loading start/stop, gameplayStart on first input / stop on pause, menus and solve, never twice in a row, happytime on chamber completion and a gold daily, rewarded hint and midgame between chambers (Full Launch build only), mute from portal settings; local adapter for dev; relative paths; no external requests besides the SDK.
11. Web Audio sound with mute; game feel (beam ignite, seal thud, flame loss, solve flourish, coin flight, relic reveal); reduced motion (system and setting).
12. No console errors in the first-minute flows on phone and desktop (e2e). CI: lint, typecheck, test, build, CrazyGames build, e2e.

## Packages and waves
The run had no subagent tool, so the manager did each package and each review as separate passes (LOG).
- Wave 1 `wp/core`: logic, generator with elements, campaign, daily, progress, save, platform adapters, unit tests.
- Wave 2 (same branch, after the critic's mandatory changes): UI, board, styles, audio, i18n, e2e, CI.
- Reviews: code review, QA, visual review vs approved look and top CrazyGames puzzle games, game-critic "hratelná verze" (docs/reviews/).
