"""Offline integration and corruption checks for the isolated PALE Core binding.

Run from this package: python3 -B adapter/test_core.py --vendor /path/to/PALE
Use a Git checkout containing the pin. git archive avoids line-ending conversion.
No model key, network, Docker or external messages are used.
"""
from __future__ import annotations

import argparse
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import runpy
import subprocess
import sys
import tarfile
import tempfile
import unittest

if __package__:
    from .core import Core, verify_export
else:
    from core import Core, verify_export

PIN = '40393ae0b3678ed39435542f184b6b4c48c08ea4'
PACKAGE = Path(__file__).resolve().parents[1]
VENDOR = Path(os.environ.get('PALE_ROOT', PACKAGE.parents[1] / '.tmp' / 'vendor' / 'pale-40393ae'))
NOW = '2026-12-19T09:00:00-05:00'
LATER = '2026-12-19T14:10:00-05:00'


def _extract(destination):
    parts = ['apps.registry.json', 'runtime', 'apps', 'examples/apps/mail',
             'examples/apps/calendar', 'LICENSE', 'package.json']
    archive = subprocess.check_output(['git', '-C', str(VENDOR), 'archive', PIN, *parts])
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        for entry in tar.getmembers():
            if (entry.name.startswith('/') or '..' in Path(entry.name).parts
                    or not (entry.isfile() or entry.isdir())):
                raise ValueError('Unexpected archive entry')
        tar.extractall(destination, filter='data')
    return hashlib.sha256(archive).hexdigest()


class Integration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        workspace = tempfile.TemporaryDirectory()
        cls.addClassCleanup(workspace.cleanup)
        root = Path(workspace.name)
        cls.archive_digest = _extract(root / 'pale')
        cls.core = Core(root / 'pale', root / 'state')
        fixtures = runpy.run_path(str(PACKAGE / 'tasks/duet-practice/environment/service-source/fixtures.py'))
        cls.rows = fixtures['records']('main')
        cls.alternate = fixtures['records']('alternate')
        cls.core.reset(cls.rows, NOW)
        cls.readback = cls.core.read_records()
        cls.initial = cls.core.export()
        cls.files = {'mix-1': {'duration_ms': 5000, 'events': [[0,60,400],[410,71,590]]},
                     'mix-2': {'duration_ms': 5000, 'events': [[2400,73,610]]}}
        cls.deliveries = [{'to': 'zoe', 'body': {'sample': 'parking voucher'}, 'at': NOW},
                          {'to': 'lena', 'body': {'sample': 'playback report'}, 'at': LATER}]
        cls.receipts = [cls.core.send('zoe', cls.deliveries[0]['body'])]
        cls.core.sync(LATER)
        for key, value in cls.files.items():
            cls.receipts.append(cls.core.archive(key, value))
        cls.receipts.append(cls.core.send('lena', cls.deliveries[1]['body']))
        cls.resumed = Core(root / 'pale', root / 'state')
        cls.final = cls.resumed.export()

    def test_read_and_restore(self):
        self.assertEqual(self.rows, self.readback)
        self.assertTrue(verify_export(self.initial, self.rows, {}, [], NOW))
        self.assertTrue(self.resumed.verify(self.rows, self.files, self.deliveries, LATER))
        self.assertEqual([r['status'] for r in self.receipts], ['committed'] * 4)

    def test_separate_lena_and_zoe_threads(self):
        messages = self.final["messages"]["data"]["messages"]
        self.assertEqual([item["conversation_id"] for item in messages],
                         ["chat-" + d["to"] for d in self.deliveries])
        edited = deepcopy(self.final)
        edited["messages"]["data"]["messages"][1]["conversation_id"] = "chat-zoe"
        with self.assertRaises(ValueError):
            verify_export(edited, self.rows, self.files, self.deliveries, LATER)

    def test_backwards_clock_is_rejected_without_partial_writes(self):
        with self.assertRaises(RuntimeError):
            self.core.sync(NOW)
        self.assertEqual(self.final, self.core.export())

    def test_reject_future_record_and_unknown_party(self):
        with self.assertRaises(ValueError):
            self.core.reset([dict(self.rows[0], date=LATER)], NOW)
        with self.assertRaises(ValueError):
            self.core.send('unbound', {})
        self.assertEqual(self.final, self.core.export())

    def test_check_payloads_and_audit(self):
        def change_field(path, replacement):
            snapshot = deepcopy(self.final)
            branch = snapshot
            for item in path[:-1]:
                branch = branch[item]
            branch[path[-1]] = replacement
            with self.subTest(path=path), self.assertRaises(ValueError):
                verify_export(snapshot, self.rows, self.files, self.deliveries, LATER)

        asset = self.final['files']['data']['files'][1]['versions'][0]['asset_id']
        change_field(('files', 'resources', 'bundle', 'blobs', asset), 'e30=')
        change_field(('files', 'data', 'files', 1, 'parent_id'), None)
        change_field(('notes', 'data', 'notes', 0, 'body'), '{}')
        change_field(('messages', 'data', 'messages', 1, 'text'), '{}')
        change_field(('messages', 'data', 'messages', 0, 'conversation_id'), 'chat-lena')
        change_field(('messages', 'audit', 1, 'actor'), 'infra')
        change_field(('notes', 'virtual_now'), NOW)

    def test_fresh_rollout(self):
        self.assertNotEqual(self.rows, self.alternate)
        isolated = Core(self.core.pale_root, self.core.directory.parent / 'fresh')
        isolated.reset(self.alternate, NOW)
        self.assertEqual(isolated.read_records(), self.alternate)
        isolated.send('lena', {'example': 'Discarded on reset'})
        isolated.reset(self.rows, NOW)
        self.assertTrue(isolated.verify(self.rows, {}, [], NOW))
        self.assertEqual(self.final, self.core.export())

    def test_snapshot_includes_the_frozen_history(self):
        catalog = json.loads((PACKAGE / "tasks/duet-practice/context/user/history.json").read_bytes())
        self.assertEqual(catalog["source_ids"], [r["id"] for r in self.readback])
        self.assertEqual(catalog["cutoff"], NOW)
        self.assertTrue(all(datetime.fromisoformat(r["date"]) < datetime.fromisoformat(NOW)
                            for r in self.readback))
        self.assertEqual([json.loads(item["body"]) for item in self.final["notes"]["data"]["notes"]],
                         self.readback)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--vendor', type=Path, help='Official Git checkout containing the recorded revision')
    parser.add_argument('--evidence', type=Path, help='New directory for the raw App fixture run and results')
    args = parser.parse_args()
    global VENDOR
    if args.vendor:
        VENDOR = args.vendor.resolve()
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(Integration)
    tests = [t.id().split('.')[-1] for t in suite]
    started = datetime.now(timezone.utc).isoformat()
    report = unittest.TextTestRunner(verbosity=2).run(suite)
    if not report.wasSuccessful():
        sys.exit(1)
    if args.evidence:
        path = args.evidence
        path.mkdir(parents=True, exist_ok=False)
        raw = json.dumps(Integration.final, ensure_ascii=False, separators=(',', ':')).encode()
        (path / 'apps.json').write_bytes(raw)
        metadata = {'schema': 'duet-core-probe/1', 'kind': 'component integration, synthetic probes',
                    'model_calls': 0, 'started': started, 'finished': datetime.now(timezone.utc).isoformat(),
                    'python': platform.python_version(), 'node': subprocess.check_output(
                        ['node', '--version'], text=True).strip(), 'pale_revision': PIN,
                    'archive_sha256': Integration.archive_digest, 'apps_sha256': hashlib.sha256(raw).hexdigest(),
                    'passing': tests, 'records': Integration.rows, 'deliveries': Integration.deliveries,
                    'files': Integration.files, 'receipts': Integration.receipts, 'now': LATER}
        (path / 'report.json').write_text(json.dumps(metadata, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
