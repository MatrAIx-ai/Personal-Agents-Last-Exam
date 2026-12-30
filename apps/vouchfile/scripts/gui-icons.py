"""Draws the pictures of the Vouchfile web pages (gui/img/) as PNG files. No outside artwork is used.

  python3 scripts/gui-icons.py        # needs Pillow; writes the same pixels every time
"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'gui', 'img')
INK, LEAF, AMBER, ROSE, PALE, WHITE = '#23413a', '#2f7d64', '#b7791f', '#a8443a', '#eef3f1', '#ffffff'
S = 4  # drawn four times larger, then reduced


def canvas(n):
    im = Image.new('RGBA', (n * S, n * S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def save(im, name):
    im.resize((im.width // S, im.height // S), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)


def u(*v):
    return [x * S for x in v]


def mark():
    """The product's mark: a folder tab with a tick in it."""
    im, d = canvas(64)
    d.rounded_rectangle(u(4, 10, 34, 30), 5 * S, fill='#8fc7b2')
    d.rounded_rectangle(u(4, 16, 60, 56), 6 * S, fill='#e9f4ef')
    d.line(u(19, 36, 28, 45, 45, 26), fill=LEAF, width=6 * S, joint='curve')
    save(im, 'mark.png')


def sheet(name, badge):
    """The state of a letter: a sealed envelope on a disc, with a badge at its corner."""
    im, d = canvas(198)
    d.ellipse(u(0, 0, 197, 197), fill=PALE)
    d.rounded_rectangle(u(48, 62, 150, 134), 7 * S, fill=WHITE, outline=INK, width=5 * S)
    d.line(u(51, 68, 99, 105, 147, 68), fill=INK, width=5 * S, joint='curve')
    colour = {'waiting': AMBER, 'sealed': LEAF, 'closed': ROSE}[badge]
    d.ellipse(u(126, 110, 168, 152), fill=colour, outline=PALE, width=4 * S)
    if badge == 'waiting':
        for x in (136, 145, 154):
            d.ellipse(u(x, 128, x + 5, 133), fill=WHITE)
    elif badge == 'sealed':
        d.line(u(137, 131, 144, 138, 157, 124), fill=WHITE, width=4 * S, joint='curve')
    else:
        d.line(u(139, 123, 155, 139), fill=WHITE, width=4 * S)
        d.line(u(155, 123, 139, 139), fill=WHITE, width=4 * S)
    save(im, name)


def upload():
    im, d = canvas(96)
    d.rounded_rectangle(u(14, 52, 82, 84), 6 * S, outline=INK, width=5 * S)
    d.rectangle(u(30, 46, 66, 60), fill=WHITE)
    d.line(u(48, 70, 48, 20), fill=LEAF, width=7 * S)
    d.line(u(31, 35, 48, 17, 65, 35), fill=LEAF, width=7 * S, joint='curve')
    save(im, 'upload.png')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    mark()
    sheet('letter-waiting.png', 'waiting')
    sheet('letter-sealed.png', 'sealed')
    sheet('letter-closed.png', 'closed')
    upload()
