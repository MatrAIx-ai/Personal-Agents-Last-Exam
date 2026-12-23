"""Extract what the Curbline map needs from a Geofabrik OpenStreetMap extract (ODbL 1.0).

Usage: python osm_extract.py <new-york-latest.osm.pbf> <out_dir>
       python osm_extract.py --map <new-york-latest.osm.pbf> <new-jersey-latest.osm.pbf> <out_dir>

Writes, for the bounding box: roads.json (class, oneway, tunnel, name, coordinates), areas.json (water, park,
airport, runway polygons), labels.json (neighbourhood and borough names) and pois.json (named places with
their tags and centre). Coordinates are [lon, lat] with 6 decimals.

The first form is the App's data box (places, routes). --map reads several state extracts over the whole extent
render_tiles.py draws, so the base map also shows New Jersey and Staten Island; it is used for the tiles only.
"""
import json, os, sys
import osmium
from shapely import wkb as shp_wkb

BBOX = (-74.06, 40.56, -73.70, 40.83)  # west, south, east, north
if sys.argv[1] == '--map':
    BBOX = (-74.20, 40.43, -73.63, 41.00)  # land_clip.EXTENT: the zoom 11 tiles around render_tiles.OUTER
    srcs, out = sys.argv[2:-1], sys.argv[-1]
else:
    srcs, out = [sys.argv[1]], sys.argv[2]
os.makedirs(out, exist_ok=True)
inside = lambda lon, lat: BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]
ROADS = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
         'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service'}
POI_KEYS = ('amenity', 'tourism', 'leisure', 'shop', 'aeroway', 'railway', 'public_transport', 'building', 'healthcare', 'office')
wkbf = osmium.geom.WKBFactory()
r6 = lambda x: round(x, 6)


class H(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads, self.areas, self.labels, self.pois = [], [], [], []

    def node(self, n):
        if not n.location.valid() or not inside(n.location.lon, n.location.lat): return
        t = n.tags
        if t.get('place') in ('suburb', 'neighbourhood', 'quarter', 'borough', 'city') and 'name' in t:
            self.labels.append({'name': t['name'], 'place': t['place'], 'at': [r6(n.location.lon), r6(n.location.lat)]})
        if 'name' in t and any(k in t for k in POI_KEYS):
            self.pois.append({'osm': 'n' + str(n.id), 'name': t['name'], 'tags': dict(t), 'at': [r6(n.location.lon), r6(n.location.lat)]})

    def way(self, w):
        t = w.tags
        hw = t.get('highway')
        if hw in ROADS or t.get('aeroway') == 'runway':
            try:
                pts = [(r6(nd.lon), r6(nd.lat)) for nd in w.nodes]
            except osmium.InvalidLocationError:
                return
            if not any(inside(*p) for p in pts): return
            if hw == 'service' and t.get('service') in ('parking_aisle', 'driveway', 'drive-through'): return
            self.roads.append({'id': w.id, 'class': hw or 'runway', 'oneway': t.get('oneway'), 'tunnel': t.get('tunnel'), 'name': t.get('name'),
                               'access': t.get('access'), 'nodes': [nd.ref for nd in w.nodes], 'pts': pts})

    def area(self, a):
        t = a.tags
        kind = None
        if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('landuse') in ('reservoir', 'basin'): kind = 'water'
        elif t.get('leisure') in ('park', 'garden', 'golf_course', 'nature_reserve', 'pitch', 'playground') or \
                t.get('landuse') in ('grass', 'cemetery', 'recreation_ground', 'forest', 'meadow') or t.get('natural') in ('wood', 'scrub', 'wetland'):
            kind = 'park'
        elif t.get('aeroway') == 'aerodrome': kind = 'airport'
        elif t.get('aeroway') in ('apron', 'terminal'): kind = 'apron' if t.get('aeroway') == 'apron' else 'terminal'
        elif t.get('landuse') == 'railway': kind = 'rail'
        named_poi = 'name' in t and any(k in t for k in POI_KEYS)
        if not kind and not named_poi: return
        try:
            g = shp_wkb.loads(wkbf.create_multipolygon(a), hex=True)
        except Exception:
            return
        b = g.bounds
        if b[2] < BBOX[0] or b[0] > BBOX[2] or b[3] < BBOX[1] or b[1] > BBOX[3]: return
        if kind:
            g2 = g.simplify(0.00002)
            polys = [g2] if g2.geom_type == 'Polygon' else list(getattr(g2, 'geoms', []))
            for p in polys:
                if p.is_empty: continue
                self.areas.append({'kind': kind, 'name': t.get('name'), 'area': g.area,
                                   'rings': [[[r6(x), r6(y)] for x, y in p.exterior.coords]] + [[[r6(x), r6(y)] for x, y in i.coords] for i in p.interiors]})
        if named_poi:
            c = g.representative_point()
            self.pois.append({'osm': ('w' if a.from_way() else 'r') + str(a.orig_id()), 'name': t['name'], 'tags': dict(t),
                              'at': [r6(c.x), r6(c.y)], 'area': g.area})


h = H()
for src in srcs: h.apply_file(src, locations=True, idx='flex_mem')
for name in ('roads', 'areas', 'labels', 'pois'):
    with open(os.path.join(out, name + '.json'), 'w') as f: json.dump(getattr(h, name), f)
    print(name, len(getattr(h, name)))
