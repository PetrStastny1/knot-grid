# Vizuální směry (brána vzhledu)

Mockupy: `<a|b|c>/index.html?screen=title|play` (statické HTML/CSS, `npm`-free; ikony vkládá `node tools/build-mockups.mjs` z `template.html`). Screenshoty: `node tools/shoot-mockups.mjs` (server na portu 4318 z kořene repa), archy: `python3 tools/contact-sheet.py a b c`.

- **A – Chrám ve světle pochodní** (tmavý, prémiový). Čedič a zlato, teplé paprsky se září, serifové patkové logo. Silná obálka a dospělý tón. Riziko: tmavé palety podle Poki hůř konvertují; na malém telefonu musí kontrast zón zůstat čitelný.
- **B – Pískovec za denního světla** (světlý). Vápenec, tyrkysová fajáns a bronz, oblouková nika. Čistší a čitelnější, pořád tematický. Riziko: méně „wow“ na obálce, paprsky na světlém podkladu potřebují sytou barvu.
- **C – Neutrální moderní** (bez tématu). Bílé karty, jeden modrý akcent, žluté světlo. Nejrychlejší na stavbu. Riziko: generická „denní hádanka“, slabší progrese a obálka.

Doporučení: **A**, se zálohou B, pokud by Petr chtěl světlejší hru. Všechny směry používají stejné pravidlo (Torchlight 7×7, skutečná úroveň z generátoru).
