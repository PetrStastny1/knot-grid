# Stav – Lightlock / knot-grid (18. 12. 2026)

Větev `release/v1` (sloučeno z `wp/core`), nic se nepushuje – vzdálený repozitář neexistuje (viz LOG). Nic není nasazeno.

## Hotovo
- Pravidlo + generátor + řešič s prvky (zrcadlo, sloup, hranol, oltář), 132 úrovní (`npm run levels`), denní úloha (UTC seed), plameny, mince, relikvie (17), nápovědy, ukládání, CrazyGames adaptér (Basic/Full), lokální adaptér, zvuk, EN/CS, celé UI (domů, hra, komnaty, relikvie, nastavení, výhra, intro prvků, pravidla).
- Testy: 27 unit, 24 e2e (desktop + telefon), lint, typecheck, build, CG build – vše zelené lokálně.
- CI workflow `.github/workflows/ci.yml` (neověřeno na GitHubu).
- Kontroly: docs/reviews/v1-reviews.md (code review, QA, vizuální, kritik – manažerské průchody, ne nezávislé).
- Náhled: `preview-dist/` (relativní cesty, `npm run build:preview`), CG build `dist/crazygames/`.

## Čeká
- Vytvořit privátní repozitář PetrStastny1/knot-grid → `git push -u origin main release/v1` → PR release/v1 → main → zelené CI (semgrep a gitleaks lokálně neověřeny).
- Nezávislý game-critic nad tímto buildem (hratelná verze) a Codex druhý názor na src/game/storage, src/game/logic/progress.ts, src/platform.
- Petr: potvrdit název Lightlock a plameny (LOG „k potvrzení“).
- Před odesláním: obálky a video (portal-submit), test první minuty s 5 lidmi.

## Otevřené body (minor)
- 360 px telefon 40 px buňky, telefon na šířku 38 px.
- Čísla pochodní jsou od úrovně 6 skoro v každé úrovni.
- Archiv posledních 7 denních úloh a životy v denní úloze nejsou.
- app.ts je jeden velký řadič obrazovek.
