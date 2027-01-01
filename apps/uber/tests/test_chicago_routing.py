import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('routing', ROOT / 'scripts/chicago-routing.py')
routing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(routing)


class AccessRules(unittest.TestCase):
    def test_no_highway_ramp_or_elevated_pickup(self):
        for patch in [{'highway': 'motorway'}, {'highway': 'motorway_link'},
                      {'bridge': 'yes'}, {'tunnel': 'yes'}, {'layer': '1'},
                      {'access': 'private'}, {'motorcar': 'no'},
                      {'motor_vehicle:conditional': 'no @ (Mo-Fr)'},
                      {'highway': 'service', 'service': 'parking_aisle'}]:
            with self.subTest(patch=patch):
                self.assertFalse(routing.safe_road({'highway': 'residential', 'name': 'Street', **patch}))

    def test_public_surface_road_remains_available(self):
        self.assertTrue(routing.safe_road({'highway': 'residential', 'name': 'West Street'}))
        self.assertTrue(routing.safe_road({'highway': 'service', 'service': 'driveway'}))

    def test_not_every_mapped_entrance_is_passenger_access(self):
        for patch in [{'entrance': 'exit'}, {'exit': 'only'}, {'entrance': 'emergency'},
                      {'barrier': 'toll_booth'}, {'barrier': 'turnstile;gate'},
                      {'access': 'private'}, {'level': '1'}, {'foot': 'no'}]:
            with self.subTest(patch=patch):
                self.assertFalse(routing.usable_entrance({'railway': 'subway_entrance', **patch}))
        self.assertTrue(routing.usable_entrance({'railway': 'subway_entrance', 'level': '0'}))
        self.assertTrue(routing.usable_entrance({'entrance': 'main'}))

    def test_building_containment_is_not_just_proximity(self):
        ring = [(0, 0), (2, 0), (2, 1), (1, 1), (1, 2), (0, 2), (0, 0)]
        self.assertTrue(routing.inside((.5, 1.5), ring))
        self.assertFalse(routing.inside((1.5, 1.5), ring))

    def test_bulk_routing_cannot_target_a_public_server(self):
        with self.assertRaises(ValueError):
            routing.Router('https://router.project-osrm.org')
        with self.assertRaises(ValueError):
            routing.Router('http://127.0.0.1.example.com')


if __name__ == '__main__':
    unittest.main()
