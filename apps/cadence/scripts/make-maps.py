#!/usr/bin/env python3
"""Draw the static city maps the pages show under the studio pins.

One picture per city, drawn from OpenStreetMap data (streets, water, parks, place names) read once from the public
Overpass API. The pictures go to gui/public/map-<city>.png and their frames (west, east, north, south) to
gui/src/maps.js, which the pages use to place the pins. The raw extracts stay outside the repository (--raw DIR);
a rerun with the same extracts gives the same pictures. Needs Python 3 with Pillow and NumPy. Usage:

    python3 apps/cadence/scripts/make-maps.py --raw DIR [--fetch] [--only "San Francisco"]

Map data (c) OpenStreetMap contributors, Open Database License (https://www.openstreetmap.org/copyright).
"""
import argparse, json, math, os, sys, time, urllib.request, urllib.parse
import numpy
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
W, H, SS = 1500, 2100, 2                      # picture size and the supersampling used for smooth edges
LAND, WATER, PARK, ROAD, CASING, MOTORWAY, MOTOR_CASING, LABEL, HALO = '#eef0f1', '#aacbe0', '#cfe6cc', '#ffffff', '#d9dde1', '#fdf3c9', '#e6d48f', '#5b6770', '#eef0f1'
MAJOR = {'motorway': 9, 'trunk': 8, 'primary': 6.5, 'secondary': 5, 'tertiary': 4, 'motorway_link': 4, 'trunk_link': 4}
MINOR = {'residential': 2.4, 'unclassified': 2.4, 'living_street': 2.4}
ENDPOINT = 'https://overpass-api.de/api/interpreter'

def merc(lat): return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
def unmerc(y): return math.degrees(2 * math.atan(math.exp(y)) - math.pi / 2)

def frame(points):
    """A 5:7 frame around the studios, the studios within the middle 72%, at least 3.2 km wide."""
    lats, lngs = [p[0] for p in points], [p[1] for p in points]
    xs, ys = [math.radians(v) for v in lngs], [merc(v) for v in lats]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    k = math.cos(math.radians(sum(lats) / len(lats)))
    width = max((max(xs) - min(xs)) / 0.72, (max(ys) - min(ys)) / 0.72 * W / H, 3200 / (6378137 * k))
    height = width * H / W
    return {'west': math.degrees(cx - width / 2), 'east': math.degrees(cx + width / 2), 'north': unmerc(cy + height / 2), 'south': unmerc(cy - height / 2)}

def query(f, detail):
    box = '(%.5f,%.5f,%.5f,%.5f)' % (f['south'], f['west'], f['north'], f['east'])
    roads = '|'.join(list(MAJOR) + (list(MINOR) if detail else []))
    return ('[out:json][timeout:240];(way["highway"~"^(%s)$"]%s;way["natural"="coastline"]%s;way["natural"="water"]%s;relation["natural"="water"]%s;'
            'way["leisure"~"^(park|golf_course|nature_reserve)$"]%s;relation["leisure"~"^(park|nature_reserve)$"]%s;way["landuse"="cemetery"]%s;'
            'node["place"~"^(suburb|neighbourhood|quarter|town|city)$"]%s;);out geom;') % (roads, box, box, box, box, box, box, box, box)

def rings(members):
    """Join the member ways of one role into closed rings."""
    segs = [[(p['lat'], p['lon']) for p in m['geometry']] for m in members if m.get('geometry')]
    out = []
    while segs:
        ring = segs.pop(0)
        while ring[0] != ring[-1]:
            for i, s in enumerate(segs):
                if s[0] == ring[-1]: ring += s[1:]; segs.pop(i); break
                if s[-1] == ring[-1]: ring += s[-2::-1]; segs.pop(i); break
            else: break
        if ring[0] == ring[-1] and len(ring) > 3: out.append(ring)
    return out

def draw(city, f, data, detail, out):
    w, h = W * SS, H * SS
    x0, x1, y0, y1 = math.radians(f['west']), math.radians(f['east']), merc(f['north']), merc(f['south'])
    px = lambda lat, lon: ((math.radians(lon) - x0) / (x1 - x0) * w, (merc(lat) - y0) / (y1 - y0) * h)
    line = lambda geom: [px(p['lat'], p['lon']) for p in geom]
    img = Image.new('RGB', (w, h), LAND); d = ImageDraw.Draw(img)
    els = data['elements']
    # Sea: the coastline is drawn, then filled from seeds on its right-hand side (OpenStreetMap keeps the water on the right).
    coast = [line(e['geometry']) for e in els if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'coastline']
    if coast:
        # Each region the coastline cuts out is water or land by vote: a point just right of a coastline segment votes
        # water for its region, a point just left votes land, weighted by the segment's length. A single point can land on
        # the wrong side of a narrow pier or inlet; the vote is not swung by those.
        mask = Image.new('I', (w, h), 0); m = ImageDraw.Draw(mask)
        for c in coast: m.line(c, fill=1, width=3)
        votes = {}
        for c in coast:
            for (ax, ay), (bx, by) in zip(c, c[1:]):
                n = math.hypot(bx - ax, by - ay)
                if n < 6: continue
                for side in (1, -1):
                    sx, sy = int((ax + bx) / 2 - side * (by - ay) / n * 5), int((ay + by) / 2 + side * (bx - ax) / n * 5)
                    if not (0 <= sx < w and 0 <= sy < h): continue
                    region = mask.getpixel((sx, sy))
                    if region == 1: continue
                    if region == 0: region = len(votes) + 2; ImageDraw.floodfill(mask, (sx, sy), region, thresh=0); votes[region] = 0
                    votes[region] += side * n
        ids = numpy.asarray(mask)
        water = numpy.zeros(len(votes) + 2, dtype=bool)
        for region, v in votes.items(): water[region] = v > 0
        sea = water[ids]
        # A coastline pixel is water when water lies beside it, so the shore keeps no outline.
        near = sea.copy()
        for dy, dx in ((0, 2), (0, -2), (2, 0), (-2, 0)): near |= numpy.roll(sea, (dy, dx), axis=(0, 1))
        sea |= (ids == 1) & near
        img.paste(WATER, mask=Image.fromarray((sea * 255).astype('uint8')))
    def area(tagtest, colour):
        holes = []
        for e in els:
            if not tagtest(e.get('tags', {})): continue
            if e['type'] == 'way' and e.get('geometry') and len(e['geometry']) > 3: d.polygon(line(e['geometry']), fill=colour)
            if e['type'] == 'relation':
                for r in rings([m for m in e['members'] if m['type'] == 'way' and m.get('role') != 'inner']): d.polygon([px(*p) for p in r], fill=colour)
                holes += rings([m for m in e['members'] if m['type'] == 'way' and m.get('role') == 'inner'])
        for r in holes: d.polygon([px(*p) for p in r], fill=LAND)
    area(lambda t: t.get('natural') == 'water', WATER)
    area(lambda t: t.get('leisure') in ('park', 'golf_course', 'nature_reserve') or t.get('landuse') == 'cemetery', PARK)
    widths = {**MAJOR, **MINOR}
    roads = [(e['tags']['highway'], line(e['geometry'])) for e in els if e['type'] == 'way' and e.get('tags', {}).get('highway') in widths and e.get('geometry')]
    order = sorted(roads, key=lambda r: widths[r[0]])
    scale = SS * (1.0 if detail else 0.8)
    for kind, pts in order:
        if kind in MAJOR: d.line(pts, fill=MOTOR_CASING if kind in ('motorway', 'trunk') else CASING, width=round((widths[kind] + 2.4) * scale), joint='curve')
    for kind, pts in order: d.line(pts, fill=MOTORWAY if kind in ('motorway', 'trunk') else ROAD, width=max(1, round(widths[kind] * scale)), joint='curve')
    img = img.resize((W, H), Image.LANCZOS); d = ImageDraw.Draw(img)
    # Place names, larger places first, none on top of another.
    font = lambda size: ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', size, index=1)
    rank = {'city': 0, 'town': 1, 'suburb': 2, 'quarter': 3, 'neighbourhood': 4}
    placed = []
    for e in sorted((e for e in els if e['type'] == 'node' and e.get('tags', {}).get('name')), key=lambda e: (rank[e['tags']['place']], e['id'])):
        name = e['tags'].get('name:en') or e['tags']['name']; x, y = px(e['lat'], e['lon']); x, y = x / SS, y / SS
        size = 30 if rank[e['tags']['place']] < 2 else 24
        fnt = font(size); tw = d.textlength(name, font=fnt); box = (x - tw / 2 - 30, y - size, x + tw / 2 + 30, y + size)
        if box[0] < 8 or box[2] > W - 8 or box[1] < 8 or box[3] > H - 8 or any(box[0] < b[2] and b[0] < box[2] and box[1] < b[3] and b[1] < box[3] for b in placed): continue
        if len(placed) >= 26: break
        placed.append(box); d.text((x, y), name, font=fnt, fill=LABEL, anchor='mm', stroke_width=4, stroke_fill=HALO)
    img = img.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    img.save(out, optimize=True)
    return len(placed)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--raw', required=True); ap.add_argument('--fetch', action='store_true'); ap.add_argument('--only')
    a = ap.parse_args(); os.makedirs(a.raw, exist_ok=True)
    cat = json.load(open(os.path.join(HERE, 'data', 'catalogue.json'))); studios = cat['studios'] if isinstance(cat, dict) else cat
    cities = {}
    for s in studios: cities.setdefault(s['city'], []).append((s['lat'], s['lng']))
    maps = {}
    for city, pts in cities.items():
        slug = city.lower().replace(' ', '-'); f = frame(pts)
        metres = math.radians(f['east'] - f['west']) * 6378137 * math.cos(math.radians(pts[0][0])) / W
        detail = metres < 9
        maps[city] = {'file': '/map-' + slug + '.png', **{k: round(v, 5) for k, v in f.items()}}
        f = {k: maps[city][k] for k in ('west', 'east', 'north', 'south')}
        if a.only and a.only != city: continue
        raw = os.path.join(a.raw, slug + '.json')
        if not os.path.exists(raw):
            if not a.fetch: sys.exit('No extract for ' + city + ' in ' + a.raw + '; run with --fetch')
            req = urllib.request.Request(ENDPOINT, data=urllib.parse.urlencode({'data': query(f, detail)}).encode(), headers={'User-Agent': 'cadence-static-map-build/1.0'})
            body = urllib.request.urlopen(req, timeout=300).read(); open(raw, 'wb').write(body); time.sleep(5)
        data = json.load(open(raw))
        n = draw(city, f, data, detail, os.path.join(APP, 'gui', 'public', 'map-' + slug + '.png'))
        print('%-14s %5.1f m/px  %6d elements  %2d names  %7d bytes  osm %s' % (city, metres, len(data['elements']), n, os.path.getsize(os.path.join(APP, 'gui', 'public', 'map-' + slug + '.png')), data.get('osm3s', {}).get('timestamp_osm_base', '?')))
    lines = ['// Written by scripts/make-maps.py: the frame of each static city map (degrees), used to place the pins.', '// Map data (c) OpenStreetMap contributors, Open Database License.', 'export const MAPS = ' + json.dumps(maps, indent=2) + ';', '']
    open(os.path.join(APP, 'gui', 'src', 'maps.js'), 'w').write('\n'.join(lines))

main()
