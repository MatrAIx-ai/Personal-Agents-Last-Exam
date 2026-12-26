"""Street routes between every pair of Curbline places, on the OpenStreetMap road graph (ODbL 1.0).

Usage: python routes.py <osm extract dir> <data/nyc.json> <out routes.json>

Builds a directed graph from drivable OSM ways (one-way streets respected), joins each place to its nearest
street node, and keeps the quickest path (by road class speed) between every ordered pair of places, simplified
to about 5 m and stored as an encoded polyline (precision 5). The GUI draws these; it never routes itself.
"""
import json, math, sys
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from shapely.geometry import LineString

EX, NYC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
SPEED = {'motorway': 70, 'motorway_link': 45, 'trunk': 55, 'trunk_link': 40, 'primary': 40, 'primary_link': 30, 'secondary': 35,
         'secondary_link': 28, 'tertiary': 30, 'tertiary_link': 25, 'residential': 25, 'unclassified': 25, 'living_street': 12, 'service': 15}
roads = [r for r in json.load(open(EX + '/roads.json')) if r['class'] in SPEED and r.get('access') not in ('private', 'no')]
places = [p for p in json.load(open(NYC))['places'] if p['tlc_zone']]  # places outside the service area get no route

def km(a, b):
    la = math.radians((a[1] + b[1]) / 2)
    return math.hypot((a[0] - b[0]) * 111.32 * math.cos(la), (a[1] - b[1]) * 110.57)

ids, coords = {}, []
def node(ref, pt):
    if ref not in ids: ids[ref] = len(coords); coords.append(pt)
    return ids[ref]
rows, cols, w = [], [], []
snap_ok = set()
for r in roads:
    ns = [node(ref, tuple(pt)) for ref, pt in zip(r['nodes'], r['pts'])]
    one = r['oneway'] in ('yes', '1', 'true') or r['class'] in ('motorway', 'motorway_link')
    rev = r['oneway'] == '-1'
    v = SPEED[r['class']]
    for a, b in zip(ns, ns[1:]):
        t = km(coords[a], coords[b]) / v * 60
        if not rev: rows.append(a); cols.append(b); w.append(t)
        if not one or rev: rows.append(b); cols.append(a); w.append(t)
    if r['class'] not in ('motorway', 'motorway_link', 'trunk', 'trunk_link', 'service'):
        snap_ok.update(ns)
n = len(coords)
G = csr_matrix((w, (rows, cols)), shape=(n, n))
C = np.array(coords)
# snap only to the main strongly connected network, so every place can reach every other
_, comp = connected_components(G, directed=True, connection='strong')
main = np.bincount(comp).argmax()
ok = np.array(sorted(k for k in snap_ok if comp[k] == main))

def snap(p):
    lon, lat = p['location']['lon'], p['location']['lat']
    d = (C[ok, 0] - lon) ** 2 * math.cos(math.radians(lat)) ** 2 + (C[ok, 1] - lat) ** 2
    return int(ok[np.argmin(d)])

def encode(pts):
    out, prev = [], [0, 0]
    for lon, lat in pts:
        for i, v in enumerate((lat, lon)):
            iv = int(round(v * 1e5)); d = iv - prev[i]; prev[i] = iv
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20: out.append(chr((0x20 | (d & 0x1f)) + 63)); d >>= 5
            out.append(chr(d + 63))
    return ''.join(out)

src = [snap(p) for p in places]
dist, pred = dijkstra(G, directed=True, indices=src, return_predecessors=True)
routes, lengths = {}, {}
for i, a in enumerate(places):
    for j, b in enumerate(places):
        if i == j: continue
        t = src[j]
        if not np.isfinite(dist[i, t]): continue
        path = [t]
        while path[-1] != src[i]: path.append(pred[i, path[-1]])
        pts = [(a['location']['lon'], a['location']['lat'])] + [coords[k] for k in reversed(path)] + [(b['location']['lon'], b['location']['lat'])]
        line = LineString(pts).simplify(0.00005)
        routes[a['place_id'] + '|' + b['place_id']] = encode(list(line.coords))
        lengths[a['place_id'] + '|' + b['place_id']] = round(sum(km(pts[k], pts[k + 1]) for k in range(len(pts) - 1)), 2)
json.dump({'attribution': '© OpenStreetMap contributors', 'licence': 'ODbL 1.0', 'precision': 5, 'routes': routes, 'km': lengths},
          open(OUT, 'w'), separators=(',', ':'))
print('nodes', n, 'main network', int((comp == main).sum()), 'routes', len(routes), 'missing', len(places) * (len(places) - 1) - len(routes))
