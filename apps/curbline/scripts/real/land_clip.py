"""Clip the OpenStreetMap land polygons (coastline, ODbL 1.0, (c) OpenStreetMap contributors) to the map's extent.

Usage: python land_clip.py <land-polygons-split-4326 dir> <out land.json>

Source: https://osmdata.openstreetmap.de/data/land-polygons.html (land-polygons-split-4326.zip). The extent is every
tile render_tiles.py draws (the zoom 11 tiles around its OUTER box), so New Jersey, Staten Island and the harbour
islands are land on every tile, not only inside the riders' box. Writes a list of polygons, each a list of rings
of [lon, lat] (6 decimals), outer ring first.
"""
import json, os, sys
import shapefile
from shapely.geometry import box, shape

EXTENT = (-74.20, 40.43, -73.63, 41.00)  # west, south, east, north: covers the zoom 11 tiles of render_tiles.OUTER
src, out = sys.argv[1], sys.argv[2]
clip = box(*EXTENT)
r6 = lambda x: round(x, 6)
polys = []
with shapefile.Reader(os.path.join(src, 'land_polygons')) as sf:
    for sr in sf.iterShapes():
        b = sr.bbox
        if b[2] < EXTENT[0] or b[0] > EXTENT[2] or b[3] < EXTENT[1] or b[1] > EXTENT[3]: continue
        g = shape(sr.__geo_interface__).intersection(clip)
        if g.is_empty: continue
        for p in ([g] if g.geom_type == 'Polygon' else [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']):
            polys.append([[[r6(x), r6(y)] for x, y in p.exterior.coords]] + [[[r6(x), r6(y)] for x, y in i.coords] for i in p.interiors])
json.dump(polys, open(out, 'w'))
print('polygons', len(polys))
