# Obrázky k vygenerování (volitelné vylepšení)

Stav v1: hra je kompletní bez bitmap (CSS/SVG textury, světlo a stíny). Následující obrázky jsou volitelná pozdější vylepšení podle schváleného směru 1; obálky a video pro portál se dělají až skillem portal-submit. Název hry na obálce: Lightlock (k potvrzení).

## Původní seznam (směry 1 a 2 – chrámové téma)

Mockupy používají jen CSS/SVG (textura kamene je šum feTurbulence, světlo jsou SVG gradienty a rozmazání). Tyto obrázky by je nahradily. Vygenerovat až po výběru směru na bráně vzhledu; prompty pro ChatGPT/Codex, nejvýš 6 v dávce. Bez postav, bez klobouku a biče, bez loga či názvu existujících filmů a her, bez textu v obrázku.

## Blok stylu – Směr 1 (tmavý chrám)
> Premium adult puzzle-game art, photoreal-stylised, ancient temple interior of dark basalt and weathered sandstone, single warm torchlight from the upper left, soft falloff into deep umber shadow, subtle gold leaf accents, fine stone grain, no characters, no text, no logos, no cartoon outlines, restrained palette: charcoal #14110e, umber #3a2c1f, aged gold #d9b26a, muted jade #47594c, lapis slate #435069.

## Blok stylu – Směr 2 (pískovec za dne)
> Premium adult puzzle-game art, clean architectural illustration, sunlit limestone and sandstone temple, soft daylight from the upper left, gentle warm bounce light, faience turquoise and brushed bronze accents, smooth matte surfaces with fine grain, no characters, no text, no logos, no cartoon outlines, palette: limestone #efe6d6, ivory #faf6ee, turquoise #1f7f7a, bronze #a87524.

| Soubor | Rozměr | Alfa | Formát | Použití |
|---|---|---|---|---|
| bg-temple-hall.webp | 2560×1600 | ne | webp | pozadí úvodu a hry (desktop) |
| bg-temple-hall-portrait.webp | 1290×2796 | ne | webp | pozadí na telefonu |
| door-seal-frame.webp | 1400×1400 | ano | webp | kamenný kruhový (směr 1) / obloukový (směr 2) rám kolem desky na úvodu |
| seal-gold.webp | 256×256 | ano | webp | pečeť na poli (nahradí SVG) |
| torch-sconce.webp | 256×256 | ano | webp | pochodeň na okraji desky |
| relic-01..12.webp | 512×512 | ano | webp | sbírka relikvií (amfora, kompas, klíč, koruna, maska, svitek…) |
| cover-1920x1080.webp, cover-800x1200, cover-800x800 | dle CG | ne | webp | obálky CrazyGames (jen název hry jako text, doplní se ve hře) |

## Dávka 1 (pozadí a rám)
1. `bg-temple-hall.webp`: [blok stylu] + „wide view down a long temple hall, rows of pillars fading into darkness, empty floor in the centre third for UI, 2560×1600, no vignette text.“
2. `bg-temple-hall-portrait.webp`: [blok stylu] + „vertical view of a tall temple shaft with carved walls, calm empty centre for a game board, 1290×2796.“
3. `door-seal-frame.webp`: [blok stylu] + „front view of a circular stone door frame (směr 1) / rounded arch niche (směr 2), carved concentric rings, empty transparent centre square of 62 % width, transparent background, 1400×1400.“

## Dávka 2 (herní prvky)
4. `seal-gold.webp`: [blok stylu] + „top-down round gold seal medallion with engraved ring and small diamond glyph, centred, 10 % padding, transparent background, 256×256.“
5. `torch-sconce.webp`: [blok stylu] + „top-down small bronze bowl with a single warm flame, centred, transparent background, 256×256.“
6. `relic-01.webp`: [blok stylu] + „single ancient bronze compass relic, three-quarter view, centred, transparent background, 512×512.“ (dalších 11 relikvií stejně, jen předmět).
