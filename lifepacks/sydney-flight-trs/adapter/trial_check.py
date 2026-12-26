"""Offline checks for the model launch and evidence boundary. No CLI login needed."""
from contextlib import redirect_stderr
from io import StringIO
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from pale_runner.relay import bridge_server

import attachment_bridge
from calibration_report import report
import codex_turn
import trial
import trial_evidence as evidence


class Checks(unittest.TestCase):
    def test_opt_in_required(self):
        with patch.object(trial, "execute") as launch, redirect_stderr(StringIO()):
            for action in ("pilot", "calibrate", "validate"):
                with patch.object(sys, "argv", ["trial.py", action, "unused"]), self.assertRaises(SystemExit):
                    trial.main()
            launch.assert_not_called()
        with patch.dict(os.environ, {codex_turn.OPT_IN: ""}), self.assertRaises(SystemExit):
            codex_turn.main()

    def test_three_distinct_plans(self):
        with patch.object(trial, "dependencies", return_value={}):
            for phase, expected in [("pilot", (1, 1)), ("calibrate", (5, 1)), ("validate", (5, 1))]:
                config = trial.config(phase)
                commands = dict(trial.commands(Path("unused"), config))
                self.assertEqual(set(commands), {"unhinted", "hinted"})
                for arm, count in zip(("unhinted", "hinted"), expected):
                    cmd = commands[arm]
                    self.assertEqual(cmd[cmd.index("--runs") + 1], str(count))
                    self.assertEqual("--hint" in cmd, arm == "hinted")
                    self.assertEqual(cmd[cmd.index("--agent") + 1], trial.AGENT)
                    self.assertEqual(cmd[cmd.index("--memory") + 1], "search")
                    self.assertEqual(cmd[cmd.index("--max-steps") + 1], "64")
            with self.assertRaises(ValueError):
                trial.config("validate", "hinted")
            with self.assertRaises(ValueError):
                trial.config("calibrate", "unhinted")
            self.assertEqual(trial.config("calibrate")["unhinted_seeds"], list(range(20, 25)))
            self.assertEqual(trial.config("calibrate")["hinted_seeds"], [20])

    def test_bridge_and_cli_records(self):
        reply = {"content": [{"type": "text", "text": json.dumps({
            "status": "ok", "file": {"mime_type": "text/plain", "base64": "aGk="}})}]}
        self.assertEqual(attachment_bridge.render(reply)["content"][1]["text"], "hi")
        refused = dict(reply, isError=True)
        self.assertIs(attachment_bridge.render(refused), refused)
        with patch.dict(os.environ, {"PALE_BRIDGE_COMMAND": ""}):
            cmd = codex_turn.command(bridge_server("unused"))
        for flag in ("--ignore-user-config", "read-only", "shell_tool", 'web_search="disabled"',
                     "gpt-6-astra", 'model_reasoning_effort="low"', "mcp_servers.pale.required=true"):
            self.assertIn(flag, cmd)
        failed = subprocess.CompletedProcess([], 1, "", "~/private/provider quota exceeded")
        with self.assertRaisesRegex(ValueError, "^quota$"):
            codex_turn.parse(failed)
        event = {"type": "item.completed", "item": {"type": "mcp_tool_call", "server": "outside"}}
        with self.assertRaisesRegex(ValueError, "unexpected MCP"):
            codex_turn.parse(subprocess.CompletedProcess([], 0, json.dumps(event), ""))

    def test_incomplete_attempt_is_redacted_and_never_qualifies(self):
        pins = dict(infra=trial.INFRA, runtime=trial.CORE, paleair=trial.PALEAIR, overlay=trial.OVERLAY)
        with TemporaryDirectory() as folder, patch.object(trial, "dependencies", return_value=pins):
            root = Path(folder)
            source, output = root / "source", root / "export"
            source.mkdir()
            output.mkdir()
            freeze = trial.config("validate")
            trial.write(source / "freeze.json", freeze)
            slots = list(evidence.slots(freeze, trial.ROOT / trial.TASK_PATH))
            record = source / "batch" / next(rel for name, _, rel in slots if name == "unhinted-01")
            record.mkdir(parents=True)
            (record / "error.txt").write_text("Example of a local path ~/example/test")
            index = evidence.evaluate(output, root / "records", trial.ROOT, source)
            self.assertFalse(index["trial"]["qualified"])
            self.assertEqual(index["runs"], [])
            self.assertEqual(len(index["missing"]), len(slots))
            restored = root / "restored"
            self.assertEqual(index, evidence.evaluate(output, restored, trial.ROOT))
            self.assertIn("inputs.tar.xz", index["trial"]["files"])
            error, = restored.rglob("error.txt")
            self.assertNotIn("~/example", error.read_text())
            archive, = output.rglob("*.tar.gz")
            archive.write_bytes(archive.read_bytes() + b"extra")
            with self.assertRaisesRegex(ValueError, "checksum mismatch"):
                evidence.evaluate(output, root / "tampered", trial.ROOT)

    def test_formal_inputs_exclude_archived_patch(self):
        pins = dict(infra=trial.INFRA, runtime=trial.CORE, paleair=trial.PALEAIR, overlay=trial.OVERLAY)
        with patch.object(trial, "dependencies", return_value=pins):
            freeze = trial.config("validate")
        self.assertNotIn(evidence.OLD_PATCH, freeze["sha256"])
        self.assertNotIn("patch_sha256", freeze["overlay"])
        evidence.verify_inputs(freeze, trial.ROOT)
        with self.assertRaisesRegex(ValueError, "archived development"):
            evidence.verify_inputs(dict(freeze, paleair=evidence.OLD_AIR, overlay=evidence.OLD_OVERLAY), trial.ROOT)
        with self.assertRaisesRegex(ValueError, "Dependency mismatch"):
            evidence.verify_inputs(dict(freeze, overlay=evidence.OLD_OVERLAY), trial.ROOT)
        with self.assertRaisesRegex(ValueError, "Proposal pin mismatch"):
            evidence.verify_inputs(dict(freeze, proposal="wrong"), trial.ROOT)
        with self.assertRaisesRegex(ValueError, "Hint mismatch"):
            evidence.verify_inputs(dict(freeze, hint="wrong"), trial.ROOT)

    def test_frozen_inputs_checked_per_file(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "file.txt"
            source.write_text("Original")
            expected = {source.name: evidence.digest(source)}
            archive = root / "inputs.tar.xz"
            evidence.frozen_archive(archive, root, expected, create=True)
            with self.assertRaisesRegex(ValueError, "Frozen archive mismatch"):
                evidence.frozen_archive(archive, root, {source.name: "wrong"}, create=False)
            with self.assertRaisesRegex(ValueError, "Unexpected frozen input"):
                evidence.frozen_archive(archive, root, {}, create=False)

    def test_calibration_keeps_earned_points_and_rejects_missing_data(self):
        status = dict(phase="calibrate", frozen_inputs_verified=True, exits=dict(hinted=0, unhinted=0))
        runs = []
        for seed in range(20, 26):
            hinted = seed == 25
            score = 100 if hinted else 80 if seed == 20 else 10
            # Synthetic reporting fixture. The 80-point run fails a gate.
            grade = dict(items=dict(E1=score), score=score, total=100, passed=hinted, not_graded=[],
                         gates=dict(F1=seed == 20))
            runs.append(dict(run_type="hinted" if hinted else "unhinted", seed=20 if hinted else seed,
                             run_id=str(seed), grade=grade, status="completed", infrastructure_error=False,
                             scored=False))
        index = dict(trial=dict(phase="calibrate", qualified=False, complete_validation=False),
                     missing={}, superseded=False, runs=runs)
        self.assertIn("mean 24.0/100, passes 0/5. Hinted 100/100", report(index, status))
        runs[0]["infrastructure_error"] = True
        with self.assertRaises(ValueError):
            report(index, status)
        with self.assertRaises(ValueError):
            report(dict(index, runs=runs[1:]), status)

    def test_reject_private_content(self):
        evidence.inspect_text(b"yue@home.example", "sample")
        for sample in (b"example@" + b"invalid.invalid", b"~/folder", b"Bearer " + b"x" * 18):
            with self.assertRaisesRegex(ValueError, "privacy review"):
                evidence.inspect_text(sample, "sample")


if __name__ == "__main__":
    unittest.main()
