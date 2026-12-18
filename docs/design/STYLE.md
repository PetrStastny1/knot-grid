# Style bible – direction 1 "dark temple in torchlight" (approved by Petr via the director, 17. 12. 2026)

Reference screens: docs/design/approved/ (mockup), tokens: src/styles/tokens.css (single source).

## Principles
1. **Light is the hero.** Beams are the brightest thing on screen: warm white core, gold body, wide soft glow, a slow shimmer. Everything else is calmer.
2. **Darkness is a void.** Unlit floor is near-black, sunk with an inner shadow, with one pulsing ember (orange; red when it can no longer be sealed). Never a tinted zone colour.
3. **Zones are floor mosaics, not paint.** Desaturated stone tones (34 % zone colour on dark stone, 72 % when lit) plus a distinct pattern per zone (dots, hatches, grid, rings, checks), thick dark seams between zones. Readable without colour.
4. **Premium, adult, quiet.** Basalt, umber, aged gold; serif display type for titles, system sans for UI. No cartoon outlines, no mascots.

## Palette
Background #0b0907 → #2b2219 radial; panels rgba(32,27,21,.78) with gold hairlines (rgba(232,200,140,.16/.34)); gold #d9b26a / #f6dba0; text #f3ebde / #bfb099 / #8a7d6c; danger #ef7a62; ok #9fd59a; beam #ffd98a / core #fff4d6.

## Type
Display: Iowan Old Style, Palatino, Book Antiqua, Georgia (system serif). UI: -apple-system, system-ui, Segoe UI, Roboto (no SF Pro bundling, no web fonts).

## Components
Round icon buttons 44 px; primary gold pill 56 px with sheen; ghost pills 52 px; chips 34 px; tool buttons 60 px; sheets 26 px radius on grained gradient. Icons: Lucide only.

## Layout
Phone portrait: header, status chips (seals, flames, coins), board centred with chamber progress under it, rule strip (opens rules sheet), 4 tools. Board rim 0.56 cell so 7×7 keeps ≥44 px cells at 390 px. Desktop ≥1000×560: left panel (rules + chamber progress), board, right panel (tools, keyboard help, chamber relic). Home: phone stacked; desktop actions left, temple door right.
