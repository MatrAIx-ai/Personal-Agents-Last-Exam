#!/usr/bin/env python3
"""Reproduce the optional location-map land asset from public datasets.

Run with a directory containing two original downloads:
  natural-earth-10m-land.json from:
    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_land.geojson
  ds-shore.geojson from:
    https://data.sf.gov/resource/txuc-3kzm.geojson?$limit=50000
The source hashes must exactly match the pinned snapshot. No credentials or
private records are involved. The renderer uses precise DataSF within SF and
coarse Natural Earth for the distant background (not authoritative parcel data).
"""
import hashlib
import json
import sys
from pathlib import Path

NE_SHA = '1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416'
SF_SHA = '660b70e1d0606e8981c7d79b64c786b0b89aac57fc4d84f1aeffbd4d0b570058'
BBOX = (-123.0, 37.1, -121.7, 38.35)
CITY_CLEAR_BBOX = [-122.53, 37.70809, -122.345, 37.812]


def read_checked(path, sha):
    raw = path.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == sha, f'Source differs: {path}'
    return json.loads(raw)


def clip_ring(ring):
    """Sutherland-Hodgman rectangular polygon clipping."""
    if len(ring) < 3:
        return []
    points = ring[:-1] if ring[0] == ring[-1] else ring
    for axis, val, greater in [
        (0, BBOX[0], True), (0, BBOX[2], False),
        (1, BBOX[1], True), (1, BBOX[3], False),
    ]:
        if not points:
            break
        out = []
        inside = lambda p: p[axis] >= val if greater else p[axis] <= val
        prev = points[-1]
        prev_in = inside(prev)
        for point in points:
            inp = inside(point)
            if inp != prev_in:
                t = (val-prev[axis])/(point[axis]-prev[axis])
                out.append([prev[0]+t*(point[0]-prev[0]), prev[1]+t*(point[1]-prev[1])])
            if inp:
                out.append(point)
            prev, prev_in = point, inp
        points = out
    if len(points) < 3:
        return []
    return [[round(x, 6), round(y, 6)] for x, y in points+[points[0]]]


def rdp(points, tol):
    """Ramer-Douglas-Peucker, using WGS84 degrees and closed-ring halves."""
    if len(points) <= 2:
        return points
    a, b = points[0], points[-1]
    dx, dy = b[0]-a[0], b[1]-a[1]
    d = dx*dx + dy*dy

    def sq(p):
        if not d:
            return (p[0]-a[0])**2 + (p[1]-a[1])**2
        t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d))
        return (p[0]-a[0]-t*dx)**2 + (p[1]-a[1]-t*dy)**2

    index = max(range(1, len(points)-1), key=lambda i: sq(points[i]))
    if sq(points[index]) <= tol**2:
        return [a, b]
    return rdp(points[:index+1], tol)[:-1] + rdp(points[index:], tol)


def simplify(ring):
    n = len(ring)//2
    out = rdp(ring[:n+1], 4e-5)[:-1] + rdp(ring[n:], 4e-5)
    return [[round(x, 6), round(y, 6)] for x, y in out] if len(out) >= 4 else []


def produce(directory):
    ne = read_checked(directory/'natural-earth-10m-land.json', NE_SHA)
    sf = read_checked(directory/'ds-shore.geojson', SF_SHA)
    polygons = []
    for feature in ne['features']:
        geom = feature['geometry']
        for polygon in (geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]):
            outer = clip_ring(polygon[0])
            if outer:
                polygons.append([outer]+[r for ring in polygon[1:] if (r := clip_ring(ring))])
    city = []
    for rings in sf['features'][0]['geometry']['coordinates']:
        outer = simplify(rings[0])
        if outer:
            city.append([outer]+[r for hole in rings[1:] if (r := simplify(hole))])
    return {
        'source':'Natural Earth v5.1.1 1:10m land (source repository tag v5.1.2)',
        'license':'Public domain',
        'bbox':BBOX,
        'polygons':polygons,
        'city_polygons':city,
        'city_source':'https://data.sf.gov/d/txuc-3kzm - SF Shoreline and Islands, PDDL. Source geometry fetched and locally RDP simplified 0.00004 degrees; no invented coastline.',
        'city_source_sha256':SF_SHA,
        'city_clear_bbox':CITY_CLEAR_BBOX,
    }


if __name__ == '__main__':
    data = produce(Path(sys.argv[1]))
    out = Path(sys.argv[2] if len(sys.argv)>2 else 'sf-bay-land-plus-city.json')
    out.write_text(json.dumps(data, separators=(',', ':'))+'\n')
    print(hashlib.sha256(out.read_bytes()).hexdigest(), out)
