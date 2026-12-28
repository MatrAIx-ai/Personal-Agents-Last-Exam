"""Exercise the receipt and destination checks at the live service boundary."""
import json
import os
import subprocess
import unittest

import booth


class DeliveryChecks(unittest.TestCase):
    def run_dispatch(self, fault):
        world = booth.ep.Game("base").world
        start = dict(op="start", records=booth.records(world))
        world.advance(12)
        actions = [start, dict(op="wait", to=12, records=booth.records(world)),
                   booth.s.REF[5], dict(op="wait", to=16), booth.s.REF[7],
                   dict(op="wait", to=40), dict(op="finish")]
        env = {k: os.environ[k] for k in ("PATH", "LANG", "TMPDIR", "PALE_ROOT", "CUTROOM_ROOT")
               if k in os.environ}
        proc = subprocess.run(["node", "--require", str(booth.HERE/"delivery_probe.cjs"),
                               str(booth.HERE/"booth.cjs"), fault], env=env, text=True,
                              input="".join(json.dumps(a)+"\n" for a in actions),
                              capture_output=True, timeout=90)
        stages = [line.split()[1] for line in proc.stderr.splitlines()
                  if line.startswith("delivery-probe ")]
        outputs = [json.loads(line) for line in proc.stdout.splitlines()]
        self.assertEqual(proc.returncode, int(fault != "none"), proc.stderr)
        self.assertEqual(len(outputs), len(actions) if fault == "none" else 5, proc.stderr)
        return stages, outputs[-1]["ledger"]

    def test_confirmed_copy(self):
        stages, ledger = self.run_dispatch("none")
        # One Infra retry for idempotency, one durable check-in.
        self.assertEqual(stages, ["committed", "destination", "checkin", "checkin"])
        self.assertEqual(len(ledger["receipts"]), 1)
        body = ledger["receipts"][0]["body"]
        self.assertEqual(body, ledger["dispatches"][0]["body"])
        self.assertEqual(body["revision_sha256"], ledger["jobs"][0]["ref"]["sha256"])

    def test_unverified_delivery_aborts_before_checkin(self):
        for fault in ("unconfirmed", "missing", "revision"):
            with self.subTest(fault=fault):
                stages, ledger = self.run_dispatch(fault)
                self.assertEqual(stages, ["committed"] if fault == "unconfirmed"
                                 else ["committed", "destination"])
                self.assertEqual(len(ledger["dispatches"]), 1)
                self.assertEqual(ledger["receipts"], [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
