#!/usr/bin/env python3
"""Publish the current access revision to offline map graphics and runtime seeds."""
import argparse, hashlib, json, pathlib, xml.etree.ElementTree as ET
app = pathlib.Path(__file__).resolve().parents[1]
repo = app.parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--pilot', action='store_true')
parser.add_argument('--data', type=pathlib.Path, default=app / 'data/chicago-pilot/revisions/2026-12-14')
args = parser.parse_args()
def read(p): return json.loads(p.read_text())
def write(p, data):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n')
access = read(args.data / 'locations.access.json')
seed = read(app / 'fixtures/minimal.json')
ids = {p['id'] for p in (access['locations'] if args.pilot else seed['locations'])}
routes = [json.loads(line) for line in (args.data / 'routes.provisional.jsonl').read_text().splitlines()]
selected = [r for r in routes if r['origin_id'] in ids and r['destination_id'] in ids]
assert all(r['status'] == 'routed' for r in selected)
if args.pilot:
    # Remove obsolete public per-origin geometry for quarantined places.
    for file in (app / 'gui/maps').glob('osm-*.json'):
        if file.stem not in ids: file.unlink()
for origin in sorted(ids):
    write(app / 'gui/maps' / (origin + '.json'), {r['destination_id']: r['geometry']['value'] for r in selected if r['origin_id'] == origin})
# Only public map graphics go under gui/. Business fixtures and source files stay outside the web root.
network = repo / '.artifacts/uber/chicago-pilot/chicago.osm'
nodes, roads = {}, []
allowed = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'}
for _, elem in ET.iterparse(network, events=('end',)):
    if elem.tag == 'node':
        lon, lat = float(elem.attrib['lon']), float(elem.attrib['lat'])
        if -87.73 <= lon <= -87.575 and 41.805 <= lat <= 41.96:
            nodes[elem.attrib['id']] = [round(lon, 6), round(lat, 6)]
        elem.clear()
    elif elem.tag == 'way':
        tags = {t.attrib['k']: t.attrib['v'] for t in elem.findall('tag')}
        if tags.get('highway') in allowed:
            segment = []
            for n in elem.findall('nd'):
                point = nodes.get(n.attrib['ref'])
                if point:
                    segment.append(point)
                else:
                    if len(segment) > 1: roads.append([tags['highway'], segment])
                    segment = []
            if len(segment) > 1: roads.append([tags['highway'], segment])
        elem.clear()
    elif elem.tag == 'relation': elem.clear()
write(app / 'gui/maps/roads.json', {'attribution': '© OpenStreetMap contributors', 'license': 'ODbL-1.0', 'snapshot': access['requested_osm_snapshot'], 'roads': roads})
if args.pilot:
    seed['locations'] = [{
        'id': p['id'], 'name': p['name'], 'longitude': p['road_point']['location'][0], 'latitude': p['road_point']['location'][1],
        'source_url': p['source_url'], 'source_bookable': False, 'simulation_enabled': True, 'endpoint_status': 'provisional'
    } for p in access['locations']]
    # Preserve the two smoke route IDs for comparable scenario traces.
    existing = {(r['origin_id'], r['destination_id']): r['id'] for r in seed['routes']}
    seed['routes'] = [{
        'id': existing.get((r['origin_id'], r['destination_id']), 'route-' + r['origin_id'] + '-' + r['destination_id']),
        'origin_id': r['origin_id'], 'destination_id': r['destination_id'], 'distance_m': r['distance_m'],
        'baseline_duration_s': r['baseline_duration_s'], 'endpoint_status': 'provisional'
    } for r in selected]
    write(app / 'fixtures/chicago-pilot.json', seed)
    # Keep the small smoke seed on the same endpoints and route metrics.
    smoke = read(app / 'fixtures/minimal.json')
    smoke_ids = {p['id'] for p in smoke['locations']}
    assert smoke_ids <= ids
    smoke['locations'] = [p for p in seed['locations'] if p['id'] in smoke_ids]
    smoke['routes'] = [r for r in seed['routes'] if r['origin_id'] in smoke_ids and r['destination_id'] in smoke_ids]
    write(app / 'fixtures/minimal.json', smoke)
    provenance = read(app / 'fixtures/provenance.json')
    provenance['access_revision'] = access['revision']
    provenance['source_directory'] = str(args.data.relative_to(app))
    provenance['files'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in [args.data / 'locations.access.json', args.data / 'routes.provisional.jsonl']}
    write(app / 'fixtures/provenance.json', provenance)
write(app / 'gui/maps/provenance.json', {
    'snapshot': access['requested_osm_snapshot'], 'attribution': '© OpenStreetMap contributors', 'license': 'ODbL-1.0',
    'route_count': len(selected), 'road_segments': len(roads), 'simulation_only': True,
    'access_revision': access.get('revision'),
    'source_hashes': {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in [network, args.data / 'locations.access.json', args.data / 'routes.provisional.jsonl']}
})
print(json.dumps({'locations': len(ids), 'routes': len(selected), 'road_segments': len(roads)}))
