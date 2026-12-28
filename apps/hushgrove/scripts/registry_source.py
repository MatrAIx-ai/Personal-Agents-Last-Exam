#!/usr/bin/env python3
"""Derive Hushgrove's 44 broker rows from the agency's published registry file.

Usage, with the file kept outside the repository and Python isolated from the
current directory:

    python3 -I apps/hushgrove/scripts/registry_source.py <registry.csv> <accessed-at, ISO 8601 UTC>

The script reads the file as data only. It classifies every registry row by
the answers the broker gave, takes for each Hushgrove broker the first unused
row of the same kind (rows in the order of the registry's own broker IDs), and
writes scripts/registry-rows.json. That file holds the source's address,
access time, size and SHA-256, the rule, and for each Hushgrove broker only the
derived kind, the yes answers used and the kinds and categories they add. No
real name, contact, address or registry ID is written, so the invented
outcomes in the dataset cannot be tied to a real company.
"""
import csv
import hashlib
import json
import pathlib
import re
import sys

SOURCE_URL = 'https://cppa.ca.gov/data_broker_registry/registry.csv'
PAGE_URL = 'https://cppa.ca.gov/data_broker_registry/'
OUT = pathlib.Path(__file__).resolve().parent / 'registry-rows.json'

# Columns of the 2026 registry file, by header text, so a reordered file fails loudly.
COLUMNS = {
    'minors': 'Data broker collects personal information of minors',
    'account_logins': 'Data broker collects consumers’ account logins',
    'government_ids': 'Data broker collects consumers’ government‑issued identification numbers',
    'gender_identity': "Data broker collects consumers' gender identity",
    'sexual_orientation': "Data broker collects consumers' sexual orientation",
    'precise_geolocation': "Data broker collects consumers' precise geolocation",
    'reproductive_health': 'Data broker collects consumers’ reproductive health care data',
    'fcra': 'The data broker or any of its subsidiaries is regulated by the federal Fair Credit Reporting',
    'fcra_types': 'If the data broker or its subsidiaries are regulated by the FCRA, describe the types',
    'glba': 'The data broker or any of its subsidiaries is regulated by the Gramm',
    'glba_types': 'If the data broker or its subsidiaries are regulated by the GLBA, describe the types',
    'iippa_types': 'If the data broker or its subsidiaries are regulated by the IIPPA, describe the types',
    'cmia': 'The data broker or any of its subsidiaries is regulated by the California Confidentiality',
    'hipaa': 'The data broker or its subsidiaries are regulated by the HIPAA',
    'name': 'Data broker name:',
    'website': 'Data broker primary website:',
    'broker_id': 'Broker ID',
}
# The kind each Hushgrove broker was designed with; scripts/registry.cjs checks that they agree.
# A second value asks for a row with health data, for the two brokers whose categories include it.
DESIGN = [
    ('br-01', 'people_search'), ('br-02', 'marketing'), ('br-03', 'marketing'), ('br-04', 'screening'), ('br-05', 'identity_risk'),
    ('br-06', 'marketing'), ('br-07', 'people_search'), ('br-08', 'location'), ('br-09', 'marketing'), ('br-10', 'identity_risk'),
    ('br-11', 'people_search'), ('br-12', 'marketing'), ('br-13', 'marketing'), ('br-14', 'people_search'), ('br-15', 'location'),
    ('br-16', 'screening'), ('br-17', 'marketing'), ('br-18', 'identity_risk'), ('br-19', 'screening'), ('br-20', 'people_search'),
    ('br-21', 'marketing'), ('br-22', 'marketing'), ('br-23', 'location'), ('br-24', 'screening'), ('br-25', 'people_search'),
    ('br-26', 'marketing'), ('br-27', 'identity_risk'), ('br-28', 'marketing'), ('br-29', 'people_search'), ('br-30', 'marketing'),
    ('br-31', 'marketing', 'health'), ('br-32', 'people_search'), ('br-33', 'other'), ('br-34', 'marketing', 'health'), ('br-35', 'people_search'),
    ('br-36', 'marketing'), ('br-37', 'location'), ('br-38', 'identity_risk'), ('br-39', 'marketing'), ('br-40', 'screening'),
    ('br-41', 'marketing'), ('br-42', 'marketing'), ('br-43', 'people_search'), ('br-44', 'screening'),
]
RULE = ('A row is screening when the broker is regulated by the FCRA; identity_risk when regulated by the GLBA; location when it collects precise '
        'geolocation; other when its name or website names vehicles; people_search when its name or website names people search, lookup, '
        'background, records, directory or phone; and marketing otherwise, tested in that order. Yes answers add data categories: precise '
        'geolocation adds location_history; gender identity or sexual orientation adds demographics; minors adds household; reproductive '
        'health, HIPAA or CMIA adds health_interests; government identification adds financial_indicators; account logins adds '
        'online_identifiers; FCRA adds court_records and financial_indicators; GLBA adds financial_indicators. The FCRA, GLBA and IIPPA '
        'descriptions add each identifier kind they name. Each Hushgrove broker takes the first unused row of its kind in the order of the '
        "registry's broker IDs. Names, contacts and required kinds stay invented, because the registry does not state required kinds.")


def column(head, key):
    matches = [i for i, h in enumerate(head) if h.strip().startswith(COLUMNS[key])]
    if len(matches) != 1:
        raise SystemExit(f'Expected one column starting with {COLUMNS[key]!r}, found {len(matches)}.')
    return matches[0]


def main(path, accessed_at):
    raw = pathlib.Path(path).read_bytes()
    rows = list(csv.reader(raw.decode('utf-8-sig').splitlines()))
    head, body = rows[0], [r for r in rows[1:] if any(c.strip() for c in r)]
    col = {key: column(head, key) for key in COLUMNS}
    yes = lambda row, key: row[col[key]].strip().lower() == 'yes'

    def classify(row):
        site = (row[col['name']] + ' ' + row[col['website']]).lower()
        if yes(row, 'fcra'):
            return 'screening'
        if yes(row, 'glba'):
            return 'identity_risk'
        if yes(row, 'precise_geolocation'):
            return 'location'
        if re.search(r'\bauto|vehicle|motor', site):
            return 'other'
        if re.search(r'people|search|lookup|finder|background|records|directory|phone', site):
            return 'people_search'
        return 'marketing'

    def derived(row):
        answers = [k for k in ('minors', 'account_logins', 'government_ids', 'gender_identity', 'sexual_orientation', 'precise_geolocation',
                               'reproductive_health', 'fcra', 'glba', 'cmia', 'hipaa') if yes(row, k)]
        categories = set()
        adds = {'precise_geolocation': ['location_history'], 'gender_identity': ['demographics'], 'sexual_orientation': ['demographics'],
                'minors': ['household'], 'reproductive_health': ['health_interests'], 'hipaa': ['health_interests'], 'cmia': ['health_interests'],
                'government_ids': ['financial_indicators'], 'account_logins': ['online_identifiers'], 'fcra': ['court_records', 'financial_indicators'],
                'glba': ['financial_indicators']}
        for a in answers:
            categories.update(adds.get(a, []))
        text = ' '.join(row[col[k]] for k in ('fcra_types', 'glba_types', 'iippa_types')).lower()
        kinds = set()
        for word, kind in ((r'\bnames?\b', 'name'), (r'\baddress', 'postal_address'), (r'\bphone', 'phone'), (r'\be-?mail', 'email'),
                           (r'date of birth|\bdob\b|birth ?date', 'date_of_birth')):
            if re.search(word, text):
                kinds.add(kind)
        return {'answers': answers, 'categories': sorted(categories), 'kinds': sorted(kinds),
                'health': bool({'reproductive_health', 'hipaa', 'cmia'} & set(answers))}

    ordered = sorted(body, key=lambda r: int(r[col['broker_id']]))
    used, out = set(), {}
    for entry in DESIGN:
        broker_id, kind = entry[0], entry[1]
        need_health = len(entry) > 2
        for index, row in enumerate(ordered):
            if index in used or classify(row) != kind:
                continue
            d = derived(row)
            if need_health and not d['health']:
                continue
            used.add(index)
            out[broker_id] = {'kind': kind, 'yes_answers': d['answers'], 'adds_categories': d['categories'], 'adds_match_kinds': d['kinds']}
            break
        else:
            raise SystemExit(f'No unused registry row of kind {kind} for {broker_id}.')
    counts = {}
    for row in ordered:
        counts[classify(row)] = counts.get(classify(row), 0) + 1
    result = {
        'source': {'source_id': 'cppa-registry-2026', 'url': SOURCE_URL, 'page': PAGE_URL, 'accessed_at': accessed_at, 'bytes': len(raw),
                   'sha256': hashlib.sha256(raw).hexdigest(), 'rows': len(body), 'columns': len(head), 'kinds_in_registry': counts},
        'rule': RULE,
        'brokers': out,
    }
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Wrote {OUT.name}: {len(out)} brokers from {len(body)} registry rows, sha256 {result["source"]["sha256"]}.')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
