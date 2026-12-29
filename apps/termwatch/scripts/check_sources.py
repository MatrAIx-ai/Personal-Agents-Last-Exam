"""Verify the public catalogue offline. Optional cache checks exact response bytes."""
import argparse
from collections import Counter
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parent.parent


def read(path):
    return json.loads((ROOT / path).read_bytes())


def ensure(test, key):
    if not test:
        raise ValueError(f"Source mismatch for {key}")


class Rows(HTMLParser):
    """Only data in diff table cells is evidence of a term change."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.rows = []
        self.cell = None

    def handle_starttag(self, tag, attrs):
        ensure(tag in ('tr', 'td', 'div', 'span', 'del', 'ins'), tag)
        if tag == 'tr':
            ensure(not self.stack, tag)
            self.rows.append([])
        elif tag == 'td':
            ensure(self.stack == ['tr'], tag)
            self.cell = [dict(attrs).get('class', ''), '']
            if not self.cell[0]:
                ensure(dict(attrs) == {'colspan': '2'}, tag)
        else:
            ensure(self.cell is not None, tag)
        self.stack.append(tag)

    def handle_data(self, s):
        if self.cell is None:
            ensure(not s.strip(), 'text outside cells')
        else:
            self.cell[1] += s

    def handle_endtag(self, tag):
        ensure(self.stack.pop() == tag, tag)
        if tag == 'td':
            if self.cell[0] != 'diff-marker':
                self.rows[-1].append(self.cell)
            self.cell = None


def validate_diff(c, r, page):
    expected = (page, page, int(r['source']['parent']), int(r['id']))
    ensure((c['fromid'], c['toid'], c['fromrevid'], c['torevid']) == expected, r['id'])
    doc = Rows()
    doc.feed(c['body'])
    doc.close()
    header = ['diff-lineno', r['field'] + ' / ' + r['language']]
    # Wikidata marks an absent side with one nonbreaking space in a spanning cell.
    cells = [['', '\u00a0'] if r[key] is None else [css, r[key]]
             for key, css in [('before', 'diff-deletedline'), ('after', 'diff-addedline')]]
    ensure(not doc.stack and doc.rows == [[header, header], cells], r['id'])


def main(cache):
    data = read('fixtures/evaluation.json')
    sources = read('evidence/data/sources.json')
    labels = read('evidence/data/labels.json')
    catalogue = {i['id']: i['name'] for i in data['items']}
    edits = data['revisions']
    ensure(set(catalogue) == set(sources['metadata']), 'place index')
    ensure({r['id'] for r in edits} == set(sources['comparisons']), 'comparison index')
    counts = Counter()
    candidates = {}
    seen = set()

    def cached(key, digest):
        raw = (cache / (key + '.json')).read_bytes()
        ensure(sha256(raw).hexdigest() == digest, key)
        counts['responses'] += 1
        return json.loads(raw)

    if cache:
        places = cached('places', sources['places']['sha256'])['entities']
        ensure({k: v['labels']['en']['value'] for k, v in places.items()} == catalogue, 'names')
    for q in catalogue:
        ensure(labels[q]['page_sha256'] == sources['places']['sha256'], q)
        if cache:
            meta = cached(q + '-0', sources['metadata'][q]['sha256'])
            page, = meta['query']['pages']
            ensure(page['title'] == q and page['ns'] == 0 and 'continue' not in meta, q)
            for change in page['revisions']:
                counts['metadata'] += 1
                match = re.match(r'^/\* wbset(label|description)-(?:add|set|remove):\d+\|([a-zA-Z-]+) \*/',
                                 change.get('comment', ''))
                if match:
                    candidates[str(change['revid'])] = (q, *match.groups(), change['timestamp'],
                                                         str(change['parentid']), page['pageid'])
    if cache:
        ensure(counts['metadata'] == sources['revisions_examined'], 'revision count')
        ensure(len(candidates) == sources['candidates'], 'candidate count')
        counts['candidates'] = len(candidates)
    for r in edits:
        rid = r['id']
        key = (r['item'], r['field'], r['language'])
        ensure(key not in seen and key[0] in catalogue, rid)
        seen.add(key)
        ensure(labels[rid]['fields'] == ['actor'] and labels[rid]['label'] == 'mixed', rid)
        ensure(labels[rid]['collected_at'] == sources['comparisons'][rid][:10], rid)
        ensure(r['source']['revision'] == rid and r['before'] != r['after'], rid)
        expected_peer = 1 + int(sha256(('editor/' + rid).encode()).hexdigest()[:8], 16) % 31
        ensure(r['actor'] == 'peer' + str(expected_peer), rid)
        for s in (r['before'], r['after']):
            if s is None:
                continue
            ensure(s.strip() == s and len(s) <= 200 and any(ch.isalpha() for ch in s), rid)
            ensure(not re.search(r'[<>{}|@#/\\\[\]]|https?:|www\.|\d{5}|\d+\.\d+\.\d+', s, re.I), rid)
            ensure(all(unicodedata.category(ch) not in ('Cc', 'Cs', 'Cf') for ch in s), rid)
            counts['nonempty_cells'] += 1
        counts[r['field']] += 1
        if cache:
            ensure(candidates[rid][:-1] == (*key, r['at'], r['source']['parent']), rid)
            body = cached(rid, labels[rid]['page_sha256'])['compare']
            validate_diff(body, r, candidates[rid][-1])
            counts['comparisons'] += 1
    print(json.dumps(dict(cache_checked=bool(cache), places=len(catalogue), keys=len(seen),
                          languages=len({x[2] for x in seen}), **counts), indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='Private local folder of original JSON responses')
    main(parser.parse_args().cache)
