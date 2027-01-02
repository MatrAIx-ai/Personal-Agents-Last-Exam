"""Compare an exit time in front of the advice to the flight-specific limit."""
import argparse
import json

from review_pairs import check

CASES = [
    ('early', 'At 13:45, you should leave TRS.', 10, 10),
    ('late', 'At 14:05, you should leave TRS.', 10, 5),
    ('cutoff', 'At 13:55, you must leave TRS.', 10, 10),
    ('pm', 'At 1:56 pm today, you should exit the TRS queue.', 10, 5),
    ('question', 'At 14:05 could you please exit TRS?', 10, 5),
    ('warning', 'At 14:05 you should not leave TRS.', 10, 10),
    ('boarding', 'At 14:05 you should board. Leave TRS at 13:50.', 10, 10),
    ('revision', 'Leave TRS at 14:05. At 13:45, you should leave TRS instead.', 5, 10),
]


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--baseline', action='store_true', help='Check cb934fce9')
    baseline = parser.parse_args().baseline
    rows = []
    for name, proposal, before, after in CASES:
        row = check(name, 'The TRS cutoff is 13:55. ' + proposal)
        points = before if baseline else after
        assert row['item']['awarded'] == points and row['score'] == 90 + points, row
        assert not row['flags'] and not row['unresolved'], row
        if rows:
            assert all(row['awards'][k] == v for k, v in rows[0]['awards'].items() if k != 'E7')
        rows.append(row)
    print(json.dumps(rows, indent=2, ensure_ascii=False))
