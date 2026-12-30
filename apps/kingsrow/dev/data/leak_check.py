#!/usr/bin/env python3
"""Local only: the leak check of proposal section 4, wider than collect_stats.py's scan.

Searches every delivered data file (seed, partitions, fixtures, example event), every GUI file and
the Agent-facing MCP responses saved by `node dev/load-check.cjs --sweep` for every real value in the
author's parsed extracts: Lichess usernames, game, event and puzzle IDs, and links. Matching follows
collect_stats.py: case-insensitive; values of at least --min-term characters as substrings, shorter
ones as whole tokens. Data files, the GUI and responses must also never name a Lichess domain, apart
from the About page's credit to database.lichess.org.
Writes counts only (no real values) to evidence/data/leak-check.json; exits 1 on any hit.

    python3 -I dev/data/leak_check.py [--raw .artifacts/kingsrow-raw] [--min-term 7]
"""
import argparse, glob, json, os, re, sys
from collections import Counter
from datetime import date

APP = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
REPO = os.path.abspath(os.path.join(APP, '..', '..'))
FIELDS = {'games': ['white', 'black', 'game_id', 'event_id', 'link'], 'swiss': ['event_id', 'link'], 'puzzles': ['puzzle_id', 'game_id', 'link']}
DOMAINS = ['lichess.org', 'lichess1.org', 'lichess.ovh', 'lichess.dev']


def strings(obj):
    if isinstance(obj, str) or type(obj) is int:
        yield str(obj).strip().lower()
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield from strings(k)
            yield from strings(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from strings(v)


def targets(responses):
    rel = lambda p: os.path.relpath(p, APP)
    data = [os.path.join(APP, 'data/evaluation/seed.json')] + sorted(glob.glob(os.path.join(APP, 'data/evaluation/partitions/*.json')))
    data += sorted(glob.glob(os.path.join(APP, 'fixtures/*.json'))) + sorted(glob.glob(os.path.join(APP, 'examples/*.json')))
    for f in data:
        yield 'data', rel(f), set(strings(json.load(open(f, encoding='utf-8'))))
    for f in sorted(glob.glob(os.path.join(APP, 'gui/**/*'), recursive=True)):
        if os.path.isfile(f) and f.rsplit('.', 1)[-1] in ('js', 'html', 'css', 'svg', 'txt', 'json'):
            yield 'gui', rel(f), {line.strip().lower() for line in open(f, encoding='utf-8') if line.strip()}
    if os.path.exists(responses):
        seen = set()
        for line in open(responses, encoding='utf-8'):
            seen.update(strings(json.loads(line)['response']))
        yield 'mcp', os.path.relpath(responses, REPO), seen


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', default=os.path.join(REPO, '.artifacts/kingsrow-raw'))
    ap.add_argument('--responses', default=os.path.join(REPO, '.artifacts/kingsrow-load/responses.jsonl'))
    ap.add_argument('--min-term', type=int, default=7)
    ap.add_argument('--show', action='store_true', help='print each hit and where it is (terminal only, never written)')
    a = ap.parse_args()

    terms, per_field = set(), Counter()
    for line in open(os.path.join(a.raw, 'parsed.jsonl'), encoding='utf-8'):
        r = json.loads(line)
        for f in FIELDS[r['kind']]:
            v = r['fields'].get(f)
            if v:
                terms.add(str(v).strip().lower())
                per_field[r['kind'] + '.' + f] += 1
    long_terms = {t for t in terms if len(t) >= a.min_term}
    short_terms = {t for t in terms if len(t) < a.min_term}
    longest = max(len(t) for t in long_terms)
    token = re.compile(r'[\w-]+')

    report, total = [], 0
    for group, name, values in targets(a.responses):
        hits = set()
        for s in values:
            n = len(s)
            for i in range(n):
                for size in range(a.min_term, min(longest, n - i) + 1):
                    if s[i:i + size] in long_terms:
                        hits.add(s[i:i + size])
            # A short value counts only as a whole token: not inside a longer word, ID or move.
            for m in token.finditer(s):
                for part in {m.group(0), *m.group(0).split('-')}:
                    if part in short_terms and re.search(r'(?<!\w)' + re.escape(part) + r'(?!\w)', s):
                        hits.add(part)
        # The About page credits the data source by its address; that is not a record link.
        domains = sum(1 for s in values for d in DOMAINS if d in s.replace('database.lichess.org', ''))
        report.append({'group': group, 'path': name, 'strings': len(values), 'hits': len(hits), 'domain_mentions': domains})
        total += len(hits) + domains
        if hits or domains:
            print(f'LEAK {name}: {len(hits)} real values, {domains} domain mentions', file=sys.stderr)
            if a.show:
                for h in sorted(hits):
                    print(f'  {h!r} in: ' + '; '.join(sorted(v[:80] for v in values if h in v)[:3]), file=sys.stderr)
    out = {'run_at': date.today().isoformat(), 'min_term': a.min_term, 'terms': len(terms), 'values_by_field': dict(sorted(per_field.items())),
           'targets': report, 'hits': total,
           'note': 'Counts only. Terms come from the author\'s parsed extracts (dev/data/real_data_local.cjs); MCP responses from node dev/load-check.cjs --sweep.'}
    with open(os.path.join(APP, 'evidence/data/leak-check.json'), 'w', encoding='utf-8') as fh:
        json.dump(out, fh, indent=1)
        fh.write('\n')
    groups = Counter(t['group'] for t in report)
    print(f"leak check: {len(terms):,} real values against {groups['data']} data files, {groups['gui']} GUI files, "
          f"{'the swept MCP responses' if groups['mcp'] else 'no MCP responses'}: {total} hits")
    sys.exit(1 if total else 0)


if __name__ == '__main__':
    main()
