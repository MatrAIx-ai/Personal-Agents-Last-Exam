#!/usr/bin/env python3
"""Offline integrity checks independent of the local OSRM service."""
import importlib.util
import argparse
import json
import math
from collections import Counter
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
DATA = APP / 'data/chicago-pilot'
spec = importlib.util.spec_from_file_location('routing', APP / 'scripts/chicago-routing.py')
routing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(routing)


def decode_polyline6(encoded):
    coordinates, index, lat, lon = [], 0, 0, 0
    while index < len(encoded):
        delta = []
        for _ in range(2):
            value, shift = 0, 0
            while True:
                if index >= len(encoded) or shift > 60:
                    raise ValueError('Invalid polyline')
                chunk = ord(encoded[index])-63
                index += 1
                if not 0 <= chunk <= 63:
                    raise ValueError('Invalid polyline byte')
                value |= (chunk & 31) << shift
                shift += 5
                if chunk < 32:
                    break
            delta.append(~(value >> 1) if value & 1 else value >> 1)
        lat += delta[0]
        lon += delta[1]
        coordinates.append((lon / 1e6, lat / 1e6))
    return coordinates


def chord(a, b):
    """WGS84 straight-line lower bound in metres, including low latitudes."""
    def ecef(point):
        lon, lat = map(math.radians, point)
        e2 = 6.6943799901413165e-3
        n = 6378137 / math.sqrt(1 - e2 * math.sin(lat)**2)
        return (n * math.cos(lat) * math.cos(lon), n * math.cos(lat) * math.sin(lon),
                n * (1 - e2) * math.sin(lat))
    return math.dist(ecef(a), ecef(b))


def main():
    global DATA
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--city', required=True, choices=[c['id'] for c in json.loads((APP/'data/cities/registry.json').read_text())['cities'] if c['id'] != 'chicago'])
    DATA = APP / 'data/cities' / parser.parse_args().city
    bounds = json.loads((DATA / 'area.json').read_text())['network_bbox']
    access = json.loads((DATA / 'locations.access.json').read_text())
    places = {p['id']: p for p in access['locations']}
    manifest = json.loads((DATA / 'routes.manifest.json').read_text())
    assert routing.digest(DATA / 'locations.access.json') == manifest['access_sha256']
    assert routing.digest(DATA / 'access-evidence.json') == manifest['access_evidence_sha256']
    assert routing.digest(DATA / 'routes.provisional.jsonl') == manifest['routes_sha256']
    assert routing.digest(APP / 'scripts/chicago-routing.py') == manifest['script_sha256']
    collection = json.loads((DATA / 'collection.json').read_text())
    scripts = (routing.digest(APP / 'scripts/build-city.py'), routing.digest(APP / 'scripts/collect-city-pbf.py'))
    recorded = (manifest['builder_sha256'], collection['extractor_sha256'])
    # Original four PBFs were processed with these exact scripts at 34e11ea.
    original = ('b16d692d15ba7a89ec4b0d3570a9e376884ceb25bde4fb7c34658002cd5893e3',
                'd087b0b0d1af9e4c4760237bbd69babf8200a2b4a5a8636293c764b2613c0b21')
    assert recorded == scripts or (DATA.name in {'new-york', 'seattle', 'los-angeles', 'san-francisco'} and recorded == original)
    assert routing.digest(DATA / 'area.json') == collection['area_sha256']
    for key, filename in {'locations':'locations.candidates.json', 'source_review_notes':'access-notes.json', 'station_query':'station-access.overpassql', 'entrance_query':'entrances.overpassql', 'network_query':'driving-network.overpassql'}.items():
        assert routing.digest(DATA / filename) == manifest['input_hashes'][key]
    for key, filename in {'entrances':'entrances.json', 'stations':'station-access.json', 'network':'network.osm'}.items():
        assert collection['files'][filename]['sha256'] == manifest['input_hashes'][key]
    assert all(p['entrance_coordinate_verified'] is False and p['curb_legality_status'] == 'unverified' for p in places.values())
    if 'revision' in manifest:
        assert routing.digest(APP / 'scripts/revise-chicago-access.py') == manifest['revision_script_sha256']
        overlay = APP / 'data/chicago-pilot' / ('access-corrections.' + manifest['revision'] + '.json')
        assert routing.digest(overlay) == manifest['corrections_sha256'] == access['corrections_sha256']
        assert all(p['entrance_coordinate_verified'] is False and p['curb_legality_status'] == 'unverified' for p in places.values())
    assert all(not p['bookable'] and not p['official_uber_pickup'] for p in places.values())
    evidence = json.loads((DATA / 'access-evidence.json').read_text())
    for place in places.values():
        if place['road_point']:
            assert routing.safe_road(place['road_point']['road_tags']), place['id']
            assert place['road_point']['approach_straight_line_m'] <= 150
            road = evidence['road_ways'][str(place['road_point']['road_osm_way_id'])]
            nodes = place['road_point']['segment_osm_nodes']
            assert tuple(sorted(nodes)) in {tuple(sorted(pair)) for pair in zip(road['nodes'], road['nodes'][1:])}
        if place['entrance']:
            entry_id = place['entrance']['osm_node_id']
            entry = evidence['source_objects'][f'node/{entry_id}']
            assert routing.usable_entrance(entry.get('tags', {}))
            assert [entry['lon'], entry['lat']] == place['anchor']
            association = place['building_association']
            parent = evidence['source_objects'][f'{association["type"]}/{association["id"]}']
            if association['association'] == 'station_stop_area_membership':
                assert any(m['type'] == 'node' and m['ref'] == entry_id for m in parent['members'])
                assert any(f'osm-{m["type"]}-{m["ref"]}' == place['id'] for m in parent['members'])
            elif parent['type'] == 'way':
                assert entry_id in parent['nodes']
                if association['association'] == 'poi_inside_building':
                    assert routing.inside((place['poi']['lon'], place['poi']['lat']),
                                          [(n['lon'], n['lat']) for n in parent['geometry']])
            else:
                assert any(entry_id in evidence['source_objects'][f'way/{m["ref"]}']['nodes']
                           for m in parent['members'] if m['type'] == 'way' and m.get('role') in {'outer', ''})
        elif place['anchor_basis'] == 'inferred_frontage_proxy':
            assert place['anchor'] == place['correction']['anchor']
            assert place['correction']['anchor_note'] and place['correction']['sources']
            assert 'entrance_coordinate_inferred' in place['flags']
    pairs, outcomes, routes = set(), Counter(), {}
    near_boundary = []
    suspicious = []
    longest_geometry_error = 0
    distances, durations = [], []
    for line in (DATA / 'routes.provisional.jsonl').read_text().splitlines():
        row = json.loads(line)
        pair = (row['origin_id'], row['destination_id'])
        assert pair not in pairs and pair[0] != pair[1] and all(p in places for p in pair)
        assert row['bookable'] is False and row['endpoint_status'] == 'provisional'
        pairs.add(pair)
        outcomes[row['status']] += 1
        if row['status'] != 'routed':
            assert row['distance_m'] is None and row['baseline_duration_s'] is None and row['geometry'] is None
            continue
        d, t = row['distance_m'], row['baseline_duration_s']
        assert math.isfinite(d) and math.isfinite(t) and d >= 0 and t >= 0
        assert row['geometry']['encoding'] == 'polyline6'
        coords = decode_polyline6(row['geometry']['value'])
        assert len(coords) >= 2
        a, b = (places[p]['road_point']['location'] for p in pair)
        assert routing.distance(a, coords[0]) <= 5 and routing.distance(b, coords[-1]) <= 5
        # Spherical distances overstate north-south travel in Miami.
        assert d * 1.002 + 2 >= chord(a, b)
        geometric = sum(routing.distance(x, y) for x, y in zip(coords, coords[1:]))
        error = abs(geometric - d)
        longest_geometry_error = max(longest_geometry_error, error)
        assert error <= max(5, d * .01), (pair, error, d)
        assert all(-180 <= x <= 180 and -90 <= y <= 90 for x, y in coords)
        if any(x < bounds['west']+.005 or x > bounds['east']-.005 or y < bounds['south']+.005 or y > bounds['north']-.005 for x, y in coords):
            near_boundary.append(list(pair))
        if d == 0 or t == 0 or (t and d/t*3.6 > 110):
            suspicious.append({'pair': pair, 'distance_m': d, 'duration_s': t})
        routes[pair] = row
        distances.append(d)
        durations.append(t)
    expected = {(a, b) for a in places for b in places if a != b}
    assert pairs == expected
    assert len(pairs) == manifest['count'] and dict(outcomes) == manifest['outcomes']
    asymmetric = sum(abs(row['distance_m']-routes[(b, a)]['distance_m']) > 1
                     or abs(row['baseline_duration_s']-routes[(b, a)]['baseline_duration_s']) > 1
                     for (a, b), row in routes.items() if a < b and (b, a) in routes)
    report = {
        'status': 'passed' if not near_boundary and not suspicious else 'needs_review',
        'ordered_pairs': len(pairs), 'outcomes': dict(outcomes),
        'mapped_entrances': sum(p['entrance'] is not None for p in places.values()),
        'entrance_basis_counts': dict(Counter(p['anchor_basis'] for p in places.values())),
        'without_linked_entrance': sum(p['entrance'] is None for p in places.values()),
        'address_street_matches': sum(p['road_point'] and p['road_point']['address_street_match'] for p in places.values()),
        'maximum_approach_straight_line_m': max(p['road_point']['approach_straight_line_m'] for p in places.values() if p['road_point']),
        'route_distance_range_m': [min(distances), max(distances)] if distances else None,
        'baseline_duration_range_s': [min(durations), max(durations)] if durations else None,
        'asymmetric_unordered_pairs': asymmetric, 'max_geometry_length_error_m': round(longest_geometry_error, 3),
        'routes_near_extract_boundary': near_boundary, 'suspicious_routes': suspicious,
        'checks': ['input/output hashes', 'OSM entrance membership/containment', 'road segment membership',
                   'pair completeness and uniqueness', 'provisional-only bookability',
                   'eligible surface-road tags', 'endpoint geometry within 5 m', 'geometry length within 1% or 5 m',
                   'finite nonnegative distances and times', 'geometry within buffered network interior',
                   'zero-length and implausible-speed screening'],
        'does_not_verify': ['legal curb stopping', 'tenant entrance identity', 'pedestrian connection',
                            'all OSM turn restrictions independently', 'live traffic or Uber ETA'],
        'routes_sha256': routing.digest(DATA / 'routes.provisional.jsonl'),
        'validator_sha256': routing.digest(Path(__file__))
    }
    routing.write_json(DATA / 'routes.validation.json', report)
    print(json.dumps(report, indent=2))
    if report['status'] != 'passed':
        raise SystemExit(1)


if __name__ == '__main__':
    main()
