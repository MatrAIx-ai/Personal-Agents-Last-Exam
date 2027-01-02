#!/usr/bin/env python3
"""Verify the exact observed catalogues, source labels, images, maps, and synthetic account bank."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re

app=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--raw',type=Path,help='Original frozen modern selected-field DataSF bytes')
parser.add_argument('--legacy-raw',type=Path,help='Canonical frozen historical DBI selected-field JSONL')
args=parser.parse_args()
read=lambda p:json.loads((app/p).read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=read('evidence/public-records.manifest.json')
hist=read('evidence/legacy-records.manifest.json')
stats=read('evidence/data-coverage.json')
modern=read('catalog/records.json')['records']
legacy=[r for entry in hist['shards'] for r in read(entry['path'])['records']]
tags=read('catalog/work-scope-tags.json')
scope=read('evidence/work-scope-manifest.json')
labels=read('evidence/data/labels.json')
maps=read('evidence/map-provenance.json')
map2=read('evidence/combined-map-manifest.json')
credits=read('evidence/credits.json')
checks={}
def require(name,verdict):
    checks[name]=bool(verdict)
    if not verdict:raise SystemExit(f'FAIL: {name}')

require('modern and legacy catalogue SHA-256',sha(app/'catalog/records.json')==stats['catalog_sha256'] and hashlib.sha256((json.dumps({'records':legacy},ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()==hist['normalized_catalog_sha256']==stats['legacy_catalog_sha256'])
require('legacy ordered shard files and hashes',len(hist['shards'])==4 and all(sha(app/s['path'])==s['sha256'] and (app/s['path']).stat().st_size==s['bytes']<12*1024*1024 and len(read(s['path'])['records'])==s['rows'] for s in hist['shards']) and sum(s['rows'] for s in hist['shards'])==len(legacy))
if args.raw:
    require('modern frozen source SHA-256',sha(args.raw)==src['sha256'])
    require('exact modern source-to-runtime rows',json.loads(args.raw.read_bytes())==modern)
raw_rows=[r['legacy_source_record'] for r in legacy]
if args.legacy_raw:
    require('legacy frozen source SHA-256',sha(args.legacy_raw)==hist['canonical_jsonl_sha256']=='bb31c42fcd5e4ff8f681e5f7386d237a8f084a25eda42df43d3194126f3a1213')
    require('exact original legacy selected fields and address rows',raw_rows==[json.loads(line) for line in args.legacy_raw.read_text().splitlines() if line.strip()])
require('modern source unique permit IDs and numbers',len(modern)==len({r['recordid'] for r in modern})==len({r['recordno'] for r in modern})==17986)
require('legacy source unique address records and distinct permit numbers',len(legacy)==len({r['recordid'] for r in legacy})==28743 and len({r['recordno'] for r in legacy})==26539)
require('strict allowed public source fields and row identities',all(set(r)<=set(src['public_fields']) for r in modern) and all(set(s)<=set(hist['selected_fields']) and r['recordid']=='legacy-'+s['record_id'] and r['recordno']==s['permit_number'] for r,s in zip(legacy,raw_rows)))
require('exact legacy address rows and source date/type/status',all(r.get('streetno','')==(s.get('street_number','')+s.get('street_number_suffix','')) and r.get('streetname','')==' '.join(filter(None,[s.get('street_name'),s.get('street_suffix')])).upper() and r.get('postalcode')==s.get('zipcode') and r['submitted_date']==s['permit_creation_date'] and r['status_detail']==s['status'] and r['recordtype']==s.get('permit_type_definition','UNKNOWN') and r['source']=='datasf_legacy' for r,s in zip(legacy,raw_rows)))
require('row-level real labels and source links',all(r['url']['url']=='https://sanfranciscoca.portal.opengov.com/records/'+r['recordid'] and labels[r['recordid']]['label']=='real' and labels[r['recordid']]['source_id']=='datasf' and labels[r['recordid']]['page_sha256']==src['sha256'] for r in modern) and all(r['url']['url']=='https://data.sf.gov/resource/i98e-djp9.json?record_id='+r['legacy_record_id'] and labels[r['recordid']]['label']=='real' and labels[r['recordid']]['source_id']=='datasf-legacy' and labels[r['recordid']]['page_sha256']==hist['canonical_jsonl_sha256'] for r in legacy))
require('actual date and type/status counts',dict(Counter(r['recordtype'] for r in modern))==stats['by_record_type'] and dict(Counter(r['recordtype'] for r in legacy))==hist['type_rows'] and dict(Counter(r['status_detail'] for r in legacy))==hist['status_rows'] and dict(Counter(r['submitted_date'][:7] for r in legacy))==hist['monthly_rows'])
month1={r['submitted_date'][:7] for r in modern};month2={r['submitted_date'][:7] for r in legacy}
require('24 actual data months, 683 distinct days, no synthetic public rows',len(month1)==11 and len(month2)==13 and not month1&month2 and len({r['submitted_date'][:10] for r in modern+legacy})==683 and stats['synthetic_public_records']==0 and stats['observed_months']==24)
require('whitelist evidence exact',len(tags)==15941 and sha(app/'catalog/work-scope-tags.json')==scope['output_sha256'] and dict(Counter(t for group in tags.values() for t in group))==scope['counts_by_tag'] and all(re.fullmatch(r'[A-Za-z ()-]+',t) for group in tags.values() for t in group) and set(tags)<={r['recordid'] for r in modern})
require('combined address and street geometry hashes and exact matches',sha(app/'catalog/geodata/permit-address-coordinates.json')==map2['output_sha256'] and sha(app/'catalog/geodata/sf-active-streets.json')==maps['output_sha256']['sf-active-streets.json'] and len(read('catalog/geodata/permit-address-coordinates.json'))==map2['combined']['unique']==26066 and len(read('catalog/geodata/sf-active-streets.json'))==16378 and map2['modern']['unique']==9896 and map2['legacy']['unique']==18538)
locfacts=read('catalog/geodata/location-facts.json')
locmanifest=read('evidence/location-facts-manifest.json')
locationkeys=read('catalog/geodata/permit-address-coordinates.json')
require('supplemental exact location fact hashes and public-only field whitelist',sha(app/'catalog/geodata/location-facts.json')==locmanifest['output_sha256'] and sha(app/'catalog/geodata/permit-address-coordinates.json')==locmanifest['input_frozen_coordinates_sha256'] and sha(app/'catalog/records.json')==locmanifest['input_frozen_modern_catalogue_sha256'] and len(locfacts)==locmanifest['all_mapped']['supplemented'] and set(locfacts)<=set(locationkeys) and all(set(r)=={'eas_parcel','mbl','zoning','year_built'} and re.fullmatch(r'[0-9A-Z]{7,9}',r['eas_parcel']) and (r['mbl'] is None or re.fullmatch(r'[0-9A-Z]{7,9}',r['mbl'])) and (r['year_built'] is None or 1600<=int(r['year_built'])<=2025) for r in locfacts.values()) and all(sum(bool(r[k]) for r in locfacts.values())==locmanifest['all_mapped'][k] for k in ['mbl','zoning','year_built']) and all(v['license']=='PDDL-1.0' and sum(p['rows'] for p in v['parts'])==v['count'] for v in locmanifest['sources'].values()))
require('all photo hashes and attributable licenses',len(credits)==6 and all(c['author'] and c['license'] and sha(app/'gui/public/images'/c['file'])==c['delivered_sha256'] for c in credits))
bank=read('fixtures/users.json'); banking=read('fixtures/users.manifest.json')
kinds=['applications','payments','inspection_slots','inspections','messages']
private=read('fixtures/minimal.json')
projection=read('fixtures/user-bank-audit.json')
require('fixture bank hash, count, reserved account',sha(app/'fixtures/users.json')==banking['sha256'] and len(bank)==111 and len({u['account_id'] for u in bank})==111 and sum(u['data']['auth']['registered'] for u in bank)==110)
require('private fixture projection exactly matches run-loadable history',all(projection[k]==[r for u in bank for r in u['data'][k]] and len(projection[k])==banking['totals'][k] for k in kinds))
require('fictional account contact fields and sealed synthetic labels',all(d['profile']['email'].endswith('.test') and (re.fullmatch(r'\d{3}-555-01\d{2}',d['profile']['phone']) or d['account_id']=='local-signup' and not d['profile']['phone']) for d in [private,*[u['data'] for u in bank]]) and all(labels[r['id']]['label']=='synthetic' for d in [private,projection] for k in kinds for r in d[k]))
unchecked=[]
if not args.raw:unchecked.append('original modern pinned raw API bytes not supplied')
if not args.legacy_raw:unchecked.append('original legacy canonical selected-field JSONL not supplied')
print(json.dumps({'passed':True,'checks':checks,'unchecked':unchecked},indent=2))
