# Stav – Lightlock / knot-grid (18. 12. 2026)

Větev `release/v1` (sloučeno z `wp/core`), nic se nepushuje – vzdálený repozitář neexistuje (viz LOG). Nic není nasazeno.

## Hotovo
- Pravidlo + generátor + řešič s prvky (zrcadlo, sloup, hranol, oltář), 132 úrovní (`npm run levels`), denní úloha (UTC seed), plameny, mince, relikvie (17), nápovědy, ukládání, CrazyGames adaptér (Basic/Full), lokální adaptér, zvuk, EN/CS, celé UI (domů, hra, komnaty, relikvie, nastavení, výhra, intro prvků, pravidla).
- Testy: 37 unit, 30 e2e + 2 přeskočené (desktop + telefon), lint, typecheck, build, CG build – vše zelené lokálně.
- CI workflow `.github/workflows/ci.yml` (neověřeno na GitHubu).
- Kontroly: docs/reviews/v1-reviews.md (code review, QA, vizuální, kritik – manažerské průchody, ne nezávislé).
- Náhled: `preview-dist/` (relativní cesty, `npm run build:preview`), CG build `dist/crazygames/`.

## Opravy po kritice NEODESÍLAT (/home/claude/research/lightlock-kritika.md)
- B2 hotovo: denní úloha zamčená do konce Předsíně, prvky a velikost podle postupu hráče, zásoby `src/content/daily.json`.
- M1 hotovo: ≤ ⌊0,3·n⌋ prozrazených pečetí mimo 3 lekce (test nad každou úrovní i denní zásobou).
- M2 hotovo: každá špatná pečeť stojí plamen (stín nebo odebrání), plameny do 0, zlatá jen čistě.
- Výkon: 4× zpomalené CPU, 7×7: při hraní průměr 55 fps (1440×900) a 61 fps (390×844), v klidu 60 fps; dřív 20–30 fps.
- Minory: texty, CS tvary, 360 px → 44 px, zóny, hudba.
- B1 (obálky, video) a M3 (test s 5 lidmi, CG QA nástroj, Safari, Chromebook) zůstávají.

## Čeká
- Vytvořit privátní repozitář PetrStastny1/knot-grid → `git push -u origin main release/v1` → PR release/v1 → main → zelené CI (semgrep a gitleaks lokálně neověřeny).
- Nezávislý game-critic nad tímto buildem (hratelná verze) a Codex druhý názor na src/game/storage, src/game/logic/progress.ts, src/platform.
- Petr: potvrdit název Lightlock a plameny (LOG „k potvrzení“).
- Před odesláním: obálky a video (portal-submit), test první minuty s 5 lidmi.

## Otevřené body (minor)
- Telefon na šířku 38 px buňky.
- Na desktopu se panel postupu komnaty po dokončení komnaty neobnoví; oltář je na 7×7 málo výrazný (minory z kritiky mimo zadání).
- Archiv posledních 7 denních úloh a životy v denní úloze nejsou.
- app.ts je jeden velký řadič obrazovek.
