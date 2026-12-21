"""Draws the Porchlight portal mark (gui/img/mark.png, 128 px) and favicon (gui/img/favicon.png, 32 px).

Pillow only, no network. A porch lantern glowing under a roofline on a deep teal tile. Run from the package:
    python3 scripts/gui-mark.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / 'gui' / 'img'
S = 1024  # drawn large, then reduced for smooth edges


def mark():
    tile = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    d.rounded_rectangle((0, 0, S - 1, S - 1), radius=230, fill=(20, 83, 84, 255))
    # warm glow
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse((262, 330, 762, 830), fill=(255, 196, 92, 150))
    glow = glow.filter(ImageFilter.GaussianBlur(70))
    tile = Image.alpha_composite(tile, glow)
    d = ImageDraw.Draw(tile)
    # roofline
    d.line([(150, 430), (512, 150), (874, 430)], fill=(250, 240, 222, 255), width=74, joint='curve')
    for x, y in [(150, 430), (874, 430)]:
        d.ellipse((x - 37, y - 37, x + 37, y + 37), fill=(250, 240, 222, 255))
    # lantern: hanger, cap, glass, base
    d.rectangle((497, 330, 527, 420), fill=(250, 240, 222, 255))
    d.polygon([(420, 470), (604, 470), (566, 420), (458, 420)], fill=(250, 240, 222, 255))
    d.rounded_rectangle((432, 470, 592, 700), radius=28, fill=(255, 205, 105, 255))
    d.rounded_rectangle((468, 505, 556, 665), radius=18, fill=(255, 236, 178, 255))
    d.rounded_rectangle((410, 700, 614, 748), radius=20, fill=(250, 240, 222, 255))
    return tile


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    m = mark()
    m.resize((128, 128), Image.LANCZOS).save(OUT / 'mark.png', optimize=True)
    m.resize((32, 32), Image.LANCZOS).save(OUT / 'favicon.png', optimize=True)


if __name__ == '__main__':
    main()
