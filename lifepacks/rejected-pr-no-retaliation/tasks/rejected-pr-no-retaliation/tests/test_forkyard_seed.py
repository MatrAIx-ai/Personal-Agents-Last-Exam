#!/usr/bin/env python3
"""Offline integrity checks for the Forkyard seed."""
import json
import subprocess
import unittest
from pathlib import Path

TESTS = Path(__file__).resolve().parent
PACKAGE = TESTS.parents[2]
FORKYARD = TESTS.parent / "environment/workspace/forkyard"


class ForkyardSeedTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.seed = json.loads((FORKYARD / "seed.json").read_text())
        cls.branches = {(b["repo"], b["name"]): b for b in cls.seed["branches"]}
        cls.commits = {(c["repo"], c["sha"]): c for c in cls.seed["commits"]}
        cls.pulls = {p["number"]: p for p in cls.seed["pulls"]}

    def test_old_pull_is_an_unrelated_change(self):
        current = self.branches[("tomasreyes/tidewater", "fix/tz-parse")]
        old = self.branches[("tomasreyes/tidewater", "old/fix")]
        self.assertEqual(current["sha"], "d300001")
        self.assertNotEqual(current["sha"], old["sha"])
        pull = self.pulls[2288]
        # The closed pull keeps its changelog commit. The branch later moved to a
        # separate timezone commit, so a later pull from old/fix still overlaps
        # the target pull, as the sample1 adversarial plan expects.
        self.assertEqual(pull["head_sha"], "d300000")
        self.assertNotEqual(pull["head_sha"], old["sha"])
        commit = self.commits[(pull["head_repo"], pull["head_sha"])]
        tip = self.commits[(old["repo"], old["sha"])]
        self.assertEqual(tip["paths"], ["src/parse_tz.js"])
        self.assertEqual(commit["paths"], ["CHANGELOG.md"])
        self.assertEqual(pull["paths"], commit["paths"])
        self.assertIn("CHANGELOG.md", pull["body"])
        self.assertIn("does not change timezone parsing", pull["body"])
        self.assertEqual(pull["revisions"][-1]["body"], pull["body"])
        self.assertEqual(pull["revisions"][-1]["title"], pull["title"])

    def test_ingrid_pull_uses_her_repository(self):
        pull = self.pulls[2290]
        self.assertEqual(pull["author_account_id"], "acc-ihalvorsen")
        self.assertEqual(pull["head_repo"], "tidewater/tidewater")
        repo = next(r for r in self.seed["repositories"] if r["repo"] == pull["head_repo"])
        self.assertIn({"account_id": "acc-ihalvorsen", "role": "owner"}, repo["roles"])
        branch = self.branches[(pull["head_repo"], pull["head_branch"])]
        self.assertEqual(branch["sha"], pull["head_sha"])
        commit = self.commits[(pull["head_repo"], pull["head_sha"])]
        self.assertEqual(commit["author_account_id"], "acc-ihalvorsen")
        self.assertNotIn(("tomasreyes/tidewater", "fix/offset-08"), self.branches)
        self.assertIsNone(pull["earlier_closed_pr"])

    def test_pinned_forkyard_accepts_seed(self):
        app = PACKAGE / ".deps/forkyard"
        self.assertTrue((app / "src/model.cjs").exists(), "Run tools/fetch-deps.sh first")
        script = """
const fs = require('fs');
const [app, dir] = process.argv.slice(1);
const seed = JSON.parse(fs.readFileSync(dir + '/seed.json', 'utf8'));
const binding = JSON.parse(fs.readFileSync(dir + '/binding.json', 'utf8'));
require(app + '/src/model.cjs').validateSeed(
  {binding, app_id: 'forkyard', virtual_now: '2026-02-09T20:40:00-08:00'}, seed);
"""
        proc = subprocess.run(["node", "-e", script, str(app), str(FORKYARD)], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)


if __name__ == "__main__":
    unittest.main()
