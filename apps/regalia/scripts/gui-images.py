"""Draws the web page's pictures (an invented crest, the favicon and a PDF file icon) into gui/img/.
Needs Pillow. Run from the package: python3 scripts/gui-images.py. The output is committed; nothing here is copied."""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'gui', 'img')
CRIMSON, GOLD, CREAM, INK = (122, 28, 46), (201, 162, 74), (250, 246, 238), (40, 40, 48)


def crest(size):
    s = 8  # draw large, then shrink for smooth edges
    W, H = size * s, int(size * 1.15) * s
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Shield: a rectangle top and a pointed bottom.
    top, mid = int(H * 0.06), int(H * 0.55)
    pts = [(int(W * .08), top), (int(W * .92), top), (int(W * .92), mid), (W // 2, int(H * .97)), (int(W * .08), mid)]
    d.polygon(pts, fill=CRIMSON)
    inset = [(x + (W // 2 - x) * 0.09, y + (H // 2 - y) * 0.09) for x, y in pts]
    d.line(inset + [inset[0]], fill=GOLD, width=max(2, W // 40))
    # Open book.
    bx, by, bw, bh = int(W * .24), int(H * .26), int(W * .52), int(H * .2)
    d.polygon([(bx, by), (W // 2, by + bh // 5), (W // 2, by + bh), (bx, by + bh * 4 // 5)], fill=CREAM)
    d.polygon([(bx + bw, by), (W // 2, by + bh // 5), (W // 2, by + bh), (bx + bw, by + bh * 4 // 5)], fill=CREAM)
    for i in range(1, 4):
        y = by + bh * i // 5
        d.line([(bx + bw // 10, y), (W // 2 - bw // 14, y + bh // 8)], fill=CRIMSON, width=max(1, W // 120))
        d.line([(bx + bw - bw // 10, y), (W // 2 + bw // 14, y + bh // 8)], fill=CRIMSON, width=max(1, W // 120))
    # Three gold stars under the book.
    for k, cx in enumerate((W * .36, W * .5, W * .64)):
        cy, r = H * (.6 if k != 1 else .64), W * .045
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD)
    return im.resize((size, int(size * 1.15)), Image.LANCZOS)


def pdf_icon(size):
    s = 8
    W, H = size * s, int(size * 1.25) * s
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fold = W // 3
    d.polygon([(0, 0), (W - fold, 0), (W, fold), (W, H), (0, H)], fill=(255, 255, 255), outline=(150, 150, 160), width=s * 2)
    d.polygon([(W - fold, 0), (W - fold, fold), (W, fold)], fill=(220, 220, 228))
    d.rectangle([0, int(H * .58), int(W * .82), int(H * .82)], fill=(178, 34, 52))
    for i, y in enumerate((.2, .3, .4)):
        d.line([(W * .14, H * y), (W * (.6 if i == 0 else .78), H * y)], fill=(170, 170, 180), width=s * 2)
    return im.resize((size, int(size * 1.25)), Image.LANCZOS)


os.makedirs(OUT, exist_ok=True)
crest(96).save(os.path.join(OUT, 'crest.png'), optimize=True)
fav = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); c = crest(56); fav.paste(c, ((64 - c.width) // 2, 0), c)
fav.save(os.path.join(OUT, 'favicon.png'), optimize=True)
pdf_icon(32).save(os.path.join(OUT, 'pdf.png'), optimize=True)
# The same sheet in slate for a plain text file.
txt = Image.open(os.path.join(OUT, 'pdf.png')).convert('RGBA')
for y in range(txt.height):
    for x in range(txt.width):
        r, g, b, a = txt.getpixel((x, y))
        if r > 120 and g < 90 and b < 90:
            txt.putpixel((x, y), (70, 92, 120, a))
txt.save(os.path.join(OUT, 'txt.png'), optimize=True)
print('Wrote crest.png, favicon.png, pdf.png and txt.png in gui/img/')
