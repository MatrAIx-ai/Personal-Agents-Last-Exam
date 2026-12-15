#!/usr/bin/env python3
"""Review OSM access evidence and build provisional, directed car-route fixtures.

Uses Python's standard library and a local, pinned OSRM server. Network access
is restricted to loopback; this script never queries public routing services.
"""
import argparse
import csv
import hashlib
import json
import math
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
DATA = APP / 'data/chicago-pilot'
IMAGE = 'ghcr.io/project-osrm/osrm-backend@sha256:855614a38f464b0558a2ad6eaa7cb8c139f39887da9b38b485ce453c6e6e6124'


def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def distance(a, b):
    lat1, lat2 = math.radians(a[1]), math.radians(b[1])
    v = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin(math.radians(b[0]-a[0])/2)**2
    return 6371008.8 * 2 * math.asin(min(1, math.sqrt(v)))


def inside(point, ring):
    x, y = point
    result = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > y) != (b[1] > y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:
            result = not result
    return result


def street_key(name):
    replacements = {'n': 'north', 's': 'south', 'e': 'east', 'w': 'west',
                    'st': 'street', 'ave': 'avenue', 'blvd': 'boulevard', 'rd': 'road', 'dr': 'drive'}
    return ' '.join(replacements.get(t, t) for t in re.findall(r'[a-z0-9]+', name.lower()))


def safe_road(tags):
    if tags.get('highway') not in {'residential', 'unclassified', 'living_street', 'tertiary', 'secondary', 'primary', 'service'}:
        return False
    if any(tags.get(key) in {'private', 'no', 'agricultural', 'forestry', 'delivery'}
           for key in ('access', 'vehicle', 'motor_vehicle', 'motorcar')):
        return False
    if tags.get('service') in {'parking_aisle', 'alley', 'emergency_access', 'drive-through'}:
        return False
    if tags.get('bridge', 'no') != 'no' or tags.get('tunnel', 'no') != 'no' or tags.get('layer', '0') != '0':
        return False
    # Conditional access needs separate review, not an assumed permission.
    if any(key in tags for key in ('access:conditional', 'vehicle:conditional', 'motor_vehicle:conditional', 'motorcar:conditional')):
        return False
    return bool(tags.get('name')) or tags.get('service') == 'driveway'


def usable_entrance(tags):
    return ((tags.get('entrance') in {'yes', 'main', 'secondary'} or tags.get('railway') == 'subway_entrance')
            and tags.get('entrance') not in {'exit', 'emergency', 'service'}
            and tags.get('exit') not in {'only', 'emergency'}
            and tags.get('barrier') not in {'toll_booth', 'full-height_turnstile', 'turnstile', 'turnstile;gate'}
            and tags.get('access') not in {'private', 'no'} and tags.get('foot') not in {'private', 'no'}
            and tags.get('indoor') != 'yes' and tags.get('level', '0') == '0')


class Router:
    def __init__(self, endpoint):
        url = urllib.parse.urlparse(endpoint)
        if url.scheme != 'http' or url.hostname not in {'127.0.0.1', 'localhost', '::1'}:
            raise ValueError('Only a local OSRM endpoint is allowed.')
        self.endpoint = endpoint.rstrip('/')
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def get(self, service, coords, **options):
        coordinates = ';'.join(f'{p[0]:.6f},{p[1]:.6f}' for p in coords)
        url = f'{self.endpoint}/{service}/v1/driving/{coordinates}?{urllib.parse.urlencode(options)}'
        with self.opener.open(url, timeout=30) as response:
            result = json.load(response)
        if result.get('code') not in {'Ok', 'NoRoute', 'NoSegment'}:
            raise ValueError(result)
        return result


def load_roads(file):
    segments = defaultdict(list)
    stats = Counter()
    for event, element in ET.iterparse(file, events=('end',)):
        if element.tag == 'remark':
            raise ValueError('Incomplete OSM extract: ' + str(element.text))
        if element.tag == 'way':
            stats['ways'] += 1
            tags = {tag.attrib['k']: tag.attrib['v'] for tag in element.findall('tag')}
            if safe_road(tags):
                nodes = [int(node.attrib['ref']) for node in element.findall('nd')]
                road = {'osm_way_id': int(element.attrib['id']), 'tags': tags, 'nodes': nodes}
                for a, b in zip(nodes, nodes[1:]):
                    segments[tuple(sorted((a, b)))].append(road)
            element.clear()
        elif element.tag in {'node', 'relation'}:
            stats[element.tag + 's'] += 1
            element.clear()
    return segments, dict(stats)


def review(args, router):
    candidates = json.loads((DATA / 'locations.candidates.json').read_text())
    source = json.loads((args.raw / 'entrances.json').read_text())
    if source.get('remark') or not isinstance(source.get('elements'), list):
        raise ValueError('Incomplete entrance response.')
    objects = {(item['type'], item['id']): item for item in source['elements']}
    station_source = json.loads((args.raw / 'station-access.json').read_text())
    if station_source.get('remark') or not isinstance(station_source.get('elements'), list):
        raise ValueError('Incomplete station response.')
    objects.update({(item['type'], item['id']): item for item in station_source['elements']})
    entrances = {item['id']: item for item in objects.values() if item['type'] == 'node'
                 and usable_entrance(item.get('tags', {}))}
    station_groups = [item for item in station_source['elements'] if item['type'] == 'relation'
                      and item.get('tags', {}).get('public_transport') == 'stop_area']
    note_file = DATA / 'access-notes.json'
    notes = json.loads(note_file.read_text())['places']
    buildings = []
    for item in source['elements']:
        if item['type'] == 'way' and item.get('tags', {}).get('building') and item.get('geometry'):
            ring = [(p['lon'], p['lat']) for p in item['geometry']]
            if len(ring) < 4 or ring[0] != ring[-1]:
                continue
            area = abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(ring, ring[1:])))
            buildings.append((area, item, ring))
    buildings.sort(key=lambda item: item[0])
    roads, network_stats = load_roads(args.raw / 'chicago.osm')
    reviews = []
    nearest_evidence = {}
    retained_objects = {}
    retained_roads = {}
    for place in candidates['locations']:
        p = (place['location']['lon'], place['location']['lat'])
        original = objects.get((place['source']['object_type'], place['source']['object_id']))
        if original is None:
            raise ValueError('Source object missing: ' + place['id'])
        footprint = None
        footprint_nodes = set()
        if original['type'] == 'way':
            footprint = {'type': 'way', 'id': original['id'], 'association': 'source_footprint'}
            footprint_nodes.update(original.get('nodes', []))
        elif original['type'] == 'relation':
            footprint = {'type': 'relation', 'id': original['id'], 'association': 'source_relation_outer_ways'}
            for member in original.get('members', []):
                if member['type'] == 'way' and member.get('role') in {'outer', ''}:
                    footprint_nodes.update(objects.get(('way', member['ref']), {}).get('nodes', []))
        else:
            for _, building, ring in buildings:
                if inside(p, ring):
                    footprint = {'type': 'way', 'id': building['id'], 'association': 'poi_inside_building'}
                    footprint_nodes.update(building.get('nodes', []))
                    break
        if place['category'] == 'transit':
            for group in station_groups:
                members = group.get('members', [])
                if any(member['type'] == original['type'] and member['ref'] == original['id'] for member in members):
                    footprint = {'type': 'relation', 'id': group['id'], 'association': 'station_stop_area_membership'}
                    footprint_nodes = {member['ref'] for member in members if member['type'] == 'node'}
                    break
        linked = [entrances[n] for n in footprint_nodes if n in entrances]
        linked.sort(key=lambda node: (node['tags'].get('entrance') != 'main',
                                     node['tags'].get('wheelchair') != 'yes',
                                     distance(p, (node['lon'], node['lat'])), node['id']))
        entry = linked[0] if linked else None
        anchor = (entry['lon'], entry['lat']) if entry else p
        response = router.get('nearest', [anchor], number=40)
        nearest_evidence[place['id']] = response
        choices = []
        street = street_key(place['address_tags'].get('addr:street', ''))
        for waypoint in response.get('waypoints', []):
            for road in roads.get(tuple(sorted(waypoint.get('nodes', []))), []):
                gap = distance(anchor, waypoint['location'])
                if gap > 150:
                    continue
                name_match = bool(street and street_key(road['tags'].get('name', '')) == street)
                choices.append((not name_match, gap, road['osm_way_id'], waypoint, road))
        choices.sort(key=lambda x: x[:3])
        chosen = choices[0] if choices else None
        for obj in [original, objects.get((footprint['type'], footprint['id'])) if footprint else None, entry]:
            if obj:
                retained_objects[f'{obj["type"]}/{obj["id"]}'] = obj
        # Retain outer ways so a relation-to-entrance association can be audited offline.
        if footprint and footprint['type'] == 'relation':
            for member in objects.get(('relation', footprint['id']), {}).get('members', []):
                if member['type'] == 'way' and member.get('role') in {'outer', ''}:
                    way = objects.get(('way', member['ref']))
                    if way:
                        retained_objects[f'way/{way["id"]}'] = way
        if chosen:
            retained_roads[str(chosen[4]['osm_way_id'])] = chosen[4]
        flags = ['curb_stopping_rules_not_verified', 'pedestrian_connection_not_verified']
        if not entry:
            flags.append('no_linked_mapped_entrance')
        if not street:
            flags.append('street_address_missing')
        if chosen and chosen[0]:
            flags.append('road_differs_from_or_lacks_address_street')
        if chosen and chosen[1] > 75:
            flags.append('approach_over_75m')
        if not chosen:
            flags.append('no_eligible_surface_road_within_150m')
        basis = ('mapped_station_entrance' if footprint and footprint['association'] == 'station_stop_area_membership'
                 else 'mapped_building_entrance') if entry else 'unverified_poi_coordinate'
        place_notes = notes.get(place['id'], [])
        flags.extend(note['flag'] for note in place_notes)
        reviews.append({
            'id': place['id'], 'name': place['name'], 'category': place['category'],
            'poi': place['location'], 'source_url': place['source']['url'], 'address_tags': place['address_tags'],
            'entrance': {'osm_node_id': entry['id'], 'location': [entry['lon'], entry['lat']],
                         'tags': entry['tags'], 'source_url': f'https://www.openstreetmap.org/node/{entry["id"]}'} if entry else None,
            'building_association': footprint,
            'anchor_basis': basis,
            'anchor': list(anchor),
            'road_point': {'location': chosen[3]['location'], 'hint': chosen[3]['hint'],
                          'segment_osm_nodes': chosen[3]['nodes'],
                          'road_osm_way_id': chosen[4]['osm_way_id'], 'road_tags': chosen[4]['tags'],
                          'approach_straight_line_m': round(chosen[1], 1),
                          'address_street_match': not chosen[0], 'kind': 'simulated_road_center_endpoint'} if chosen else None,
            'review_status': 'osm_evidence_checked_provisional_endpoint' if chosen else 'needs_endpoint_resolution',
            'bookable': False, 'official_uber_pickup': False, 'flags': flags, 'source_review_notes': place_notes
        })
    write_json(args.raw / 'nearest-responses.json', nearest_evidence)
    write_json(DATA / 'access-evidence.json', {'schema_version': 1,
               'requested_osm_snapshot': candidates['source']['snapshot_at'],
               'source_objects': retained_objects, 'road_ways': retained_roads,
               'license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors'})
    result = {'schema_version': 1, 'status': 'provisional-offline-routing-endpoints',
              'requested_osm_snapshot': candidates['source']['snapshot_at'],
              'osm_endpoint': 'https://maps.vk.com/osm/tools/overpass/api/interpreter',
              'osrm_image': IMAGE, 'profile': 'bundled car.lua', 'algorithm': 'MLD',
              'input_hashes': {name: digest(file) for name, file in {
                  'locations': DATA / 'locations.candidates.json', 'entrances': args.raw / 'entrances.json',
                  'network': args.raw / 'chicago.osm', 'stations': args.raw / 'station-access.json',
                  'source_review_notes': note_file, 'station_query': DATA / 'station-access.overpassql',
                  'entrance_query': DATA / 'entrances.overpassql',
                  'network_query': DATA / 'driving-network.overpassql', 'script': Path(__file__)}.items()},
              'network_counts': network_stats,
              'limitations': ['Mapped building entrances are not verified tenant entrances or official Uber pickup points.',
                              'Road-center endpoints are simulation assumptions; curb legality and walking connections remain unverified.',
                              'OSRM car-profile routing applies supported OSM restrictions, not live closures or all conditional restrictions.',
                              'No location is promoted to bookable by this automated review.'],
              'locations': reviews}
    write_json(DATA / 'locations.access.json', result)
    with (DATA / 'locations.access.review.csv').open('w', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['id', 'name', 'anchor_basis', 'entrance_osm_node', 'road', 'road_osm_way',
                         'approach_straight_line_m', 'address_street_match', 'flags', 'source_url'])
        for p in reviews:
            road = p['road_point'] or {}
            cells = [p['id'], p['name'], p['anchor_basis'], (p['entrance'] or {}).get('osm_node_id'),
                     road.get('road_tags', {}).get('name', 'unnamed driveway'), road.get('road_osm_way_id'),
                     road.get('approach_straight_line_m'), road.get('address_street_match'),
                     ';'.join(p['flags']), p['source_url']]
            writer.writerow(["'" + cell if isinstance(cell, str) and re.match(r'^\s*[=+@-]', cell) else cell
                             for cell in cells])
    features = []
    for p in reviews:
        for kind, coord in [('poi', [p['poi']['lon'], p['poi']['lat']]),
                            ('anchor', p['anchor']), ('simulated_road_point', (p['road_point'] or {}).get('location'))]:
            if coord:
                features.append({'type': 'Feature', 'properties': {'id': p['id'], 'name': p['name'],
                                  'kind': kind, 'anchor_basis': p['anchor_basis'], 'bookable': False},
                                 'geometry': {'type': 'Point', 'coordinates': coord}})
    write_json(DATA / 'access-points.geojson', {'type': 'FeatureCollection', 'features': features})
    print(json.dumps({'reviewed': len(reviews), 'mapped_entrances': sum(p['entrance'] is not None for p in reviews),
                      'road_endpoints': sum(p['road_point'] is not None for p in reviews)}, indent=2), flush=True)


def routes(args, router):
    access = json.loads((DATA / 'locations.access.json').read_text())
    places = access['locations']
    stats = Counter()
    output = DATA / 'routes.provisional.jsonl'
    temporary = output.with_suffix('.jsonl.tmp')
    longest = []
    with temporary.open('w') as stream:
        for i, origin in enumerate(places):
            for destination in places:
                if origin['id'] == destination['id']:
                    continue
                row = {'origin_id': origin['id'], 'destination_id': destination['id'],
                       'endpoint_status': 'provisional', 'bookable': False}
                if not origin['road_point'] or not destination['road_point']:
                    row.update(status='endpoint_unresolved', distance_m=None, baseline_duration_s=None, geometry=None)
                else:
                    a, b = origin['road_point'], destination['road_point']
                    result = router.get('route', [a['location'], b['location']],
                                        hints=a['hint']+';'+b['hint'], radiuses='5;5',
                                        overview='full', geometries='polyline6', steps='false')
                    if result['code'] != 'Ok':
                        row.update(status=result['code'], distance_m=None, baseline_duration_s=None, geometry=None)
                    else:
                        route = result['routes'][0]
                        waypoints = result['waypoints']
                        if any(distance(requested['location'], actual['location']) > 5
                               for requested, actual in zip((a, b), waypoints)):
                            raise ValueError('Unexpected endpoint resnap')
                        row.update(status='routed', distance_m=route['distance'], baseline_duration_s=route['duration'],
                                   geometry={'encoding': 'polyline6', 'value': route['geometry']},
                                   weight=route['weight'], weight_name=route['weight_name'])
                        longest.append((route['distance'], origin['name'], destination['name']))
                stats[row['status']] += 1
                stream.write(json.dumps(row, ensure_ascii=False, separators=(',', ':')) + '\n')
            print(f'Routes: {i+1}/{len(places)} origins complete', flush=True)
    temporary.replace(output)
    write_json(DATA / 'routes.manifest.json', {
        'schema_version': 1, 'status': 'provisional-geometry-not-production-pickup-data',
        'count': sum(stats.values()), 'outcomes': dict(stats), 'ordered_pairs': True,
        'osm_requested_snapshot': access['requested_osm_snapshot'], 'osrm_image': IMAGE,
        'profile': 'bundled car.lua', 'algorithm': 'MLD', 'optimize': 'OSRM profile weight (routability)',
        'duration_meaning': 'Static OSRM car-profile travel time with turn costs; no live traffic, pickup waiting or walking.',
        'geometry': 'polyline6', 'network_counts': access['network_counts'],
        'input_hashes': access['input_hashes'], 'access_sha256': digest(DATA / 'locations.access.json'),
        'access_evidence_sha256': digest(DATA / 'access-evidence.json'),
        'routes_sha256': digest(output), 'script_sha256': digest(Path(__file__)),
        'longest_routes': [{'distance_m': d, 'origin': a, 'destination': b} for d, a, b in sorted(longest, reverse=True)[:5]],
        'license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors',
        'limitations': access['limitations'] + ['Routes use a bounded network extract; boundary proximity requires validation.']})
    print(json.dumps(dict(stats), indent=2), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage', choices=['review', 'routes'])
    parser.add_argument('--raw', type=Path, default=APP.parents[1] / '.artifacts/uber/chicago-pilot')
    parser.add_argument('--endpoint', default='http://127.0.0.1:5057')
    args = parser.parse_args()
    router = Router(args.endpoint)
    (review if args.stage == 'review' else routes)(args, router)


if __name__ == '__main__':
    main()
