"""Extract arrivals at JFK and LGA from BTS "Reporting Carrier On-Time Performance" monthly files.

Usage: python bts_arrivals.py <out.jsonl> <ontime_YYYY_M.zip>...

One JSON line per flight: date, carrier (IATA), number, origin, destination, scheduled and actual
arrival (local hhmm, as BTS publishes them), arrival delay in minutes, cancelled and diverted flags.
The zip files stay on the contributor's machine; their sizes and SHA-256 are written to <out>.files.json.
"""
import csv, hashlib, io, json, os, sys, zipfile

out, zips = sys.argv[1], sys.argv[2:]
files = []
with open(out, 'w') as w:
    for z in zips:
        h = hashlib.sha256(open(z, 'rb').read()).hexdigest()
        files.append({'file': os.path.basename(z), 'bytes': os.path.getsize(z), 'sha256': h})
        with zipfile.ZipFile(z) as zf:
            name = next(n for n in zf.namelist() if n.endswith('.csv'))
            with zf.open(name) as f:
                for r in csv.DictReader(io.TextIOWrapper(f, encoding='latin-1')):
                    if r['Dest'] not in ('JFK', 'LGA'): continue
                    w.write(json.dumps({'date': r['FlightDate'], 'carrier': r['Reporting_Airline'], 'number': r['Flight_Number_Reporting_Airline'],
                                        'origin': r['Origin'], 'origin_city': r['OriginCityName'], 'dest': r['Dest'], 'crs_arr': r['CRSArrTime'], 'arr': r['ArrTime'] or None,
                                        'delay': float(r['ArrDelay']) if r['ArrDelay'] else None, 'cancelled': r['Cancelled'] == '1.00',
                                        'diverted': r['Diverted'] == '1.00', 'source': os.path.basename(z)}) + '\n')
        print(os.path.basename(z), flush=True)
json.dump(files, open(out + '.files.json', 'w'), indent=1)
