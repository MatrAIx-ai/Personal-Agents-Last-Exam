"""Offline unit tests. All fixtures are synthetic and ephemeral."""
import gzip
import json
from pathlib import Path
import tempfile
import unittest

import batch


class BatchChecks(unittest.TestCase):
    def test_thresholds(self):
        def trial(score, hint=False, passed=False):
            return dict(status='complete', mode='hinted-validation' if hint else 'unhinted-validation',
                        calculator_image='fixture', final={'pass': int(passed), 'score': score})

        def goal(*runs, phase='validation', missing=()):
            return batch.statistics(runs, phase, missing)['meets_requested_batch']

        ok = trial(100, True, True)
        plain = [trial(30)] * 4
        self.assertTrue(goal(*plain, trial(29), ok))
        self.assertFalse(goal(*plain, trial(30), ok))
        self.assertFalse(goal(*plain, trial(29), ok, phase='development'))
        self.assertFalse(goal(*plain, trial(29), ok, missing=['plain-1']))
        self.assertFalse(goal(*plain, trial(29), ok, trial(100, True, False)))
        self.assertFalse(goal(*plain, trial(29), trial(99, True, True)))
        self.assertFalse(goal(*plain, trial(29), trial(100, False, True), ok))
        self.assertFalse(goal(*plain, dict(status='execution_error'), ok))

    def test_private_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp) / 'trace.json.gz'
            for marker in ('/Users/fixture', '/private/tmp/test', 'Bearer test', 'auth.json', 'api_key'):
                with self.assertRaises(ValueError):
                    batch.save(f, dict(text=marker))
                self.assertFalse(f.exists())
            events = [
                dict(type='thread.started', thread_id='hidden'),
                dict(type='item.completed', item=dict(type='reasoning', text='hidden')),
                dict(type='item.completed', item=dict(type='agent_message', text='visible')),
                dict(type='turn.completed', usage={}),
            ]
            f.write_bytes(gzip.compress(('\n'.join(map(json.dumps, events))).encode()))
            ids = set()
            out = batch.trace(f, set(), ids, True)
            self.assertNotIn('hidden', repr(out))
            self.assertIn('visible', repr(out))
            with self.assertRaises(ValueError):
                batch.trace(f, set(), ids, True)

    def test_resubmitted_reads(self):
        start = dict(type='thread.started', thread_id='single')
        end = dict(type='turn.completed', usage={})
        def read(key, path, complete=False, tool='files.read'):
            item = dict(type='mcp_tool_call', id=key, tool=tool, server='files', arguments={'id':path},
                        status='completed' if complete else 'in_progress', result={'content':['ok']} if complete else None)
            return dict(type='item.completed' if complete else 'item.started', item=item)
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / 'read.jsonl.gz'
            def attempt(*calls):
                p.write_bytes(gzip.compress(('\n'.join(map(json.dumps,[start,*calls,end]))).encode()))
                return batch.trace(p, {'files'}, set(), True)
            old = read(1,'a')
            later = [read(2,'a'),read(2,'a',True)]
            events, calls, usage = attempt(old,*later)
            self.assertEqual(events[0]['later_matching_read_index'], 1)
            self.assertEqual(events[0]['status'], 'in_progress')
            self.assertEqual(calls, {'files.read':1})
            for bad in [[old], [read(1,'b'),*later], [*later,old], [old,read(3,'a'),*later],
                        [read(1,'a',tool='files.write'),*later], [old,read(3,'z',tool='files.write'),
                        read(3,'z',True,'files.write'),*later]]:
                with self.assertRaises(ValueError):
                    attempt(*bad)

    def test_recovered_rate_limit(self):
        started = dict(type='thread.started', thread_id='unique')
        retry = dict(type='error', message='Reconnecting... 2/5 (exceeded retry limit, last status: 429 Too Many Requests)')
        done = dict(type='turn.completed', usage={})
        action = dict(type='item.completed', item=dict(type='agent_message', text='visible'))
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp) / 'trace.json.gz'
            def run(*events):
                f.write_bytes(gzip.compress(('\n'.join(map(json.dumps, events))).encode()))
                return batch.trace(f, set(), set(), True)
            self.assertEqual(run(started, retry, action, done)[0][0]['status'], 429)
            for items in ([retry], [action, retry, done], [done, retry], [retry, done, done],
                          [dict(type='turn.failed'), done], [dict(type='error', message='other'), done]):
                with self.assertRaises(ValueError):
                    run(started, *items)

    def test_receipts(self):
        def outcome(stamp, sent):
            return batch.comparable(dict(deliveries=[dict(committed_at=stamp, sent_at=sent)]))
        a = '2026-01-01T00:00:00Z'
        b = '2026-01-02T00:00:00Z'
        self.assertEqual(outcome(a, a), outcome(b, a))
        self.assertNotEqual(outcome(a, a), outcome(b, b))
        with self.assertRaises(ValueError):
            outcome('invalid', a)


if __name__ == '__main__':
    unittest.main()
