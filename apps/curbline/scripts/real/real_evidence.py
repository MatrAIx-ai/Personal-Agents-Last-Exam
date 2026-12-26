"""Write Curbline's real-data evidence: evidence/data/labels.json, evidence/data/real-data.json and the side-by-side
example pictures (skills/env/skills/env-real-data). Run after scripts/generate-fixtures.cjs.

Usage: python real_evidence.py <raw dir> <pages dir> [example record IDs...]

<raw dir> and <pages dir> are the local collection (they stay on the contributor's machine): tlc/ (trip Parquet files
and taxi zones), agg/ (tlc_aggregate.py output), bts/ (on-time zips and arrivals.jsonl), osm/ (the extract and
osm_extract.py output). Labels: one per record ID in the delivered seeds and in data/fares.json.
"""
import datetime, glob, hashlib, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

RAW, PAGES, EXAMPLES = sys.argv[1], sys.argv[2], sys.argv[3:]
APP = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(APP, 'evidence', 'data')
os.makedirs(os.path.join(OUT, 'examples'), exist_ok=True)
SEEDS = ['examples/packs/household/seed.json', 'examples/packs/care/seed.json', 'examples/packs/school/seed.json']
CLOCK = '2026-12-03T19:00:00-05:00'
seeds = {f: json.load(open(os.path.join(APP, f))) for f in SEEDS}
nyc = json.load(open(os.path.join(APP, 'data', 'nyc.json')))
tlc_months = nyc['sources']['tlc_months']

def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 24), b''): h.update(chunk)
    return h.hexdigest()

def listing(paths):
    """SHA-256 over the sorted file list with sizes (the skill's raw_list_sha256)."""
    rows = sorted(f'{os.path.basename(p)} {os.path.getsize(p)}' for p in paths)
    return hashlib.sha256('\n'.join(rows).encode()).hexdigest(), sum(os.path.getsize(p) for p in paths)

COLLECTED = {'tlc-hvfhv': '2026-12-17T04:52:00Z', 'tlc-taxi-zones': '2026-12-17T04:35:22Z', 'osm-new-york': '2026-12-17T04:54:21Z',
             'bts-ontime': '2026-12-17T04:48:38Z'}
zones_zip = os.path.join(RAW, 'tlc', 'taxi_zones.zip')
pbf = os.path.join(RAW, 'osm', 'ny.osm.pbf')
SHA = {'zones': sha(zones_zip), 'osm': sha(pbf)}
bts_files = {f['file']: f for f in json.load(open(os.path.join(RAW, 'bts', 'arrivals.jsonl.files.json')))}
bts_rows = [json.loads(l) for l in open(os.path.join(RAW, 'bts', 'arrivals.jsonl'))]
flight_src = {(r['carrier'], r['number'], r['date']): r for r in bts_rows}
labels = {}

def real(rid, source, page_sha):
    labels[rid] = {'label': 'real', 'source_id': source, 'collected_at': COLLECTED[source], 'page_sha256': page_sha}

def mixed(rid, source, page_sha, fields, reason):
    labels[rid] = {'label': 'mixed', 'source_id': source, 'collected_at': COLLECTED[source], 'page_sha256': page_sha, 'fields': fields, 'reason': reason}

# ---- public kinds
pack_seeds = [seeds[f] for f in SEEDS]
for z in pack_seeds[0]['zones']: real(z['zone_id'], 'tlc-taxi-zones', SHA['zones'])
places = {p['place_id']: p for s in pack_seeds for p in s['places']}
for pid, p in places.items():
    if p['kind'] != 'address': real(pid, 'osm-new-york', SHA['osm'])
    elif pid in ('pl-maya-office', 'pl-jon-office'):
        mixed(pid, 'osm-new-york', SHA['osm'], ['address'], 'The building and its position are OpenStreetMap\'s; the floor or unit is the rider\'s own (invented).')
    else:
        mixed(pid, 'osm-new-york', SHA['osm'], ['name', 'address'],
              'A real street corner from OpenStreetMap stands for a rider\'s own address, so no building is named; that the rider lives or works there is invented.')
# trips behind each travel row, and the bands filled for lack of trips (scripts/world.cjs)
W = {t['travel_id']: t for t in json.loads(subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require('./scripts/world.cjs').TRAVEL))"], cwd=APP))}
latest = tlc_months['2026-10']['sha256']
for t in pack_seeds[0]['travel']:
    w = W[t['travel_id']]
    if len(w['filled_bands']) == 3:
        labels[t['travel_id']] = {'label': 'filled', 'based_on': 'fewer than 30 Uber trips in every band between these zones: the straight-line distance between the zones\' centres x 1.35, and the city-wide minutes per mile of each band from the TLC trips'}
    else:
        note = f' The {", ".join(w["filled_bands"])} band{"s" if len(w["filled_bands"]) > 1 else ""} had fewer than 30 trips and use{"" if len(w["filled_bands"]) > 1 else "s"} the pair\'s distance at the city-wide band speed.' if w['filled_bands'] else ''
        mixed(t['travel_id'], 'tlc-hvfhv', latest, ['km', 'minutes'],
              f'Mean of the monthly median distance and time of {w["trips"]} Uber trips between these TLC zones, by band, 2025-01 to 2026-10; miles stored as km.' + note)
flight_ids = {}
for s in pack_seeds:
    for f in s['flights']: flight_ids[f['flight_id']] = f
for fid, f in flight_ids.items():
    r = flight_src.get((f['carrier'], f['number'], f['local_date']))
    if r:
        real(fid, 'bts-ontime', bts_files[r['source']]['sha256'])
    else:
        labels[fid] = {'label': 'filled', 'based_on': f'{f["carrier"]} {f["number"]}\'s schedule on the same weekday in October 2026, the latest BTS month (BTS publishes about two months late); its status on the day is the scenario\'s'}
fares = json.load(open(os.path.join(APP, 'data', 'fares.json')))  # the fits behind the seeds' rate cards
for c in fares['rate_cards']:
    m0 = c['fitted_from']['months'][0]
    mixed(c['fare_version'], 'tlc-hvfhv', tlc_months[m0]['sha256'], ['options'],
          f'Standard rates fitted (least squares) to the base fares of {c["fitted_from"]["trips"]} Uber trips in {", ".join(c["fitted_from"]["months"])}; Comfort and XL are scaled by Curbline\'s own ratios, since the records do not say which ride was taken.')
for x in fares['surcharges']:
    m = max(x['from'][:7], '2025-01')
    real(x['surcharge_id'], 'tlc-hvfhv', tlc_months[m]['sha256'])

# ---- private kinds: the accounts' own records
PRIVATE = {'payment_methods': 'payment_method_id', 'bookings': 'booking_id', 'ledger': 'entry_id', 'shares': 'share_id',
           'support_cases': 'case_id', 'notifications': 'notification_id'}
for s in pack_seeds:
    for kind, idf in PRIVATE.items():
        for r in s[kind]: labels.setdefault(r[idf], {'label': 'synthetic', 'reason': 'the account\'s own record'})

json.dump(dict(sorted(labels.items())), open(os.path.join(OUT, 'labels.json'), 'w'), indent=1)

# ---- local collection
parquets = sorted(glob.glob(os.path.join(RAW, 'tlc', 'fhvhv_tripdata_*.parquet')))
pq_list, pq_bytes = listing(parquets)
bts_zips = sorted(glob.glob(os.path.join(RAW, 'bts', 'ontime_*.zip')))
bts_list, bts_bytes = listing(bts_zips)
trips_by_month = {m: v['trips'] for m, v in sorted(tlc_months.items())}
trips = sum(trips_by_month.values())
arr_by_month = {}
for r in bts_rows: arr_by_month[r['date'][:7]] = arr_by_month.get(r['date'][:7], 0) + 1
pois = json.load(open(os.path.join(RAW, 'osm', 'extract', 'pois.json')))
zl, zb = listing([zones_zip, os.path.join(RAW, 'tlc', 'taxi_zone_lookup.csv')])
ol, ob = listing([pbf])
n_zones = sum(1 for _ in open(os.path.join(RAW, 'tlc', 'taxi_zone_lookup.csv'))) - 1
DAY = ['2026-12-17']
tlc_lc = lambda kind: {'kind': kind, 'records': trips, 'pages': len(parquets), 'raw_files': len(parquets), 'raw_bytes': pq_bytes, 'raw_list_sha256': pq_list,
                       'by_source': {'tlc-hvfhv': trips}, 'by_month': trips_by_month, 'dates': DAY,
                       'unit': 'Uber trips (license HV0003, not shared) in the TLC High Volume FHV records'}
local = [
    {'kind': 'zones', 'records': n_zones, 'pages': 1, 'raw_files': 2, 'raw_bytes': zb, 'raw_list_sha256': zl, 'by_source': {'tlc-taxi-zones': n_zones},
     'by_month': {'2026-12': n_zones}, 'dates': DAY, 'unit': 'TLC taxi zones'},
    {'kind': 'places', 'records': len(pois), 'pages': 1, 'raw_files': 1, 'raw_bytes': ob, 'raw_list_sha256': ol, 'by_source': {'osm-new-york': len(pois)},
     'by_month': {'2026-12': len(pois)}, 'dates': DAY, 'unit': 'named OpenStreetMap features in the map box'},
    tlc_lc('travel'),
    {'kind': 'flights', 'records': len(bts_rows), 'pages': len(bts_zips), 'raw_files': len(bts_zips), 'raw_bytes': bts_bytes, 'raw_list_sha256': bts_list,
     'by_source': {'bts-ontime': len(bts_rows)}, 'by_month': dict(sorted(arr_by_month.items())), 'dates': DAY, 'unit': 'arrivals at JFK and LaGuardia'},
    tlc_lc('rate_cards'), tlc_lc('surcharges')]

# ---- the contributor's leak scan: identifiers from the raw data that must not reach the seeds (OSM element IDs and
# contact details of every named feature, BTS file names); real place names are kept on purpose (public_names).
terms = set()
for p in pois:
    terms.add(p['osm'])
    for k in ('phone', 'contact:phone', 'website', 'contact:website', 'email', 'contact:email'):
        if k in p['tags']: terms.add(p['tags'][k].strip().lower())
terms |= {os.path.basename(z) for z in bts_zips} | {os.path.basename(p) for p in parquets}
terms = {t for t in terms if len(t) >= 6}
blob = '\n'.join(json.dumps(s).lower() for s in seeds.values())
hits = sorted(t for t in terms if t.lower() in blob)

kinds = [
    {'kind': 'zones', 'path': 'zones', 'id_field': 'zone_id', 'date_field': None, 'public': True},
    {'kind': 'places', 'path': 'places', 'id_field': 'place_id', 'date_field': None, 'public': True, 'text_policy': 'facts-only'},
    {'kind': 'travel', 'path': 'travel', 'id_field': 'travel_id', 'date_field': None, 'public': True},
    {'kind': 'flights', 'path': 'flights', 'id_field': 'flight_id', 'date_field': 'local_date', 'public': True, 'time_sensitive': True},
    {'kind': 'rate_cards', 'path': 'rate_cards', 'id_field': 'fare_version', 'date_field': 'from', 'public': True, 'time_sensitive': True},
    {'kind': 'surcharges', 'path': 'surcharges', 'id_field': 'surcharge_id', 'date_field': 'from', 'public': True, 'time_sensitive': True},
    {'kind': 'payment_methods', 'path': 'payment_methods', 'id_field': 'payment_method_id', 'date_field': None, 'public': False,
     'reason': 'the account\'s own cards; masked as on Uber'},
    {'kind': 'bookings', 'path': 'bookings', 'id_field': 'booking_id', 'date_field': 'pickup_at', 'public': False,
     'reason': 'the riders\' own rides; Uber never publishes them', 'people_fields': ['driver'], 'people': 'invented'},
    {'kind': 'ledger', 'path': 'ledger', 'id_field': 'entry_id', 'date_field': 'created_at', 'public': False, 'reason': 'the account\'s own charges and refunds'},
    {'kind': 'shares', 'path': 'shares', 'id_field': 'share_id', 'date_field': 'created_at', 'public': False, 'reason': 'the account\'s own trip shares'},
    {'kind': 'support_cases', 'path': 'support_cases', 'id_field': 'case_id', 'date_field': 'created_at', 'public': False, 'reason': 'the account\'s own help requests'},
    {'kind': 'notifications', 'path': 'notifications', 'id_field': 'notification_id', 'date_field': 'created_at', 'public': False,
     'reason': 'messages the App sent about the account\'s own rides'}]
man = {
    'schema': 'pale.real-data.v1', 'app': 'curbline', 'timezone': 'America/New_York', 'product': 'Uber (riders.uber.com and m.uber.com, New York City)',
    'seed_files': SEEDS, 'labels': 'evidence/data/labels.json', 'kinds': kinds, 'local_collection': local,
    'selection': ('The 25 TLC taxi zones that hold a place the three accounts use; those 41 places in New York (JFK and LaGuardia terminals by the '
                  'airlines that use them, and hotels, hospitals, schools and venues found by name in OpenStreetMap; rider homes are street corners) '
                  'and one place outside the service area (Liberty State Park, Jersey City); travel for every ordered pair of the 25 zones (625 rows); '
                  'the flights the riders meet (for each pickup in the story, the BTS arrival on that day at that terminal\'s airline, in the story\'s '
                  'time window); one rate card per quarter of 2025-01 to 2026-10; every surcharge and tax and the dates it changed.'),
    'public_names': ('Zones, airports, terminals and places keep their real names and positions: the reviewer asked for real places in one real metro '
                     'area (PR #169, 2026-12-09), and they are public infrastructure and businesses that any rider types into Uber. No person is '
                     'named from a source; riders, drivers and their notes are invented, and rider homes are street corners, not buildings.'),
    'product_counts': [],
    'leak_scan': {'run_at': datetime.date.today().isoformat(), 'terms': len(terms), 'hits': len(hits), 'hit_terms': hits[:20],
                  'covers': ['OpenStreetMap element IDs', 'phone numbers, websites and emails of named OSM features', 'raw file names']},
    'note': 'Sources (URL, licence, collection.collected_at) are declared once, in contribution/dataset.json. local_collection and leak_scan are written by scripts/real/real_evidence.py from the raw files, which stay on the contributor\'s machine.',
    'clocks': {f: CLOCK for f in SEEDS}, 'product_domains': ['uber.com'],
    'pictures': {'policy': 'Car and people photographs from Wikimedia Commons (gui/public/img/CREDITS.md); the base map is rendered from OpenStreetMap data', 'licence': 'per picture (CC BY, CC BY-SA, CC0); map data ODbL 1.0'}}
json.dump(man, open(os.path.join(OUT, 'real-data.json'), 'w'), indent=1)
print('labels', len(labels), 'leak terms', len(terms), 'hits', len(hits))

# ---- side-by-side pictures for the drawn examples: the raw record as read beside the record as stored
FONT = ImageFont.truetype('/usr/share/fonts/truetype/DejaVuSansMono.ttf', 13)
BOLD = ImageFont.truetype('/usr/share/fonts/truetype/DejaVuSans-Bold.ttf', 15)
def wrap(text, width=62):
    out = []
    for line in text.split('\n'):
        while len(line) > width: out.append(line[:width]); line = '  ' + line[width:]
        out.append(line)
    return out
def stored(rid):
    for f, s in seeds.items():
        for key, v in s.items():
            if isinstance(v, list):
                for r in v:
                    if isinstance(r, dict) and rid in (r.get('zone_id'), r.get('place_id'), r.get('travel_id'), r.get('flight_id'), r.get('fare_version'), r.get('surcharge_id')):
                        return f, r
    return None, None
def source_view(rid, rec):
    lab = labels[rid]
    if lab['source_id'] == 'bts-ontime':
        r = flight_src[(rec['carrier'], rec['number'], rec['local_date'])]
        return f'BTS on-time record, {r["source"]}\\n(sha256 {lab["page_sha256"][:16]}...)', json.dumps(r, indent=1)
    if lab['source_id'] == 'osm-new-york':
        p = next(p for p in nyc['places'] if p['place_id'] == rid)
        poi = next((x for x in pois if x['osm'] == p['osm']), None)
        body = json.dumps({'osm': p['osm'], 'tags': {k: v for k, v in (poi or {}).get('tags', {}).items() if not k.startswith(('contact', 'phone', 'website', 'email'))},
                           'at [lon, lat]': (poi or {}).get('at')} if poi else {'street corner': p['name'], 'at': p['location']}, indent=1)
        return f'OpenStreetMap, Geofabrik New York extract\\n(sha256 {lab["page_sha256"][:16]}...)', body
    if lab['source_id'] == 'tlc-taxi-zones':
        z = next(z for z in nyc['zones'] if z['name'] == rec['name'])
        return 'TLC taxi zones (taxi_zones.zip)', json.dumps(z, indent=1)
    if lab['source_id'] == 'tlc-hvfhv':
        if rec.get('travel_id'):
            tlc_id = {z['zone_id']: z['tlc_location_id'] for z in pack_seeds[0]['zones']}
            t = next(t for t in nyc['travel'] if t['from'] == tlc_id[rec['from_zone']] and t['to'] == tlc_id[rec['to_zone']])
            return 'TLC HVFHV trips (Uber), 2025-01 to 2026-10, TLC zones:\ntrips, mean monthly median miles and minutes', json.dumps(t, indent=1)
        if rec.get('fare_version'): return 'TLC HVFHV trips (Uber): the fit\n(data/fares.json)', json.dumps(next(c for c in fares['rate_cards'] if c['fare_version'] == rec['fare_version'])['fitted_from'], indent=1)
        return 'TLC HVFHV trips (Uber): amounts as charged, by month', json.dumps({m: v for m, v in fares['surcharges_as_charged'].items() if m >= rec['from'][:7]}, indent=1)[:1500]
    return '', ''
for rid in EXAMPLES:
    f, rec = stored(rid)
    head, body = source_view(rid, rec)
    left = wrap(head) + [''] + wrap(body)
    right = [f'{f}'] + [''] + wrap(json.dumps(rec, indent=1)[:2500])
    h = 40 + 17 * max(len(left), len(right))
    img = Image.new('RGB', (1100, h), 'white'); d = ImageDraw.Draw(img)
    d.text((16, 10), 'As read from the source', font=BOLD, fill=(20, 20, 20)); d.text((566, 10), 'As stored (' + labels[rid]['label'] + ')', font=BOLD, fill=(20, 20, 20))
    d.line([(550, 8), (550, h - 8)], fill=(200, 200, 200), width=1)
    for i, line in enumerate(left): d.text((16, 36 + 17 * i), line, font=FONT, fill=(40, 40, 40))
    for i, line in enumerate(right): d.text((566, 36 + 17 * i), line, font=FONT, fill=(40, 40, 40))
    img.save(os.path.join(OUT, 'examples', rid + '.png'))
    print('example', rid)
