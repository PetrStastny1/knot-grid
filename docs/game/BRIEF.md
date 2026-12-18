# Lightlock – game brief (v1)

Working title **Lightlock** (k potvrzení, see LOG). Repository name stays `knot-grid`. The rule family was called "Torchlight" in the design phase; that name is never used in the game (existing game series).

## Rule
Each board is a temple floor of n×n tiles split into n zones. Torches on the edge shine straight in.
1. Put exactly one seal in every zone.
2. Seals never touch, not even diagonally.
3. A seal stops the light. Every floor tile that is not a seal must be lit.
4. A torch with a number lights exactly that many tiles before a seal stops it.

Elements added during the campaign, each introduced alone on a small board with a wordless intro card:
| Level | Element | Rule |
|---|---|---|
| 6 | counting torch | number = tiles lit before a seal stops the beam (never shown for a beam that crosses the whole board) |
| 12 | mirror | turns the beam 90° |
| 31 | pillar | stops the beam, needs no light, holds no seal |
| 51 | prism | splits the beam to both sides |
| 71 | altar | floor tile that holds no seal and needs light from two beams |

Every shipped level has exactly one solution reachable by deduction (unit test). The view shows the consequence of every move at once: beams shorten, tiles behind a seal fall into darkness, broken rules turn red.

## Free answers
After the three wordless lessons, at most 30 % of a level's seals (⌊0.3·n⌋) may be given away without deduction: seals on tiles no torch reaches on the empty board plus seals a reach number pins directly. The generator rejects anything above (`maxGiven`), a unit test checks every level and pooled treasure.

## Flames (reward deduction, not trial)
Flames are the score of a solve. Every wrong seal (one that is not in the solution) costs one flame, once per placement: as soon as it visibly breaks a rule (a *shadow*: two seals in a zone or touching, a numbered torch starved, a dark tile that can no longer take a seal) or, if the board never showed it, when it leaves the board (tap, mark, undo or a hint removing it). Flames go down to 0, so trial and error always costs. A hint caps the result at 2. 3 flames = gold edition. Shown to the player in one line: "Every wrong seal costs a flame, whether it casts a shadow or you take it back. A hint caps at two." No lives, no blocking.

## Campaign
12 chambers × 10 levels (120, phone and desktop, max 7×7) + Grand Vault 12 × 8×8 (desktop/large screens only, opens after 4 chambers). Curve from `src/game/logic/campaign.ts`: three 4×4 lessons, 5×5 from level 4, the first trial deduction at level 8, then mixes of elements with rising trial-deduction depth (tier2 up to 9). Completing a chamber gives its relic, 50 coins and a hint; the next chamber starts with one tap (midgame ad only here, Full Launch).

## Daily treasure
Unlocks after the first chamber (home shows "Opens after the Antechamber"). One puzzle per UTC date and player stage, using only elements the player has met in solved levels: stage 0 (numbers only) a 6×6 with tier2 1–2, stage 1 (mirrors known) a light 7×7 (tier2 1–2), stage 2 (pillars known) the full 7×7 (tier2 1–4) rotating through six element recipes. Puzzles come from pre-generated pools (`src/content/daily.json`, 9 pools × 30) and the date picks pool, puzzle and one of 8 rotations/reflections; an element first seen in a treasure would get its intro card. Streak of consecutive UTC days; streak relics at 3, 7, 14, 30 days. Shown on the home screen and on every win screen. Result can be copied as text (date, flames, time, streak), no links.

## Economy (one currency)
Coins: 10 for a first solve + 5 per flame gained (best result counts); chamber +50; daily 30 + 10 per flame. Hints: start with 3, +1 per chamber, buy for 60 coins, or a rewarded video (Full Launch only, always optional, a same-size "Not now" button). A hint removes a wrong seal or places the next deducible seal.

## Screens
Home (logo, temple door with a lit board, Continue, Treasure of the day, Chambers, Relics, coins, settings), Play (board, seals/flames/coins, rule strip → rules sheet, Undo / Seal / Mark / Hint; desktop side panels with rules, chamber progress, tools, keyboard help, chamber relic), Chambers list + level grid, Relic album, Settings (sound, reduce motion, language auto/EN/CS, restart, home), Solved (doors open, flames, coins fly, relic reveal on chamber end, daily strip), Out-of-hints sheet, New-element intro.

A brand-new player lands directly in level 1 (no title screen); everyone else on Home.

## Controls
Tap = seal (or mark with the Mark tool); long-press or right-click = mark. Desktop keyboard: arrows move, Space/Enter/S seal, X/M mark, Z/U/Backspace undo, H hint. Esc is not used.
