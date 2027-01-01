#!/usr/bin/env python3
"""Extract a city pilot from a Geofabrik or BBBike OSM PBF using pyosmium 4.2.0.

Run with the isolated osm-tools Python. Raw downloads stay outside the app.
Road ways retain complete node references and related turn restrictions.
"""
import argparse, hashlib, json, subprocess
from pathlib import Path
import osmium

APP = Path(__file__).resolve().parents[1]
REPO = APP.parents[1]
NAMES = {'new-york': 'NewYork', 'los-angeles': 'LosAngeles', 'san-francisco': 'SanFrancisco', 'seattle': 'Seattle',
         'washington-dc': 'WashingtonDC', 'miami': 'Miami', 'dallas': 'Dallas', 'atlanta': 'georgia', 'boston': 'massachusetts'}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('city', choices=NAMES)
args = parser.parse_args()
DATA = APP / 'data/cities' / args.city
RAW = REPO / '.artifacts/uber/cities' / args.city
source = RAW / 'source.osm.pbf'
area = json.loads((DATA / 'area.json').read_text())
url = 'https://download.bbbike.org/osm/bbbike/{0}/{0}.osm.pbf'.format(NAMES[args.city])
if args.city in ('atlanta', 'boston'):
    state = NAMES[args.city]
    url = f'https://download.geofabrik.de/north-america/us/{state}/{state}-261230.osm.pbf'
with osmium.io.Reader(str(source)) as reader:
    snapshot = reader.header().get('osmosis_replication_timestamp')
if not snapshot:
    raise ValueError('Source must declare its OSM replication timestamp')

def inside(lon, lat, box, margin=0):
    return box['west']-margin <= lon <= box['east']+margin and box['south']-margin <= lat <= box['north']+margin

def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()

elements = []
road_ids = set()
local_nodes = set()
network = RAW / 'network.osm'
with osmium.BackReferenceWriter(str(network), str(source), overwrite=True, remove_tags=False) as writer:
    for obj in osmium.FileProcessor(str(source)).with_locations():
        if obj.is_node() and not inside(obj.lon, obj.lat, area['selection_bbox'], .003):
            continue
        if obj.is_way() and not any(n.location.valid() and inside(n.lon, n.lat, area['network_bbox']) for n in obj.nodes):
            continue
        tags = dict(obj.tags)
        if obj.is_node():
            if inside(obj.lon, obj.lat, area['selection_bbox'], .003):
                local_nodes.add(obj.id)
                if tags:
                    elements.append({'type': 'node', 'id': obj.id, 'lon': obj.lon, 'lat': obj.lat, 'tags': tags})
        elif obj.is_way():
            coords = [{'lon': n.lon, 'lat': n.lat} for n in obj.nodes if n.location.valid()]
            if len(coords) != len(obj.nodes):
                continue
            if tags.get('highway') and any(inside(n['lon'], n['lat'], area['network_bbox']) for n in coords):
                writer.add_way(obj)
                road_ids.add(obj.id)
            if tags and any(inside(n['lon'], n['lat'], area['selection_bbox'], .003) for n in coords):
                elements.append({'type': 'way', 'id': obj.id, 'tags': tags,
                    'nodes': [n.ref for n in obj.nodes], 'geometry': coords,
                    'center': {'lon': (min(n['lon'] for n in coords)+max(n['lon'] for n in coords))/2,
                               'lat': (min(n['lat'] for n in coords)+max(n['lat'] for n in coords))/2}})
        elif obj.is_relation():
            if tags.get('type') == 'restriction' and any(m.type == 'w' and m.ref in road_ids for m in obj.members):
                writer.add_relation(obj)
            if tags.get('public_transport') == 'stop_area' and any(m.type == 'n' and m.ref in local_nodes for m in obj.members):
                elements.append({'type': 'relation', 'id': obj.id, 'tags': tags,
                    'members': [{'type': {'n': 'node', 'w': 'way', 'r': 'relation'}[m.type], 'ref': m.ref, 'role': m.role} for m in obj.members]})

payload = {'version': 0.6, 'generator': 'collect-city-pbf.py / pyosmium 4.2.0',
           'osm3s': {'timestamp_osm_base': snapshot}, 'elements': elements}
for name in ['osm-places.json', 'entrances.json', 'station-access.json']:
    (RAW / name).write_text(json.dumps(payload, ensure_ascii=False) + '\n')
alias = RAW / 'chicago.osm'
if not alias.exists():
    alias.symlink_to('network.osm')
# These are adapter audit inputs, explicitly recording that no Overpass query ran.
for name in ['places', 'entrances', 'station-access', 'driving-network']:
    (DATA / (name + '.overpassql')).write_text('// Not executed: derived offline from a local PBF. See collection.json and collect-city-pbf.py.\n')
report = {'city': args.city, 'endpoint': url, 'method': 'offline_pbf_extract', 'requested_snapshot': snapshot,
          'source_sha256': digest(source), 'source_bytes': source.stat().st_size,
          'extractor_sha256': digest(Path(__file__)), 'area_sha256': digest(DATA / 'area.json'),
          'limitations': ['Only node and way POIs are sampled; relation POIs are omitted.',
                         'Station membership is retained; only local mapped entrances are eligible.',
                         'OSM identity, opening status and curb legality require separate review.'],
          'files': {name: {'sha256': digest(RAW / name), 'bytes': (RAW / name).stat().st_size}
                    for name in ['osm-places.json', 'entrances.json', 'station-access.json', 'network.osm']}}
(DATA / 'collection.json').write_text(json.dumps(report, indent=2) + '\n')
subprocess.run(['node', str(APP / 'scripts/prepare-city.cjs'), args.city, str(RAW / 'osm-places.json'), url,
                str(DATA / 'locations.candidates.json')], check=True)
print('EXTRACTED ' + args.city + ' ' + snapshot, flush=True)
