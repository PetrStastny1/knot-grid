# Knot Grid – tři kandidátní pravidla

Stav 17. 12. 2026. Generátory a řešiče: `src/rules/beam.ts` (Torchlight), `src/rules/twin.ts` (Span), `src/rules/tether.ts` (Tether), společné jádro `src/engine/patterns.ts`. Statistiky: `docs/plan/GENERATOR.md`. Hratelné prototypy: `proto-dist/index.html`.

## Konkurence (ověřeno na webu 17. 12. 2026)

- Kategorie Logic na CrazyGames: z deduktivních mřížek jen Nonogram Square a Find the Cow (Queens). Žádná sudoku, star battle, akari ani „paprsková“ hra v prvních 63 hrách. Tag Daily: jigsaw, solitaire, timeline, escape, word search, Wordle-like – žádná logická mřížka.
- Příbuzné žánry mimo portály: Light Up/Akari (pokládáš světla, aby osvětlila vše), Four Winds (čísla vysílají čáry do více směrů, součet délek), Doppelblock (2 černá pole v řádku/sloupci, součet mezi nimi), Two Not Touch / Star Battle (2 hvězdy v řádku, sloupci, oblasti).

## Test jedné věty

| Pravidlo | Jedna věta | Proti nejbližším | Verdikt testu |
|---|---|---|---|
| 1 Torchlight | Do každé zóny dej jednu pečeť; pečeti se nedotýkají, zastaví světlo pochodní z okraje a žádné jiné pole nesmí zůstat ve tmě (některé pochodně ukazují dosah). | Queens/Find The Cow mají řádky+sloupce+oblasti; tady řádky a sloupce nehrají roli, místo nich světlo a tma. Akari je obráceně (pokládáš světla, ne blokátory). Ostatní ze seznamu nesouvisí. | prošlo |
| 2 Span | V každém řádku a sloupci jsou dva uzly, nikdy vedle sebe; číslo na okraji je počet polí mezi nimi. | Two Not Touch (oblasti, ne čísla), Doppelblock (součty číslic mezi bloky), Nonogram (délky bloků). Mechanicky jiné, ale na screenshotu „mřížka s čísly na okraji“ = nonogram. | prošlo jen těsně |
| 3 Tether | Každý kolík vrhne jedno rovné lano přesně tak dlouhé jako jeho číslo a lana pokryjí všechna volná pole bez překrytí. | Four Winds (víc směrů, součet), Shikaku (obdélníky), Flow Free (spojování dvojic). Nejbližší je Four Winds. | prošlo |

## Kritika (role game-critic, režim „výběr konceptu“)

Poznámka k nezávislosti: v tomto běhu nebylo možné spustit samostatného subagenta `game-critic`, kritiku jsem napsal v jeho roli a podle jeho pravidel. Před stavbou ji doporučuju zopakovat nezávislým kritikem nad hratelnými prototypy (režim „hratelná verze“).

**Výběr:** Pravidlo 1 Torchlight
**Šance na schválení portálem:** střední až vysoká. Na CG je deduktivních mřížek málo (Find the Cow 9,0), první screenshot s pochodněmi a paprsky nevypadá jako Queens ani nonogram, žádné násilí, ne pro děti, téma chrámu dává progresi (komnaty, relikvie) a obálku. Riziko: kurátor může v „jedna pečeť na zónu + nedotýkat se“ vidět Queens; paprsky musí být vidět hned na obálce i v první sekundě hry.
**Důvod:** Pravidlo se učí samo: tmavé pole je okamžitě vidět a hráč první tah udělá bez textu (tma = sem patří pečeť). Každý tah má viditelný důsledek (paprsek se zkrátí, vznikne stín), což je „šťáva“, kterou statické mřížky nemají. Hloubka je měřitelná: na 8×8 má 27 % úrovní 4+ zkušebních dedukcí (max 16). Generátor dává 71–100 % úspěšnosti a 0 nejednoznačných.
**Co u vybraného konceptu změnit:** (1) pochodně s číslem používat střídmě a hodnotu „n“ (celá řada) nezobrazovat jako číslo, ale ikonou „světlo projde“; (2) přidat v obtížnosti druhý prvek po ~úrovni 30 (např. zrcadlo nebo dvojitá pečeť) kvůli 100+ úrovním; (3) v prvních 3 úrovních zvýraznit tmavá pole pulzem.
**U ostatních:** Span má nejlepší hloubku (8×8 hard: 68 % těžkých), ale vypadá jako další číselná mřížka a 4×4 nejde (minimum 5×5) – nízká až střední šance. Tether je nejhmatatelnější (tažení lana), ale bez skrytých čísel je mechanický (tier2 = 0 u všech plně očíslovaných) a barevné pruhy připomínají block/fill hry – střední šance, vhodný jako druhá hra nebo režim.

| Pravidlo | 10 s bez textu | Rozhodování od 3. úrovně | 40+ úrovní | Podobná hra na portálu | Šance |
|---|---|---|---|---|---|
| 1 Torchlight | ano (tma) | ano | ano + druhý prvek | ne (nejblíž Find the Cow) | střední–vysoká |
| 2 Span | spíš ne (číslo = mezera musí hráč pochopit) | ano, nejvíc | ano | vizuálně nonogram | nízká–střední |
| 3 Tether | ano (tažení) | jen se „?“ kolíky | ano | Four Winds mimo portály | střední |
