# Report v1 – Lightlock (repo knot-grid), 18. 12. 2026

## K potvrzení (Petr)
- Název **Lightlock** (místo Knot Grid / Torchlight), plameny za čisté řešení, nové prvky sloup/hranol/oltář – docs/decisions/LOG.md.

## Hotovo
Kompletní v1 podle docs/plan/PLAN.md (kritéria 1–12) a docs/game/BRIEF.md: 120 úrovní v 12 komnatách + 12 úrovní 8×8 pro velké obrazovky, každá s jediným řešením; denní poklad se sérií; plameny, mince, 17 relikvií, nápovědy; CrazyGames adaptér (Basic bez reklam, Full s rewarded/midgame); EN/CS; zvuk; reduced motion. Povinné změny z nezávislé kritiky 1–5 zapracované.

## Kontroly
- Lokálně zelené: lint, typecheck, 27 unit testů, build, CG build (188 kB, relativní cesty), 24 e2e (desktop 1366×768 + telefon 390×844, bez chyb v konzoli).
- Code review, QA, vizuální kontrola, kritik: docs/reviews/v1-reviews.md – dělal je manažer jako oddělené průchody (subagenti ani Codex v běhu nebyli), nejsou nezávislé.
- Pull request a CI: **nevznikly** – repozitář PetrStastny1/knot-grid nešlo z této session vytvořit (403). CI workflow je připravený, na GitHubu neověřený (semgrep a gitleaks lokálně nešly spustit).

## Neověřeno
Skutečné CrazyGames SDK (jen fake SDK v testech), Safari/iOS, slabý Chromebook, CI na GitHubu, nezávislý kritik nad v1, Codex druhý názor na ukládání/odměny/reklamy.

## Otevřené body
Viz docs/plan/STATUS.md (minor: 360 px telefon 40 px buňky, hodně čísel na pochodních, bez archivu denních úloh).

## Doplněk 18. 12. 2026 – balíček pro CrazyGames

- Obálky (3), videa (na šířku 1920×1080, na výšku 1080×1620), srovnání obálek se hrou, CG zip, EN texty a kontrolní seznam jsou v `submission/` (viz `submission/CHECKLIST.md`).
- Opraveno: panel postupu komnaty na desktopu se po výhře obnoví; oltář je výrazný a ukazuje počet paprsků (dvě objímky), paprsky už nekreslí přes oltář; „Auto“ v nastavení; létající mince se při další úrovni uklidí. Nové e2e testy na panel a oltář.
- Kontrola před odesláním (oddělený průchod manažera, ne nezávislý agent): `docs/reviews/2026-12-18-pre-submit.md`, verdikt NEODESÍLAT zatím – jediný otevřený major je M3 (lidé, CG QA nástroj, Safari, Chromebook).
- Kontroly lokálně: lint, typecheck, 37 unit, 33 e2e + 3 přeskočené, build, CG build. CI na GitHubu neověřené (repozitář neexistuje).

## Doplněk 18. 12. 2026 – první minuta po testu s lidmi

- Signál: Petr i kamarád hráč nepochopili hru vůbec; kamarád navíc vyhrál ťukáním na „tečky“. Tečky = uhlíky na polích, kam nesvítí žádná pochodeň; stará úroveň 1 je měla na všech čtyřech pečetích, takže byla řešením zadarmo. Pravidlo výhry vadné není – nový test s nezávislým rozhodčím ho ověřuje nad všemi 132 úrovněmi.
- Nově: lekce 1 jen zóny (3×3), lekce 2 nedotýkání (4×4), lekce 3 světlo (4×4, 1–2 tmavá pole); cíl jednou větou a živý seznam pravidel v Předsíni; ruka na první ťuk; sytější zóny a silnější hranice; lekce nestojí plameny; na úvodu „Lightlock · Tři krátké lekce“.
- Simulace prvních 15 s (390×844): lekce 1 vyřešená za ~10 s jen podle textu a ruky (PASS), lekce 2 cíl jasný a chyba se ukáže červeně (PASS pro pochopení, naivní hráč ale do 15 s nevyřeší – je to už hádanka), lekce 3 mimo 15 s (neověřeno lidmi).
- Kontroly: lint, typecheck, 40 unit, build, 35 e2e + 3 přeskočené. Náhled `/tmp/lightlock-dist` (relativní cesty), storyboard `/mnt/user-data/outputs/lightlock-onboarding.jpg`.

## Doplněk 18. 12. 2026 – herní UI

- Po připomínce „vypadá to jako webový formulář“: hmatatelná tlačítka, ikony napřed, medailon HRÁT, mapa komnat, kompaktní lišta, slavnostnější výhra, jiskry a rozzáření dlaždic. Tokeny, přístupnost (tlačítka s textem/aria-label, reduced motion vypíná efekty) zůstávají.
- Porovnání před/po: `/mnt/user-data/outputs/lightlock-game-ui.jpg`; návrh: `docs/design/variants/game-ui/mockup.png`.
- Kontroly: lint, typecheck, 40 unit, build, 35 e2e + 3 přeskočené; snímky při hraní na úrovni před změnou (viz STATUS).
- Opraven křehký e2e test denní úlohy (počet nápověd podle velikosti desky, ne pevně 7).

