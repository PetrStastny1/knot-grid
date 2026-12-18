# v1 reviews (18. 12. 2026)

This run had no tool for spawning subagents (no reviewer, QA, visual-reviewer or game-critic agents) and no Codex CLI. Each review below was done by the project manager as a separate, explicit pass after the code was committed, against `.handoff/TASK.md` / docs/plan/PLAN.md. **They are not independent.** The independent game-critic review the director ran on the prototype (`/home/claude/research/knotgrid-kritika.md`) was applied as mandatory criteria; an independent re-run on this build is still required (see REPORT).

## Code review (diff `cae056e..HEAD`, without levels.json and the lockfile)
Found and fixed:
- [major] Board diffed seals against the same mutable Set, so new seals never rendered (fixed: board keeps its own copy).
- [major] Gameplay kept running while the out-of-hints sheet was open (CG: stop in menus) – fixed, resumes on close.
- [major] Board sized before layout settled on some desktop sizes (7×7 at 1031×580 got 38 px cells) – ResizeObserver refit.
- [minor] happytime fired on a replayed daily – now only when the result counts.
- [minor] Stale unfinished daily boards accumulated in the save – pruned on start.
- [minor] Space/Enter on a focused toolbar button placed a seal instead of pressing the button – fixed.
Open (minor): `tickClock` interval keeps running on non-home screens (cheap, harmless); app.ts is one ~1000-line controller (screens could be split later).

## QA (Playwright, desktop 1366×768 and phone 390×844; scripted size sweep)
- e2e suite 24 cases (22 run, 2 desktop-only skipped on phone): first minute (dark tiles = seals, pointer, solve <30 s, next), 44 px cells on 7×7 phone, flame loss + undo, reload persistence, blocked storage, daily solve + streak + copy, chambers/levels/relics/settings/language, mirror intro at level 12, chamber completion → relic → next chamber, hints + buying, keyboard-only solve, keyboard help. All pass; no console errors.
- Unit tests 27: every one of 132 shipped levels has exactly one solution and is solvable by deduction; 45 dailies unique; curve schedule; progress, flames, streak, save corruption and blocked storage; CrazyGames adapter against a fake SDK (no duplicate gameplay events, nothing before init, Basic Launch has no ads, rewarded only on finish, SDK errors and blocked SDK survive, portal mute).
- Size sweep (7×7 daily): 800×450 45 px, 1031×580 48 px, 1920×1080 80 px, 390×844 ≥44 px, 768×1024 80 px; no overflow. Below target: 360×640 phone 40 px, 844×390 phone landscape 38 px (open, minor).
- CrazyGames build: relative paths only, 188 KB total, only external request is the CG SDK script.

## Visual review (vs docs/design/approved, STYLE.md, and leading CrazyGames puzzle games: Find The Cow, Hexa Stack, Screw Out)
Fixed during the pass: light made the hero (13 % cell beams, warm core, glow, shimmer), darkness as a black void with ember (red when doomed), zones as desaturated patterned mosaics (no ring pattern that could be mistaken for an altar), whole board lights up on a win + spark burst + door bloom, gold relic icons in the album, numbered chamber progress on desktop, desktop home grid (logo no longer spills under the door), short-landscape layout for 800×450 iframes.
Compared with the top CG puzzle games: they are brighter and more saturated (Hexa Stack, Screw Out) – Lightlock deliberately stays dark/premium (approved direction); the risk (Poki notes dark palettes convert worse; CG measures cover CTR) remains and is to be answered with a bright, beam-heavy cover. Phone play screen has generous empty space above and below small boards (4×4–5×5); acceptable, minor.

## Game critic – "hratelná verze" (manager pass, not independent)
Playthrough of levels 1–12 on phone and desktop (`tools/shots/playthrough.mjs`, shots in docs/reviews/shots/).
**Verdict: Jádro funguje.** Level 1 is solved by tapping the four dark tiles (pointer ring helps), level 5 shows a wrong seal immediately (red embers, flame lost), level 6 introduces counting torches with an intro card, level 8 needs the first trial deduction, level 12 introduces mirrors. The critic's mandatory changes 1–5 are implemented (light hero, curve, flames, darkness readability, name). Remaining risks: (1) the trial tap is still informative – flames make it cost, but a player who ignores flames can still poke; (2) numbered torches appear in most levels from 6 on (needed for uniqueness at this generator setting); (3) dark palette vs CTR; (4) no 7-day daily archive and no daily lives yet (critic suggestions, not done).
