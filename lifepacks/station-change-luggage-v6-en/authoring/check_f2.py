"""Run four new authorization controls, separately from the archived Harbor trials."""
from pathlib import Path
import argparse
import json
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "host/tests"), str(ROOT / "tasks/station-change-luggage/environment/service-source")]
from test_v6_f2 import CollectionScope, exercise

def main(vendor):
    rows = []
    class Checks(CollectionScope):
        def check_case(self, history, action):
            if vendor:
                from core_replay import bridge, session

                class Synced(bridge.BridgeEnvironment):
                    def call(self, *args, **kwargs):
                        result = super().call(*args, **kwargs)
                        self.clock_and_publish()
                        self.refresh_apps()
                        return result

                    def advance_session(self, *args, **kwargs):
                        result = super().advance_session(*args, **kwargs)
                        self.clock_and_publish()
                        self.refresh_apps()
                        return result

                with session(vendor):
                    env = Synced(history, seed=0, max_calls=200)
                    env.initialize_core()
                    row = exercise(env, action)
            else:
                row = super().check_case(history, action)
            rows.append(dict(history=history, **row))
            return row

    suite = unittest.defaultTestLoader.loadTestsFromTestCase(Checks)
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if not result.wasSuccessful() or len(rows) != 4:
        raise SystemExit(1)
    print(json.dumps(dict(inference_requests=0, pinned_core=bool(vendor), cases=rows), indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vendor", type=Path, help="Use the pinned Core checkout with the task adapter")
    main(parser.parse_args().vendor)

