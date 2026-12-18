# Rozhodnutí

| Datum | Otázka | Rozhodnutí | Důvod | Petr |
|---|---|---|---|---|
| 2026-12-17 | Které pravidlo stavět | Doporučeno Pravidlo 1 Torchlight | originalita na screenshotu, výuka bez textu (tma), téma chrámu, generátor 71–100 % bez nejednoznačností | k potvrzení |
| 2026-12-17 | Torchlight v1 (pochodeň = vzdálenost k pečeti) | Zahozeno, nahrazeno pravidlem „žádné pole ve tmě“ + volitelný dosah | v1 dávalo jen přímé dedukce (tier2 ≈ 0 na všech velikostech) | – |
| 2026-12-17 | Span s „nedotýkat se ani úhlopříčně“ | Změněno na „ne vedle sebe“ | 2 uzly na řádek bez úhlopříčného dotyku nejsou na 4×4–6×6 možné | – |
| 2026-12-17 | Span 4×4 | Span začíná na 5×5 | na 4×4 nevzniká jednoznačná úloha | – |
| 2026-12-17 | Tether obtížnost | Těžké úrovně skrývají čísla („?“) | plně očíslovaný Tether je řešitelný jen přímými dedukcemi | – |
| 2026-12-17 | Kritika konceptu | Napsána v roli game-critic bez samostatného subagenta | nástroj pro spuštění subagenta v běhu nebyl k dispozici; zopakovat nezávisle nad prototypy | k vědomí |
| 2026-12-17 | Vizuální směr | Doporučen Směr 1 (tmavý chrám), záloha Směr 2 | nejsilnější první dojem a obálka, dospělý prémiový tón; riziko: Poki uvádí, že tmavé palety se hůř prosazují (cíl je ale CG) | brána vzhledu – vybírá Petr |
| 2026-12-17 | Písma | Systémové sans (-apple-system, system-ui, Segoe UI, Inter jako přibalený OFL fallback), nadpisy směrů 1–2 systémový serif (Iowan Old Style, Palatino, Georgia) | pravidla kitu: bez SF Pro, bez webových písem | – |
| 2026-12-17 | Ikony | Lucide (lucide-static, ISC) | jedna otevřená sada | – |
| 2026-12-17 | Pracovní název | „Knot Grid“ zůstává pracovní; u chrámového tématu zvážit název, který téma nese | název neodpovídá světlu a pečetím | k potvrzení |
| 2026-12-18 | Název hry | Pracovní název **Lightlock**; kandidáti Lightlock (na itch.io existuje malá jam hra, na CG/Poki/v obchodech nenalezeno), Sunseal (bez kolize, ale „seal“ = tuleň), Temple of Starlight (existuje na Steamu → vyřazen). „Torchlight“ se ve hře nikde nepoužívá (série Runic Games), repozitář zůstává knot-grid | kritika: název musí nést světlo/chrám a nesmí kolidovat | k potvrzení |
| 2026-12-18 | Křivka obtížnosti | Max 3 úrovně 4×4, 5×5 od 4, číslo pochodně od 6, první tier2 dedukce v 8, zrcadlo 12, sloup 31, hranol 51, oltář 71 (nové prvky po ~20 úrovních), 12 komnat + Velká klenotnice 8×8 jen na velkých obrazovkách | povinná změna 2 z kritiky; jednotkový test hlídá rozvrh | – |
| 2026-12-18 | Odměna za dedukci | „Plameny“: 3 za čisté řešení, −1 za každý stín (tah, který viditelně poruší pravidlo), nápověda max 2, nikdy pod 1; zlatá edice = 3; bez životů | povinná změna 3; neblokuje, ale pokus-omyl stojí | k potvrzení |
| 2026-12-18 | Nové prvky | Sloup, hranol, oltář (vyžaduje dva paprsky) jako 3.–5. prvek | kritika žádá nový prvek každých 15–20 úrovní; všechny jdou ověřit stejným řešičem | k potvrzení |
| 2026-12-18 | Reklamy | Basic build bez reklam (rewarded i midgame vypnuté), Full build (`build:crazygames:full`) má rewarded nápovědu a midgame jen mezi komnatami | CG Basic Launch zakazuje reklamy | – |
| 2026-12-18 | Subagenti a Codex | Běh neměl nástroj pro spuštění subagentů ani Codex CLI; balíčky i kontroly dělal manažer jako oddělené průchody (docs/reviews/v1-reviews.md) | omezení prostředí | k vědomí – nezávislý kritik a Codex na citlivé části (ukládání, odměny, reklamy) čekají |
| 2026-12-18 | GitHub | Repozitář PetrStastny1/knot-grid nešel vytvořit (session má přístup jen k existujícím repozitářům, `gh repo create` i REST vrací 403) | omezení prostředí | Petr/ředitel: vytvořit prázdný privátní repozitář, pak push + PR |
| 2026-12-18 | Velikost buňky | Okraj pro pochodně 0,56 buňky; 7×7 má na 390 px ≥ 44 px; 360 px telefon 40 px a telefon na šířku 38 px přijato jako minor | kompromis mezi pochodněmi a velikostí desky | – |
