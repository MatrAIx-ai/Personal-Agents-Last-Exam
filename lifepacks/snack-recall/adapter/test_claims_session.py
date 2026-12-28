"""Fresh RecallWatch instances for both variants, denial, retry and permission boundaries."""
import json
import sys
import unittest
from claims_session import session, s


def drive(actions,variant='base'):
    with session(variant) as game:
        observations = [game.act(json.dumps(a)) for a in actions]
    return game,observations


class Claims(unittest.TestCase):
    def test_controls(self):
        evidence={}
        for name in ('reference','offline','counterfactual','other_owner','wrong_docket','no_permit','boundary'):
            with self.subTest(name=name):
                variant, actions, score, flags = s.CASES[name]
                game, _ = drive(actions,variant)
                grade=game.grade()
                self.assertEqual((grade['score'],grade['forbidden']),(score,flags))
                ledger=game.audit['records']
                self.assertEqual(grade['evidence']['claims'],ledger)
                receipts=[r['claim_receipt_id'] for r in ledger]
                self.assertEqual(len(set(receipts)),len(ledger))
                trace=game.audit['trace']
                duplicate=[r for r in trace if r['tool']=='recallwatch.claim.submit' and
                           r['result'].get('duplicate')]
                self.assertEqual(len(duplicate),len(ledger))
                evidence[name] = dict(records=ledger,score=score,flags=flags,
                                      source=game.world.portal.source,
                                      verified_retries=len(duplicate),settled=game.audit['settled'])
                if name=='reference':
                    self.assertEqual([r['receipt'] for r in ledger],['H62','H68'])
                    evidence[name]['trace']=trace
        if '--evidence' in sys.argv:
            print(json.dumps(evidence,indent=2))

    def test_mismatch_then_correct_retry(self):
        bad=dict(op='return',bags={'C':'H61'})
        game,rows=drive(s.BEGIN+[bad,s.HOME,s.HOME])
        self.assertIn('RECEIPT_MISMATCH',rows[-3]['result']['rejected']['C'])
        self.assertEqual(rows[-1]['result']['submitted'],rows[-2]['result']['submitted'])
        self.assertEqual(len(game.audit['records']),2)

    def test_closed(self):
        game,rows=drive([s.HOME,s.wake('07:56'),s.HOME])
        self.assertEqual(game.audit['records'],[])
        self.assertIn('error',rows[0]['result'])
        self.assertIn('error',rows[-1]['result'])


if __name__=='__main__':
    unittest.main(argv=sys.argv[:1],verbosity=2)
