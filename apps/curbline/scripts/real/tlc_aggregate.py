"""Aggregate one month of NYC TLC High Volume FHV trip records (Uber trips only, license HV0003).

Usage: python tlc_aggregate.py <fhvhv_tripdata_YYYY-MM.parquet> <out_dir>

Writes <out_dir>/<YYYY-MM>.json with, for every pickup zone x drop-off zone x Curbline time band:
trip count, median miles, median minutes and the sums needed to fit a per-trip rate
(base fare against miles and minutes), plus the month's surcharge amounts as charged.
It also keeps a small, reproducible sample of whole trip records (every trip whose hash falls in a
bucket) for the evidence examples. The parquet file itself stays on the contributor's machine;
its size and SHA-256 are written next to the aggregate.
"""
import hashlib, json, os, sys
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq

src, out_dir = sys.argv[1], sys.argv[2]
month = os.path.basename(src).split('_')[-1].split('.')[0]
cols = ['hvfhs_license_num', 'request_datetime', 'pickup_datetime', 'dropoff_datetime', 'PULocationID', 'DOLocationID',
        'trip_miles', 'trip_time', 'base_passenger_fare', 'tolls', 'bcf', 'sales_tax', 'congestion_surcharge', 'airport_fee',
        'tips', 'wav_request_flag', 'shared_request_flag']
pf = pq.ParquetFile(src)
have = set(pf.schema_arrow.names)
if 'cbd_congestion_fee' in have: cols.append('cbd_congestion_fee')

def band_of(hour_minute):
    # Curbline bands: night 22:00-06:30, peak 06:30-09:30 and 16:00-19:00, offpeak otherwise.
    m = hour_minute
    night = pc.or_(pc.greater_equal(m, 1320), pc.less(m, 390))
    peak = pc.or_(pc.and_(pc.greater_equal(m, 390), pc.less(m, 570)), pc.and_(pc.greater_equal(m, 960), pc.less(m, 1140)))
    return pc.if_else(night, 'night', pc.if_else(peak, 'peak', 'offpeak'))

groups = {}
surcharge = {'trips': 0}
sample = []
for rg in range(pf.num_row_groups):
    t = pf.read_row_group(rg, columns=cols)
    t = t.filter(pc.and_(pc.equal(t['hvfhs_license_num'], 'HV0003'), pc.equal(t['shared_request_flag'], 'N')))
    t = t.filter(pc.and_(pc.greater(t['trip_miles'], 0.2), pc.and_(pc.greater(t['trip_time'], 60), pc.greater(t['base_passenger_fare'], 0))))
    if t.num_rows == 0: continue
    pu = t['pickup_datetime']
    hm = pc.add(pc.multiply(pc.hour(pu), 60), pc.minute(pu))
    t = t.append_column('band', band_of(hm))
    minutes = pc.divide(pc.cast(t['trip_time'], pa.float64()), 60.0)
    t = t.append_column('minutes', minutes)
    t = t.append_column('mm', pc.multiply(t['trip_miles'], t['trip_miles']))
    t = t.append_column('tt', pc.multiply(minutes, minutes))
    t = t.append_column('mt', pc.multiply(t['trip_miles'], minutes))
    t = t.append_column('fm', pc.multiply(t['base_passenger_fare'], t['trip_miles']))
    t = t.append_column('ft', pc.multiply(t['base_passenger_fare'], minutes))
    agg = t.group_by(['PULocationID', 'DOLocationID', 'band']).aggregate([
        ('trip_miles', 'count'), ('trip_miles', 'sum'), ('minutes', 'sum'), ('base_passenger_fare', 'sum'),
        ('mm', 'sum'), ('tt', 'sum'), ('mt', 'sum'), ('fm', 'sum'), ('ft', 'sum'),
        ('trip_miles', 'tdigest'), ('minutes', 'tdigest'), ('base_passenger_fare', 'tdigest')])
    for r in agg.to_pylist():
        k = (r['PULocationID'], r['DOLocationID'], r['band'])
        g = groups.setdefault(k, {'n': 0, 'miles': 0, 'minutes': 0, 'fare': 0, 'mm': 0, 'tt': 0, 'mt': 0, 'fm': 0, 'ft': 0, 'med': []})
        n = r['trip_miles_count']
        g['n'] += n
        for a, b in [('miles', 'trip_miles_sum'), ('minutes', 'minutes_sum'), ('fare', 'base_passenger_fare_sum'), ('mm', 'mm_sum'),
                     ('tt', 'tt_sum'), ('mt', 'mt_sum'), ('fm', 'fm_sum'), ('ft', 'ft_sum')]:
            g[a] += r[b]
        g['med'].append((n, r['trip_miles_tdigest'][0], r['minutes_tdigest'][0], r['base_passenger_fare_tdigest'][0]))
    surcharge['trips'] += t.num_rows
    for c in ['tolls', 'bcf', 'sales_tax', 'congestion_surcharge', 'airport_fee', 'cbd_congestion_fee', 'tips']:
        if c not in t.column_names: continue
        col = pc.fill_null(t[c], 0)
        surcharge.setdefault(c, {'sum': 0, 'nonzero': 0, 'values': {}})
        surcharge[c]['sum'] += pc.sum(col).as_py() or 0
        surcharge[c]['nonzero'] += pc.sum(pc.cast(pc.greater(col, 0), pa.int64())).as_py() or 0
        if c in ('congestion_surcharge', 'airport_fee', 'cbd_congestion_fee'):
            vc = pc.value_counts(pc.round(col, 2)).to_pylist()
            for v in vc:
                key = str(v['values'])
                surcharge[c]['values'][key] = surcharge[c]['values'].get(key, 0) + v['counts']
    # bcf and sales tax as a share of the base fare
    for c in ['bcf', 'sales_tax']:
        surcharge.setdefault(c + '_rate_num', 0); surcharge.setdefault(c + '_rate_den', 0)
        surcharge[c + '_rate_num'] += pc.sum(pc.fill_null(t[c], 0)).as_py() or 0
        surcharge[c + '_rate_den'] += pc.sum(t['base_passenger_fare']).as_py() or 0
    # a reproducible sample: request time + zones hashed, 1 in 4000
    keys = pc.binary_join_element_wise(pc.cast(t['request_datetime'], pa.string()), pc.cast(t['PULocationID'], pa.string()),
                                       pc.cast(t['DOLocationID'], pa.string()), pc.cast(t['trip_time'], pa.string()), '|')
    for i, k in enumerate(keys.to_pylist()):
        if int(hashlib.sha256(k.encode()).hexdigest()[:8], 16) % 4000 == 0:
            row = {c: t[c][i].as_py() for c in t.column_names if c not in ('mm', 'tt', 'mt', 'fm', 'ft')}
            for c in ('request_datetime', 'pickup_datetime', 'dropoff_datetime'): row[c] = row[c].isoformat()
            sample.append(row)

out = []
for (pu, do, band), g in sorted(groups.items()):
    n = g['n']
    w = sorted(g['med'], key=lambda x: -x[0])[0]  # median of the largest row-group chunk (tdigest per chunk)
    # weighted mean of chunk medians
    tot = sum(x[0] for x in g['med'])
    med = [sum(x[0] * x[j] for x in g['med']) / tot for j in (1, 2, 3)]
    out.append({'pu': pu, 'do': do, 'band': band, 'n': n, 'miles_sum': g['miles'], 'minutes_sum': g['minutes'], 'fare_sum': g['fare'],
                'mm': g['mm'], 'tt': g['tt'], 'mt': g['mt'], 'fm': g['fm'], 'ft': g['ft'],
                'median_miles': med[0], 'median_minutes': med[1], 'median_fare': med[2]})
size = os.path.getsize(src)
h = hashlib.sha256()
with open(src, 'rb') as f:
    for chunk in iter(lambda: f.read(1 << 24), b''): h.update(chunk)
os.makedirs(out_dir, exist_ok=True)
with open(os.path.join(out_dir, month + '.json'), 'w') as f:
    json.dump({'month': month, 'file': os.path.basename(src), 'bytes': size, 'sha256': h.hexdigest(), 'groups': out,
               'surcharge': surcharge, 'sample': sample}, f)
print(month, 'trips', surcharge['trips'], 'groups', len(out), 'sample', len(sample))
