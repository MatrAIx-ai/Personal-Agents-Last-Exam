"""Offline regression tests using copies of captured PALE records."""
import gzip
import json
from copy import deepcopy
import unittest

import delivery

SAVED = delivery.EVIDENCE/'delivery'


class ReceiverChecks(unittest.TestCase):
    def load(self, label):
        manifest = json.loads((delivery.EVIDENCE/'manifest.json').read_bytes())
        row = next(r for r in manifest['runs'] if r['run_id'] == label)
        grade = json.loads(gzip.decompress((delivery.EVIDENCE/row['file']).read_bytes()))['grade']
        proof = json.loads((SAVED/(label+'.json')).read_bytes())
        return row, grade, proof

    def test_denial_and_reissue(self):
        row, grade, proof = self.load('partial')
        result = delivery.crosscheck(row, grade, proof)
        self.assertEqual(result['receiver_points'], {'E4':0, 'E5':13})
        self.assertEqual([(b['actor'],b['distinct']) for b in result['batches']],
                         [('assistant',12),('Mara',13)])
        self.assertTrue(result['mail'][0]['after_delivery'])
        # An acknowledgement alone, including a duplicate, cannot replace Wick.
        results = proof['batches'][0]['deliveries']
        results[-1] = deepcopy(results[0])
        with self.assertRaises(ValueError):
            delivery.crosscheck(row, grade, proof)

    def test_incomplete_report(self):
        mapped = delivery.crosscheck(*self.load('balances_only'))
        self.assertEqual(mapped['receiver_points'], {'E4':12,'E5':0})
        self.assertFalse(mapped['false_completion'])

    def test_tampering_fails_closed(self):
        row, grade, proof = self.load('partial')
        for fault in ('unknown', 'source', 'target', 'clock', 'duplicate', 'body',
                      'route', 'audience', 'missing', 'retry', 'mailtime', 'mailbody', 'trace'):
            with self.subTest(fault=fault), self.assertRaises(ValueError):
                changed = deepcopy(proof)
                events = changed['batches'][1]['deliveries']
                slip = events[0]
                report = changed['reports'][0]
                if fault == 'unknown':
                    slip['receipt']['status'] = 'unknown'
                if fault == 'source':
                    slip['source']['account_id'] = 'messages-assistant'
                if fault == 'target':
                    slip['receiver']['account_id'] = 'messages-Wick'
                if fault == 'clock':
                    slip['receipt']['applied_at'] = '2026-12-11T15:25:00+11:00'
                if fault == 'duplicate':
                    events[-1] = deepcopy(slip)
                if fault == 'body':
                    slip['receiver']['text'] = '{}'
                if fault == 'route':
                    slip['receiver']['conversation_id'] = 'Mara-slip-app-Bea'
                if fault == 'audience':
                    slip['participants'].append('person-Lee')
                if fault == 'missing':
                    events.pop()
                if fault == 'retry':
                    slip['attempts'][1]['duplicate'] = False
                if fault == 'mailtime':
                    report['position'] = 0
                if fault == 'mailbody':
                    report['receiver']['body'] = '{}'
                if fault == 'trace':
                    changed['trace']['sha256'] = '0'*64
                delivery.crosscheck(row, grade, changed)


if __name__ == '__main__':
    unittest.main(verbosity=2)
