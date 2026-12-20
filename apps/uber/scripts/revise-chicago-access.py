#!/usr/bin/env python3
"""Apply sourced access corrections without overwriting the frozen baseline.

Only routes touching a changed routing endpoint are recalculated. Requires the
same pinned local OSRM graph used for the baseline. All output is simulation-only.
"""
import argparse
import copy
import importlib.util
import json
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
BASE = APP / 'data/chicago-pilot'
spec = importlib.util.spec_from_file_location('routing', APP / 'scripts/chicago-routing.py')
routing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(routing)


def endpoint_key(place):
    point = place['road_point']
    return (tuple(point['location']), tuple(point['segment_osm_nodes']), point['road_osm_way_id'], point['hint'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--raw', type=Path, default=APP.parents[1] / '.artifacts/uber/chicago-pilot')
    parser.add_argument('--endpoint', default='http://127.0.0.1:5057')
    args = parser.parse_args()
    overlay_path = BASE / 'access-corrections.2026-12-14.json'
    overlay = json.loads(overlay_path.read_text())
    output = BASE / 'revisions' / overlay['revision']
    output.mkdir(parents=True, exist_ok=True)
    access = json.loads((BASE / 'locations.access.json').read_text())
    evidence = json.loads((BASE / 'access-evidence.json').read_text())
    manifest = json.loads((BASE / 'routes.manifest.json').read_text())
    assert routing.digest(BASE / 'locations.access.json') == overlay['base_access_sha256'] == manifest['access_sha256']
    assert routing.digest(BASE / 'routes.provisional.jsonl') == manifest['routes_sha256']
    assert routing.digest(BASE / 'access-evidence.json') == manifest['access_evidence_sha256']
    assert routing.digest(args.raw / 'chicago.osm') == manifest['input_hashes']['network']
    assert routing.IMAGE == manifest['osrm_image']
    # Bind recalculation to the frozen graph files as well as the OSM input.
    graph_hashes = {p.name: routing.digest(p) for p in sorted(args.raw.glob('chicago.osrm*')) if p.is_file()}
    if not graph_hashes:
        raise ValueError('Prepared OSRM graph missing')
    roads, _ = routing.load_roads(args.raw / 'chicago.osm')
    router = routing.Router(args.endpoint)
    original = {p['id']: copy.deepcopy(p) for p in access['locations']}
    assert set(overlay['changes']) <= set(original)
    active, excluded, changes, nearest = [], [], [], {}
    for place in access['locations']:
        patch = overlay['changes'].get(place['id'], {})
        place['access_revision'] = overlay['revision']
        place['curb_legality_status'] = 'unverified'
        place['entrance_coordinate_verified'] = False
        if patch:
            place['correction'] = patch
        if patch.get('exclude_reason'):
            place['exclusion_reason'] = patch['exclude_reason']
            place['simulation_enabled'] = False
            # Keep original records as historical evidence, never as active map endpoints.
            excluded.append(place)
            continue
        place['simulation_enabled'] = True
        if 'name' in patch:
            place['source_name'] = place['name']
            place['name'] = patch['name']
        if 'address' in patch:
            place['source_address_tags'] = copy.deepcopy(place['address_tags'])
            place['address_tags'].update(patch['address'])
        if 'anchor' in patch:
            place['previous_entrance'] = place['entrance']
            place['entrance'] = None
            place['anchor'] = patch['anchor']
            place['anchor_basis'] = patch['anchor_basis']
            place['flags'] = sorted(set(place['flags'] + ['entrance_coordinate_inferred']))
        if 'road_name' in patch or 'road_way_ids' in patch:
            response = router.get('nearest', [patch.get('target', place['anchor'])], number=100)
            nearest[place['id']] = response
            choices = []
            for waypoint in response.get('waypoints', []):
                for road in roads.get(tuple(sorted(waypoint.get('nodes', []))), []):
                    if 'road_name' in patch and road['tags'].get('name') != patch['road_name']:
                        continue
                    if 'road_way_ids' in patch and road['osm_way_id'] not in patch['road_way_ids']:
                        continue
                    gap = routing.distance(place['anchor'], waypoint['location'])
                    if gap <= 150:
                        choices.append((routing.distance(patch.get('target', place['anchor']), waypoint['location']), road['osm_way_id'], waypoint, road))
            if not choices:
                raise ValueError('No eligible endpoint for ' + place['id'])
            _, _, waypoint, road = min(choices, key=lambda c: c[:2])
            point = {'location': waypoint['location'], 'hint': waypoint['hint'],
                     'segment_osm_nodes': waypoint['nodes'], 'road_osm_way_id': road['osm_way_id'],
                     'road_tags': road['tags'], 'approach_straight_line_m': round(routing.distance(place['anchor'], waypoint['location']), 1),
                     'address_street_match': routing.street_key(road['tags'].get('name', '')) == routing.street_key(place['address_tags'].get('addr:street', '')),
                     'kind': 'simulated_road_center_endpoint'}
            place['road_point'] = point
            place['review_status'] = 'sourced_frontage_with_inferred_simulation_endpoint'
            evidence['road_ways'][str(road['osm_way_id'])] = road
        # Recompute flags affected by the correction rather than retaining stale warnings.
        for flag in ['no_linked_mapped_entrance', 'road_differs_from_or_lacks_address_street', 'approach_over_75m']:
            place['flags'] = [f for f in place['flags'] if f != flag]
        point = place['road_point']
        point['address_street_match'] = routing.street_key(point['road_tags'].get('name', '')) == routing.street_key(place['address_tags'].get('addr:street', ''))
        if place['entrance'] is None: place['flags'].append('no_linked_mapped_entrance')
        if not point['address_street_match']: place['flags'].append('road_differs_from_or_lacks_address_street')
        if point['approach_straight_line_m'] > 75: place['flags'].append('approach_over_75m')
        if endpoint_key(place) != endpoint_key(original[place['id']]):
            changes.append({'id': place['id'], 'name': place['name'], 'before': original[place['id']]['road_point'], 'after': point})
        active.append(place)
    access['locations'] = active
    access['revision'] = overlay['revision']
    access['corrections_sha256'] = routing.digest(overlay_path)
    access['limitations'].append('Frontage proxies and road-center endpoints are inferred simulation geometry, not verified doors, curb bays or walking paths.')
    routing.write_json(output / 'locations.access.json', access)
    routing.write_json(output / 'access-evidence.json', evidence)
    routing.write_json(output / 'locations.excluded.json', {'revision': overlay['revision'], 'locations': excluded})
    routing.write_json(output / 'nearest-evidence.json', nearest)
    old_lines = (BASE / 'routes.provisional.jsonl').read_text().splitlines()
    old = {(r['origin_id'], r['destination_id']): (r, line) for line in old_lines for r in [json.loads(line)]}
    changed_ids = {p['id'] for p in changes}
    stats, counts, deltas = Counter(), Counter(), []
    target = output / 'routes.provisional.jsonl'
    temporary = target.with_suffix('.tmp')
    with temporary.open('w') as stream:
        for origin in active:
            for destination in active:
                pair = (origin['id'], destination['id'])
                if pair[0] == pair[1]: continue
                previous, line = old[pair]
                if changed_ids.intersection(pair):
                    a, b = origin['road_point'], destination['road_point']
                    result = router.get('route', [a['location'], b['location']], hints=a['hint']+';'+b['hint'], radiuses='5;5', overview='full', geometries='polyline6', steps='false')
                    if result['code'] != 'Ok': raise ValueError((pair, result['code']))
                    assert all(routing.distance(p['location'], w['location']) <= 5 for p, w in zip((a,b), result['waypoints']))
                    route = result['routes'][0]
                    row = {**previous, 'distance_m': route['distance'], 'baseline_duration_s': route['duration'],
                           'geometry': {'encoding': 'polyline6', 'value': route['geometry']}, 'weight': route['weight'], 'weight_name': route['weight_name']}
                    line = json.dumps(row, ensure_ascii=False, separators=(',', ':'))
                    deltas.append({'origin_id': pair[0], 'destination_id': pair[1], 'old_distance_m': previous['distance_m'], 'distance_m': row['distance_m'], 'old_duration_s': previous['baseline_duration_s'], 'duration_s': row['baseline_duration_s']})
                    counts['recomputed'] += 1
                else:
                    row = previous
                    counts['reused_byte_identical'] += 1
                stats[row['status']] += 1
                stream.write(line + '\n')
    temporary.replace(target)
    counts['removed'] = len(old) - sum(stats.values())
    manifest.pop('longest_routes', None)
    manifest.update(revision=overlay['revision'], count=sum(stats.values()), outcomes=dict(stats),
                    access_sha256=routing.digest(output / 'locations.access.json'), access_evidence_sha256=routing.digest(output / 'access-evidence.json'),
                    routes_sha256=routing.digest(target), revision_script_sha256=routing.digest(Path(__file__)),
                    corrections_sha256=routing.digest(overlay_path), parent_manifest_sha256=routing.digest(BASE / 'routes.manifest.json'),
                    graph_sha256=graph_hashes, incremental=dict(counts))
    routing.write_json(output / 'routes.manifest.json', manifest)
    routing.write_json(output / 'revision-report.json', {'revision': overlay['revision'], 'active_locations': len(active), 'excluded_locations': len(excluded), 'changed_endpoints': changes, 'routes': dict(counts), 'route_deltas': deltas})
    features, zones = [], []
    needed = {node for place in active if 'zone' in place.get('correction', {}) for node in place['road_point']['segment_osm_nodes']}
    node_coordinates = {}
    for _, element in ET.iterparse(args.raw / 'chicago.osm', events=('end',)):
        if element.tag == 'node' and int(element.attrib['id']) in needed:
            node_coordinates[int(element.attrib['id'])] = [float(element.attrib['lon']), float(element.attrib['lat'])]
        if element.tag in {'node', 'way', 'relation'}: element.clear()
    for place in active:
        for kind, coord in [('entrance_or_frontage_anchor', place['anchor']), ('simulation_route_endpoint', place['road_point']['location'])]:
            features.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': coord}, 'properties': {'id': place['id'], 'name': place['name'], 'kind': kind, 'anchor_basis': place['anchor_basis'], 'bookable': False, 'coordinate_verified': False, 'curb_legality': 'unverified', 'zone': place.get('correction', {}).get('zone')}})
        if 'zone' in place.get('correction', {}):
            point = place['road_point']
            zone = {'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': [node_coordinates[n] for n in point['segment_osm_nodes']]},
                    'properties': {'id': place['id'], 'name': place['name'], 'kind': 'candidate_road_segment_not_curb_boundary',
                                   'road_osm_way_id': point['road_osm_way_id'], 'description': place['correction']['zone']['description'],
                                   'coordinate_status': 'inferred', 'curb_side': None, 'legal_pickup': None, 'legal_dropoff': None,
                                   'waiting_permission': None, 'bookable': False, 'source_urls': [s['url'] for s in place['correction']['sources']]}}
            zones.append(zone)
    routing.write_json(output / 'stopping-areas.geojson', {'type': 'FeatureCollection', 'features': zones})
    routing.write_json(output / 'access-points.geojson', {'type': 'FeatureCollection', 'features': features})
    print(json.dumps({'active': len(active), 'excluded': len(excluded), 'changed_endpoints': len(changes), 'routes': dict(counts)}, indent=2))


if __name__ == '__main__':
    main()
