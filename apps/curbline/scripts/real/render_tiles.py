"""Render Curbline's base map tiles from OpenStreetMap data (ODbL 1.0, (c) OpenStreetMap contributors).

Usage: python render_tiles.py <land.json> <extract dir> <out dir>

<land.json> is land_clip.py output (OSM land polygons over every tile drawn here); <extract dir> is
`osm_extract.py --map` output from the New York and New Jersey extracts, so the land and streets across the Hudson
and on Staten Island are drawn too. Roads in tunnels are left off, as on other street maps.
Writes <out dir>/<z>/<x>/<y>.webp for zooms 11-15 over BOX, and <out dir>/index.json. Each zoom is drawn as
one image (twice the size, then reduced, for smooth edges) and cut into 256-pixel Web Mercator tiles, so
labels never break at a tile edge. Nothing is fetched at run time: the App shows these files.
"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont

LAND, EXTRACT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
BOX = (-74.06, 40.615, -73.755, 40.805)  # west, south, east, north: every place the riders use (zoom 15)
OUTER = (-74.12, 40.54, -73.68, 40.89)  # zooms 11-14: room for a whole trip on a tall map
ZOOMS = range(11, 16)
SS = 2  # supersampling
Image.MAX_IMAGE_PIXELS = None
FONT = '/usr/share/fonts/truetype/DejaVuSans.ttf'
FONT_B = '/usr/share/fonts/truetype/DejaVuSans-Bold.ttf'
FONT_I = '/usr/share/fonts/truetype/DejaVuSans-Oblique.ttf'
for f in (FONT, FONT_B, FONT_I):
    if not os.path.exists(f): raise SystemExit('missing font ' + f)

C = {'land': (236, 239, 244), 'water': (168, 209, 246), 'park': (199, 230, 190), 'airport': (226, 229, 236), 'apron': (214, 218, 226),
     'terminal': (196, 202, 212), 'runway': (200, 205, 214), 'rail': (226, 226, 230), 'casing': (214, 219, 228), 'road': (255, 255, 255),
     'major': (255, 255, 255), 'motorway': (143, 161, 227), 'motorway_case': (255, 255, 255), 'label': (110, 122, 150), 'label_big': (86, 98, 138),
     'water_label': (79, 134, 191), 'halo': (236, 239, 244)}

def tile_xy(lon, lat, z):
    n = 256 * 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y

def load(name): return json.load(open(os.path.join(EXTRACT, name)))
land = json.load(open(LAND))
roads, areas, labels = load('roads.json'), load('areas.json'), load('labels.json')
roads = [r for r in roads if r.get('tunnel') in (None, 'no')]  # a tunnel is under the water or the ground

# road style per class: (min zoom, width at z15 in px, kind)
ROAD = {'motorway': (11, 9, 'motorway'), 'trunk': (11, 8, 'motorway'), 'motorway_link': (13, 4, 'motorway'), 'trunk_link': (13, 4, 'motorway'),
        'primary': (11, 7, 'major'), 'primary_link': (14, 3.5, 'major'), 'secondary': (12, 6, 'major'), 'secondary_link': (14, 3, 'major'),
        'tertiary': (13, 5, 'road'), 'tertiary_link': (14, 3, 'road'), 'residential': (13, 3.6, 'road'), 'unclassified': (13, 3.6, 'road'),
        'living_street': (14, 3, 'road'), 'service': (15, 2, 'road'), 'runway': (12, 14, 'runway')}
ORDER = ['service', 'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary',
         'primary_link', 'primary', 'runway', 'motorway_link', 'trunk_link', 'trunk', 'motorway']

def render(z):
    box = BOX if z == 15 else OUTER
    x0, y1 = tile_xy(box[0], box[1], z); x1, y0 = tile_xy(box[2], box[3], z)
    tx0, ty0, tx1, ty1 = int(x0 // 256), int(y0 // 256), int(x1 // 256), int(y1 // 256)
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    ox, oy = tx0 * 256, ty0 * 256
    img = Image.new('RGB', (W * SS, H * SS), C['water'])
    d = ImageDraw.Draw(img)
    P = lambda lon, lat: ((tile_xy(lon, lat, z)[0] - ox) * SS, (tile_xy(lon, lat, z)[1] - oy) * SS)
    scale = 2 ** (z - 15)
    def poly(rings, color):
        outer = [P(*p) for p in rings[0]]
        if len(outer) >= 3: d.polygon(outer, fill=color)
    for rings in land: poly(rings, C['land'])
    for kind in ('airport', 'rail', 'park', 'apron', 'terminal', 'water'):
        for a in areas:
            if a['kind'] != kind: continue
            if kind == 'park' and z < 13 and a['area'] < 2e-5: continue
            poly(a['rings'], C[kind])
            for hole in a['rings'][1:]:
                if len(hole) >= 3 and kind == 'water': d.polygon([P(*p) for p in hole], fill=C['land'])
    # roads: casings first, then fills, by class
    def width(cls):
        mz, w15, _ = ROAD[cls]
        if z < mz: return 0
        return max(1.0, w15 * (scale ** 0.55) * (0.75 if z <= 12 else 1)) * SS
    for pass_ in ('case', 'fill'):
        for cls in ORDER:
            w = width(cls)
            if not w: continue
            kind = ROAD[cls][2]
            for r in roads:
                if r['class'] != cls: continue
                pts = [P(*p) for p in r['pts']]
                if len(pts) < 2: continue
                if pass_ == 'case':
                    if kind == 'runway': continue
                    cw = w + (1.6 if z >= 14 else 1.0) * SS
                    d.line(pts, fill=C['motorway_case'] if kind == 'motorway' else C['casing'], width=int(round(cw)), joint='curve')
                else:
                    col = {'motorway': C['motorway'], 'major': C['major'], 'road': C['road'], 'runway': C['runway']}[kind]
                    d.line(pts, fill=col, width=int(round(w)), joint='curve')
    img = img.resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    placed, named = [], {}
    def text(at, s, size, color, font=FONT, spacing=0, upper=False):
        # one label per name within 600 px (two polygons of one park get one name)
        xy0 = tile_xy(at[0], at[1], z)
        if any(math.hypot(xy0[0] - a, xy0[1] - b) < 600 for a, b in named.get(s, [])): return
        if upper: s = s.upper()
        f = ImageFont.truetype(font, size)
        x, y = (tile_xy(at[0], at[1], z)[0] - ox), (tile_xy(at[0], at[1], z)[1] - oy)
        bw = d.textlength(s, font=f) + spacing * len(s)
        box = (x - bw / 2 - 4, y - size / 2 - 3, x + bw / 2 + 4, y + size / 2 + 3)
        if box[0] < 0 or box[1] < 0 or box[2] > W or box[3] > H: return
        if any(not (box[2] < b[0] or box[0] > b[2] or box[3] < b[1] or box[1] > b[3]) for b in placed): return
        placed.append(box)
        named.setdefault(s.title() if upper else s, []).append(xy0)
        cx = x - bw / 2
        for ch in s:
            d.text((cx, y - size / 2), ch, font=f, fill=color, stroke_width=2, stroke_fill=C['halo'])
            cx += d.textlength(ch, font=f) + spacing
    # labels, most important first
    for a in sorted([a for a in areas if a['kind'] == 'airport' and a['name']], key=lambda a: -a['area']):
        if z >= 11 and a['area'] > 1e-4:
            xs = [p[0] for p in a['rings'][0]]; ys = [p[1] for p in a['rings'][0]]
            text(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2), a['name'], 12 if z < 13 else 14, C['label_big'], FONT_B)
    for a in sorted([a for a in areas if a['kind'] == 'water' and a['name']], key=lambda a: -a['area']):
        if a['area'] > (2e-4 if z < 13 else 3e-5):
            xs = [p[0] for p in a['rings'][0]]; ys = [p[1] for p in a['rings'][0]]
            text(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2), a['name'], 11 if z < 14 else 12, C['water_label'], FONT_I)
    rank = {'borough': 0, 'city': 0, 'suburb': 1, 'neighbourhood': 2, 'quarter': 2}
    for l in sorted(labels, key=lambda l: rank.get(l['place'], 3)):
        r = rank.get(l['place'], 3)
        if r == 0 and z <= 13: text(l['at'], l['name'], 13, C['label_big'], FONT_B, 1, True)
        elif r == 1 and z >= 12: text(l['at'], l['name'], 11, C['label'], FONT_B, 1, True)
        elif r == 2 and z >= 14: text(l['at'], l['name'], 10, C['label'], FONT_B, 1, True)
    for a in sorted([a for a in areas if a['kind'] == 'park' and a['name']], key=lambda a: -a['area']):
        if (z >= 13 and a['area'] > 5e-5) or (z >= 15 and a['area'] > 5e-6):
            xs = [p[0] for p in a['rings'][0]]; ys = [p[1] for p in a['rings'][0]]
            text(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2), a['name'], 10, (74, 124, 74), FONT)
    # street names along the longest straight piece of each named major street (z14: primary and up; z15: tertiary and up)
    classes = {14: ('trunk', 'primary', 'secondary'), 15: ('trunk', 'primary', 'secondary', 'tertiary', 'residential')}.get(z, ())
    f = ImageFont.truetype(FONT, 11)
    for r in sorted((r for r in roads if r['class'] in classes and r['name']), key=lambda r: ORDER.index(r['class']) * -1):
        pts = [(tile_xy(lon, lat, z)[0] - ox, tile_xy(lon, lat, z)[1] - oy) for lon, lat in r['pts']]
        if len(pts) < 2: continue
        # the whole piece when it is nearly straight, else its longest segment
        (ax, ay), (bx, by) = pts[0], pts[-1]
        L = math.hypot(bx - ax, by - ay) or 1
        dev = max(abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L for x, y in pts)
        if dev > 3:
            k = max(range(len(pts) - 1), key=lambda i: math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]))
            (ax, ay), (bx, by) = pts[k], pts[k + 1]
        seg = math.hypot(bx - ax, by - ay)
        name = r['name']
        tw = d.textlength(name, font=f)
        if seg < tw + 24: continue
        mx, my = (ax + bx) / 2, (ay + by) / 2
        if any(math.hypot(mx - a, my - b) < 420 for a, b in named.get(name, [])): continue
        ang = math.degrees(math.atan2(-(by - ay), bx - ax))
        if ang > 90: ang -= 180
        if ang < -90: ang += 180
        lab = Image.new('RGBA', (int(tw) + 8, 16), (0, 0, 0, 0))
        ImageDraw.Draw(lab).text((4, 1), name, font=f, fill=(96, 104, 124), stroke_width=2, stroke_fill=(255, 255, 255))
        rot = lab.rotate(ang, expand=True, resample=Image.BICUBIC)
        box = (mx - rot.width / 2, my - rot.height / 2, mx + rot.width / 2, my + rot.height / 2)
        if box[0] < 0 or box[1] < 0 or box[2] > W or box[3] > H: continue
        if any(not (box[2] < b[0] or box[0] > b[2] or box[3] < b[1] or box[1] > b[3]) for b in placed): continue
        placed.append(box); named.setdefault(name, []).append((mx, my))
        img.paste(rot, (int(box[0]), int(box[1])), rot)
    n = 0
    for tx in range(tx0, tx1 + 1):
        os.makedirs(os.path.join(OUT, str(z), str(tx)), exist_ok=True)
        for ty in range(ty0, ty1 + 1):
            t = img.crop(((tx - tx0) * 256, (ty - ty0) * 256, (tx - tx0 + 1) * 256, (ty - ty0 + 1) * 256))
            t.save(os.path.join(OUT, str(z), str(tx), f'{ty}.webp'), 'WEBP', quality=72, method=6)
            n += 1
    return {'z': z, 'x': [tx0, tx1], 'y': [ty0, ty1], 'tiles': n}

index = {'attribution': '© OpenStreetMap contributors', 'licence': 'ODbL 1.0', 'box': OUTER, 'box_z15': BOX, 'tile_size': 256, 'zooms': [render(z) for z in ZOOMS]}
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), indent=1)
print(json.dumps(index))
