#!/usr/bin/env python3
"""Adds the city's outline to gui/web/map/<city>.json: the outer edge of all its neighborhoods together,
from the same public boundary files that place each listing in a neighborhood (needs numpy).
    python3 scripts/build-outline.py <folder with a <city>.geojson each> [city ...]
The files' shared edges do not match point for point, so the areas are filled on a grid of about 35 m
cells, small gaps are closed, and the edge of the filled shape is traced. Austin, Houston and San Antonio
are left out: their planning areas do not cover the whole city, so their edge is not the city's."""
import json, math, os, sys
import numpy as np
from importlib.machinery import SourceFileLoader
HERE = os.path.dirname(os.path.abspath(__file__))
m = SourceFileLoader("build_map", os.path.join(HERE, "build-map.py")).load_module()
STEP = 35 / 111300

def fill(rings, lat0, lng0, h, w, sx):
    grid = np.zeros((h, w), bool)
    for polygon in rings:
        mask = np.zeros((h, w), bool)
        for ring in polygon:
            x = np.array([(p[0] - lng0) / sx for p in ring]); y = np.array([(p[1] - lat0) / STEP for p in ring])
            for r in range(max(0, int(y.min())), min(h, int(y.max()) + 2)):
                c = r + .5; a, b = y[:-1], y[1:]; hit = (a > c) != (b > c)
                xs = np.sort(x[:-1][hit] + (c - a[hit]) / (b[hit] - a[hit]) * (x[1:][hit] - x[:-1][hit]))
                for l, q in zip(xs[::2], xs[1::2]): mask[r, max(0, math.ceil(l - .5)):max(0, math.ceil(q - .5))] ^= True
        grid |= mask
    return grid

def grow(g, n):
    for _ in range(n):
        p = np.pad(g, 1); g = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return g

def loops(g):
    """Closed cell-edge loops around the filled area, outer ones and holes."""
    p, nxt = np.pad(g, 1), {}
    for r, c in zip(*np.nonzero(p)):
        for out, a, b in ((p[r - 1, c], (c, r), (c + 1, r)), (p[r, c + 1], (c + 1, r), (c + 1, r + 1)), (p[r + 1, c], (c + 1, r + 1), (c, r + 1)), (p[r, c - 1], (c, r + 1), (c, r))):
            if not out: nxt.setdefault(a, []).append(b)
    while nxt:
        start = at = next(iter(nxt)); loop = [start]
        while True:
            ends = nxt[at]; to = ends.pop()
            if not ends: del nxt[at]
            loop.append(to); at = to
            if at == start: break
        yield [(x - 1, y - 1) for x, y in loop]

CITIES = ("chicago", "philadelphia", "new-york", "los-angeles", "phoenix", "san-diego", "dallas", "san-jose")
for city in sys.argv[2:] or CITIES:
    rings = []
    for f in json.load(open(f"{sys.argv[1]}/{city}.geojson"))["features"]:
        g = f["geometry"]
        if g: rings += g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    pts = [p for poly in rings for r in poly for p in r]; pad = 12
    lng0, lat0 = min(p[0] for p in pts), min(p[1] for p in pts); sx = STEP / math.cos(math.radians(lat0))
    lng0 -= pad * sx; lat0 -= pad * STEP
    w, h = int((max(p[0] for p in pts) - lng0) / sx) + pad, int((max(p[1] for p in pts) - lat0) / STEP) + pad
    g = fill(rings, lat0, lng0, h, w, sx); area = g.sum()
    g = ~grow(~grow(g, 3), 3)
    outline = []
    for loop in loops(g):
        size = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:]))) / 2
        if size < 400: continue      # under half a square kilometre: a sliver between two areas
        half = len(loop) // 2; line = m.simplify(loop[:half + 1], 1.5) + m.simplify(loop[half:], 1.5)[1:]
        outline.append(m.pack([(lng0 + x * sx, lat0 + y * STEP) for x, y in line]))
    path = os.path.join(HERE, "..", "gui", "web", "map", city + ".json"); data = json.load(open(path)); data["outline"] = outline
    with open(path, "w") as f: json.dump(data, f, separators=(",", ":")); f.write("\n")
    print(city, "filled km2", round(area * .035 ** 2), "after closing", round(g.sum() * .035 ** 2), "loops", len(outline), "points", sum(len(l) // 2 for l in outline))
