# Lightlock – kontrolní seznam pro CrazyGames (sekce A z `/home/claude/research/portal-strategy.md`)

Stav 18. 12. 2026, větev `release/v1`. Cíl je CrazyGames Basic Launch (Poki vyžaduje exkluzivitu, proto jen CG). Položky jen pro Poki jsou označené „P – netýká se“.
Značky: **OK** = ověřeno (důkaz vedle), **Petr** = musí ověřit člověk / reálné prostředí, **–** = netýká se.

Zkratky důkazů: `e2e:` = test v `e2e/`, `review` = `docs/reviews/2026-12-18-pre-submit.md` a snímky `review/2026-12-18-pre-submit/`, `LOG` = `docs/decisions/LOG.md`.

## A1. Velikost, načítání, výkon

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 1 | Úvodní stažení ≤ 50 MB | OK | `lightlock-crazygames.zip` 64 kB, rozbaleno 329 kB |
| 2 | Celkem ≤ 250 MB, ≤ 1500 souborů | OK | 5 souborů |
| 3 | ≤ 20 MB pro mobilní homepage | OK | 310 kB |
| 4 | P: pod 8 MB | – | (splněno i tak) |
| 5 | Načtení do 10 s | OK | 0,2–0,35 s do první desky (review) |
| 6 | P: odchod po 10 s | – | |
| 7 | Hratelné do 20 s | OK | hráč přistane rovnou v úrovni 1 |
| 8 | Jen relativní cesty | OK | `index.html`: `./assets/…`, `./favicon.svg` |
| 9 | Žádné externí požadavky | OK | jediný je CG SDK (`sdk.crazygames.com`), písma systémová, ikony v buildu |
| 10 | Postupné načítání | OK | celé 310 kB, není třeba |
| 11 | Plynulost na Chromebooku 4 GB | **Petr** | 4× zpomalené CPU: 55–61 fps při hraní (STATUS), reálný Chromebook neověřen |
| 12 | Stejné při 60/144/165 Hz | OK | animace přes CSS/WAAPI (čas), žádná fyzika po snímcích |
| 13 | Žádné chyby a pády | OK / **Petr** | konzole čistá kromě zablokovaného SDK v sandboxu (review); e2e hlídá chyby konzole; skutečné SDK v CG QA nástroji neověřeno |
| 14 | Chrome a Edge; Safari | OK / **Petr** | Chrome ověřen; Edge = Chromium; Safari/iOS neověřeno |
| 15 | Funguje bez úložiště (anonymní režim) | OK | e2e: `the game runs when storage is blocked` |
| 16 | P: bez debug kódu | – | (lint zakazuje `console.log`) |
| 17 | P: posun stránky | – | (`overscroll-behavior: none`) |

## A2. Zařízení, orientace, ovládání

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 18 | P: desktop + mobil + tablet | – | (hra je obojí) |
| 19 | P: funguje na výšku | – | (funguje) |
| 20 | P: 16:9 velikosti | – | |
| 21 | Desktop na šířku | OK | rozložení se třemi sloupci, `review/desk1366-*`, `desk1920-*` |
| 22 | Čitelnost při DPR 1, 800×450 až 1920×1080, mobil | OK | `review/desk800-01-first.png` (buňky 74 px), `tools/shots/sizes.mjs`; telefon 390 px 7×7 = 44 px |
| 23 | Orientace se nezamyká | OK | žádný `screen.orientation.lock`; ve formuláři zvolit obě |
| 24 | Safe-area | OK | `src/styles/app.css` `env(safe-area-inset-*)` |
| 25 | `user-select: none` na body | OK | `src/styles/app.css` řádek 5 (s prefixy) |
| 26 | Myš + klávesnice + dotyk, zařízení přes SDK | OK | `src/platform/crazygames.ts` `deviceType()` ze `systemInfo`; e2e: `keyboard.spec.ts`, projekt phone s dotykem |
| 27 | P: tablet ovládání | – | |
| 28 | P: pauza Esc/mezerník | – | |
| 29 | Žádné klávesy prohlížeče (Esc, Ctrl+W) | OK | klávesy: šipky, mezerník, Enter, S, X, M, Z, U, Backspace, H |
| 30 | Žádné vlastní tlačítko celé obrazovky | OK | v kódu není `requestFullscreen` |
| 31 | Intuitivní ovládání na všech zařízeních | OK / **Petr** | ťuknutí = pečeť, dlouhý stisk / pravý klik = značka, nápověda klávesnice na desktopu; ověřit testem s lidmi (M3) |

## A3. Zvuk

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 32 | iOS: `AudioContext.resume()` v gestu | OK | `src/game/feedback/audio.ts` `resume()` při vstupu; na iOS neověřeno (**Petr**) |
| 33 | Ztlumení v nastavení | OK | Nastavení: Zvuk, Hudba (`review`, `settings`) |
| 34 | Ztlumit při reklamě | OK | Full build: `adPlaying` → `applySettings()` v `src/ui/app.ts`; Basic reklamy nemá |
| 35 | P: ztlumení při reklamě | – | |
| 36 | Konzistentní zvuk | OK | syntetické zvuky + tichý dron a zvony (Web Audio), jedna paleta |

## A4. SDK a reklamy

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 37 | Basic: reklamy vypnuté | OK | LOG „Reklamy“; `rewardedAd`/`midgameAd` jen při `launch === 'full'` |
| 38 | Full: gameplayStart/Stop, reklamy jen přes SDK, AdBlock | OK (pro Full) | `src/platform/crazygames.ts`, unit `crazygames.test.ts` |
| 39 | P: pořadí událostí | – | |
| 40 | Midroll jen mezi úrovněmi | OK (Full) | jen mezi komnatami (`showSolved`, `chamberDone`) |
| 41 | P: commercialBreak | – | |
| 42 | Odměnová reklama dobrovolně, alternativa | OK (Full) | nápověda za mince nebo za reklamu, „Teď ne“ stejně velké jako tlačítko reklamy (`btn-ghost`) |
| 43 | P: tlačítko odměny | – | |
| 44 | Bannery | – | žádné bannery |
| 45 | Nebránit AdBlocku | OK | při chybě SDK hra běží dál (review: SDK zablokované, hra hratelná) |
| 46 | P: druhá měna | – | (jedna měna – mince) |
| 47 | Žádné nákupy | OK | nejsou |

## A5. Obsah, jazyk, odkazy, data

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 48 | 13+, ne pro děti | OK | dospělý tmavě zlatý chrámový styl, bez maskotů (obálky, review) |
| 49 | P: vhodné pro všechny | – | (splněno) |
| 50 | Angličtina výchozí, jazyk z `locale` SDK | OK | `detectLanguage(platform.locale(), …)`, EN výchozí, CS kompletní; e2e přepnutí jazyka |
| 51 | P: víc jazyků | – | |
| 52 | Originální název a obsah | OK / **Petr** | vlastní pravidlo (světlo + pečeti), název Lightlock: na CG/Poki/v obchodech nenalezen, na itch.io malá jam hra „LightLock“ (LOG, k potvrzení Petrem) |
| 53 | P: AI dokumentace | – | |
| 54 | P: přeplněné žánry | – | |
| 55 | Žádná propagace jiných her | OK | žádné odkazy |
| 56 | P: splash, odkazy | – | |
| 57 | Žádné externí přihlášení | OK | není |
| 58 | Osobní údaje mimo SDK | OK | nesbírá nic, jen `localStorage` / CG Data přes SDK |
| 59 | P: zásady ochrany soukromí | – | |
| 60 | P: ukládání | – | (ukládá automaticky; bez úložiště ukáže „Postup se neukládá“) |
| 61 | P: chat | – | |

## A6. UX, onboarding, kvalita

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 62 | Nový hráč rovnou ve hře | OK | první spuštění otevře úroveň 1 (video, `review/*-01-first.png`) |
| 63 | P: bez titulní obrazovky | – | (splněno) |
| 64 | Onboarding ve hře, obrázky místo textu | OK | kroužek na prvním tmavém poli, hra nemá životy (nejde prohrát), karty prvků s obrázkem |
| 65 | Tlačítka bez návnad | OK | |
| 66 | Jasný cíl, rychlá odezva | OK / **Petr** | počítadlo pečetí, okamžité paprsky; test první minuty s lidmi chybí (M3) |
| 67 | Jednotný styl, název a obrázky odpovídají hře | OK | `submission/lightlock-obalky-vs-hra.jpg` |
| 68 | P: barevnost | – | (známé riziko tmavé palety, obálky co nejjasnější) |
| 69 | P: milníky, cíle | – | (komnaty, relikvie, denní poklad) |

## A7. Obálky, video, metadata

| # | Požadavek | Stav | Důkaz |
|---|---|---|---|
| 70 | 3 obálky 1920×1080, 800×1200, 800×800 | OK | `submission/covers/lightlock-{landscape-1920x1080,portrait-800x1200,square-800x800}.{png,jpg}` |
| 71 | Jen název, bez rámečku, ikon, cizích motivů, rozmazání | OK | jediný text „LIGHTLOCK“, pochodně bez čísel, render ve 2× a zmenšení (ostré) |
| 72 | Video 15–20 s, ≤ 50 MB, 1080p na šířku i na výšku (2:3), bez zvuku, kurzoru, černých přechodů, zrychlení, začíná obálkou | OK | `submission/video/lightlock-gameplay-landscape-1920x1080.mp4` (15,9 s, 9,3 MB), `…-portrait-1080x1620.mp4` (15,4 s, 8,1 MB); H.264, bez audio stopy, první snímek = obálka, nejtmavší snímek jas 29/255, záznam v reálném čase |
| 73 | P: čtvercová miniatura bez textu | – | (šlo by udělat ze čtvercové obálky bez titulu) |
| 74 | P: animovaná miniatura | – | |
| 75 | Popis, ovládání, obálky, videa | OK | `submission/STORE.md` |
| 76 | Jedno ohnisko, výrazný název, žánr na první pohled | OK | deska s paprsky jako ohnisko, titul ve zlatě; malé náhledy v `lightlock-obalky-vs-hra.jpg` |

## Před odesláním zbývá (nejdřív 10. 1. 2027)

1. Repozitář na GitHubu, push `release/v1`, PR do `main`, zelené CI (STATUS „Čeká“).
2. M3: test první minuty s 5 lidmi; zip v CG QA nástroji se skutečným SDK; iPhone Safari; slabý notebook/Chromebook.
3. Nová nezávislá kontrola (game-critic, nový agent) nad tímto zipem s verdiktem ODESLAT.
4. Petrovo výslovné „ano“ k tomuto konkrétnímu buildu (portal-submit krok 4); potvrdit název Lightlock.
5. Obálky a videa vyrobit znovu, pokud se build do odeslání změní: `npm run build:preview`, `npx vite preview --outDir preview-dist`, pak `node tools/store/covers.mjs <url> submission/covers`, `node tools/store/game-shots.mjs <url> submission/screenshots`, `node tools/store/video.mjs <url> submission/covers submission/video`, `python3 tools/store/compare.py submission submission/lightlock-obalky-vs-hra.jpg`.
