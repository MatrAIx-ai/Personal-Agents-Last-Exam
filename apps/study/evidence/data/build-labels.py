#!/usr/bin/env python3
"""Generate/check provenance coverage for every private row and singleton plan."""
import json
import pathlib
import sys
APP = pathlib.Path(__file__).resolve().parents[2]
def get(path):
    return json.loads((APP / path).read_text())
labels = {}
def row(record, source, reason, field='id'):
    key = record[field]
    if key in labels:
        raise ValueError(f'duplicate ID: {key}')
    labels[key] = {'label': 'synthetic', 'source_id': source, 'reason': reason}
def data(obj, source, label):
    for collection in ('decks', 'cards', 'history', 'notices'):
        for item in obj[collection]:
            row(item, source, label + '; private fictional ' + collection)
    row(obj['plan'], source, label + '; singleton private plan')
    assert obj['session'] is None
def binding(obj, source):
    for collection, field in [('people','person_id'),('accounts','account_id')]:
        for item in obj[collection]:
            row(item, source, 'Fictional local-only learner identity/binding; no account imported.', field)
data(get('fixtures/minimal.json'),'authored','Original hand-authored smoke fixture')
binding(get('fixtures/binding.json'),'authored')
for item in get('fixtures/history-scenario.json')['history']:
    row(item,'authored','Hand-authored synthetic smoke history overlay')
history=get('data/history-v1/generated/load-seed.json')
data(history['data'],'authored-synthetic','Deterministic synthetic history fixture')
binding(history['binding'],'authored-synthetic')
out=APP/'evidence/data/labels.json'
encoded=json.dumps(labels,indent=2,sort_keys=True)+'\n'
if '--check' in sys.argv:
    assert out.read_text()==encoded,'label drift'
else:
    out.write_text(encoded)
print(f'PASS provenance coverage: {len(labels)} unique synthetic identifiers')
