"""Freeze and attempt-accounting regressions; temporary inputs and no API calls."""
from contextlib import ExitStack, redirect_stdout
import importlib.util
import io
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch

from scripts import run_harbor_v6 as controller


HARBOR_AVAILABLE = importlib.util.find_spec("harbor") is not None


class TemporaryFreeze:
    def __init__(self):
        self.stack = ExitStack()
        self.root = Path(self.stack.enter_context(tempfile.TemporaryDirectory(prefix="v6-freeze-unit-")))
        self.plan = self.root / "plan-source.json"
        self.source = self.root / "module.py"
        self.source.write_text("VALUE = 'frozen'\n", encoding="utf8")
        self.hint = self.root / "hint.txt"
        self.hint.write_text("history source", encoding="utf8")
        self.package = self.root / "package"
        self.package.mkdir()
        (self.package / "manifest.json").write_text(json.dumps({
            "id": "unit-v6", "version": "6.0.0", "tasks": ["station-change-luggage"],
            "dependencies": {"core": "fixed-version"},
            "files": {"instruction.md": "original-hash", "demo/evidence/manifest.json": "old-evidence-hash"},
        }), encoding="utf8")
        self.build = self.root / "build"
        for variant in ("stored", "defer"):
            task = self.build / variant / "task.toml"
            task.parent.mkdir(parents=True)
            task.write_text('schema_version = "1.4"\n', encoding="utf8")
        self.plan.write_text(json.dumps({
            "hint_file": "hint.txt", "model": "gpt-6-astra", "base_url": "https://example.invalid/v1",
            "agent_import_path": "integration.harbor_v6_agent:LuggageResponsesAgent",
            "run_order": [f"stored-unhinted-{i:02d}" for i in range(1, 6)] +
                         ["stored-hinted-01", "defer-unhinted-01", "defer-hinted-01"],
        }), encoding="utf8")
        self.output = self.root / "results"
        for name, value in (("ROOT", self.root), ("PLAN", self.plan), ("PACKAGE", self.package)):
            self.stack.enter_context(patch.object(controller, name, value))
        self.files = [self.source, self.plan, self.hint] + sorted(self.build.rglob("task.toml"))
        self.stack.enter_context(patch.object(controller, "input_files", return_value=self.files))
        self.stack.enter_context(patch.object(controller.Path, "home", return_value=self.root / "native-home"))

    def freeze(self):
        with patch.object(controller.subprocess, "run", side_effect=[
            SimpleNamespace(returncode=1, stdout="", stderr="pip intentionally absent"),
            SimpleNamespace(returncode=0, stdout='{"Server":{"Version":"unit-test"}}', stderr=""),
        ]), patch.object(controller.importlib.metadata, "distributions", return_value=[
            SimpleNamespace(metadata={"Name": "harbor"}, version="0.27.0")
        ]), patch.object(controller.importlib.metadata, "version", return_value="0.27.0"), redirect_stdout(io.StringIO()):
            controller.freeze(self.output, self.build)

    def close(self):
        self.stack.close()


class HarborV6FreezeTests(unittest.TestCase):
    def setUp(self):
        self.workspace = TemporaryFreeze()
        self.addCleanup(self.workspace.close)
        self.workspace.freeze()

    def test_runtime_plan_changes_are_rejected_even_when_sources_are_unchanged(self):
        w = self.workspace
        original = json.loads((w.output / "plan.json").read_text())
        for key, value in (("model", "different-model"), ("run_order", ["stored-hinted-01"])):
            with self.subTest(key=key):
                changed = dict(original, **{key: value})
                (w.output / "plan.json").write_text(json.dumps(changed), encoding="utf8")
                with self.assertRaisesRegex(ValueError, "Runtime plan differs"):
                    controller.verify(w.output)
        (w.output / "plan.json").write_text(json.dumps(original, indent=4), encoding="utf8")
        self.assertTrue(controller.verify(w.output)["before_any_model_call"])

    def test_source_and_frozen_copy_tampering_are_both_detected(self):
        w = self.workspace
        for path in (w.source, w.output / "frozen-inputs/module.py"):
            with self.subTest(path=path.name):
                original = path.read_bytes()
                path.write_bytes(b"changed\n")
                with self.assertRaisesRegex(ValueError, "Frozen inputs changed"):
                    controller.verify(w.output)
                path.write_bytes(original)

    def test_existing_output_is_never_rewritten(self):
        w = self.workspace
        before = (w.output / "freeze.json").read_bytes()
        with self.assertRaisesRegex(ValueError, "Output already exists"):
            controller.freeze(w.output, w.build)
        self.assertEqual((w.output / "freeze.json").read_bytes(), before)

    def test_new_unfrozen_source_is_rejected_by_exact_inventory(self):
        w = self.workspace
        extra = w.root / "added_module.py"
        extra.write_text("NEW = True\n", encoding="utf8")
        w.files.append(extra)
        with self.assertRaisesRegex(ValueError, "Frozen input inventory changed"):
            controller.verify(w.output)

    def test_native_staging_copies_exact_bytes_and_rejects_hash_or_inventory_changes(self):
        w = self.workspace
        frozen = controller.verify(w.output)
        paths, rows = controller.stage_tasks(w.output, frozen)
        self.assertEqual(set(paths), {"stored", "defer"})
        self.assertEqual(len(rows), 2)
        for row in rows:
            self.assertEqual(Path(row["runtime_path"]).read_bytes(), (w.root / row["source"]).read_bytes())
        target = Path(rows[0]["runtime_path"])
        original = target.read_bytes()
        target.write_bytes(b"changed native runtime\n")
        with self.assertRaisesRegex(ValueError, "Staged native task content changed"):
            controller.verify_staged(paths, rows)
        with self.assertRaisesRegex(ValueError, "Native runtime copy differs"):
            controller.stage_tasks(w.output, frozen)
        target.write_bytes(original)
        (paths["stored"] / "unfrozen.py").write_text("injected = True\n", encoding="utf8")
        with self.assertRaisesRegex(ValueError, "Staged native task content changed"):
            controller.verify_staged(paths, rows)

    def test_delivery_manifest_can_add_evidence_without_changing_dependency_contract(self):
        w = self.workspace
        path = w.package / "manifest.json"
        manifest = json.loads(path.read_text())
        manifest["files"]["demo/new-evidence.json"] = "new-evidence-hash"
        manifest["files"]["demo/evidence/manifest.json"] = "completed-evidence-hash"
        path.write_text(json.dumps(manifest), encoding="utf8")
        controller.verify(w.output)
        self.assertNotIn("demo/new-evidence.json", json.loads((w.output / "manifest-at-freeze.json").read_text())["files"])
        manifest["dependencies"]["core"] = "changed-version"
        path.write_text(json.dumps(manifest), encoding="utf8")
        with self.assertRaisesRegex(ValueError, "Package identity, tasks or dependencies changed"):
            controller.verify(w.output)

    def test_delivery_manifest_cannot_delete_or_rewrite_original_runtime_hashes(self):
        w = self.workspace
        path = w.package / "manifest.json"
        original = json.loads(path.read_text())
        for action in ("delete", "rewrite"):
            with self.subTest(action=action):
                changed = json.loads(json.dumps(original))
                if action == "delete":
                    del changed["files"]["instruction.md"]
                else:
                    changed["files"]["instruction.md"] = "different-hash"
                path.write_text(json.dumps(changed), encoding="utf8")
                with self.assertRaises(ValueError):
                    controller.verify(w.output)


@unittest.skipUnless(HARBOR_AVAILABLE, "requires pinned Harbor JobConfig, no actual jobs are launched")
class HarborV6AttemptTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.workspace = TemporaryFreeze()
        self.addCleanup(self.workspace.close)
        self.workspace.freeze()

    async def test_all_eight_planned_attempts_retained_without_retry_and_grouped_by_hint(self):
        w = self.workspace
        configurations = []

        async def create(config):
            configurations.append(config)
            if len(configurations) == 1:
                raise RuntimeError("synthetic infrastructure error")
            result = SimpleNamespace(model_dump=lambda **kwargs: {"synthetic": True})
            return SimpleNamespace(run=AsyncMock(return_value=result))

        with patch("harbor.job.Job.create", side_effect=create), patch.object(controller, "load_api_key") as credentials, redirect_stdout(io.StringIO()):
            await controller.run_batch(w.output)
        credentials.assert_called_once_with()
        attempts = json.loads((w.output / "attempts.json").read_text())
        self.assertEqual(len(configurations), 8)
        self.assertEqual(len(attempts), 8)
        self.assertEqual([a["run_id"] for a in attempts], json.loads(w.plan.read_text())["run_order"])
        self.assertEqual(attempts[0]["status"], "error")
        self.assertEqual([a["pool"] for a in attempts], ["all_unhinted"] * 5 + ["hinted", "all_unhinted", "hinted"])
        self.assertTrue(all("completed_at" in a for a in attempts))
        for config in configurations:
            self.assertEqual(config.n_attempts, 1)
            self.assertEqual(config.n_concurrent_trials, 1)
            self.assertEqual(config.retry.max_retries, 0)
        self.assertTrue((w.output / "batch-completed.json").is_file())
        with patch.object(controller, "load_api_key") as credentials:
            with self.assertRaisesRegex(ValueError, "already started"):
                await controller.run_batch(w.output)
            credentials.assert_not_called()

    async def test_drift_after_completed_job_retains_result_then_invalidates_and_stops(self):
        w = self.workspace

        async def run():
            w.source.write_text("source changed after job completed\n", encoding="utf8")
            return SimpleNamespace(model_dump=lambda **kwargs: {"retained_result": True})

        with patch("harbor.job.Job.create", new=AsyncMock(return_value=SimpleNamespace(run=run))) as factory, \
                patch.object(controller, "load_api_key"), redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, "Frozen inputs changed"):
                await controller.run_batch(w.output)
        self.assertEqual(factory.call_count, 1)
        attempts = json.loads((w.output / "attempts.json").read_text())
        self.assertEqual(len(attempts), 1)
        self.assertEqual(attempts[0]["status"], "invalidated")
        self.assertIn("completed_at", attempts[0])
        self.assertTrue(json.loads((w.output / "stored-unhinted-01-job-result.json").read_text())["retained_result"])
        self.assertEqual(json.loads((w.output / "batch-aborted.json").read_text())["reason"], "frozen_input_drift")
        self.assertFalse((w.output / "batch-completed.json").exists())

    async def test_native_drift_during_job_is_invalidated_before_another_attempt(self):
        w = self.workspace

        async def run():
            staging = json.loads((w.output / "native-staging.json").read_text())
            Path(staging["files"][0]["runtime_path"]).write_text("runtime changed during job\n", encoding="utf8")
            return SimpleNamespace(model_dump=lambda **kwargs: {"retained_result": True})

        with patch("harbor.job.Job.create", new=AsyncMock(return_value=SimpleNamespace(run=run))) as factory, \
                patch.object(controller, "load_api_key"), redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, "Staged native task content changed"):
                await controller.run_batch(w.output)
        self.assertEqual(factory.call_count, 1)
        attempt = json.loads((w.output / "attempts.json").read_text())[0]
        self.assertEqual(attempt["status"], "invalidated")
        self.assertIn("completed_at", attempt)
        self.assertTrue((w.output / "stored-unhinted-01-job-result.json").exists())
        self.assertTrue((w.output / "batch-aborted.json").exists())
        self.assertFalse((w.output / "batch-completed.json").exists())


if __name__ == "__main__":
    unittest.main()
