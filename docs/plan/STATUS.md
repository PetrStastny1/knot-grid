# Stav – Knot Grid (17. 12. 2026)

Větev `design/proposals` (první commit na `main`). Nic se nepushuje, nic není nasazeno.

## Hotovo
- A) 3 pravidla + generátory a řešiče (`src/rules/`, `src/engine/patterns.ts`), statistiky `docs/plan/GENERATOR.md` (150 seedů na velikost a cíl, 0 nejednoznačných), kritika `docs/game/RULES.md`.
- B) Hratelné prototypy 3 × 5 úrovní (`proto/`), ověřeno Playwrightem: všech 30 průchodů (telefon + desktop) skončí výhrou, 0 chyb v konzoli (`tools/proto-check.mjs`).
- C) 3 vizuální směry (`docs/design/variants/a|b|c`, screenshoty v každé složce), kontaktní archy `/mnt/user-data/outputs/kg-smer-1..3.jpg`, `docs/design/assets/ASSETS.md`.
- D) `proto-dist/index.html` (relativní cesty, `npm run build:proto`).

## Čeká
- Petr: výběr pravidla (doporučeno 1 Torchlight) a vizuálního směru (doporučen 1).
- Pak: nezávislý game-critic nad prototypem, BRIEF.md (skill game-design), STYLE.md/FEEL.md z vybraného směru, plán balíčků.

## Otevřené body
- 8×8 na telefonu: buňka ~38–40 px (pod 44 px) – řešit menším okrajem pochodní nebo max 7×7 na telefonu na výšku.
- Mockupy jen ve světlém/tmavém režimu podle směru, tmavý režim směrů 2–3 nevznikl.
