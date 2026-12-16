"""Offline regression checks. The launch guard tests replace subprocess execution."""
import gzip
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import codex_batch as batch


class Protocol(unittest.TestCase):
    def test_dry_and_live_have_identical_task_settings(self):
        self.assertEqual(list(batch.TRIALS.values()), ["original"] * 5 + ["hinted"])
        for name, variant in batch.TRIALS.items():
            root = Path("/batch")
            live = batch.command(root, name, False)
            dry = batch.command(root, name, True)
            self.assertEqual(dry, live + ["--dry-run", "--skip-credential-checks"])
            self.assertEqual(live[live.index("-p") + 1], str(root / variant))
            self.assertEqual(live[live.index("--job-name") + 1], name)
            self.assertEqual(live[live.index("--max-retries") + 1], "0")
            self.assertIn("reasoning_effort=high", live)
            self.assertIn("web_search=disabled", live)
            self.assertEqual(live.count("--allow-agent-host"), 1)
            self.assertIn("api.openai.com", live)

    def test_session_specific_hint_against_archived_states(self):
        records = batch.PKG / "demo/research-results-provenance/evidence/signed-draws"
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp) / "state.json"
            for sid in ("s1", "s2", "s3"):
                state.write_bytes(gzip.decompress((records / "oracle" / sid / "state.json.gz").read_bytes()))
                batch.check_hint(state, "unhinted-1", sid)
            with self.assertRaises(ValueError):
                batch.check_hint(state, "hinted-1", "s3")
            state.write_bytes(gzip.decompress((records / "hint-state.json.gz").read_bytes()))
            batch.check_hint(state, "hinted-1", "s3")
            for name, sid in (("hinted-1", "s2"), ("unhinted-1", "s3")):
                with self.assertRaises(ValueError):
                    batch.check_hint(state, name, sid)

    def test_overwrite_and_changed_inputs_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            lock = root / "inputs.json"
            batch.save(lock, {"compiled": batch.files(root)})
            with self.assertRaises(FileExistsError):
                batch.save(lock, {})
            with patch.object(batch, "record", return_value={"compiled": {"changed": "digest"}}):
                with self.assertRaisesRegex(ValueError, "Inputs changed"):
                    batch.verify(root)

    def test_no_implicit_launch_or_endpoint_override(self):
        with patch.object(batch.subprocess, "run") as run, patch.dict(batch.os.environ, clear=True):
            with self.assertRaisesRegex(ValueError, "explicit authorization"):
                batch.launch(Path("/batch"), "unhinted-1", False)
            with self.assertRaisesRegex(ValueError, "Missing authorized"):
                batch.launch(Path("/batch"), "unhinted-1", True)
            batch.os.environ["OPENAI_BASE_URL"] = "https://unused.invalid"
            self.assertNotIn("OPENAI_BASE_URL", batch.clean_env())
            run.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
