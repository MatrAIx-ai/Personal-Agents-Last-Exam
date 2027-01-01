#!/usr/bin/env python3
"""Builds the search map's base data, gui/web/map/<city>.json and <city>-streets.json, from the US
Census Bureau's TIGER/Line 2025 county files (public domain). Standard library only.
    python3 scripts/build-map.py <folder with tl_2025_<county>_roads.zip and _areawater.zip, tl_2025_<state>_arealm.zip> [city ...]
Run scripts/build-outline.py afterwards: it adds the city outlines to the files written here.
Coordinates are whole numbers of 1e-5 degrees, each line stored as its first point and then steps.
<city>.json holds highways, main roads, long streets, water, parks and highway numbers; <city>-streets.json
holds the other streets and is only fetched when the map is zoomed in."""
import collections, json, math, os, re, struct, sys, zipfile

CITIES = {  # counties, then the area the map covers: west, south, east, north
    "chicago": (["17031"], (-87.95, 41.62, -87.40, 42.08)),
    "austin": (["48453"], (-98.02, 30.08, -97.50, 30.56)),
    "philadelphia": (["42101", "42017", "42045", "42091", "34005", "34007", "34015"], (-75.30, 39.86, -74.94, 40.15)),
    "new-york": (["36005", "36047", "36061", "36081", "36085", "34017"], (-74.27, 40.48, -73.68, 40.93)),
    "los-angeles": (["06037"], (-118.68, 33.70, -118.13, 34.34)),
    "houston": (["48201", "48157", "48339"], (-95.79, 29.54, -95.10, 30.12)),
    "phoenix": (["04013"], (-112.33, 33.26, -111.91, 33.85)),
    "san-antonio": (["48029"], (-98.80, 29.22, -98.30, 29.70)),
    "san-diego": (["06073"], (-117.31, 32.52, -116.93, 33.10)),
    "dallas": (["48113", "48085", "48121"], (-97.00, 32.61, -96.55, 33.04)),
    "san-jose": (["06085"], (-122.05, 37.17, -121.72, 37.46)),
}
LONG_STREET_KM = {"chicago": 22, "austin": 9, "philadelphia": 7, "new-york": 8, "los-angeles": 16, "houston": 14,
                  "phoenix": 18, "san-antonio": 11, "san-diego": 11, "dallas": 10, "san-jose": 8}      # a local street this long in the county reads as a main street
SMALL_AREA = 40000      # square metres; ponds and parks below this are left out
# Parks come from the state landmark files. The Texas cities and San Jose have none: their files lack most large parks
# (Zilker in Austin, Memorial Park in Houston, White Rock Lake in Dallas).
PARK_STATES = {"chicago": ["17"], "austin": [], "philadelphia": ["42", "34"], "new-york": ["36", "34"], "los-angeles": ["06"], "phoenix": ["04"], "san-diego": ["06"]}

def records(path):
    z = zipfile.ZipFile(path); name = os.path.basename(path)[:-4]
    dbf = z.read(name + ".dbf"); n, head, size = struct.unpack("<IHH", dbf[4:12])
    fields, p = [], 32
    while dbf[p] != 13:
        fields.append((dbf[p:p + 11].split(b"\0")[0].decode(), dbf[p + 16])); p += 32
    shp, at = z.read(name + ".shp"), 100
    for i in range(n):
        row, o, d = dbf[head + i * size:head + (i + 1) * size], 1, {}
        for key, width in fields:
            d[key] = row[o:o + width].decode("utf-8", "replace").strip(); o += width
        length = struct.unpack(">i", shp[at + 4:at + 8])[0] * 2; body = shp[at + 8:at + 8 + length]; at += 8 + length
        parts, points = struct.unpack("<2i", body[36:44])
        starts = list(struct.unpack(f"<{parts}i", body[44:44 + 4 * parts])) + [points]
        xy = struct.unpack(f"<{2 * points}d", body[44 + 4 * parts:44 + 4 * parts + 16 * points])
        yield d, [[(xy[2 * k], xy[2 * k + 1]) for k in range(starts[j], starts[j + 1])] for j in range(parts)]

def simplify(pts, tol):
    if len(pts) < 3: return pts
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); (x1, y1), (x2, y2) = pts[a], pts[b]; dx, dy = x2 - x1, y2 - y1; norm = math.hypot(dx, dy)
        far, index = 0, None
        for k in range(a + 1, b):
            x, y = pts[k]
            dist = abs(dy * (x - x1) - dx * (y - y1)) / norm if norm else math.hypot(x - x1, y - y1)
            if dist > far: far, index = dist, k
        if index and far > tol:
            keep.add(index); stack += [(a, index), (index, b)]
    return [pts[k] for k in sorted(keep)]

def pack(pts):
    out, px, py = [], 0, 0
    for x, y in pts:
        ix, iy = round(x * 1e5), round(y * 1e5)
        if out and ix == px and iy == py: continue
        out += [ix - px, iy - py] if out else [ix, iy]
        px, py = ix, iy
    return out

def clip(ring, box):
    """A polygon ring cut to the map's area (Sutherland-Hodgman)."""
    for axis, limit, sign in ((0, box[0], 1), (0, box[2], -1), (1, box[1], 1), (1, box[3], -1)):
        out = []
        for i, b in enumerate(ring):
            a = ring[i - 1]; ina, inb = sign * (a[axis] - limit) >= 0, sign * (b[axis] - limit) >= 0
            if ina != inb:
                t = (limit - a[axis]) / (b[axis] - a[axis])
                p = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; p[axis] = limit; out.append(tuple(p))
            if inb: out.append(b)
        ring = out
        if not ring: break
    return ring

def km(pts):
    return sum(math.hypot((b[0] - a[0]) * 111.3 * math.cos(math.radians(a[1])), (b[1] - a[1]) * 111.3) for a, b in zip(pts, pts[1:]))

def build(city, folder, out):
    counties, box = CITIES[city]
    inside = lambda pts: any(box[0] <= x <= box[2] and box[1] <= y <= box[3] for x, y in pts)
    roads = [({**d, "key": (county, d["FULLNAME"])}, [p for p in lines if inside(p)]) for county in counties for d, lines in records(f"{folder}/tl_2025_{county}_roads.zip")]
    length = collections.Counter()
    for d, lines in roads:
        if d["MTFCC"] == "S1400" and d["FULLNAME"]: length[d["key"]] += sum(map(km, lines))
    base, streets, shields = {"highways": [], "main": [], "long": []}, [], []
    for d, lines in roads:
        kind, name = d["MTFCC"], d["FULLNAME"]
        if not lines: continue
        if kind in ("S1100", "S1200"):
            layer, tol = base["highways" if kind == "S1100" else "main"], 1.2e-4
        elif kind == "S1400" and length[d["key"]] >= LONG_STREET_KM[city]: layer, tol = base["long"], 1.2e-4
        elif kind == "S1400": layer, tol = streets, 6e-5
        else: continue      # alleys, ramps, driveways, paths
        layer += [pack(simplify(p, tol)) for p in lines]
        number = re.match(r"(I-|US Hwy|State Rte|State Hwy)\s*(\d+)", name)
        if number:
            for p in lines:
                for k in range(0, len(p), 12): shields.append(({"I-": "i", "US Hwy": "u"}.get(number[1], "s"), number[2], *p[k]))
    seen, spaced = collections.defaultdict(list), []
    for kind, number, x, y in shields:      # one shield every 2 km or so of the same road
        if box[0] < x < box[2] and box[1] < y < box[3] and all(math.hypot(x - a, y - b) > .02 for a, b in seen[number]):
            seen[number].append((x, y)); spaced.append([kind, number, round(x * 1e5), round(y * 1e5)])
    def areas(files, wanted):
        found = []
        for d, rings in (r for file in files for r in records(f"{folder}/tl_2025_{file}.zip")):
            if not wanted(d): continue
            shape = [pack(simplify(r, 1e-4)) for r in (clip(ring[:-1], box) for ring in rings) if len(r) > 2]
            shape = [r for r in shape if len(r) > 6]
            if shape: found.append(shape)
        return found
    water = areas([county + "_areawater" for county in counties], lambda d: int(d["AWATER"]) >= SMALL_AREA)
    parks = areas([state + "_arealm" for state in PARK_STATES.get(city, [])],      # K2180 to K2190: parks, not the boulevards listed with them
                  lambda d: "K2180" <= d["MTFCC"] <= "K2190" and int(d["ALAND"]) >= SMALL_AREA and not d["FULLNAME"].endswith("Bvd"))
    source = "US Census Bureau, TIGER/Line 2025 (public domain)"
    for name, data in ((city, {"source": source, "box": box, "water": water, "parks": parks, **base, "shields": spaced}), (city + "-streets", {"source": source, "streets": streets})):
        with open(f"{out}/{name}.json", "w") as f: json.dump(data, f, separators=(",", ":")); f.write("\n")
        print(name, os.path.getsize(f"{out}/{name}.json") // 1024, "KB", {k: len(v) for k, v in data.items() if isinstance(v, list)})

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "gui", "web", "map"); os.makedirs(out, exist_ok=True)
    for city in sys.argv[2:] or CITIES: build(city, sys.argv[1], out)
