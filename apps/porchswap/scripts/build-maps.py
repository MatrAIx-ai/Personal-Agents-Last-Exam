#!/usr/bin/env python3
"""Draw the map pictures of the web pages (gui/public/maps/) from OpenStreetMap data, with this script's own code.

    python3 scripts/build-maps.py --osm FILE [--osm FILE ...] --plan scripts/maps-plan.json     draw the pictures
    python3 scripts/build-maps.py --check                                                       the pictures agree with gui/public/maps/index.json

No map tiles are fetched or used. The pictures are drawn here from OpenStreetMap vector data (ODbL 1.0), read once
from the Overpass API and kept outside the package: each --osm FILE is a raw Overpass JSON response, with a
FILE-stem.meta.json beside it naming the endpoint, the query and the time it was read. The colours follow
OpenStreetMap's standard map style (cream land, green parks, blue water, white streets with a grey casing,
yellow and orange main roads, a pink motorway, grey dashed rail). Each picture is drawn at four times its size and
scaled down, once to its own size (<id>.png) and once to twice its size (<id>@2x.png, for high-density screens).
Every picture carries the credit "© OpenStreetMap contributors"; the index records the licence, the queries, the
SHA-256 of the raw data and of every picture.

The plan (scripts/maps-plan.json) names each picture: an approximate area (a soft circle around a neighbourhood's
OSM place node, the way a marketplace shows where a seller is without showing the house) or the meetup spots
(numbered pins). Drawing needs Pillow and numpy; --check needs only the standard library: it hashes the pictures
and reads their sizes, it draws nothing.
"""
import argparse
import hashlib
import io
import json
import math
import os
import struct
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(APP, 'gui', 'public', 'maps')
PLAN = os.path.join(APP, 'scripts', 'maps-plan.json')
SCHEMA = 'porchswap.maps.v1'
CREDIT = '© OpenStreetMap contributors'
SOURCE = 'https://www.openstreetmap.org/copyright'
LICENCE = ('Map data © OpenStreetMap contributors, available under the Open Database License (ODbL 1.0). '
           'These pictures are Produced Works drawn by scripts/build-maps.py from that data.')
FONTS = '/usr/share/fonts/truetype/dejavu/'
SS = 4                      # drawn at SS times the 1x size, then scaled down
ACCENT = (180, 68, 28)      # #b4441c, the App's rust


# ---------------------------------------------------------------------------------------------------------- check
def png_size(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        return None
    return list(struct.unpack('>II', data[16:24]))


def check():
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
    if 'Open Database License' not in index.get('licence', ''):
        problems.append('the licence does not name the Open Database License')
    data = index.get('osm_data') or []
    if not data:
        problems.append('the index names no OSM data')
    for d in data:
        if len(d.get('sha256', '')) != 64 or not d.get('query') or not d.get('retrieved_at'):
            problems.append('OSM data ' + str(d.get('file')) + ' lacks its SHA-256, query or retrieval time')
    files = {f for f in os.listdir(OUT) if f.endswith('.png')}
    for m in index.get('maps', []):
        for key, size_key, sha_key in (('file', 'size', 'sha256'), ('file_2x', 'size_2x', 'sha256_2x')):
            if key not in m:
                problems.append(m.get('id', '?') + ' has no ' + key)
                continue
            name = m[key].split('/')[-1]
            if name not in files:
                problems.append(m[key] + ' is missing')
                continue
            blob = open(os.path.join(OUT, name), 'rb').read()
            if hashlib.sha256(blob).hexdigest() != m.get(sha_key):
                problems.append(m[key] + ' differs from its SHA-256 in the index')
            if png_size(blob) != m.get(size_key):
                problems.append(m[key] + ' is not ' + 'x'.join(map(str, m.get(size_key) or [])) + ' pixels')
            files.discard(name)
    for f in sorted(files):
        problems.append('maps/' + f + ' is not in the index')
    if os.path.exists(PLAN):
        planned = [m['id'] for m in json.load(open(PLAN, encoding='utf-8'))['maps']]
        drawn = [m.get('id') for m in index.get('maps', [])]
        if planned != drawn:
            problems.append('the index lists ' + ', '.join(drawn) + ' but the plan names ' + ', '.join(planned))
    return index, problems


# ----------------------------------------------------------------------------------------------------- projection
def merc(lat, lon):
    """Web Mercator, as a fraction of the world (0..1 across, 0..1 down)."""
    s = math.sin(math.radians(lat))
    return (lon + 180.0) / 360.0, 0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)


def unmerc(x, y):
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y)))), x * 360.0 - 180.0


def metres_per_pixel(lat, zoom):
    return 156543.03392804097 * math.cos(math.radians(lat)) / 2 ** zoom


class View:
    """A w x h picture (1x pixels) centred on lat, lon at a fractional zoom, drawn SS times larger."""

    def __init__(self, lat, lon, zoom, w, h):
        self.lat, self.lon, self.zoom, self.w, self.h = lat, lon, zoom, w, h
        self.world = 256 * 2 ** zoom
        self.mx, self.my = merc(lat, lon)
        self.k = self.world * SS
        self.ox = self.mx * self.k - w * SS / 2
        self.oy = self.my * self.k - h * SS / 2
        pad = 0.15
        self.box = (self.mx - w * (0.5 + pad) / self.world, self.my - h * (0.5 + pad) / self.world,
                    self.mx + w * (0.5 + pad) / self.world, self.my + h * (0.5 + pad) / self.world)

    def px(self, lat, lon):
        x, y = merc(lat, lon)
        return x * self.k - self.ox, y * self.k - self.oy

    def pts(self, xy):
        """Mercator points (numpy n x 2) to a flat list of canvas pixels."""
        a = xy * self.k
        a[:, 0] -= self.ox
        a[:, 1] -= self.oy
        return a

    def sees(self, bb):
        return not (bb[2] < self.box[0] or bb[0] > self.box[2] or bb[3] < self.box[1] or bb[1] > self.box[3])

    def corners(self):
        (n, w), (s, e) = unmerc(*self.box[:2]), unmerc(*self.box[2:])
        return s, w, n, e

    def mpp(self):
        return metres_per_pixel(self.lat, self.zoom)


# ---------------------------------------------------------------------------------------------------------- style
LAND = (242, 239, 233)
WATER = (170, 211, 223)
BUILDING = (217, 208, 201)
BUILDING_EDGE = (196, 183, 172)
AREAS = {   # kind: fill, outline
    'park': ((200, 250, 204), None),
    'golf': ((222, 246, 192), None),
    'grass': ((205, 235, 176), None),
    'recreation': ((223, 252, 226), None),
    'playground': ((223, 252, 226), (165, 222, 178)),
    'pitch': ((170, 224, 203), (136, 186, 166)),
    'cemetery': ((170, 203, 175), None),
    'wood': ((173, 209, 158), None),
    'scrub': ((200, 215, 171), None),
    'retail': ((255, 214, 209), (226, 176, 170)),
    'commercial': ((242, 218, 217), (221, 196, 194)),
    'industrial': ((235, 219, 232), (214, 196, 211)),
    'construction': ((199, 199, 180), None),
    'school': ((255, 255, 229), (222, 214, 166)),
    'parking': ((238, 238, 238), (214, 214, 214)),
    'water': (WATER, None),
}
ZS = (13, 14, 15, 16, 17)
MOTORWAY, TRUNK, PRIMARY = ((232, 146, 162), (214, 62, 108)), ((249, 178, 156), (200, 90, 60)), ((252, 214, 164), (172, 120, 20))
SECONDARY, TERTIARY, MINOR = ((247, 250, 191), (128, 138, 30)), ((255, 255, 255), (150, 150, 150)), ((255, 255, 255), (196, 196, 196))
MAJOR_W = {'motorway': (5.0, 6.5, 8.0, 10.0, 13.0), 'trunk': (4.6, 6.0, 7.6, 9.6, 12.6), 'primary': (4.4, 5.6, 7.2, 9.2, 12.2),
           'secondary': (4.0, 5.0, 6.6, 8.6, 11.6), 'tertiary': (3.4, 4.2, 5.8, 7.8, 10.6)}
LINK_W = (2.4, 3.0, 4.0, 5.4, 7.2)
MINOR_W = (1.5, 2.3, 3.8, 5.6, 8.6)
SERVICE_W = (0.7, 1.1, 1.8, 2.8, 4.2)
ROADS = {   # highway: rank (drawing order), (fill, casing), widths at ZS (fill, 1x px), casing each side at ZS
    'motorway': (10, MOTORWAY, MAJOR_W['motorway'], (0.5, 0.6, 0.7, 0.85, 1.0)),
    'trunk': (9, TRUNK, MAJOR_W['trunk'], (0.5, 0.6, 0.7, 0.85, 1.0)),
    'primary': (8, PRIMARY, MAJOR_W['primary'], (0.5, 0.6, 0.7, 0.85, 1.0)),
    'secondary': (7, SECONDARY, MAJOR_W['secondary'], (0.5, 0.6, 0.7, 0.85, 1.0)),
    'tertiary': (6, TERTIARY, MAJOR_W['tertiary'], (0.45, 0.55, 0.65, 0.8, 0.95)),
    'motorway_link': (9.5, MOTORWAY, LINK_W, (0.45, 0.55, 0.65, 0.8, 0.95)),
    'trunk_link': (8.5, TRUNK, LINK_W, (0.45, 0.55, 0.65, 0.8, 0.95)),
    'primary_link': (7.5, PRIMARY, LINK_W, (0.45, 0.55, 0.65, 0.8, 0.95)),
    'secondary_link': (6.5, SECONDARY, LINK_W, (0.45, 0.55, 0.65, 0.8, 0.95)),
    'tertiary_link': (5.5, TERTIARY, LINK_W, (0.45, 0.55, 0.65, 0.8, 0.95)),
    'residential': (4, MINOR, MINOR_W, (0.4, 0.5, 0.6, 0.7, 0.85)),
    'unclassified': (4, MINOR, MINOR_W, (0.4, 0.5, 0.6, 0.7, 0.85)),
    'road': (4, MINOR, MINOR_W, (0.4, 0.5, 0.6, 0.7, 0.85)),
    'living_street': (4, ((238, 238, 238), (196, 196, 196)), MINOR_W, (0.4, 0.5, 0.6, 0.7, 0.85)),
    'pedestrian': (3, ((221, 221, 232), (168, 168, 180)), MINOR_W, (0.4, 0.5, 0.6, 0.7, 0.85)),
    'busway': (3, ((255, 255, 255), (196, 196, 196)), SERVICE_W, (0.35, 0.4, 0.5, 0.6, 0.7)),
    'service': (2, MINOR, SERVICE_W, (0.35, 0.4, 0.5, 0.6, 0.7)),
}
PATHS = {   # highway: colour, width, dash on/off (1x px)
    'footway': ((250, 128, 114), 1.0, (2.2, 1.6)), 'path': ((250, 128, 114), 1.0, (2.2, 1.6)),
    'steps': ((250, 128, 114), 2.2, (1.2, 0.9)), 'cycleway': ((60, 80, 245), 1.0, (2.2, 1.6)),
    'bridleway': ((0, 128, 0), 1.0, (2.2, 1.6)), 'track': ((153, 102, 0), 1.2, (3.0, 1.6)),
}
RAIL_GREY = (136, 136, 136)
LABEL_GREY = (78, 78, 78)
PLACE_GREY = (102, 102, 102)
WATER_TEXT = (77, 128, 179)
PARK_TEXT = (52, 118, 56)
STATION, STATION_TEXT = (122, 129, 177), (80, 90, 172)
SCHOOL_TEXT = (122, 108, 62)
NAME_CLASSES = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')
MINOR_NAMES = ('residential', 'unclassified', 'living_street', 'pedestrian')


def at(table, z):
    if z <= ZS[0]:
        return table[0]
    for i in range(len(ZS) - 1):
        if z <= ZS[i + 1]:
            t = (z - ZS[i]) / (ZS[i + 1] - ZS[i])
            return table[i] + t * (table[i + 1] - table[i])
    return table[-1]


def area_kind(t):
    if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('landuse') in ('reservoir', 'basin'):
        return 'water'
    le, lu, na, am = t.get('leisure'), t.get('landuse'), t.get('natural'), t.get('amenity')
    if le in ('park', 'nature_reserve', 'garden', 'common', 'dog_park'):
        return 'park'
    if le == 'golf_course':
        return 'golf'
    if le == 'playground':
        return 'playground'
    if le in ('pitch', 'track'):
        return 'pitch'
    if le == 'sports_centre':
        return 'recreation'
    if lu in ('grass', 'meadow', 'village_green'):
        return 'grass'
    if lu == 'recreation_ground':
        return 'recreation'
    if lu == 'cemetery' or am == 'grave_yard':
        return 'cemetery'
    if lu == 'forest' or na == 'wood':
        return 'wood'
    if na in ('scrub', 'wetland'):
        return 'scrub'
    if lu in ('retail', 'commercial', 'industrial', 'construction'):
        return lu
    if lu == 'railway':
        return 'industrial'
    if am in ('school', 'college', 'university', 'hospital'):
        return 'school'
    if am == 'parking':
        return 'parking'
    return None


def layer_of(t):
    try:
        return int(t['layer'])
    except (KeyError, ValueError):
        if t.get('bridge') not in (None, 'no'):
            return 1
        if t.get('tunnel') not in (None, 'no'):
            return -1
        return 0


ABBR = {'Avenue': 'Ave', 'Street': 'St', 'Place': 'Pl', 'Drive': 'Dr', 'Boulevard': 'Blvd', 'Road': 'Rd', 'Court': 'Ct',
        'Lane': 'Ln', 'Parkway': 'Pkwy', 'Terrace': 'Ter'}
DIRS = {'Northeast': 'NE', 'Northwest': 'NW', 'Southeast': 'SE', 'Southwest': 'SW', 'North': 'N', 'South': 'S',
        'East': 'E', 'West': 'W'}


def short_name(name):
    """Street names the way web maps print them: Northeast Northgate Way -> NE Northgate Way."""
    w = name.split()
    if len(w) > 2 and w[0] in DIRS:
        w[0] = DIRS[w[0]]
    if len(w) > 2 and w[-1] in DIRS:
        w[-1] = DIRS[w[-1]]
    for i in (len(w) - 1, len(w) - 2):
        if 0 < i < len(w) and w[i] in ABBR:
            w[i] = ABBR[w[i]]
    return ' '.join(w)


# ----------------------------------------------------------------------------------------------------------- data
def load(paths):
    """The raw Overpass responses: features in Mercator, plus the place nodes and the provenance of each file."""
    import numpy as np
    nodes, ways, rels, sources, centres = {}, {}, {}, [], []
    for p in paths:
        raw = open(p, 'rb').read()
        meta_path = p[:-5] + '.meta.json' if p.endswith('.json') else p + '.meta.json'
        meta = json.load(open(meta_path, encoding='utf-8'))
        data = json.loads(raw)
        content = meta.get('content', 'base')
        sources.append({'file': os.path.basename(p), 'content': content, 'endpoint': meta['endpoint'],
                        'user_agent': meta['user_agent'], 'query': meta['query'], 'retrieved_at': meta['retrieved_at'],
                        'timestamp_osm_base': data.get('osm3s', {}).get('timestamp_osm_base'), 'bytes': len(raw),
                        'sha256': hashlib.sha256(raw).hexdigest()})
        for e in data['elements']:
            if e['type'] == 'node':
                nodes[e['id']] = e
            elif e['type'] == 'way' and e.get('center'):
                centres.append(e)
            elif e['type'] == 'way' and e.get('geometry'):
                e = dict(e)
                if content == 'buildings':
                    e.setdefault('tags', {})['building'] = e.get('tags', {}).get('building', 'yes')
                ways[e['id']] = e
            elif e['type'] == 'relation':
                rels[e['id']] = e

    def arr(geom):
        out = []
        for g in geom:
            if g:
                out.append(merc(g['lat'], g['lon']))
        return np.array(out, dtype='float64')

    def bbox(a):
        return (a[:, 0].min(), a[:, 1].min(), a[:, 0].max(), a[:, 1].max())

    feats = {'areas': [], 'buildings': [], 'lines': [], 'water_lines': [], 'rail': [], 'names': []}
    for w in ways.values():
        t = w.get('tags', {})
        g = w['geometry']
        if len(g) < 2:
            continue
        a = arr(g)
        closed = len(g) > 3 and g[0] == g[-1]
        bb = bbox(a)
        if 'building' in t and closed and t.get('building') != 'no':
            feats['buildings'].append({'rings': [a], 'holes': [], 'bb': bb})
            continue
        hw = t.get('highway')
        if hw and t.get('area') != 'yes':
            feats['lines'].append({'kind': 'road' if hw in ROADS else 'path', 'hw': hw, 'tags': t, 'xy': a, 'bb': bb,
                                   'ends': (tuple(a[0]), tuple(a[-1])), 'layer': layer_of(t)})
            continue
        if t.get('railway') in ('light_rail', 'subway', 'rail', 'tram'):
            feats['rail'].append({'tags': t, 'xy': a, 'bb': bb, 'layer': layer_of(t), 'ends': (tuple(a[0]), tuple(a[-1])),
                                  'tunnel': t.get('tunnel') not in (None, 'no') or t.get('railway') == 'subway'})
            continue
        if t.get('waterway') in ('river', 'stream', 'canal', 'ditch') and not closed:
            if t.get('tunnel') in (None, 'no'):
                feats['water_lines'].append({'tags': t, 'xy': a, 'bb': bb})
            continue
        kind = area_kind(t)
        if kind and closed:
            feats['areas'].append({'kind': kind, 'rings': [a], 'holes': [], 'bb': bb, 'name': t.get('name'),
                                   'size': (bb[2] - bb[0]) * (bb[3] - bb[1])})
    for r in rels.values():
        t = r.get('tags', {})
        if t.get('type') not in ('multipolygon', None):
            continue
        outer = [m['geometry'] for m in r['members'] if m['type'] == 'way' and m.get('geometry') and m.get('role') in ('outer', '')]
        inner = [m['geometry'] for m in r['members'] if m['type'] == 'way' and m.get('geometry') and m.get('role') == 'inner']
        rings, holes = [arr(x) for x in join_rings(outer)], [arr(x) for x in join_rings(inner)]
        rings = [x for x in rings if len(x) > 2]
        if not rings:
            continue
        bb = (min(x[:, 0].min() for x in rings), min(x[:, 1].min() for x in rings),
              max(x[:, 0].max() for x in rings), max(x[:, 1].max() for x in rings))
        if 'building' in t:
            feats['buildings'].append({'rings': rings, 'holes': holes, 'bb': bb})
            continue
        kind = area_kind(t)
        if kind:
            feats['areas'].append({'kind': kind, 'rings': rings, 'holes': holes, 'bb': bb, 'name': t.get('name'),
                                   'size': (bb[2] - bb[0]) * (bb[3] - bb[1])})
    feats['areas'].sort(key=lambda f: -f['size'])
    feats['places'] = [n for n in nodes.values() if n.get('tags', {}).get('place') in ('suburb', 'neighbourhood', 'quarter')]
    # rail stations: one per name, the station node where there is one
    stations = {}
    for e in list(nodes.values()) + centres:
        t = e.get('tags', {})
        rail = t.get('railway') == 'station' or (t.get('public_transport') == 'station' and
                                                 any(t.get(k) == 'yes' for k in ('train', 'light_rail', 'subway')))
        if not rail or not t.get('name') or t.get('bus') == 'yes' and t.get('railway') != 'station':
            continue
        lat, lon = (e['lat'], e['lon']) if e['type'] == 'node' else (e['center']['lat'], e['center']['lon'])
        if t['name'] not in stations or e['type'] == 'node':
            stations[t['name']] = {'name': t['name'], 'lat': lat, 'lon': lon, 'osm': e['type'] + '/' + str(e['id'])}
    feats['stations'] = sorted(stations.values(), key=lambda x: x['name'])
    return feats, nodes, ways, sources


def join_rings(parts):
    segs = [[(p['lat'], p['lon']) for p in g if p] for g in parts]
    segs = [s for s in segs if len(s) > 1]
    rings = []
    while segs:
        cur = segs.pop()
        while cur[0] != cur[-1]:
            for i, s in enumerate(segs):
                if s[0] == cur[-1]:
                    cur = cur + s[1:]
                elif s[-1] == cur[-1]:
                    cur = cur + s[::-1][1:]
                elif s[-1] == cur[0]:
                    cur = s + cur[1:]
                elif s[0] == cur[0]:
                    cur = s[::-1] + cur[1:]
                else:
                    continue
                segs.pop(i)
                break
            else:
                break
        rings.append([{'lat': a, 'lon': b} for a, b in cur])
    return rings


# -------------------------------------------------------------------------------------------------------- drawing
def font(name, px):
    from PIL import ImageFont
    return ImageFont.truetype(FONTS + name, max(1, int(round(px))))


def flat(a):
    return a.ravel().tolist()


def polyline(d, pts, width, colour, caps=True):
    if width <= 0 or len(pts) < 2:
        return
    d.line(flat(pts), fill=colour, width=max(1, int(round(width))), joint='curve')
    if caps and width >= 3:
        r = width / 2
        for x, y in (pts[0], pts[-1]):
            d.ellipse((x - r, y - r, x + r, y + r), fill=colour)


def dashes(pts, on, off, phase=0.0):
    """Split a polyline (numpy n x 2) into dash pieces: on, off, on, ... along its length."""
    cum = along(pts)
    out, start = [], -phase
    while start < cum[-1]:
        a, b = max(start, 0.0), min(start + on, cum[-1])
        if b > a:
            out.append(stretch(pts, cum, a, b))
        start += on + off
    return out


def stretch(p, cum, a, b):
    """The part of polyline p between lengths a and b."""
    import numpy as np
    inner = p[(cum > a) & (cum < b)]
    return np.vstack([point_at(p, cum, a)[None], inner, point_at(p, cum, b)[None]])


def fill_area(img, d, view, rings, holes, fill, outline, width):
    from PIL import Image, ImageDraw
    if not holes:
        for r in rings:
            p = view.pts(r)
            if len(p) > 2:
                d.polygon(flat(p), fill=fill, outline=outline, width=max(1, int(round(width))) if outline else 1)
        return
    mask = Image.new('L', img.size, 0)
    md = ImageDraw.Draw(mask)
    for r in rings:
        md.polygon(flat(view.pts(r)), fill=255)
    for r in holes:
        md.polygon(flat(view.pts(r)), fill=0)
    img.paste(fill, (0, 0), mask)
    if outline:
        for r in rings + holes:
            d.line(flat(view.pts(r)), fill=outline, width=max(1, int(round(width))))


def draw_base(img, view, feats):
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    z = view.zoom
    S = SS
    edge = 0.5 * S if z >= 13.5 else 0
    # land use and parks, the largest first, then water
    for f in feats['areas']:
        if f['kind'] == 'water' or not view.sees(f['bb']):
            continue
        fill, outline = AREAS[f['kind']]
        fill_area(img, d, view, f['rings'], f['holes'], fill, outline if edge else None, edge)
    for f in feats['water_lines']:
        if view.sees(f['bb']):
            ww = f['tags']['waterway']
            w = at((0.8, 1.1, 1.5, 2.1, 2.8) if ww in ('stream', 'ditch') else (2.5, 3.5, 5, 7, 10), z) * S
            polyline(d, view.pts(f['xy']), w, WATER)
    for f in feats['areas']:
        if f['kind'] == 'water' and view.sees(f['bb']):
            fill_area(img, d, view, f['rings'], f['holes'], WATER, None, 0)
    # buildings
    bedge = BUILDING_EDGE if z >= 15 else None
    for f in feats['buildings']:
        if view.sees(f['bb']):
            fill_area(img, d, view, f['rings'], f['holes'], BUILDING, bedge, 0.45 * S)
    # roads, paths and rail, layer by layer: casings, then fills (minor first), then paths and rail
    lines = [f for f in feats['lines'] if view.sees(f['bb']) and keep_line(f, z)]
    rails = [f for f in feats['rail'] if view.sees(f['bb'])]
    layers = sorted({f['layer'] for f in lines} | {f['layer'] for f in rails} | {0})
    for L in layers:
        ls = [f for f in lines if f['layer'] == L]
        rs = [f for f in rails if f['layer'] == L]
        roads = sorted([f for f in ls if f['kind'] == 'road'], key=lambda f: ROADS[f['hw']][0])
        paths = [f for f in ls if f['kind'] == 'path']
        tunnel = L < 0
        for f in roads + paths:
            f['_p'] = view.pts(f['xy'])
        # bridge outlines
        if L > 0:
            for f in roads:
                rank, (fill, casing), widths, cas = ROADS[f['hw']]
                w = (at(widths, z) + 2 * at(cas, z) + 1.4) * S
                dark = 0.62 if rank >= 5 else 0.78
                polyline(d, f['_p'], w, tuple(int(c * dark) for c in casing), caps=False)
            for f in paths:
                colour, width, dash = PATHS[f['hw']]
                polyline(d, f['_p'], (width + 2.4) * S, (120, 120, 120), caps=False)
                polyline(d, f['_p'], (width + 1.4) * S, (255, 255, 255), caps=False)
        for f in roads:
            rank, (fill, casing), widths, cas = ROADS[f['hw']]
            w = (at(widths, z) + 2 * at(cas, z)) * S
            polyline(d, f['_p'], w, mix(casing, LAND, 0.55) if tunnel else casing)
        for f in roads:
            rank, (fill, casing), widths, cas = ROADS[f['hw']]
            polyline(d, f['_p'], at(widths, z) * S, mix(fill, LAND, 0.45) if tunnel else fill)
        for f in paths:
            colour, width, dash = PATHS[f['hw']]
            if tunnel:
                colour = mix(colour, LAND, 0.5)
            for piece in dashes(f['_p'], dash[0] * S, dash[1] * S):
                polyline(d, piece, width * S, colour, caps=False)
        draw_rail(d, view, rs, z, L)


def keep_line(f, z):
    hw, t = f['hw'], f['tags']
    if f['kind'] == 'path':
        if z < 15.3:
            return False
        if hw == 'footway' and t.get('footway') in ('sidewalk', 'crossing'):
            return False
        return hw in PATHS
    if hw == 'service':
        s = t.get('service')
        if s == 'parking_aisle' and z < 15.5:
            return False
        if s in ('driveway', 'drive-through') and z < 16.5:
            return False
    if t.get('access') == 'private' and hw == 'service' and z < 15.5:
        return False
    return True


def draw_rail(d, view, rails, z, layer):
    """Rail of one layer: tunnels dashed and pale; elsewhere grey with white dashes, on a bridge outline when raised."""
    S = SS
    w = at((1.4, 1.8, 2.3, 2.9, 3.6), z) * S
    under = [view.pts(r) for r in chains([f for f in rails if f['tunnel']])]
    over = [view.pts(r) for r in chains([f for f in rails if not f['tunnel']])]
    for p in under:
        for piece in dashes(p, 3.2 * S, 2.4 * S):
            polyline(d, piece, w * 0.75, (165, 165, 165), caps=False)
    if layer > 0:
        for p in over:
            polyline(d, p, w + 3.0 * S, (140, 140, 140), caps=False)
        for p in over:
            polyline(d, p, w + 1.8 * S, (255, 255, 255), caps=False)
    for p in over:
        polyline(d, p, w, RAIL_GREY)
    for p in over:
        for piece in dashes(p, 4.0 * S, 4.0 * S, phase=1.0 * S):
            polyline(d, piece, max(1.0, w * 0.38), (255, 255, 255), caps=False)


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


# --------------------------------------------------------------------------------------------------------- labels
class Box:
    """An oriented rectangle in canvas pixels, for keeping labels apart."""

    def __init__(self, cx, cy, hw, hh, ang=0.0):
        c, s = math.cos(ang), math.sin(ang)
        self.axes = ((c, s), (-s, c))
        self.pts = [(cx + dx * c - dy * s, cy + dx * s + dy * c) for dx, dy in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
        xs, ys = [q[0] for q in self.pts], [q[1] for q in self.pts]
        self.bb = (min(xs), min(ys), max(xs), max(ys))

    def hits(self, o):
        if self.bb[2] <= o.bb[0] or o.bb[2] <= self.bb[0] or self.bb[3] <= o.bb[1] or o.bb[3] <= self.bb[1]:
            return False
        for ax in self.axes + o.axes:
            a = [x * ax[0] + y * ax[1] for x, y in self.pts]
            b = [x * ax[0] + y * ax[1] for x, y in o.pts]
            if max(a) <= min(b) or max(b) <= min(a):
                return False
        return True

    def inside(self, w, h, m):
        return all(m <= x <= w - m and m <= y <= h - m for x, y in self.pts)


class Labels:
    def __init__(self, img):
        self.img = img
        self.boxes = []
        self.drawn = []
        self.ring = None        # the approximate area's circle (cx, cy, r): names keep off its outline when they can

    def on_ring(self, pts, margin):
        """True when a label through pts (its two ends and middle) would cross the circle's outline."""
        if not self.ring:
            return False
        cx, cy, r = self.ring
        d = [math.hypot(x - cx, y - cy) for x, y in pts]
        return min(d) < r + margin and max(d) > r - margin

    def fits(self, boxes):
        return all(self.free(b) for b in boxes) and not any(a.hits(b) for i, a in enumerate(boxes) for b in boxes[i + 1:])

    def free(self, box):
        if not box.inside(self.img.width, self.img.height, 3 * SS):
            return False
        return not any(box.hits(b) for b in self.boxes)

    def text(self, cx, cy, ang, text, fnt, colour, halo=(255, 255, 255), halo_px=1.5, halo_alpha=0.9, tracking=0.0,
             pad=2.0, check=True, kind='label'):
        """Draw text centred on cx, cy, turned by ang (radians, screen), with a halo; False if it would collide."""
        from PIL import Image, ImageDraw
        hs = int(round(halo_px * SS))
        chars = list(text)
        widths = [fnt.getlength(c) for c in chars] if tracking else None
        tw = (sum(widths) + tracking * SS * (len(chars) - 1)) if tracking else fnt.getlength(text)
        asc, desc = fnt.getmetrics()
        th = asc + desc
        w, h = int(math.ceil(tw)) + 2 * hs + 4, int(math.ceil(th)) + 2 * hs + 4
        box = Box(cx, cy, tw / 2 + (pad + 3) * SS, th * 0.36 + pad * SS, ang)
        if check and not self.free(box):
            return False
        fill_m, halo_m = Image.new('L', (w, h), 0), Image.new('L', (w, h), 0)
        for m, stroke in ((fill_m, 0), (halo_m, hs)):
            md = ImageDraw.Draw(m)
            if tracking:
                x = hs + 2
                for c, cw in zip(chars, widths):
                    md.text((x, h / 2), c, font=fnt, fill=255, anchor='lm', stroke_width=stroke, stroke_fill=255)
                    x += cw + tracking * SS
            else:
                md.text((w / 2, h / 2), text, font=fnt, fill=255, anchor='mm', stroke_width=stroke, stroke_fill=255)
        if abs(ang) > 1e-4:
            deg = -math.degrees(ang)
            fill_m = fill_m.rotate(deg, resample=Image.Resampling.BICUBIC, expand=True)
            halo_m = halo_m.rotate(deg, resample=Image.Resampling.BICUBIC, expand=True)
        x0, y0 = int(round(cx - fill_m.width / 2)), int(round(cy - fill_m.height / 2))
        if halo_alpha < 1:
            halo_m = halo_m.point(lambda v: int(v * halo_alpha))
        self.img.paste(halo, (x0, y0, x0 + halo_m.width, y0 + halo_m.height), halo_m)
        self.img.paste(colour, (x0, y0, x0 + fill_m.width, y0 + fill_m.height), fill_m)
        self.boxes.append(box)
        self.drawn.append({'text': text, 'kind': kind})
        return True

    def reserve(self, x0, y0, x1, y1):
        self.boxes.append(Box((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2))


def chains(items):
    """Join the ways of one street into longer runs, end to end, so a name can sit across OSM's way splits."""
    import numpy as np
    ends = {}
    for i, f in enumerate(items):
        for e in f['ends']:
            ends.setdefault(e, []).append(i)
    used, out = set(), []
    for i, f in enumerate(items):
        if i in used:
            continue
        used.add(i)
        xy = f['xy']
        for forward in (True, False):
            while True:
                end = tuple(xy[-1]) if forward else tuple(xy[0])
                nxt = [j for j in ends.get(end, []) if j not in used]
                if not nxt:
                    break
                j = nxt[0]
                used.add(j)
                o = items[j]['xy']
                if forward:
                    o = o if tuple(o[0]) == end else o[::-1]
                    xy = np.vstack([xy, o[1:]])
                else:
                    o = o if tuple(o[-1]) == end else o[::-1]
                    xy = np.vstack([o[:-1], xy])
        out.append(xy)
    return out


def along(p):
    import numpy as np
    seg = np.hypot(*(p[1:] - p[:-1]).T)
    return np.concatenate([[0.0], np.cumsum(seg)])


def point_at(p, cum, s):
    import numpy as np
    i = int(np.searchsorted(cum, s, side='right')) - 1
    i = max(0, min(i, len(p) - 2))
    seg = cum[i + 1] - cum[i]
    t = 0 if seg == 0 else (s - cum[i]) / seg
    return p[i] + (p[i + 1] - p[i]) * t


def upright(ang):
    deg = math.degrees(ang)
    if deg >= 85:
        deg -= 180
    elif deg < -95:
        deg += 180
    return math.radians(deg)


def place_on_line(lab, view, runs, text, fnt, avoid=None, min_gap=None):
    """Put text along the straightest visible stretch of one of runs (canvas pixels), nearest its visible middle."""
    import numpy as np
    W, H = lab.img.width, lab.img.height
    tw = fnt.getlength(text) + 6 * SS
    tol = fnt.size * 0.12
    cands = []
    for p in runs:
        if len(p) < 2:
            continue
        cum = along(p)
        if cum[-1] < tw:
            continue
        vis = [cum[i] for i in range(len(p)) if 0 <= p[i][0] <= W and 0 <= p[i][1] <= H]
        if not vis:
            continue
        mid = (min(vis) + max(vis)) / 2
        span = max(vis) - min(vis)
        for s in np.arange(max(tw / 2, min(vis) - tw), min(cum[-1] - tw / 2, max(vis) + tw), 6 * SS):
            a, b = point_at(p, cum, s - tw / 2), point_at(p, cum, s + tw / 2)
            chord = b - a
            L = float(np.hypot(*chord))
            if L < tw * 0.97:
                continue
            inner = p[(cum > s - tw / 2) & (cum < s + tw / 2)]
            if len(inner):
                nrm = np.array([-chord[1], chord[0]]) / L
                if np.abs((inner - a) @ nrm).max() > tol:
                    continue
            c = (a + b) / 2
            if not (0 <= c[0] <= W and 0 <= c[1] <= H):
                continue
            if avoid is not None and min(math.hypot(c[0] - q[0], c[1] - q[1]) for q in avoid) < min_gap:
                continue
            score = abs(s - mid) - 0.25 * span + (1e7 if lab.on_ring((a, b, c), fnt.size * 0.5 + 4 * SS) else 0)
            cands.append((score, float(c[0]), float(c[1]), upright(math.atan2(chord[1], chord[0]))))
    cands.sort()
    for _, x, y, ang in cands:
        if lab.text(x, y, ang, text, fnt, LABEL_GREY, halo_px=1.6, halo_alpha=0.92, kind='street'):
            return (x, y)
    return None


def shield(lab, view, runs, text, colours, fnt, avoid=None, min_gap=None):
    from PIL import ImageDraw
    import numpy as np
    W, H = lab.img.width, lab.img.height
    tw = fnt.getlength(text)
    asc, desc = fnt.getmetrics()
    bw, bh = tw + 7 * SS, asc * 0.78 + 7 * SS
    cands = []
    for p in runs:
        cum = along(p)
        for s in np.arange(0, cum[-1], 8 * SS):
            c = point_at(p, cum, s)
            if 0 <= c[0] <= W and 0 <= c[1] <= H:
                ends = ((c[0] - bw / 2, c[1]), (c[0] + bw / 2, c[1]), (c[0], c[1]))
                score = abs(c[1] - H / 2) + 0.3 * abs(c[0] - W / 2) + (1e7 if lab.on_ring(ends, bh / 2 + 3 * SS) else 0)
                cands.append((score, float(c[0]), float(c[1])))
    cands.sort()
    for _, x, y in cands:
        if avoid is not None and min(math.hypot(x - q[0], y - q[1]) for q in avoid) < min_gap:
            continue
        box = Box(x, y, bw / 2 + 2 * SS, bh / 2 + 2 * SS)
        if not lab.free(box):
            continue
        d = ImageDraw.Draw(lab.img)
        fill, edge = colours
        d.rounded_rectangle((x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2), radius=2.5 * SS, fill=fill, outline=edge,
                            width=int(1.0 * SS))
        d.text((x, y + 0.3 * SS), text, font=fnt, fill=(34, 34, 34), anchor='mm')
        lab.boxes.append(box)
        lab.drawn.append({'text': text, 'kind': 'shield'})
        return (x, y)
    return None


def draw_labels(lab, view, feats, centre_place=None):
    import numpy as np
    S = SS
    z = view.zoom
    W, H = lab.img.width, lab.img.height
    place_font = font('DejaVuSans.ttf', 10.5 * S)
    big_place = font('DejaVuSans.ttf', 11.5 * S)
    # neighbourhoods: the circle's own first
    places = sorted(feats['places'], key=lambda n: (n['id'] != (centre_place or {}).get('id'),
                                                    {'suburb': 0, 'quarter': 1, 'neighbourhood': 2}[n['tags']['place']]))
    for n in places:
        x, y = view.px(n['lat'], n['lon'])
        if not (0 <= x <= W and 0 <= y <= H):
            continue
        own = centre_place is not None and n['id'] == centre_place['id']
        lab.text(x, y, 0.0, n['tags']['name'].upper(), big_place if own else place_font, PLACE_GREY if not own else (82, 82, 82),
                 halo_px=1.8, halo_alpha=0.85, tracking=1.3, pad=6.0, kind='neighbourhood')
    # named lakes, inside the water when it is big enough to hold the name
    wfont = font('DejaVuSans-Oblique.ttf', 10.5 * S)
    for f in feats['areas']:
        if f['kind'] != 'water' or not f.get('name') or not view.sees(f['bb']):
            continue
        ring = view.pts(f['rings'][0])
        x0, y0, x1, y1 = ring[:, 0].min(), ring[:, 1].min(), ring[:, 0].max(), ring[:, 1].max()
        tw = wfont.getlength(f['name'])
        if x1 - x0 < tw * 0.85 or y1 - y0 < wfont.size * 1.6:
            continue
        cx, cy = centroid(ring)
        lab.text(cx, cy, 0.0, f['name'], wfont, WATER_TEXT, halo_px=1.4, halo_alpha=0.55, kind='water')
    # light rail stations: OSM's station square and the name beneath it
    tfont = font('DejaVuSans-Bold.ttf', 9.5 * S)
    from PIL import ImageDraw
    for st in feats.get('stations', []):
        x, y = view.px(st['lat'], st['lon'])
        half = (3.2 if z < 15 else 4.2) * S
        icon = Box(x, y, half + 1 * S, half + 1 * S)
        asc, desc = tfont.getmetrics()
        name = st['name']
        tw, th = tfont.getlength(name), (asc + desc) * 0.42
        spots = [(x, y + half + 3 * S + th), (x, y - half - 3 * S - th), (x + half + 4 * S + tw / 2, y),
                 (x - half - 4 * S - tw / 2, y)]
        for tx, ty in spots:
            text_box = Box(tx, ty, tw / 2 + 3 * S, (asc + desc) * 0.36 + 2 * S)
            if lab.fits([icon, text_box]):
                break
        else:
            continue
        ImageDraw.Draw(lab.img).rectangle((x - half - 0.8 * S, y - half - 0.8 * S, x + half + 0.8 * S, y + half + 0.8 * S),
                                          fill=(255, 255, 255))
        ImageDraw.Draw(lab.img).rectangle((x - half, y - half, x + half, y + half), fill=STATION)
        lab.boxes.append(icon)
        lab.boxes.append(text_box)
        lab.text(tx, ty, 0.0, name, tfont, STATION_TEXT, halo_px=1.6, halo_alpha=0.9, check=False, kind='station')
    # the interstate's shield, then street names by class
    by_name, refs = {}, {}
    for f in feats['lines']:
        if f['kind'] != 'road' or not view.sees(f['bb']):
            continue
        hw, t = f['hw'], f['tags']
        if hw in ('motorway', 'trunk') and t.get('ref') and 'Express' not in t.get('ref', ''):
            refs.setdefault((hw, t['ref'].split(';')[0]), []).append(f)
        nm = t.get('name')
        minor_ok = z >= 15.5 and hw in MINOR_NAMES
        if nm and (hw in NAME_CLASSES or minor_ok):
            key = short_name(nm)
            e = by_name.setdefault(key, {'rank': 0, 'items': []})
            e['rank'] = max(e['rank'], ROADS[hw][0])
            e['items'].append(f)
    sfont = font('DejaVuSans-Bold.ttf', 9.5 * S)
    shields = []
    for (hw, ref), items in sorted(refs.items(), key=lambda kv: kv[0][0] != 'motorway'):
        if hw != 'motorway':
            continue
        runs = [view.pts(r) for r in chains(items)]
        first = shield(lab, view, runs, ref, MOTORWAY, sfont)
        if first:
            shields.append(first)
            shield(lab, view, runs, ref, MOTORWAY, sfont, avoid=[first], min_gap=170 * S)
    major = font('DejaVuSans.ttf', 10.5 * S)
    minor = font('DejaVuSans.ttf', 10 * S)
    order = sorted(by_name.items(), key=lambda kv: (-kv[1]['rank'], -sum(len(f['xy']) for f in kv[1]['items'])))
    placed = {}
    for name, e in order:
        fnt = major if e['rank'] >= 6 else minor
        runs = [view.pts(r) for r in chains(e['items'])]
        pos = place_on_line(lab, view, runs, name, fnt)
        if pos:
            placed[name] = (pos, runs, fnt)
    for (hw, ref), items in refs.items():
        if hw == 'trunk':
            runs = [view.pts(r) for r in chains(items)]
            shield(lab, view, runs, ref, TRUNK, sfont)
    # parks, golf courses, cemeteries and schools big enough to hold their name (the part in the picture)
    gfont = font('DejaVuSans.ttf', 9.5 * S)
    for f in sorted(feats['areas'], key=lambda f: -f['size']):
        if f['kind'] not in ('park', 'golf', 'cemetery', 'wood', 'school') or not f.get('name') or not view.sees(f['bb']):
            continue
        ring = clip(view.pts(f['rings'][0]), 6 * S, 6 * S, W - 6 * S, H - 6 * S)
        if len(ring) < 4:
            continue
        x0, y0, x1, y1 = ring[:, 0].min(), ring[:, 1].min(), ring[:, 0].max(), ring[:, 1].max()
        if (x1 - x0) * (y1 - y0) < (1100 if f['kind'] != 'school' else 3000) * S * S:
            continue
        cx, cy = centroid(ring)
        if not inside_ring(ring, cx, cy):
            continue
        area_label(lab, cx, cy, f['name'], gfont, PARK_TEXT if f['kind'] != 'school' else SCHOOL_TEXT, x1 - x0, y1 - y0)
    for name, (pos, runs, fnt) in placed.items():
        if by_name[name]['rank'] >= 7:
            place_on_line(lab, view, runs, name, fnt, avoid=[pos], min_gap=330 * S)


def area_label(lab, cx, cy, name, fnt, colour, width, height):
    """A name inside an area: one line when the area is wide enough, else two."""
    words = name.split()
    options = [[name]]
    if len(words) > 1:
        best = min(range(1, len(words)), key=lambda i: abs(fnt.getlength(' '.join(words[:i])) - fnt.getlength(' '.join(words[i:]))))
        options.append([' '.join(words[:best]), ' '.join(words[best:])])
    asc, desc = fnt.getmetrics()
    step = (asc + desc) * 0.95
    for lines in options:
        tw = max(fnt.getlength(t) for t in lines)
        if tw > width * 1.25 or step * len(lines) > height * 0.95:
            continue
        ys = [cy + (i - (len(lines) - 1) / 2) * step for i in range(len(lines))]
        boxes = [Box(cx, y, fnt.getlength(t) / 2 + 4 * SS, (asc + desc) * 0.36 + 2 * SS) for t, y in zip(lines, ys)]
        if not lab.fits(boxes):
            continue
        for t, y in zip(lines, ys):
            lab.text(cx, y, 0.0, t, fnt, colour, halo_px=1.4, halo_alpha=0.7, check=False, kind='area')
        del lab.drawn[len(lab.drawn) - len(lines):]
        lab.drawn.append({'text': name, 'kind': 'area'})
        return True
    return False


def clip(ring, x0, y0, x1, y1):
    """A closed polygon (numpy n x 2) cut to a rectangle (Sutherland-Hodgman); closed again on return."""
    import numpy as np
    pts = [tuple(q) for q in ring[:-1]] if len(ring) and tuple(ring[0]) == tuple(ring[-1]) else [tuple(q) for q in ring]
    for axis, lim, keep_low in ((0, x0, False), (0, x1, True), (1, y0, False), (1, y1, True)):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            ina = a[axis] <= lim if keep_low else a[axis] >= lim
            inb = b[axis] <= lim if keep_low else b[axis] >= lim
            if ina != inb:
                t = (lim - a[axis]) / (b[axis] - a[axis])
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            if inb:
                out.append(b)
        pts = out
        if not pts:
            return np.zeros((0, 2))
    return np.array(pts + [pts[0]])


def inside_ring(ring, x, y):
    """Point in polygon (even-odd), for keeping an area's name inside the area."""
    n, ok = len(ring), False
    for i in range(n - 1):
        (x1, y1), (x2, y2) = ring[i], ring[i + 1]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            ok = not ok
    return ok


def centroid(ring):
    x, y = ring[:, 0], ring[:, 1]
    a = x[:-1] * y[1:] - x[1:] * y[:-1]
    A = a.sum() / 2
    if abs(A) < 1e-9:
        return float(x.mean()), float(y.mean())
    return float(((x[:-1] + x[1:]) * a).sum() / (6 * A)), float(((y[:-1] + y[1:]) * a).sum() / (6 * A))


# ------------------------------------------------------------------------------------------------------- overlays
def draw_circle(img, view, lat, lon, radius_m):
    from PIL import Image, ImageDraw
    x, y = view.px(lat, lon)
    r = radius_m / view.mpp() * SS
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((x - r, y - r, x + r, y + r), fill=ACCENT + (int(0.18 * 255),))
    line = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(line).ellipse((x - r, y - r, x + r, y + r), outline=ACCENT + (int(0.75 * 255),), width=3 * SS)
    out = Image.alpha_composite(img.convert('RGBA'), layer)
    return Image.alpha_composite(out, line).convert('RGB'), r / SS


def pin_spots(places, view):
    """Pin centres in canvas pixels; pins closer than a pin's width are pushed apart and keep a leader line."""
    pts = [list(view.px(p['lat'], p['lon'])) for p in places]
    true = [tuple(p) for p in pts]
    need = 30 * SS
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


def draw_pins(img, true, pins, numbers):
    from PIL import Image, ImageDraw, ImageFilter
    S = SS
    R, ring = 12.5 * S, 2.5 * S
    shadow = Image.new('L', img.size, 0)
    sd = ImageDraw.Draw(shadow)
    for x, y in pins:
        sd.ellipse((x - R, y - R + 1.5 * S, x + R, y + R + 1.5 * S), fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(2.2 * S))
    img.paste((0, 0, 0), (0, 0), shadow)
    d = ImageDraw.Draw(img)
    for (tx, ty), (x, y) in zip(true, pins):
        if math.hypot(tx - x, ty - y) > 1 * S:
            d.line((tx, ty, x, y), fill=ACCENT, width=int(1.6 * S))
            d.ellipse((tx - 3.2 * S, ty - 3.2 * S, tx + 3.2 * S, ty + 3.2 * S), fill=(255, 255, 255))
            d.ellipse((tx - 2.2 * S, ty - 2.2 * S, tx + 2.2 * S, ty + 2.2 * S), fill=ACCENT)
    f = font('DejaVuSans-Bold.ttf', 13 * S)
    for (x, y), n in zip(pins, numbers):
        d.ellipse((x - R, y - R, x + R, y + R), fill=(255, 255, 255))
        d.ellipse((x - R + ring, y - R + ring, x + R - ring, y + R - ring), fill=ACCENT)
        d.text((x, y + 0.4 * S), str(n), font=f, fill=(255, 255, 255), anchor='mm')


def credit_box(w, h, scale):
    """The credit's box at the bottom right, in pixels of a picture drawn at scale (1, 2 or SS)."""
    from PIL import ImageDraw, Image
    f = font('DejaVuSans.ttf', 10.5 * scale)
    tw = ImageDraw.Draw(Image.new('L', (1, 1))).textlength(CREDIT, font=f)
    bw, bh = tw + 10 * scale, 16 * scale
    return f, (w - bw, h - bh, w, h)


def draw_credit(img, scale):
    from PIL import ImageDraw
    f, (x0, y0, x1, y1) = credit_box(img.width, img.height, scale)
    d = ImageDraw.Draw(img, 'RGBA')
    d.rectangle((x0, y0, x1, y1), fill=(255, 255, 255, 205))
    d.text((x0 + 5 * scale, (y0 + y1) / 2 + 0.5 * scale), CREDIT, font=f, fill=(51, 51, 51, 255), anchor='lm')


# ----------------------------------------------------------------------------------------------------------- plan
def fit(places, w, h, margin):
    xs = [merc(p['lat'], p['lon'])[0] for p in places]
    ys = [merc(p['lat'], p['lon'])[1] for p in places]
    mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    world = min((w - 2 * margin[0]) / max(max(xs) - min(xs), 1e-12), (h - 2 * margin[1]) / max(max(ys) - min(ys), 1e-12))
    zoom = math.log2(world / 256)
    lat, lon = unmerc(mx, my)
    return lat, lon, zoom


def render(m, feats, nodes, bbox):
    from PIL import Image
    w, h = m['width'], m['height']
    if m['kind'] == 'area':
        ref = m['place']['osm']
        node = nodes.get(int(ref.split('/')[1]))
        if not node:
            raise SystemExit(m['id'] + ': ' + ref + ' is not in the OSM data')
        lat, lon = node['lat'], node['lon']
        r_px = m['circle_height_share'] * h / 2
        zoom = math.log2(156543.03392804097 * math.cos(math.radians(lat)) * r_px / m['radius_m'])
    else:
        lat, lon, zoom = fit(m['places'], w, h, m['margin_px'])
    view = View(lat, lon, zoom, w, h)
    s, wl, n, e = view.corners()
    if s < bbox[0] or wl < bbox[1] or n > bbox[2] or e > bbox[3]:
        raise SystemExit(m['id'] + ': the picture reaches past the OSM data box; widen osm_bbox and fetch again')
    img = Image.new('RGB', (w * SS, h * SS), LAND)
    draw_base(img, view, feats)
    lab = Labels(img)
    _, cb = credit_box(img.width, img.height, SS)
    lab.reserve(cb[0] - 4 * SS, cb[1] - 4 * SS, cb[2], cb[3])
    entry = {'id': m['id'], 'kind': 'approximate-area' if m['kind'] == 'area' else 'meetup-spots',
             'centre': {'lat': round(lat, 6), 'lon': round(lon, 6)}, 'zoom': round(zoom, 3),
             'metres_per_pixel': round(view.mpp(), 3)}
    if m['kind'] == 'area':
        cx, cy = view.px(lat, lon)
        lab.ring = (cx, cy, m['radius_m'] / view.mpp() * SS)
        draw_labels(lab, view, feats, centre_place=node)
        img, r = draw_circle(img, view, lat, lon, m['radius_m'])
        entry['places'] = [{'name': m['place']['name'], 'osm': ref, 'osm_name': node['tags'].get('name'),
                            'lat': lat, 'lon': lon, 'radius_m': m['radius_m'], 'radius_px': round(r, 1)}]
    else:
        true, pins = pin_spots(m['places'], view)
        for x, y in pins:
            lab.reserve(x - 15 * SS, y - 15 * SS, x + 15 * SS, y + 16 * SS)
        draw_labels(lab, view, feats)
        draw_pins(img, true, pins, [p['n'] for p in m['places']])
        entry['places'] = [{'n': p['n'], 'spot_id': p['spot_id'], 'name': p['name'], 'osm': p['osm'], 'lat': p['lat'],
                            'lon': p['lon'], 'pin_px': [round(x / SS, 1), round(y / SS, 1)],
                            'moved_px': round(math.hypot(x - tx, y - ty) / SS, 1)}
                           for p, (tx, ty), (x, y) in zip(m['places'], true, pins)]
    entry['labels'] = sorted({d['text'] for d in lab.drawn})
    one = img.resize((w, h), Image.Resampling.LANCZOS)
    two = img.resize((w * 2, h * 2), Image.Resampling.LANCZOS)
    draw_credit(one, 1)
    draw_credit(two, 2)
    return entry, one, two


def png(img):
    buf = io.BytesIO()
    img.save(buf, 'PNG', optimize=True)
    return buf.getvalue()


def draw(plan, osm_paths):
    feats, nodes, ways, sources = load(osm_paths)
    os.makedirs(OUT, exist_ok=True)
    entries = []
    for m in plan['maps']:
        entry, one, two = render(m, feats, nodes, plan['osm_bbox'])
        for img, key, size_key, sha_key, name in ((one, 'file', 'size', 'sha256', m['id'] + '.png'),
                                                  (two, 'file_2x', 'size_2x', 'sha256_2x', m['id'] + '@2x.png')):
            data = png(img)
            with open(os.path.join(OUT, name), 'wb') as fh:
                fh.write(data)
            entry[key], entry[size_key], entry[sha_key] = 'maps/' + name, [img.width, img.height], hashlib.sha256(data).hexdigest()
        order = ['id', 'kind', 'file', 'size', 'sha256', 'file_2x', 'size_2x', 'sha256_2x', 'centre', 'zoom',
                 'metres_per_pixel', 'places', 'labels']
        entries.append({k: entry[k] for k in order})
        print(f"{m['id']}: zoom {entry['zoom']}, {entry['metres_per_pixel']} m per pixel, {len(entry['labels'])} labels")
    index = {'schema': SCHEMA,
             'note': 'Map pictures of the web pages, drawn from OpenStreetMap data by scripts/build-maps.py (no map tiles '
                     'are used). Page files, not App data: no tool reads them.',
             'credit': CREDIT, 'source': SOURCE, 'licence': LICENCE, 'drawn_by': 'scripts/build-maps.py',
             'plan': 'scripts/maps-plan.json',
             'style': 'Colours of the OpenStreetMap standard map style; fonts DejaVu Sans; Web Mercator projection; '
                      'drawn at 4x and scaled down (Lanczos) to 1x and 2x.',
             'overpass_endpoint': sources[0]['endpoint'], 'osm_bbox': plan['osm_bbox'], 'osm_data': sources,
             'maps': entries}
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    return index


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--osm', action='append', help='a raw Overpass JSON response (with FILE-stem.meta.json beside it)')
    ap.add_argument('--plan', default=None)
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    if a.check:
        index, problems = check()
        for p in problems:
            print('problem: ' + p)
        n = len(index['maps']) if index else 0
        print(f'{len(problems)} problems' if problems else f'gui/public/maps agrees with its index: {n} map pictures, each at 1x and 2x')
        sys.exit(1 if problems else 0)
    if not (a.plan and a.osm):
        ap.error('--osm FILE and --plan FILE, or --check')
    index = draw(json.load(open(a.plan, encoding='utf-8')), a.osm)
    print(f"{len(index['maps'])} map pictures (and their @2x copies) in gui/public/maps from {len(index['osm_data'])} OSM files")


if __name__ == '__main__':
    main()
