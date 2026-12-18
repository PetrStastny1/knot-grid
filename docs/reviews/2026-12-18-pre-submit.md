# Lightlock – kontrola před odesláním (CrazyGames), 18. 12. 2026

Režim game-critic „kontrola před odesláním“ podle `claude/agents/game-critic.md`.

**Nezávislost:** tento běh neměl nástroj pro spuštění samostatného subagenta. Kontrolu proto udělal manažer jako oddělený průchod: hrál jen hotový portálový build `dist/crazygames/` (stejný obsah jako `submission/lightlock-crazygames.zip`) jako nový hráč, bez znalosti diffu. Není to nezávislý kritik ve smyslu `portal-submit` kroku 2. Před odesláním ho musí zopakovat nový agent nebo člověk (viz verdikt).

Podklady: build `release/v1`, obálky `submission/covers/`, videa `submission/video/`, srovnání `submission/lightlock-obalky-vs-hra.jpg`, snímky `review/2026-12-18-pre-submit/` (mimo git), předchozí nezávislá kritika `/home/claude/research/lightlock-kritika.md`.

## Co jsem hrál

- Desktop 1366×768 a 1920×1080 (myš), 800×450 (nejmenší iframe CG), telefon 390×844 (dotyk, DPR 2).
- Nový hráč bez uložené hry: úrovně 1–13 (celá Předsíň a začátek Síně zrcadel), v úrovni 7 schválně špatná pečeť a Undo, odhalení relikvie po úrovni 10, úvodní karty prvků (počítající pochodeň, zrcadlo).
- Pozdní komnata s oltářem (Obsidian Maze 1) na desktopu i telefonu, nastavení, domovská obrazovka po postupu.
- Načtení: 0,2–0,35 s do první desky. Velikost buildu 310 kB (zip 60 kB), 5 souborů, relativní cesty.
- Konzole: jediná chyba je zablokovaný požadavek na `sdk.crazygames.com` (sandbox nepouští síť na CG). Hra běží dál bez SDK. Skutečné SDK v iframe CG ověřené není.

## Stav nálezů z předchozí kritiky

| Nález | Stav |
|---|---|
| B1 obálky a video | **Hotovo.** 3 obálky z reálné desky, 2 videa 15–16 s, viz níže. |
| B2 denní úloha pro nové hráče | Hotovo (dříve), ověřeno e2e testy. |
| M1 prozrazené pečeti | Hotovo (dříve), test nad každou úrovní. |
| M2 plameny | Hotovo (dříve), v úrovni 7 špatná pečeť zčervená a stojí plamen. |
| M3 lidé, CG QA nástroj, Safari, Chromebook | **Otevřené.** Agent to udělat nemůže. |
| Minor: panel postupu na desktopu | **Opraveno:** po výhře ukazuje 1/10 a dílek zezlátne (e2e test). |
| Minor: oltář málo výrazný | **Opraveno:** kamenný disk se zlatým prstencem nad paprsky a dvěma objímkami, které se rozsvítí podle počtu paprsků (e2e test). Příčina byla i v CSS: `filter` u hotové zóny dával paprsky nad oltář. |
| Minor: „Automatic“ nalepené v nastavení | **Opraveno:** „Auto“ a větší mezera. |
| Ostatní minory (texty, CS tvary, 360 px, zóny, hudba) | Hotovo (dříve). |

## Obálky a video proti hře

- Obálky 1920×1080, 800×1200, 800×800 ukazují skutečnou desku úrovně Gallery of Masks 8 (6×6, dvě zrcadla) v okamžiku před poslední pečetí: paprsky, zlaté pečeti, jedno tmavé pole s žhnoucí tečkou. Pozadí je herní chrám (sloupy, šum), titul je herní logo. Jediný text je „LIGHTLOCK“. Pochodně bez čísel záměrně, aby na obálce nebyl jiný text.
- Srovnání vedle snímků hry (`submission/lightlock-obalky-vs-hra.jpg`): barvy, deska, pochodně, pečeti i písmo titulu odpovídají hře na desktopu i telefonu. Obálka neslibuje jinou hru.
- Čitelnost v malém (240×135, 140×210, 160×160): deska a paprsky jsou čitelné, titul čitelný. Na šířku je titul v malém nejslabší.
- Video na šířku 1920×1080 (15,9 s) a na výšku 1080×1620 (15,4 s; dokumentace CG chce na výšku 1080p v poměru 2:3, ne 9:16): H.264, bez zvukové stopy, začíná statickou obálkou (rozdíl prvního snímku proti obálce < 2/255), skutečná rychlost, bez kurzoru (ťuknutí ukazuje zlatý kroužek), bez černých přechodů (nejtmavší snímek má průměrný jas 29/255, jsou to hnědé chrámové dveře ze hry), bez textu mimo UI hry. Obsah: první úroveň nového hráče, deska z obálky se rozsvítí celá, otevření Předsíně s relikvií.

## Nálezy

- **[major] M3 trvá – první minuta na lidech a reálné prostředí.** Nikdo kromě agentů hru nehrál, nikdo ji nespustil v CG QA nástroji se skutečným SDK, na Safari/iOS ani na slabém Chromebooku. CG hodnotí ručně a pak metrikami, tohle je jediné větší riziko, které zbývá. **Oprava:** Petr + 4 lidé první minutu bez vysvětlování (stačí nahrávka obrazovky), Petr nahraje zip do CG QA nástroje (Developer Portal → Preview) a projde konzoli, iPhone Safari a jakýkoli slabší notebook.
- **[minor]** Po každé vyřešené úrovni: 1,1 s rozsvícená deska, pak se zavřou a otevřou chrámové dveře a teprve pak výsledek. Na desktopu dveře zakryjí celou obrazovku. Je to hezké, ale po 20 úrovních to může zdržovat. Zvážit dveře jen na konci komnaty.
- **[minor]** Na telefonu mají malé desky (4×4, 5×5) nad sebou a pod sebou asi 140 px prázdna (`phone390-01-first.png`).
- **[minor]** Při rychlém „Další“ dozní zvuk mincí až na další obrazovce (vizuální mince už se uklidí).
- **[minor]** Archiv posledních 7 denních úloh chybí (páka na D1, ne podmínka schválení).
- **[minor]** Titul na obálkách je vykreslený systémovým serifem prostředí, kde se obálky dělaly (Linux). Ve hře na Windows/macOS je Palatino/Iowan, tvar písmen se mírně liší. Barva, váha a styl odpovídají.

## Verdikt

**NEODESÍLAT – zatím.** Build, obálky a video jsou připravené a v tomto průchodu nemají blocker. Otevřený zůstává major M3, který agent udělat nemůže, a nezávislá kontrola novým agentem. Po testu první minuty, průchodu v CG QA nástroji a nové nezávislé kontrole s verdiktem ODESLAT odhaduji šanci na schválení do Basic Launch jako vysokou. Problém v jádru hry nevidím.
