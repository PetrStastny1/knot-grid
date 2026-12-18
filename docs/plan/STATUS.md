# Stav – Lightlock / knot-grid (18. 12. 2026, balíček pro CrazyGames)

## Opravy po druhém názoru Codexu (18. 12. 2026)
- Větev `fix/codex-review` z `origin/main` (fbe5b12), pushnutá, nesloučená. Nálezy: /home/claude/research/codex-review-2026-12-18.md (Lightlock + Cross-repo).
- Hotovo: uložení v2 s migrací v1 (fixtura `src/game/storage/fixtures/save-v1-4981457.json` zapsaná kódem 4981457), obnova po polích + záloha `save.backup`, odměněná nápověda vázaná na desku, omezené čekání na reklamu bez odměny, odmítnutí staršího data denní úlohy. Rozhodnutí v LOG.
- Kontroly: lint, typecheck, 49 unit, build, celá e2e sada (42 včetně 3 přeskočených) zelené lokálně; CI na větvi neověřeno.
- Zbývá: review/merge Petrem; `submission/lightlock-crazygames.zip` je z buildu před opravami, před odesláním přestavět.

Větev `release/v1` je pushnutá na origin (PetrStastny1/knot-grid), nesloučeno. Opravy po Codexu na `fix/codex-review`. Nic není nasazeno.

## Herní UI (18. 12. 2026)
- Návrh `docs/design/variants/game-ui/mockup.png`, porovnání před/po `/mnt/user-data/outputs/lightlock-game-ui.jpg`.
- Medailon HRÁT, dlaždicová tlačítka, mapa komnat, horní lišta v jednom řádku, výhra s paprsky, jiskry a rozzáření dlaždic; 800×450 má domovskou obrazovku ve dvou sloupcích, krátké telefony skryjí dveře.
- Výkon (4× zpomalené CPU, 7×7, dev server, headless): medián 60 fps v 2 ze 3 běhů jako před změnou (u staré verze 3 ze 4); první verze jisker měla 30.
- Kontroly: lint, typecheck, 40 unit, build, 35 e2e + 3 přeskočené.

## Úvod po vrstvách (18. 12. 2026, po testu se skutečnými lidmi)
- Petr i kamarád hráč úvod vůbec nepochopili („kliknu na 4 tečky“). Opraveno: 3 lekce (zóny 3×3 → nedotýkání 4×4 → světlo 4×4), cíl jednou větou EN/CS a živý seznam Zóny n/N · Bez dotyku · Vše svítí v celé Předsíni, ruka na první ťuk, sytější zóny, lekce bez trestu. Detaily v LOG.
- „Tečky“ = uhlíky na polích bez světla; stará úroveň 1 je měla na všech 4 pečetích → prozrazené řešení. Výhra sama vadná nebyla (test s nezávislým rozhodčím nad všemi úrovněmi).
- Simulace prvních 15 s na 390×844: `tools/onboarding/first-15s.mjs`; storyboard `/mnt/user-data/outputs/lightlock-onboarding.jpg`.
- Testy: 40 unit, 35 e2e + 3 přeskočené (jeden běh pod zátěží měl 2 timeouty v „home shows the daily treasure“, opakovaný běh čistý), lint, typecheck, build.
- Pořád platí M3: test s 5 lidmi, kteří hru neviděli – teď hlavně: pochopí lekci 3 (světlo) do 15 s?

## Hotovo
- Pravidlo + generátor + řešič s prvky (zrcadlo, sloup, hranol, oltář), 132 úrovní (`npm run levels`), denní úloha (UTC seed), plameny, mince, relikvie (17), nápovědy, ukládání, CrazyGames adaptér (Basic/Full), lokální adaptér, zvuk, EN/CS, celé UI (domů, hra, komnaty, relikvie, nastavení, výhra, intro prvků, pravidla).
- Testy: 37 unit, 33 e2e + 3 přeskočené (desktop + telefon), lint, typecheck, build, CG build – vše zelené lokálně.
- CI workflow `.github/workflows/ci.yml` (neověřeno na GitHubu).
- Kontroly: docs/reviews/v1-reviews.md (code review, QA, vizuální, kritik – manažerské průchody, ne nezávislé).
- Náhled: `preview-dist/` (relativní cesty, `npm run build:preview`), CG build `dist/crazygames/`.

## Opravy po kritice NEODESÍLAT (/home/claude/research/lightlock-kritika.md)
- B2 hotovo: denní úloha zamčená do konce Předsíně, prvky a velikost podle postupu hráče, zásoby `src/content/daily.json`.
- M1 hotovo: ≤ ⌊0,3·n⌋ prozrazených pečetí mimo 3 lekce (test nad každou úrovní i denní zásobou).
- M2 hotovo: každá špatná pečeť stojí plamen (stín nebo odebrání), plameny do 0, zlatá jen čistě.
- Výkon: 4× zpomalené CPU, 7×7: při hraní průměr 55 fps (1440×900) a 61 fps (390×844), v klidu 60 fps; dřív 20–30 fps.
- Minory: texty, CS tvary, 360 px → 44 px, zóny, hudba.
- B1 hotovo: obálky 1920×1080, 800×1200, 800×800 a videa 1920×1080 a 1080×1620 (2:3 podle docs CG) ze skutečného buildu, nástroje `tools/store/`, balíček `submission/`.
- M3 (test s 5 lidmi, CG QA nástroj se skutečným SDK, Safari, Chromebook) zůstává – jen Petr / lidé.

## Balíček k odeslání (submission/)
- `lightlock-crazygames.zip` (Basic, 60 kB), `covers/`, `video/`, `screenshots/`, `lightlock-obalky-vs-hra.jpg`, `STORE.md` (EN texty), `CHECKLIST.md` (sekce A strategie → důkazy).
- Obrázky, videa a zip nejsou v gitu (`.gitignore`), vyrábí je `tools/store/*` z buildu.
- Kontrola před odesláním: docs/reviews/2026-12-18-pre-submit.md – NEODESÍLAT zatím (jen M3 + chybí nezávislý agent), jinak bez blockeru.

## Čeká
- Vytvořit privátní repozitář PetrStastny1/knot-grid → `git push -u origin main release/v1` → PR release/v1 → main → zelené CI (semgrep a gitleaks lokálně neověřeny).
- Nezávislý game-critic (nový agent) nad `submission/lightlock-crazygames.zip` v režimu „kontrola před odesláním“. Codex druhý názor proběhl, nálezy opravené na `fix/codex-review`.
- Odeslání na CrazyGames nejdřív 10. 1. 2027, jen přes portal-submit a po Petrově „ano“.
- Petr: potvrdit název Lightlock a plameny (LOG „k potvrzení“).
- Před odesláním: obálky a video (portal-submit), test první minuty s 5 lidmi.

## Otevřené body (minor)
- Telefon na šířku 38 px buňky.
- Dveře po každé výhře (~1 s navíc), prázdno kolem malých desek na telefonu, zvuk mincí dozní na další obrazovce (docs/reviews/2026-12-18-pre-submit.md).
- Archiv posledních 7 denních úloh a životy v denní úloze nejsou.
- app.ts je jeden velký řadič obrazovek.
