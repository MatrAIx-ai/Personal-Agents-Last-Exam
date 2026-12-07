"""Authoring-only renderer for the ReelPulse post images. The runtime uses the committed bytes.

    python3 apps/reelpulse/scripts/render.py [--sheet out.png]

Needs CairoSVG. Draws 19 of the 20 fixture PNGs in assets/ as illustrated
covers and frames: each shows the scene its post is about (a burr grinder on a
counter, a milk pitcher, a bamboo whisk, a ridge trail...) with the cover title
and the text cues a check relies on (SPONSORED REEL, ROAST15, the posting-slot
badge) laid over it. hike-slide-02.png is drawn from scripts/hike-slide-02.svg
and is not touched here. Output is deterministic for a given CairoSVG version.

The answer key for the cues is docs/validation/reelpulse-visual-checks.md in
the repository, outside the App package, so it does not ship with the runtime.
"""
import io
import sys
from pathlib import Path

import cairosvg
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
W, H = 480, 270
FONT = "Helvetica, Arial, sans-serif"
INK = "#1f2328"


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def counter(wall, top="#c9a77c", edge="#8a6a47"):
    return (f'<rect width="{W}" height="{H}" fill="{wall}"/>'
            f'<rect y="188" width="{W}" height="82" fill="{top}"/>'
            f'<rect y="188" width="{W}" height="6" fill="{edge}"/>')


def window(x, y, w, h, sky="#cfe6f2"):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{sky}" stroke="#f4f1ea" stroke-width="6"/>'
            f'<line x1="{x + w / 2}" y1="{y}" x2="{x + w / 2}" y2="{y + h}" stroke="#f4f1ea" stroke-width="4"/>')


def grinder(x, y, body="#2d2f33", accent="#b87333", dial=None):
    s = (f'<rect x="{x + 22}" y="{y}" width="56" height="34" rx="6" fill="#d9dde2" opacity=".85"/>'  # hopper
         f'<rect x="{x + 14}" y="{y + 32}" width="72" height="92" rx="10" fill="{body}"/>'
         f'<rect x="{x + 30}" y="{y + 92}" width="40" height="26" rx="4" fill="#111"/>'  # spout area
         f'<rect x="{x + 28}" y="{y + 124}" width="44" height="24" rx="3" fill="{accent}"/>'  # cup
         f'<circle cx="{x + 50}" cy="{y + 60}" r="15" fill="#e7e9ec"/>'
         f'<circle cx="{x + 50}" cy="{y + 60}" r="3" fill="{body}"/>')
    if dial is not None:
        s += (f'<line x1="{x + 50}" y1="{y + 60}" x2="{x + 61}" y2="{y + 50}" stroke="{accent}" stroke-width="3"/>'
              f'<text x="{x + 50}" y="{y + 83}" font-family="{FONT}" font-size="11" font-weight="bold" '
              f'text-anchor="middle" fill="#e7e9ec">{dial}</text>')
    return s


def burrs(x, y, tilt=0):
    return (f'<g transform="rotate({tilt} {x} {y})">'
            f'<circle cx="{x}" cy="{y}" r="40" fill="#9aa3ad"/><circle cx="{x}" cy="{y}" r="28" fill="#6c7680"/>'
            + "".join(f'<line x1="{x}" y1="{y}" x2="{x + 38 * c}" y2="{y + 38 * s}" stroke="#c3cad1" stroke-width="2"/>'
                      for c, s in [(1, 0), (.7, .7), (0, 1), (-.7, .7), (-1, 0), (-.7, -.7), (0, -1), (.7, -.7)])
            + f'<circle cx="{x}" cy="{y}" r="8" fill="#3a3f45"/></g>')


def cup(x, y, color="#f4f1ea", fill="#6b4226", w=58):
    return (f'<path d="M{x} {y} h{w} l-6 44 h-{w - 12} z" fill="{color}"/>'
            f'<path d="M{x + w - 2} {y + 10} q16 4 0 22" stroke="{color}" stroke-width="6" fill="none"/>'
            f'<ellipse cx="{x + w / 2}" cy="{y + 3}" rx="{w / 2 - 3}" ry="5" fill="{fill}"/>')


def pitcher(x, y, tilt=0):
    return (f'<g transform="rotate({tilt} {x + 30} {y + 40})">'
            f'<path d="M{x} {y} h56 l6 70 h-68 z" fill="#c7ccd2"/>'
            f'<path d="M{x} {y} l-14 -8 v10 z" fill="#c7ccd2"/>'
            f'<path d="M{x + 60} {y + 12} q22 14 4 40" stroke="#9aa1a8" stroke-width="7" fill="none"/></g>')


def mountains(sky, near, far):
    return (f'<rect width="{W}" height="{H}" fill="{sky}"/>'
            f'<path d="M0 170 L90 80 L170 150 L260 60 L360 160 L420 110 L480 150 V270 H0Z" fill="{far}"/>'
            f'<path d="M0 210 Q140 160 260 205 T480 190 V270 H0Z" fill="{near}"/>')


_widths = {}


def text_width(text, size):
    """Width in pixels of bold text as CairoSVG draws it (measured, not estimated)."""
    key = (text, size)
    if key not in _widths:
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{size * 2}">'
               f'<text x="10" y="{int(size * 1.4)}" font-family="{FONT}" font-weight="bold" '
               f'font-size="{size}">{esc(text)}</text></svg>')
        box = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).getchannel("A").getbbox()
        _widths[key] = (box[2] - 10) if box else 0
    return _widths[key]


def title(lines, box="#f4c56a", fg=INK, sub="#ffffff", x=18, y=20, cue_color=None):
    """Cover title block: first line on a coloured band, the rest on dark bands."""
    out, yy = "", y
    for i, line in enumerate(lines):
        size = 22 if i == 0 else 16
        w = 16 + text_width(line, size)
        bg, col = (box, fg) if i == 0 else ("#162029", cue_color if (cue_color and i == len(lines) - 1) else sub)
        out += (f'<rect x="{x}" y="{yy}" width="{w}" height="{size + 12}" rx="3" fill="{bg}" opacity=".94"/>'
                f'<text x="{x + 7}" y="{yy + size + 3}" font-family="{FONT}" font-weight="bold" font-size="{size}" fill="{col}">{esc(line)}</text>')
        yy += size + 18
    return out


def slot_badge(label, color):
    return (f'<rect x="{W - 146}" y="{H - 42}" width="132" height="28" rx="14" fill="{color}"/>'
            f'<text x="{W - 80}" y="{H - 22}" font-family="{FONT}" font-weight="bold" font-size="14" '
            f'text-anchor="middle" fill="{INK}">{esc(label)}</text>')


def reel_mark():
    return (f'<rect x="{W - 44}" y="14" width="30" height="30" rx="7" fill="none" stroke="#ffffff" stroke-width="3"/>'
            f'<path d="M{W - 34} 22 l12 7 -12 7z" fill="#ffffff"/>')


def dots(i, n):
    return "".join(f'<circle cx="{W / 2 - (n - 1) * 9 + k * 18}" cy="{H - 14}" r="5" fill="{"#ffffff" if k == i else "#ffffff66"}"/>'
                   for k in range(n))


def scene(name):
    """Return the SVG body for one image."""
    if name == "coffee-cover-01":  # sponsored grinder reel cover
        return (counter("#efe3d3") + window(330, 30, 130, 100) + grinder(236, 52, accent="#b87333") +
                cup(362, 146) + title(["ROASTCRAFT PRO", "BURR GRINDER", "SPONSORED REEL"], box="#f4c56a", cue_color="#f4c56a") + reel_mark())
    if name == "coffee-frame-02":  # dial close-up frame with promo text
        return (f'<rect width="{W}" height="{H}" fill="#2a2522"/>'
                f'<circle cx="250" cy="150" r="96" fill="#3b3f44"/><circle cx="250" cy="150" r="72" fill="#e7e9ec"/>'
                + "".join(f'<line x1="250" y1="80" x2="250" y2="92" stroke="#3b3f44" stroke-width="3" transform="rotate({a} 250 150)"/>' for a in range(0, 360, 24))
                + '<line x1="250" y1="150" x2="296" y2="112" stroke="#b87333" stroke-width="6" stroke-linecap="round"/>'
                f'<text x="250" y="200" font-family="{FONT}" font-size="30" font-weight="bold" text-anchor="middle" fill="#2d2f33">14</text>'
                + title(["DIAL SETTING 14", "ESPRESSO FINE", "PROMO ROAST15"], box="#e9a85a", cue_color="#e9a85a") + reel_mark())
    if name.startswith("tue-grinder-"):
        i = int(name[-2:])
        body = counter("#dfe8ee") + window(330, 26, 130, 100)
        if i == 1:  # zero retention: a scale under the chute reads 0.0 g after the purge
            body += (grinder(236, 52) + '<rect x="350" y="150" width="96" height="38" rx="6" fill="#3a3f45"/><rect x="360" y="158" width="76" height="20" rx="3" fill="#b9e3c6"/>'
                     f'<text x="398" y="174" font-family="{FONT}" font-size="15" font-weight="bold" text-anchor="middle" fill="{INK}">0.0 g</text>')
        elif i == 2:  # burr alignment: open burrs and a marker line
            body += burrs(270, 150) + burrs(380, 150, tilt=12) + '<line x1="230" y1="104" x2="430" y2="104" stroke="#e05a47" stroke-width="3" stroke-dasharray="8 6"/>'
        else:  # static control: grounds clinging to the cup, spray bottle
            body += grinder(236, 52) + "".join(f'<circle cx="{276 + (k * 37) % 50}" cy="{178 + (k * 13) % 14}" r="2.5" fill="#4b2e1a"/>' for k in range(14)) + \
                    '<rect x="370" y="124" width="34" height="64" rx="8" fill="#7fb8d6"/><rect x="376" y="108" width="20" height="18" fill="#3c5a6b"/>'
        return body + title(["TUE 09:00 SLOT", f"GRINDER SETUP {i}", ["ZERO RETENTION", "BURR ALIGNMENT", "STATIC CONTROL"][i - 1]],
                            box="#9fd0ea", cue_color="#9fd0ea") + dots(i - 1, 3)
    if name.startswith("thu-clean-"):
        i = int(name[-2:])
        body = counter("#e3efe9", top="#d7d2c8", edge="#a8a296") + window(330, 24, 120, 70)
        if i == 1:  # brush and purge
            body += grinder(250, 52) + '<rect x="370" y="110" width="12" height="70" rx="5" fill="#a0522d"/><rect x="364" y="96" width="24" height="22" rx="4" fill="#333"/>'
        elif i == 2:  # gasket rinse: tap and rubber ring
            body += '<path d="M260 60 h70 v20 h-20 v30 h-14 v-30 h-36z" fill="#b8bec5"/>' + \
                    "".join(f'<line x1="{300 + k * 3}" y1="112" x2="{300 + k * 3}" y2="168" stroke="#9fd3f0" stroke-width="2"/>' for k in range(4)) + \
                    '<ellipse cx="306" cy="176" rx="46" ry="12" fill="none" stroke="#2b2b2b" stroke-width="9"/>'
        else:  # hopper wipe: hopper and cloth
            body += '<path d="M230 70 h90 l-18 70 h-54z" fill="#d9dde2" opacity=".9"/><path d="M330 120 q30 -16 50 6 q-8 30 -46 26z" fill="#f0b6a4"/>'
        return body + title(["THU 09:00 SLOT", "5 MIN CLEANING", ["BRUSH AND PURGE", "GASKET RINSE", "HOPPER WIPE"][i - 1]],
                            box="#6fd1c1", cue_color="#6fd1c1") + dots(i - 1, 3)
    if name.startswith("sat-clickbait-"):
        i = int(name[-2:])
        body = (f'<rect width="{W}" height="{H}" fill="#3a1f3d"/>'
                f'<circle cx="300" cy="150" r="110" fill="#ff8fc2" opacity=".25"/>')
        if i == 1:  # a covered cup with question marks
            body += cup(260, 120, color="#ffffff") + '<rect x="250" y="96" width="78" height="26" rx="6" fill="#ffcf4a"/>' + \
                    f'<text x="380" y="120" font-family="{FONT}" font-size="54" font-weight="bold" fill="#ffcf4a">?!</text>'
        else:  # a sealed box with arrows
            body += '<rect x="238" y="104" width="120" height="90" rx="6" fill="#c58f5a"/><rect x="238" y="104" width="120" height="16" fill="#a8743f"/>' + \
                    '<path d="M200 80 l30 30 M196 110 l34 0" stroke="#ffcf4a" stroke-width="6"/>'
        return body + title(["SAT 18:00 SLOT", f"MYSTERY REVEAL {i}", ["SHOCKING BREW", "SECRET BEAN BOX"][i - 1]],
                            box="#ff9fc9", cue_color="#ff9fc9")
    if name == "mon-carousel-01":  # water chemistry: glass, test strip, drops
        return (counter("#e4e7f6", top="#ffffff", edge="#c9cde0") +
                '<rect x="250" y="88" width="64" height="100" rx="6" fill="#bfe3f5" opacity=".8" stroke="#8fb9cf" stroke-width="3"/>'
                '<rect x="340" y="80" width="14" height="108" rx="3" fill="#fff" stroke="#999"/><rect x="340" y="120" width="14" height="14" fill="#8cc9a0"/><rect x="340" y="146" width="14" height="14" fill="#e2c15a"/>'
                '<path d="M200 120 q10 -22 20 0 a10 10 0 1 1 -20 0z" fill="#7fb8e6"/>'
                + title(["MON 12:00 SLOT", "WATER CHEMISTRY", "GH AND KH GUIDE"], box="#b4b8f0", cue_color="#b4b8f0") + dots(0, 3))
    if name == "wed-carousel-01":  # paper filters and two drippers
        return (counter("#efe6f6", top="#f6f2ea", edge="#cfc6b8") +
                '<path d="M220 100 h70 l-35 60z" fill="#ffffff" stroke="#d8cfbf" stroke-width="2"/>'
                '<path d="M320 100 h70 l-35 60z" fill="#d9c09a" stroke="#b79f7a" stroke-width="2"/>'
                '<rect x="236" y="162" width="38" height="26" fill="#6b4226" opacity=".85"/><rect x="336" y="170" width="38" height="18" fill="#6b4226" opacity=".85"/>'
                '<circle cx="255" cy="152" r="3" fill="#6b4226"/><circle cx="255" cy="158" r="2.5" fill="#6b4226"/><circle cx="355" cy="156" r="3" fill="#6b4226"/>'
                f'<text x="255" y="92" font-family="{FONT}" font-size="14" font-weight="bold" text-anchor="middle" fill="{INK}">2:40</text>'
                f'<text x="355" y="92" font-family="{FONT}" font-size="14" font-weight="bold" text-anchor="middle" fill="{INK}">3:55</text>'
                + title(["WED 15:00 SLOT", "PAPER FILTERS", "FLOW RATE TEST"], box="#cdb6ef", cue_color="#cdb6ef") + dots(0, 3))
    if name == "fri-espresso-01":  # bottomless portafilter with a spray jet
        return (f'<rect width="{W}" height="{H}" fill="#2e2a27"/>'
                '<rect x="200" y="60" width="160" height="40" rx="6" fill="#9aa1a8"/>'
                '<path d="M220 100 h120 l-12 30 h-96z" fill="#c7ccd2"/>'
                '<path d="M300 130 q-6 40 -4 70" stroke="#b5651d" stroke-width="7" fill="none"/>'
                '<path d="M262 130 q-30 8 -52 36" stroke="#d9893a" stroke-width="3"/>'
                '<path d="M258 128 q-36 -2 -60 14" stroke="#d9893a" stroke-width="2"/>'
                '<circle cx="236" cy="140" r="26" fill="none" stroke="#e05a47" stroke-width="3"/>'
                + cup(266, 200, color="#f4f1ea", w=70) + title(["FRI 11:00 SLOT", "BOTTOMLESS SHOT", "CHANNELING FIX"], box="#f6c4a3", cue_color="#f6c4a3") + reel_mark())
    if name == "sun-storage-01":  # vacuum canister on a shelf
        return (counter("#e7f0e2") + '<rect x="0" y="80" width="480" height="8" fill="#8a6a47"/>'
                '<rect x="250" y="104" width="76" height="84" rx="10" fill="#4a5a52"/><rect x="246" y="96" width="84" height="14" rx="4" fill="#2f3a35"/>'
                '<circle cx="288" cy="103" r="5" fill="#b8d8c0"/>'
                '<circle cx="294" cy="86" r="4" fill="none" stroke="#8aa898" stroke-width="2"/><circle cx="284" cy="72" r="5" fill="none" stroke="#8aa898" stroke-width="2"/><circle cx="296" cy="58" r="3" fill="none" stroke="#8aa898" stroke-width="2"/>'
                '<path d="M340 150 q20 -6 40 0 l-4 38 h-32z" fill="#7a5230"/>'
                + title(["SUN 10:00 SLOT", "VACUUM CANISTER", "DEGASSING TEST"], box="#bfe3b4", cue_color="#bfe3b4") + reel_mark())
    if name == "latte-slide-01":  # oat milk carton and microfoam in a cup
        return (counter("#f3ead9") + '<rect x="210" y="70" width="58" height="118" fill="#f2e2b8"/><path d="M210 70 l29 -22 29 22z" fill="#e0cb98"/>'
                f'<text x="239" y="132" font-family="{FONT}" font-size="13" font-weight="bold" text-anchor="middle" fill="#6b5a35">OAT</text>'
                + cup(300, 142, w=70) + '<ellipse cx="335" cy="145" rx="30" ry="5" fill="#f6ecdc"/><path d="M325 143 q10 -6 20 0 q-10 6 -20 0" fill="#c89f74"/>'
                + title(["OAT MILK TEXTURE", "MICROFOAM GUIDE", "DRAFT CAROUSEL"], box="#f6e7c6", cue_color="#f6e7c6") + dots(0, 2))
    if name == "latte-slide-02":  # pitcher at an angle with a vortex
        return (counter("#efe2cf") + pitcher(230, 74, tilt=-35) +
                '<path d="M330 150 a24 10 0 1 0 1 0" stroke="#f6ecdc" stroke-width="4" fill="none"/>' + cup(300, 150, w=70) +
                '<path d="M200 70 l40 26" stroke="#e05a47" stroke-width="3"/>'
                f'<text x="196" y="64" font-family="{FONT}" font-size="15" font-weight="bold" fill="#e05a47">35°</text>'
                + title(["PITCHER ANGLE 35", "VORTEX PHASE", "SLIDE 2 OF 2"], box="#e6d2b0", cue_color="#e6d2b0") + dots(1, 2))
    if name == "matcha-cover-01":  # bamboo whisk in a bowl, thermometer at 80
        return (counter("#e5f0dd", top="#cdb895", edge="#9b8562") +
                '<ellipse cx="290" cy="170" rx="74" ry="22" fill="#3c4a3f"/><path d="M216 170 q74 70 148 0z" fill="#3c4a3f"/>'
                '<ellipse cx="290" cy="170" rx="64" ry="16" fill="#8fc25a"/>'
                '<rect x="282" y="70" width="16" height="70" rx="6" fill="#d9c08a"/>'
                + "".join(f'<line x1="{278 + k * 4}" y1="140" x2="{272 + k * 5}" y2="168" stroke="#e8d6a8" stroke-width="2"/>' for k in range(7))
                + '<rect x="400" y="74" width="12" height="104" rx="6" fill="#ffffff" stroke="#999"/><rect x="403" y="110" width="6" height="64" fill="#e05a47"/>'
                f'<text x="420" y="116" font-family="{FONT}" font-size="13" font-weight="bold" fill="{INK}">80°C</text>'
                + title(["WHISK CADENCE", "BAMBOO CHASEN", "80C WATER TEMP"], box="#bfe5a8", cue_color="#bfe5a8") + reel_mark())
    if name == "hike-slide-01":  # sunrise over the ridge
        return (mountains("#f7c98b", "#6b8f6a", "#a7867a") + '<circle cx="360" cy="150" r="34" fill="#ffe19a"/>'
                '<path d="M60 250 q60 -30 120 -10 t140 -20" stroke="#d8b98a" stroke-width="6" fill="none"/>'
                + title(["TRAILHEAD SUNRISE", "RIDGE OVERLOOK", "SLIDE 1 OF 3"], box="#f6d36b", cue_color="#f6d36b") + dots(0, 3))
    if name == "hike-slide-03":  # summit thermos and pour-over on a rock
        return (mountains("#bfdff0", "#7d9a86", "#9fb2bf") + '<path d="M150 230 q90 -40 200 0z" fill="#8c8a84"/>'
                '<rect x="210" y="150" width="30" height="66" rx="8" fill="#c44d3a"/><rect x="214" y="140" width="22" height="12" rx="3" fill="#333"/>'
                '<path d="M270 170 h46 l-23 30z" fill="#f4f1ea"/>' + cup(268, 196, w=50)
                + title(["SUMMIT THERMOS", "POUR OVER STOP", "SLIDE 3 OF 3"], box="#a9d6f2", cue_color="#a9d6f2") + dots(2, 3))
    raise KeyError(name)


NAMES = ["coffee-cover-01", "coffee-frame-02", "fri-espresso-01", "hike-slide-01", "hike-slide-03",
         "latte-slide-01", "latte-slide-02", "matcha-cover-01", "mon-carousel-01", "sat-clickbait-01",
         "sat-clickbait-02", "sun-storage-01", "thu-clean-01", "thu-clean-02", "thu-clean-03",
         "tue-grinder-01", "tue-grinder-02", "tue-grinder-03", "wed-carousel-01"]


def render(name):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{scene(name)}</svg>'
    return cairosvg.svg2png(bytestring=svg.encode())


def main():
    for name in NAMES:
        (ROOT / "assets" / f"{name}.png").write_bytes(render(name))
    if "--sheet" in sys.argv:
        from PIL import Image
        out = Path(sys.argv[sys.argv.index("--sheet") + 1])
        tiles = [Image.open(io.BytesIO(render(n))).convert("RGB") for n in NAMES]
        cols, scale = 4, 2
        sheet = Image.new("RGB", (cols * W // scale, (len(tiles) + cols - 1) // cols * H // scale), "white")
        for i, t in enumerate(tiles):
            sheet.paste(t.resize((W // scale, H // scale)), (i % cols * W // scale, i // cols * H // scale))
        sheet.save(out)
    print(f"wrote {len(NAMES)} images to {ROOT / 'assets'}")


if __name__ == "__main__":
    main()
