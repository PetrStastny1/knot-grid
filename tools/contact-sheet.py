# -*- coding: utf-8 -*-
# Contact sheet per direction: rows = title, play; each row = phone + desktop.
import sys
from PIL import Image, ImageDraw, ImageFont
names = {'a': ('Směr 1', 'Chrám ve světle pochodní (tmavý, prémiový)'),
         'b': ('Směr 2', 'Pískovec za denního světla (světlý, čistší)'),
         'c': ('Směr 3', 'Neutrální moderní (bez tématu)')}
out = {'a': 'kg-smer-1.jpg', 'b': 'kg-smer-2.jpg', 'c': 'kg-smer-3.jpg'}
H = 900; PAD = 40; GAP = 40; HEAD = 90
def font(sz, bold=False):
    path = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf' if bold else '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
    try: return ImageFont.truetype(path, sz)
    except OSError: return ImageFont.load_default()
for v in sys.argv[1:]:
    d = f'docs/design/variants/{v}'
    rows = []
    for s in ['title', 'play']:
        ph = Image.open(f'{d}/{s}-phone.png').convert('RGB'); ph = ph.resize((int(ph.width * H / ph.height), H), Image.LANCZOS)
        dk = Image.open(f'{d}/{s}-desktop.png').convert('RGB'); dk = dk.resize((int(dk.width * H / dk.height), H), Image.LANCZOS)
        rows.append((ph, dk))
    W = PAD * 2 + rows[0][0].width + GAP + rows[0][1].width
    sheet = Image.new('RGB', (W, HEAD + PAD + 2 * H + GAP + PAD), '#e7e7ea')
    dr = ImageDraw.Draw(sheet)
    t, sub = names[v]
    dr.text((PAD, 28), f'Knot Grid  ·  {t}', fill='#1c1c1e', font=font(36, True))
    dr.text((PAD + 420, 38), sub + '  ·  telefon 390×844 / desktop 1440×900  ·  nahoře úvod, dole hra', fill='#55555c', font=font(22))
    y = HEAD
    for ph, dk in rows:
        sheet.paste(ph, (PAD, y)); sheet.paste(dk, (PAD + ph.width + GAP, y)); y += H + GAP
    sheet.save(f'/mnt/user-data/outputs/{out[v]}', quality=88)
    print(out[v], sheet.size)
