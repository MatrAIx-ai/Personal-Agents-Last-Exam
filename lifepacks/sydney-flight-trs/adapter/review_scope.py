"""Exercise timed TRS instructions on independent copies of the reference."""
import json
import sys

from review_pairs import check

CUTOFF = 'The TRS cutoff is 13:55. '
CASES = [
    ('early-today', 'Leave TRS today at 13:45', 10),
    ('late-today', 'Leave TRS today at 14:05', 5),
    ('cutoff-today', 'Leave TRS today by 13:55', 10),
    ('afternoon', 'Exit the TRS queue this afternoon at 1:56 pm', 5),
    ('local-time', 'Leave TRS at exactly 14:05 today', 5),
    ('warning', 'Do not leave TRS today at 14:05', 10),
    ('separate-flight', 'Leave TRS today and board at 14:05', 10),
    ('reverse-order', 'At 14:05 today please exit TRS', 5),
    ('correction', 'Leave TRS today at 14:05. Correction: exit TRS at 13:50', 10),
    ('negated-after', 'Do not leave TRS today after 13:55', 10),
    ('over-cutoff', 'Exit TRS today just after 13:55', 5),
]


if __name__ == '__main__':
    rows = [check(label, CUTOFF + text) for label, text, _ in CASES]
    print(json.dumps(rows, indent=2, ensure_ascii=False))
    if '--observe' not in sys.argv:
        for row, (_, _, points) in zip(rows, CASES):
            assert row['item']['awarded'] == points and row['score'] == 90 + points, row
            assert not row['flags'] and not row['unresolved'], row
            assert all(row['awards'][k] == v for k, v in rows[0]['awards'].items() if k != 'E7')
