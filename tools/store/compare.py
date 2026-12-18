# Cover-vs-game comparison sheet (portal-submit step 3): python3 tools/store/compare.py <submissionDir> <out.jpg>
import sys
from PIL import Image, ImageDraw, ImageFont

sub, out = sys.argv[1], sys.argv[2]
def font(sz, bold=False):
    path = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf' if bold else '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
    try: return ImageFont.truetype(path, sz)
    except OSError: return ImageFont.load_default()
def fit(path, h):
    im = Image.open(path).convert('RGB')
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)

PAD, GAP, LABEL = 40, 32, 34
rows = [
    ('Obálky (jediný text je název hry)', [
        (f'{sub}/covers/lightlock-landscape-1920x1080.png', '1920×1080'),
        (f'{sub}/covers/lightlock-portrait-800x1200.png', '800×1200'),
        (f'{sub}/covers/lightlock-square-800x800.png', '800×800')]),
    ('Stejná deska ve hře (build z release/v1)', [
        (f'{sub}/screenshots/desktop-cover-level.png', 'desktop 1920×1080 · Gallery of Masks 8'),
        (f'{sub}/screenshots/phone-cover-level.png', 'telefon 390×844'),
        (f'{sub}/screenshots/phone-first-level.png', 'telefon · první úroveň nového hráče')]),
    ('Úvod a první úroveň', [
        (f'{sub}/screenshots/desktop-home.png', 'desktop · domovská obrazovka'),
        (f'{sub}/screenshots/desktop-first-level.png', 'desktop · úroveň 1'),
        (f'{sub}/screenshots/phone-home.png', 'telefon · domů')]),
    ('Čitelnost v malém (jako dlaždice na portálu)', None),
]
H = 560
built = []
for title, items in rows:
    if items is None:
        smalls = [fit(f'{sub}/covers/lightlock-landscape-1920x1080.png', 135), fit(f'{sub}/covers/lightlock-portrait-800x1200.png', 210), fit(f'{sub}/covers/lightlock-square-800x800.png', 160)]
        built.append((title, [(s, f'{s.width}×{s.height}') for s in smalls], 210))
        continue
    built.append((title, [(fit(p, H), cap) for p, cap in items], H))
W = max(PAD * 2 + sum(im.width for im, _ in ims) + GAP * (len(ims) - 1) for _, ims, _ in built)
total = PAD + sum(70 + h + LABEL + GAP for _, _, h in built) + 70
sheet = Image.new('RGB', (W, total), '#17140f')
d = ImageDraw.Draw(sheet)
d.text((PAD, 24), 'Lightlock · obálky vedle snímků hry', fill='#f3ebde', font=font(40, True))
y = 90
for title, ims, h in built:
    d.text((PAD, y), title, fill='#d9b26a', font=font(26, True))
    y += 44
    x = PAD
    for im, cap in ims:
        sheet.paste(im, (x, y + (h - im.height)))
        d.text((x, y + h + 6), cap, fill='#bfb099', font=font(20))
        x += im.width + GAP
    y += h + LABEL + GAP
sheet.save(out, quality=88)
print(out, sheet.size)
