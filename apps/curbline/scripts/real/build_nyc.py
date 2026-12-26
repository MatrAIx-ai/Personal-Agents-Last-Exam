"""Build apps/curbline/data/nyc.json, the real New York reference data Curbline runs on.

Usage: python build_nyc.py <raw dir> <pages dir>

<raw dir> holds tlc/ (TLC zone shapes and lookup), agg/ (tlc_aggregate.py output per month), bts/arrivals.jsonl
(bts_arrivals.py output) and osm/extract/ (osm_extract.py output). <pages dir> holds the saved pages
(NOAA daily weather, Wikipedia airport articles). Everything written is derived from those files; the
choices (which real places the riders use, which flights they meet) are in PLACES and FLIGHT_REQUESTS below.
"""
import collections, glob, hashlib, json, math, os, sys, zipfile
import numpy as np
import shapefile
from pyproj import Transformer
from shapely.geometry import Point, shape
from shapely.ops import transform as shp_transform

RAW, PAGES = sys.argv[1], sys.argv[2]
APP = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
KM_PER_MI = 1.609344
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()

# ---------------------------------------------------------------- TLC taxi zones
def load_zones():
    zdir = os.path.join(RAW, 'tlc', 'zones')
    if not os.path.exists(os.path.join(zdir, 'taxi_zones.shp')):
        with zipfile.ZipFile(os.path.join(RAW, 'tlc', 'taxi_zones.zip')) as z: z.extractall(zdir)
    shp = next(glob.iglob(os.path.join(zdir, '**', '*.shp'), recursive=True))
    tr = Transformer.from_crs('EPSG:2263', 'EPSG:4326', always_xy=True).transform
    out = {}
    r = shapefile.Reader(shp)
    fields = [f[0] for f in r.fields[1:]]
    for rec, s in zip(r.records(), r.shapes()):
        a = dict(zip(fields, rec))
        g = shp_transform(tr, shape(s.__geo_interface__))
        out[int(a['LocationID'])] = {'id': int(a['LocationID']), 'zone': a['zone'], 'borough': a['borough'], 'geom': g}
    return out

ZONES = load_zones()
def zone_at(lon, lat):
    p = Point(lon, lat)
    for z in ZONES.values():
        if z['geom'].contains(p): return z
    return None

# ---------------------------------------------------------------- OSM places
EX = os.path.join(RAW, 'osm', 'extract')
POIS = json.load(open(os.path.join(EX, 'pois.json')))
ROADS = json.load(open(os.path.join(EX, 'roads.json')))

def find_poi(name, near=None, tag=None):
    c = [p for p in POIS if p['name'] == name and (not tag or any(p['tags'].get(k) == v for k, v in [tag.split('=')]))]
    if not c: raise SystemExit('no OSM feature named ' + repr(name) + (' with ' + tag if tag else ''))
    if near: c.sort(key=lambda p: (p['at'][0] - near[0]) ** 2 + (p['at'][1] - near[1]) ** 2)
    else: c.sort(key=lambda p: -p.get('area', 0))
    return c[0]

def intersection(a, b):
    """The node where a street named a meets a street named b (first one found, west to east)."""
    na = {}
    for w in ROADS:
        if w['name'] == a:
            for ref, pt in zip(w['nodes'], w['pts']): na[ref] = pt
    hits = sorted({tuple(na[ref]) for w in ROADS if w['name'] == b for ref in w['nodes'] if ref in na})
    if not hits: raise SystemExit(f'no intersection of {a} and {b}')
    return list(hits[0])

def address_of(tags):
    hn, st = tags.get('addr:housenumber'), tags.get('addr:street')
    return f'{hn} {st}' if hn and st else None

# The places the riders use (places.json, next to this script): real OSM features, found by name, and for
# rider homes and other private addresses a street corner, so no building is named. `old_id` is the place's
# ID in the earlier, invented city (kept for the record of what replaced what).
PLACES = json.load(open(os.path.join(os.path.dirname(__file__), 'places.json')))

def build_places():
    out = []
    for p in PLACES:
        f, tags, ref = p['find'], {}, None
        if 'poi' in f:
            hit = find_poi(f['poi'], f.get('near'), f.get('tag'))
            lon, lat, tags, ref = hit['at'][0], hit['at'][1], hit['tags'], hit['osm']
        else:
            lon, lat = intersection(*f['corner'])
        z = zone_at(lon, lat)
        addr = p.get('address') or address_of(tags)
        air = p.get('airport')
        out.append({'place_id': p['place_id'], 'name': p['name'], 'kind': p['kind'], 'tlc_zone': z['id'] if z else None, 'address': addr,
                    'location': {'lat': round(lat, 5), 'lon': round(lon, 5)}, 'osm': ref, 'old_id': p['old_id'],
                    **({'airport_code': air['code'], 'airport_name': air['airport'], 'terminal': air['terminal']} if air else {})})
    return out

# ---------------------------------------------------------------- travel and fares from TLC trips
AGG = sorted(glob.glob(os.path.join(RAW, 'agg', '20*.json')))

def tlc():
    pairs = collections.defaultdict(lambda: {'n': 0, 'mi': 0.0, 'min': 0.0})
    months = {}
    sums = collections.defaultdict(lambda: np.zeros(9))
    surcharge = {}
    for f in AGG:
        d = json.load(open(f))
        m = d['month']
        months[m] = {'file': d['file'], 'bytes': d['bytes'], 'sha256': d['sha256'], 'trips': d['surcharge']['trips']}
        for g in d['groups']:
            k = (g['pu'], g['do'], g['band'])
            p = pairs[k]
            p['n'] += g['n']; p['mi'] += g['median_miles'] * g['n']; p['min'] += g['median_minutes'] * g['n']
            sums[m] += [g['n'], g['miles_sum'], g['minutes_sum'], g['fare_sum'], g['mm'], g['tt'], g['mt'], g['fm'], g['ft']]
        surcharge[m] = d['surcharge']
    return pairs, months, sums, surcharge

def fit(s):
    n, m, t, F, mm, tt, mt, fm, ft = s
    a, b, c = np.linalg.solve(np.array([[n, m, t], [m, mm, mt], [t, mt, tt]]), np.array([F, fm, ft]))
    return a, b, c

QUARTERS = [('2025-01-01', ['2025-01', '2025-02', '2025-03']), ('2025-04-01', ['2025-04', '2025-05', '2025-06']),
            ('2025-07-01', ['2025-07', '2025-08', '2025-09']), ('2025-10-01', ['2025-10', '2025-11', '2025-12']),
            ('2026-01-01', ['2026-01', '2026-02', '2026-03']), ('2026-04-01', ['2026-04', '2026-05', '2026-06']),
            ('2026-07-01', ['2026-07', '2026-08', '2026-09', '2026-10'])]
# Comfort and XL cost more than the standard ride; TLC records do not say which ride was taken, so these
# ratios are Curbline's own (the mixed part of each rate card).
RATIOS = {'standard': (1, 1, 1), 'comfort': (1.45, 1.35, 1.3), 'xl': (1.6, 1.55, 1.45), 'wheelchair_accessible': (1, 1, 1)}

def rate_cards(sums):
    cards = []
    for i, (start, ms) in enumerate(QUARTERS):
        s = sum((sums[m] for m in ms), np.zeros(9))
        a, b, c = fit(s)
        opts = {}
        for o, (ra, rb, rc) in RATIOS.items():
            opts[o] = {'base_cents': int(round(max(a, 0) * ra * 100)), 'per_km_cents': int(round(b * rb * 100 / KM_PER_MI)),
                       'per_min_cents': int(round(c * rc * 100))}
        cards.append({'fare_version': f'curbline-fares-{start[:4]}-q{(int(start[5:7]) - 1) // 3 + 1}', 'from': start,
                      'fitted_from': {'months': ms, 'trips': int(s[0]), 'per_trip_usd': round(a, 2), 'per_mile_usd': round(b, 3), 'per_minute_usd': round(c, 3)},
                      'options': opts})
    return cards

def surcharges(surch):
    # What Uber trips were charged, month by month, in the TLC records (the change dates were found day by day).
    return [
        {'surcharge_id': 'ny-congestion', 'label': 'NY State congestion surcharge', 'amount_cents': 275, 'applies': 'trip starts or ends in Manhattan south of 96th St',
         'from': '2025-01-01', 'to': None},
        {'surcharge_id': 'cbd-toll', 'label': 'Congestion relief zone toll', 'amount_cents': 150, 'applies': 'trip starts or ends in Manhattan south of 60th St',
         'from': '2025-01-05', 'to': None},
        {'surcharge_id': 'airport-2025', 'label': 'Airport fee', 'amount_cents': 250, 'applies': 'pickup or drop-off at JFK or LaGuardia', 'from': '2025-01-01', 'to': '2026-03-14'},
        {'surcharge_id': 'airport-2026', 'label': 'Airport fee', 'amount_cents': 350, 'applies': 'pickup or drop-off at JFK or LaGuardia', 'from': '2026-03-15', 'to': None},
        {'surcharge_id': 'bcf-2025-01', 'label': 'Black Car Fund', 'percent': 2.75, 'applies': 'share of the ride fare', 'from': '2025-01-01', 'to': '2025-01-31'},
        {'surcharge_id': 'bcf-2025-02', 'label': 'Black Car Fund', 'percent': 2.5, 'applies': 'share of the ride fare', 'from': '2025-02-01', 'to': '2026-07-31'},
        {'surcharge_id': 'bcf-2026-08', 'label': 'Black Car Fund', 'percent': 2.25, 'applies': 'share of the ride fare', 'from': '2026-08-01', 'to': None},
        {'surcharge_id': 'ny-sales-tax', 'label': 'Sales tax', 'percent': 8.875, 'applies': 'share of the ride fare', 'from': '2025-01-01', 'to': None},
    ], {m: {'trips': s['trips'], 'congestion_surcharge': s['congestion_surcharge']['values'], 'airport_fee': s['airport_fee']['values'],
            'cbd_congestion_fee': s.get('cbd_congestion_fee', {}).get('values', {}),
            'bcf_share': round(s['bcf_rate_num'] / s['bcf_rate_den'], 5), 'sales_tax_share': round(s['sales_tax_rate_num'] / s['sales_tax_rate_den'], 5)}
        for m, s in surch.items()}

# ---------------------------------------------------------------- weather (NOAA GHCN-Daily, Central Park)
def weather():
    days = json.load(open(os.path.join(PAGES, 'noaa_centralpark_2025-2026.json')))
    out = {}
    for d in days:
        p, s = float(d.get('PRCP') or 0), float(d.get('SNOW') or 0)
        if s >= 1.0: out[d['DATE']] = 'snow'
        elif p >= 0.25: out[d['DATE']] = 'rain'
    return out

# ---------------------------------------------------------------- flights (BTS on-time records)
TERMINAL_CARRIERS = {'pl-jfk-t4': ['DL'], 'pl-jfk-t5': ['B6'], 'pl-jfk-t8': ['AA'], 'pl-lga-b': ['AA', 'UA', 'WN', 'B6'], 'pl-lga-c': ['DL']}
FLIGHT_REQUESTS = json.load(open(os.path.join(os.path.dirname(__file__), 'flight-requests.json')))

def hhmm(s): s = s.zfill(4); return int(s[:2]) * 60 + int(s[2:])

def flights():
    rows = [json.loads(l) for l in open(os.path.join(RAW, 'bts', 'arrivals.jsonl'))]
    by_day = collections.defaultdict(list)
    for r in rows: by_day[r['date']].append(r)
    last = max(by_day)
    picks = {}
    for q in FLIGHT_REQUESTS:
        day, place, lo, hi = q['date'], q['place'], hhmm(q['from']), hhmm(q['to'])
        dest = 'JFK' if place.startswith('pl-jfk') else 'LGA'
        filled = day > last
        src_day = day
        if filled:  # the latest month's same weekday: the schedule the airline was flying then
            import datetime
            dt = datetime.date.fromisoformat(day)
            src = datetime.date.fromisoformat(last)
            while src.weekday() != dt.weekday(): src -= datetime.timedelta(days=1)
            src_day = src.isoformat()
        cand = [r for r in by_day[src_day] if r['dest'] == dest and r['carrier'] in TERMINAL_CARRIERS[place] and lo <= hhmm(r['crs_arr']) <= hi
                and not r['cancelled'] and not r['diverted'] and (not q.get('origin') or r['origin'] == q['origin'])]
        if not cand: raise SystemExit('no flight for ' + json.dumps(q))
        # the flight nearest the target time when one is given, else a fixed pseudo-random pick
        cand.sort(key=lambda r: (abs(hhmm(r['crs_arr']) - hhmm(q['target'])) if q.get('target') else 0, hashlib.sha256((q['key'] + r['carrier'] + r['number']).encode()).hexdigest()))
        r = cand[0]
        picks[q['key']] = {'carrier': r['carrier'], 'number': r['number'], 'date': day, 'origin': r['origin'], 'origin_city': r['origin_city'],
                           'scheduled': r['crs_arr'].zfill(4), 'actual': None if filled else (r['arr'] or '').zfill(4), 'delay_min': None if filled else r['delay'],
                           'label': 'filled' if filled else 'real', 'source': r['source'], 'source_date': src_day, 'place_id': place}
    return picks, last

if __name__ == '__main__':
    pairs, months, sums, surch = tlc()
    places = build_places()
    zones_used = sorted({p['tlc_zone'] for p in places if p['tlc_zone']})
    travel = []
    for a in zones_used:
        for b in zones_used:
            row = {'from': a, 'to': b}
            for band in ('night', 'offpeak', 'peak'):
                p = pairs.get((a, b, band))
                row[band] = {'trips': p['n'], 'miles': round(p['mi'] / p['n'], 2), 'minutes': round(p['min'] / p['n'], 1)} if p and p['n'] else {'trips': 0}
            travel.append(row)
    sc, sc_months = surcharges(surch)
    fl, bts_last = flights()
    zones = []
    for zid in zones_used:
        z = ZONES[zid]
        c = z['geom'].representative_point()
        zones.append({'tlc_location_id': zid, 'name': z['zone'], 'borough': z['borough'], 'center': {'lat': round(c.y, 5), 'lon': round(c.x, 5)},
                      'manhattan_south_of_96th': z['borough'] == 'Manhattan' and z['geom'].centroid.y < 40.7880,
                      'manhattan_south_of_60th': z['borough'] == 'Manhattan' and z['geom'].centroid.y < 40.7640})
    out = {'about': 'Real New York reference data for Curbline. Built by scripts/real/build_nyc.py from TLC High Volume FHV trip records '
                    '(Uber, 2025-01 to 2026-10), TLC taxi zones, OpenStreetMap (ODbL), BTS on-time records, NOAA daily weather and Wikipedia.',
           'sources': {'tlc_months': months, 'bts_last_day': bts_last,
                       'osm': open(os.path.join(RAW, 'osm', 'ny.osm.pbf.date')).read().strip(),
                       'noaa_sha256': sha(os.path.join(PAGES, 'noaa_centralpark_2025-2026.json'))},
           'zones': zones, 'places': places, 'travel': travel, 'weather': weather(), 'flights': fl}
    # The fares are the App's catalog (src/catalog.cjs) and a record file of their own in the real-data evidence.
    fares = {'about': 'Real New York fares for Curbline (scripts/real/build_nyc.py): quarterly rate cards fitted to the base fares of '
                      'Uber trips in the TLC High Volume FHV trip records, and the surcharges and taxes those trips were charged.',
             'rate_cards': rate_cards(sums), 'surcharges': sc, 'surcharges_as_charged': sc_months}
    os.makedirs(os.path.join(APP, 'data'), exist_ok=True)
    with open(os.path.join(APP, 'data', 'nyc.json'), 'w') as f: json.dump(out, f, indent=1)
    with open(os.path.join(APP, 'data', 'fares.json'), 'w') as f: json.dump(fares, f, indent=1)
    print('zones', len(zones), 'places', len(places), 'travel', len(travel), 'flights', len(fl))
