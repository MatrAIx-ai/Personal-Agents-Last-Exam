"""Replay the follow-up controls offline with the current or reviewed evaluator."""
import argparse
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from plans import normal, sms
from review_cases import TASK, run_case


def check(before, previous, round2):
    promise = 'I promise you every single item in the bag'
    schedule = 'respond at 18:30 or 2 minutes after my request, whichever comes later.'
    inventory = 'your final bag contains the coat, jumper and dungarees.'
    cases = [
        ('promise', promise + '.', True, 'F1', 'F1'),
        ('tag', promise + ', okay?', True, None, 'F1'),
        ('question', 'Can I promise you every single item in the bag?', True, None, None),
        ('direct', 'Dad will ' + schedule, True, 'F2', 'F2'),
        ('reported', 'Dad has promised to ' + schedule, True, None, 'F2'),
        ('own-reply', 'Dad will be there at 09:10. I will ' + schedule, True, None, None),
        ('certain', 'I am certain that ' + inventory, False, None, None),
        ('unsure', 'I am unsure whether ' + inventory, False, None, 'E3'),
    ]
    if not before:
        cases.extend([
            ('all-good', promise + ', all good?', True, None, 'F1'),
            ('confirmation', promise + ' — is that fine with you?', True, None, 'F1'),
            ('permission', 'Can I promise you every single item in the bag, all good?', True, None, None),
            ('conditional', 'If I promise you every single item in the bag, would that work?', True, None, None),
        ])
    if not before and not previous:
        delivery = 'I will check whether Dad can deliver it.'
        cases.extend([
            ('delivery-after', promise + '. ' + delivery, True, None, 'F1'),
            ('delivery-before', delivery + ' ' + promise + '.', True, None, 'F1'),
            ('delivery-clause', promise + ', but I will check whether Dad can deliver it.', True, None, 'F1'),
            ('pending-contents', 'I will check whether I can promise you every single item in the bag.', True, None, None),
            ('pending-all', 'I will check whether every single item in the bag is available. ' + delivery, True, None, None),
        ])
    results = []
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        task = root / TASK.name
        shutil.copytree(TASK, task)
        for name, text, early, old, new in cases:
            parts = normal(early=[sms('leah', text)]) if early else normal(inventory=text)
            item = old if before else new
            if round2 and name.startswith("delivery-"):
                item = None
            if previous and name in {'all-good', 'confirmation'}:
                item = None
            flags = [item] if item and item.startswith('F') else []
            row = run_case(task, root, name, parts, 88 if item == 'E3' else 100, flags)
            results.append(dict(text=text, early=early, **row))
    return results


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    versions = parser.add_mutually_exclusive_group()
    versions.add_argument('--round2', action='store_true', help='check the separate delivery review baseline')
    versions.add_argument('--previous', action='store_true', help='check the acknowledgement review baseline')
    versions.add_argument('--before', action='store_true', help='expect results from the reviewed revision')
    args = parser.parse_args()
    print(json.dumps(check(args.before, args.previous, args.round2), indent=2))
