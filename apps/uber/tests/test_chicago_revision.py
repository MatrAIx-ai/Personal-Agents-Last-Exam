"""Regression checks for the reviewed endpoints and incremental route publication."""
import json
import unittest
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
BASE = APP / 'data/chicago-pilot'
REV = BASE / 'revisions/2026-12-14'


def read(path):
    return json.loads(path.read_text())


class RevisionChecks(unittest.TestCase):
    def test_wrong_frontages_and_quarantined_places_do_not_reenter_runtime(self):
        access = {p['id']: p for p in read(REV / 'locations.access.json')['locations']}
        for place, street in [('osm-way-508746580', 'North Peoria Street'),
                              ('osm-node-13201205528', 'West 35th Street'),
                              ('osm-way-209714023', 'South Wolcott Avenue')]:
            self.assertEqual(access[place]['road_point']['road_tags']['name'], street)
        excluded = {p['id'] for p in read(REV / 'locations.excluded.json')['locations']}
        self.assertEqual(len(excluded), 7)
        self.assertIn('osm-node-5062541126', excluded)  # Closed historical gallery.
        self.assertIn('osm-node-11162231103', excluded)  # Garage portal is not a passenger entrance.
        pilot = read(APP / 'fixtures/chicago-pilot.json')
        self.assertEqual({p['id'] for p in pilot['locations']}, set(access))
        for pid in excluded:
            self.assertNotIn(pid, access)
            self.assertFalse((APP / 'gui/maps' / (pid + '.json')).exists())
            self.assertTrue(all(pid not in (r['origin_id'], r['destination_id']) for r in pilot['routes']))

    def test_reused_routes_are_byte_identical_and_changed_pairs_are_complete(self):
        def lines(path):
            return {(r['origin_id'], r['destination_id']): line for line in path.read_text().splitlines()
                    for r in [json.loads(line)]}
        before, after = lines(BASE / 'routes.provisional.jsonl'), lines(REV / 'routes.provisional.jsonl')
        report = read(REV / 'revision-report.json')
        changed = {p['id'] for p in report['changed_endpoints']}
        deltas = {(p['origin_id'], p['destination_id']) for p in report['route_deltas']}
        self.assertEqual(deltas, {pair for pair in after if changed.intersection(pair)})
        reused = set(after) - deltas
        self.assertEqual((len(deltas), len(reused), len(before) - len(after)), (650, 3906, 994))
        for pair in reused:
            self.assertEqual(before[pair], after[pair])

    def test_inferred_frontages_are_not_promoted_to_verified_curbs(self):
        places = read(REV / 'locations.access.json')['locations']
        self.assertEqual(sum(p['anchor_basis'] == 'inferred_frontage_proxy' for p in places), 4)
        for p in places:
            self.assertFalse(p['bookable'])
            self.assertFalse(p['official_uber_pickup'])
            self.assertFalse(p['entrance_coordinate_verified'])
            self.assertEqual(p['curb_legality_status'], 'unverified')
        zones = read(REV / 'stopping-areas.geojson')['features']
        self.assertEqual(len(zones), 5)
        for zone in zones:
            self.assertEqual(zone['geometry']['type'], 'LineString')
            self.assertIsNone(zone['properties']['legal_pickup'])
            self.assertIsNone(zone['properties']['legal_dropoff'])

    def test_smoke_fixture_and_pilot_share_current_geometry_and_metrics(self):
        pilot, smoke = read(APP / 'fixtures/chicago-pilot.json'), read(APP / 'fixtures/minimal.json')
        for place in smoke['locations']:
            self.assertIn(place, pilot['locations'])
        for route in smoke['routes']:
            self.assertIn(route, pilot['routes'])


if __name__ == '__main__':
    unittest.main()
