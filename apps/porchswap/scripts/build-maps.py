#!/usr/bin/env python3
"""Make the map pictures of the web pages (gui/public/maps/) from the USGS Topo base map of The National Map.

    python3 scripts/build-maps.py --fetch DIR                 download the tiles the plan needs into DIR (once)
    python3 scripts/build-maps.py --tiles DIR                 make the pictures from the tiles in DIR
    python3 scripts/build-maps.py --check [--tiles DIR]       the pictures agree with gui/public/maps/index.json

Each picture is a piece of USGS Topo, the topographic base map of The National Map (U.S. Geological Survey), cut from
its Web Mercator tiles (https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}) at
the tiles' own zoom and size, so nothing on the map is redrawn or scaled. USGS states that the data and information it
authors or produces are in the U.S. public domain, and the base map is built from public-domain data; the tiles are
kept as page files, which the tile policy of tile.openstreetmap.org (used before) does not allow. On top of the map this
script draws only what the page adds: an approximate area as a soft circle around a neighbourhood's centre (the way a
marketplace shows where a seller is without showing the house), or the meetup spots as numbered pins, and the credit
"USGS The National Map" in the corner. The plan is scripts/maps-plan.json.

The tiles are fetched once, one at a time, with a User-Agent naming this script, and kept outside the package in DIR
with DIR/tiles.json (each tile's address, SHA-256, size and time of retrieval). The index lists every tile a picture
is cut from with its SHA-256, so --check --tiles DIR makes each picture again and compares the bytes. Making the
pictures needs Pillow; --check alone needs only the standard library.
"""
import argparse
import datetime
import hashlib
import io
import json
import math
import os
import struct
import sys
import time
import urllib.request

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(APP, 'gui', 'public', 'maps')
PLAN = os.path.join(APP, 'scripts', 'maps-plan.json')
SCHEMA = 'porchswap.maps.v2'
CREDIT = 'USGS The National Map'
SOURCE = 'https://www.usgs.gov/programs/national-geospatial-program/national-map'
TILES = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}'
USER_AGENT = 'porchswap-map-pictures/3.0 (a few static map pictures for a test package)'
LICENCE = ('USGS Topo base map from The National Map, U.S. Geological Survey. USGS-authored or produced data and '
           'information are in the U.S. public domain (https://www.usgs.gov/information-policies-and-instructions/'
           'copyrights-and-credits). The base map combines The National Map\'s data with other public-domain data: '
           'National Boundaries Dataset, 3DEP Elevation Program, Geographic Names Information System, National '
           'Hydrography Dataset, National Land Cover Database, National Structures Dataset and National Transportation '
           'Dataset; USGS Global Ecosystems; U.S. Census Bureau TIGER/Line data; USFS Road data; Natural Earth Data; '
           'U.S. Department of State HIU; NOAA National Centers for Environmental Information.')
FONTS = '/usr/share/fonts/truetype/dejavu/'
SS = 4                      # the circle and the pins are drawn at SS times the size, then scaled down
ACCENT = (180, 68, 28)      # #b4441c, the App's rust
TILE = 256


def tile_size(data):
    """The size of a PNG or JPEG tile, read from its header."""
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        return png_size(data)
    if data[:2] != b'\xff\xd8':
        return None
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            return None
        marker, length = data[i + 1], struct.unpack('>H', data[i + 2:i + 4])[0]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack('>HH', data[i + 5:i + 9])
            return [w, h]
        i += 2 + length
    return None


def png_size(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        return None
    return list(struct.unpack('>II', data[16:24]))


def sha(data):
    return hashlib.sha256(data).hexdigest()


# ----------------------------------------------------------------------------------------------------- projection
def merc(lat, lon):
    """Web Mercator, as a fraction of the world (0..1 across, 0..1 down)."""
    s = math.sin(math.radians(lat))
    return (lon + 180.0) / 360.0, 0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)


def unmerc(x, y):
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y)))), x * 360.0 - 180.0


def metres_per_pixel(lat, zoom):
    return 156543.03392804097 * math.cos(math.radians(lat)) / 2 ** zoom


def window(m):
    """The picture's centre, zoom and top-left corner in world pixels at that zoom, and the tiles it is cut from."""
    z = m['zoom']
    world = TILE * 2 ** z
    if m['kind'] == 'area':
        lat, lon = m['place']['lat'], m['place']['lon']
    else:
        xs = [merc(p['lat'], p['lon'])[0] for p in m['places']]
        ys = [merc(p['lat'], p['lon'])[1] for p in m['places']]
        lat, lon = unmerc((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
    fx, fy = merc(lat, lon)
    x0, y0 = math.floor(fx * world - m['width'] / 2), math.floor(fy * world - m['height'] / 2)
    tiles = [(z, tx, ty) for ty in range(y0 // TILE, (y0 + m['height'] - 1) // TILE + 1)
             for tx in range(x0 // TILE, (x0 + m['width'] - 1) // TILE + 1)]
    return lat, lon, z, x0, y0, tiles


def to_px(lat, lon, z, x0, y0):
    fx, fy = merc(lat, lon)
    world = TILE * 2 ** z
    return fx * world - x0, fy * world - y0


# ------------------------------------------------------------------------------------------------------------ tiles
def key(t):
    return '%d/%d/%d' % t


def fetch(plan, folder):
    os.makedirs(folder, exist_ok=True)
    log_path = os.path.join(folder, 'tiles.json')
    log = json.load(open(log_path, encoding='utf-8')) if os.path.exists(log_path) else {}
    wanted = sorted({t for m in plan['maps'] for t in window(m)[5]})
    got = 0
    for t in wanted:
        path = os.path.join(folder, key(t) + '.tile')
        if key(t) in log and os.path.exists(path) and sha(open(path, 'rb').read()) == log[key(t)]['sha256']:
            continue
        url = TILES.format(z=t[0], x=t[1], y=t[2])
        req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
        with urllib.request.urlopen(req, timeout=30) as res:
            data = res.read()
            headers = res.headers
        if tile_size(data) != [TILE, TILE]:
            raise SystemExit(url + ' did not answer with a 256x256 tile')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as fh:
            fh.write(data)
        log[key(t)] = {'url': url, 'sha256': sha(data), 'bytes': len(data),
                       'retrieved_at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                       'content_type': headers.get('Content-Type'), 'last_modified': headers.get('Last-Modified'),
                       'user_agent': USER_AGENT}
        got += 1
        time.sleep(0.5)     # one at a time, slowly
    with open(log_path, 'w', encoding='utf-8') as fh:
        json.dump(log, fh, indent=1, sort_keys=True)
        fh.write('\n')
    print(f'{len(wanted)} tiles needed, {got} fetched now, kept in {folder}')


def tile_image(folder, log, t):
    from PIL import Image
    path = os.path.join(folder, key(t) + '.tile')
    if key(t) not in log or not os.path.exists(path):
        raise SystemExit(key(t) + ' is not in ' + folder + '; run --fetch first')
    data = open(path, 'rb').read()
    if sha(data) != log[key(t)]['sha256']:
        raise SystemExit(key(t) + ' differs from its SHA-256 in tiles.json')
    return Image.open(io.BytesIO(data)).convert('RGB')


# ----------------------------------------------------------------------------------------------------- what is drawn
def font(name, px):
    from PIL import ImageFont
    return ImageFont.truetype(os.path.join(FONTS, name), int(round(px)))


def circle_layer(w, h, x, y, r):
    from PIL import Image, ImageDraw
    layer = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    X, Y, R = x * SS, y * SS, r * SS
    d.ellipse((X - R, Y - R, X + R, Y + R), fill=ACCENT + (int(0.18 * 255),))
    ring = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    ImageDraw.Draw(ring).ellipse((X - R, Y - R, X + R, Y + R), outline=ACCENT + (int(0.8 * 255),), width=3 * SS)
    return Image.alpha_composite(layer, ring)


def pin_spots(pts):
    """Pin centres; pins closer than a pin's width are pushed apart and keep a leader line to the true place."""
    pts = [list(p) for p in pts]
    true = [tuple(p) for p in pts]
    need = 30
    for _ in range(20):
        moved = False
        for i in range(len(pts)):
            for j in range(i + 1, len(pts)):
                dx, dy = pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]
                dist = math.hypot(dx, dy)
                if dist < need:
                    if dist < 1e-6:
                        dx, dy, dist = 1.0, 0.0, 1.0
                    push = (need - dist) / 2 + 0.5
                    pts[i][0] -= dx / dist * push
                    pts[i][1] -= dy / dist * push
                    pts[j][0] += dx / dist * push
                    pts[j][1] += dy / dist * push
                    moved = True
        if not moved:
            break
    return true, [tuple(p) for p in pts]


def pins_layer(w, h, true, pins, numbers):
    from PIL import Image, ImageDraw, ImageFilter
    S = SS
    layer = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    R, ring = 12.5 * S, 2.5 * S
    shadow = Image.new('L', layer.size, 0)
    sd = ImageDraw.Draw(shadow)
    for x, y in pins:
        sd.ellipse((x * S - R, y * S - R + 1.5 * S, x * S + R, y * S + R + 1.5 * S), fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(2.2 * S))
    layer.paste((0, 0, 0, 255), (0, 0), shadow)
    d = ImageDraw.Draw(layer)
    for (tx, ty), (x, y) in zip(true, pins):
        if math.hypot(tx - x, ty - y) > 1:
            d.line((tx * S, ty * S, x * S, y * S), fill=ACCENT + (255,), width=int(1.6 * S))
            d.ellipse((tx * S - 3.2 * S, ty * S - 3.2 * S, tx * S + 3.2 * S, ty * S + 3.2 * S), fill=(255, 255, 255, 255))
            d.ellipse((tx * S - 2.2 * S, ty * S - 2.2 * S, tx * S + 2.2 * S, ty * S + 2.2 * S), fill=ACCENT + (255,))
    f = font('DejaVuSans-Bold.ttf', 13 * S)
    for (x, y), n in zip(pins, numbers):
        X, Y = x * S, y * S
        d.ellipse((X - R, Y - R, X + R, Y + R), fill=(255, 255, 255, 255))
        d.ellipse((X - R + ring, Y - R + ring, X + R - ring, Y + R - ring), fill=ACCENT + (255,))
        d.text((X, Y + 0.4 * S), str(n), font=f, fill=(255, 255, 255, 255), anchor='mm')
    return layer


def draw_credit(img):
    from PIL import ImageDraw, Image
    f = font('DejaVuSans.ttf', 10.5)
    tw = ImageDraw.Draw(Image.new('L', (1, 1))).textlength(CREDIT, font=f)
    x0, y0 = img.width - (tw + 10), img.height - 16
    d = ImageDraw.Draw(img, 'RGBA')
    d.rectangle((x0, y0, img.width, img.height), fill=(255, 255, 255, 205))
    d.text((x0 + 5, (y0 + img.height) / 2 + 0.5), CREDIT, font=f, fill=(51, 51, 51, 255), anchor='lm')


def over(img, layer):
    """Lays a layer drawn at SS times the size over the picture, scaled down with its alpha premultiplied."""
    from PIL import Image
    small = layer.convert('RGBa').resize(img.size, Image.Resampling.LANCZOS).convert('RGBA')
    return Image.alpha_composite(img.convert('RGBA'), small).convert('RGB')


def render(m, folder, log):
    from PIL import Image
    w, h = m['width'], m['height']
    lat, lon, z, x0, y0, tiles = window(m)
    base = Image.new('RGB', (w, h))
    for t in tiles:
        base.paste(tile_image(folder, log, t), (t[1] * TILE - x0, t[2] * TILE - y0))
    entry = {'id': m['id'], 'kind': 'approximate-area' if m['kind'] == 'area' else 'meetup-spots',
             'centre': {'lat': round(lat, 6), 'lon': round(lon, 6)}, 'zoom': z,
             'metres_per_pixel': round(metres_per_pixel(lat, z), 3)}
    if m['kind'] == 'area':
        x, y = to_px(lat, lon, z, x0, y0)
        r = m['radius_m'] / metres_per_pixel(lat, z)
        img = over(base, circle_layer(w, h, x, y, r))
        p = m['place']
        entry['places'] = [{'name': p['name'], 'osm': p['osm'], 'lat': p['lat'], 'lon': p['lon'],
                            'radius_m': m['radius_m'], 'radius_px': round(r, 1)}]
    else:
        true, pins = pin_spots([to_px(p['lat'], p['lon'], z, x0, y0) for p in m['places']])
        img = over(base, pins_layer(w, h, true, pins, [p['n'] for p in m['places']]))
        entry['places'] = [{'n': p['n'], 'spot_id': p['spot_id'], 'name': p['name'], 'osm': p['osm'], 'lat': p['lat'],
                            'lon': p['lon'], 'pin_px': [round(x, 1), round(y, 1)],
                            'moved_px': round(math.hypot(x - tx, y - ty), 1)}
                           for p, (tx, ty), (x, y) in zip(m['places'], true, pins)]
    draw_credit(img)
    entry['tiles'] = [{'tile': key(t), 'sha256': log[key(t)]['sha256'], 'at_px': [t[1] * TILE - x0, t[2] * TILE - y0]}
                      for t in tiles]
    return entry, img


def png(img):
    buf = io.BytesIO()
    img.save(buf, 'PNG', optimize=True)
    return buf.getvalue()


def make(plan, folder):
    log = json.load(open(os.path.join(folder, 'tiles.json'), encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.png'):
            os.remove(os.path.join(OUT, f))
    entries, pictures, used = [], {}, set()
    for m in plan['maps']:
        entry, img = render(m, folder, log)
        data = png(img)
        name = m['id'] + '.png'
        pictures[name] = data
        entry['file'], entry['size'], entry['sha256'] = 'maps/' + name, [img.width, img.height], sha(data)
        order = ['id', 'kind', 'file', 'size', 'sha256', 'centre', 'zoom', 'metres_per_pixel', 'places', 'tiles']
        entries.append({k: entry[k] for k in order})
        used.update(t['tile'] for t in entry['tiles'])
        print(f"{m['id']}: zoom {entry['zoom']}, {entry['metres_per_pixel']} m per pixel, {len(entry['tiles'])} tiles")
    for name, data in pictures.items():
        with open(os.path.join(OUT, name), 'wb') as fh:
            fh.write(data)
    times = sorted(log[k]['retrieved_at'] for k in used)
    index = {'schema': SCHEMA,
             'note': 'Map pictures of the web pages: pieces of USGS Topo (The National Map), cut from its tiles, with '
                     'the approximate area or the numbered meetup spots drawn on top by scripts/build-maps.py. Page '
                     'files, not App data: no tool reads them.',
             'credit': CREDIT, 'source': SOURCE, 'licence': LICENCE, 'made_by': 'scripts/build-maps.py',
             'plan': 'scripts/maps-plan.json', 'tile_server': TILES, 'map_style': 'USGS Topo (The National Map base map)',
             'user_agent': USER_AGENT, 'tiles_retrieved': {'first': times[0], 'last': times[-1], 'count': len(used)},
             'drawn_on_top': 'the approximate area (a circle in the App\'s colour, 18% fill) or numbered pins, and the '
                             'credit; drawn at 4x and scaled down (Lanczos). The tiles themselves are not scaled.',
             'place_positions_from': plan.get('place_positions_from'),
             'maps': entries}
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    return index


# ------------------------------------------------------------------------------------------------------------ check
def check(folder=None):
    problems = []
    path = os.path.join(OUT, 'index.json')
    if not os.path.exists(path):
        return None, ['gui/public/maps/index.json is missing']
    index = json.load(open(path, encoding='utf-8'))
    if index.get('schema') != SCHEMA:
        problems.append('the index schema is not ' + SCHEMA)
    if index.get('credit') != CREDIT:
        problems.append('the credit is not "' + CREDIT + '"')
    if index.get('source') != SOURCE:
        problems.append('the source is not ' + SOURCE)
    if 'public domain' not in index.get('licence', ''):
        problems.append('the licence does not say the map is in the public domain')
    if index.get('tile_server') != TILES:
        problems.append('the tile server is not ' + TILES)
    files = {f for f in os.listdir(OUT) if f.endswith('.png')}
    plan = json.load(open(PLAN, encoding='utf-8')) if os.path.exists(PLAN) else None
    log = json.load(open(os.path.join(folder, 'tiles.json'), encoding='utf-8')) if folder else None
    for m in index.get('maps', []):
        name = m.get('file', '').split('/')[-1]
        if name not in files:
            problems.append(str(m.get('file')) + ' is missing')
            continue
        blob = open(os.path.join(OUT, name), 'rb').read()
        if sha(blob) != m.get('sha256'):
            problems.append(m['file'] + ' differs from its SHA-256 in the index')
        if png_size(blob) != m.get('size'):
            problems.append(m['file'] + ' is not ' + 'x'.join(map(str, m.get('size') or [])) + ' pixels')
        if not m.get('tiles') or any(len(t.get('sha256', '')) != 64 for t in m['tiles']):
            problems.append(m['file'] + ' does not list the tiles it is cut from, each with its SHA-256')
        files.discard(name)
        if plan and log is not None:
            planned = next((p for p in plan['maps'] if p['id'] == m['id']), None)
            if planned:
                entry, img = render(planned, folder, log)
                if sha(png(img)) != m.get('sha256'):
                    problems.append(m['file'] + ' is not what the plan and the tiles in ' + folder + ' make')
                if [t['tile'] for t in entry['tiles']] != [t['tile'] for t in m['tiles']]:
                    problems.append(m['file'] + ' lists other tiles than the plan needs')
    for f in sorted(files):
        problems.append('maps/' + f + ' is not in the index')
    if plan:
        planned = [m['id'] for m in plan['maps']]
        drawn = [m.get('id') for m in index.get('maps', [])]
        if planned != drawn:
            problems.append('the index lists ' + ', '.join(map(str, drawn)) + ' but the plan names ' + ', '.join(planned))
    return index, problems


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--fetch', metavar='DIR', help='download the tiles the plan needs into DIR')
    ap.add_argument('--tiles', metavar='DIR', help='the folder of tiles that --fetch filled')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    if a.check:
        index, problems = check(a.tiles)
        for p in problems:
            print('problem: ' + p)
        n = len(index['maps']) if index else 0
        made = ', each made again from the tiles and the same' if a.tiles else ''
        print(f'{len(problems)} problems' if problems else
              f'gui/public/maps agrees with its index: {n} map pictures from USGS Topo tiles (The National Map){made}')
        sys.exit(1 if problems else 0)
    plan = json.load(open(PLAN, encoding='utf-8'))
    if a.fetch:
        fetch(plan, a.fetch)
        return
    if not a.tiles:
        ap.error('--fetch DIR, --tiles DIR, or --check')
    index = make(plan, a.tiles)
    print(f"{len(index['maps'])} map pictures in gui/public/maps from {index['tiles_retrieved']['count']} tiles")


if __name__ == '__main__':
    main()
