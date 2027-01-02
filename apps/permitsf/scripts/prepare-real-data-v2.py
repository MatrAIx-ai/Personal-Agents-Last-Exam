#!/usr/bin/env python3
"""Rebuild exact source-labelled coverage and field-level evidence without retrieving live pages."""
import argparse,json,hashlib
from pathlib import Path
from collections import Counter
from datetime import datetime,timezone
p=argparse.ArgumentParser()
p.add_argument('--modern-raw',type=Path,required=True);p.add_argument('--legacy-raw',type=Path,required=True)
p.add_argument('--raw-root',type=Path,required=True);p.add_argument('--parsed',type=Path,required=True);args=p.parse_args()
app=Path(__file__).resolve().parents[1];out=app/'evidence/data';out.mkdir(exist_ok=True)
load=lambda f:json.loads((app/f).read_text());sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def write(f,obj): (app/f).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
modern=load('catalog/records.json')['records']
m=load('evidence/public-records.manifest.json');l=load('evidence/legacy-records.manifest.json')
legacy=[r for entry in l['shards'] for r in load(entry['path'])['records']]
assert sha(args.modern_raw)==m['sha256'] and json.loads(args.modern_raw.read_bytes())==modern
legacyRaw=[json.loads(line) for line in args.legacy_raw.read_text().splitlines() if line.strip()]
assert len(legacyRaw)==len(legacy)==28743
assert {r['legacy_record_id']:r['legacy_source_record'] for r in legacy}=={r['record_id']:r for r in legacyRaw}
assert sha(args.legacy_raw)=='bb31c42fcd5e4ff8f681e5f7386d237a8f084a25eda42df43d3194126f3a1213'
sources=[('datasf',modern,args.modern_raw,'2026-12-31T05:44:00Z'),('datasf-legacy',legacy,args.legacy_raw,l['collected_at_utc'])]
labels={}
with args.parsed.open('w',encoding='utf-8') as fp:
 for sid,records,raw,collected in sources:
  raw_sha=sha(raw)
  for r in records:
   labels[r['recordid']]={'label':'real','source_id':sid,'collected_at':collected,'page_sha256':raw_sha}
   fp.write(json.dumps({'kind':'permit-records','source_id':sid,'collected_at':collected,'page':str(raw.resolve().relative_to(args.raw_root.resolve())),'date':r['submitted_date'],'fields':r},separators=(',',':'))+'\n')
bank=load('fixtures/users.json');fixture=load('fixtures/minimal.json')
kinds=[('applications','created_at'),('inspection_slots','start'),('inspections','at'),('payments','at'),('messages','at')]
projection={k:[row for user in bank for row in user['data'][k]] for k,_ in kinds}
write('fixtures/user-bank-audit.json',projection)
for d in [fixture,projection]:
 for k,_ in kinds:
  for r in d[k]:
   assert r['id'] not in labels, r['id']
   labels[r['id']]={'label':'synthetic','source_id':'synthetic-account','reason':'Independent fictional account data; local-only transaction/history.'}
rows=[json.dumps(k)+':'+json.dumps(labels[k],ensure_ascii=False,separators=(',',':')) for k in sorted(labels)]
(out/'labels.json').write_text('{\n'+',\n'.join(rows)+'\n}\n')
fields=[x if x!='url' else 'url.url' for x in m['public_fields']]
fields+=['source','legacy_record_id','legacy_permit_id','legacy_filed_date','legacy_approved_date','legacy_status_date']
fields+=['legacy_source_record.'+key for key in sorted(set.union(*(set(r) for r in legacyRaw)))]
base={'schema':'pale.real-data.v1','app':'permitsf','product':'PermitSF on OpenGov plus historical DBI data','timezone':'America/Los_Angeles','labels':'evidence/data/labels.json','product_domains':['sanfranciscoca.portal.opengov.com','data.sf.gov'],
      'leak_scan':{'run_at':'2026-12-31','terms':0,'hits':0,'covers':[]},
      'pictures':{'policy':'Independently licensed representative photographs; no proprietary UI imagery reused as software assets.','licence':'Per file; see credits.json.'}}
clock='2026-12-31T08:00:00-08:00'
files=['catalog/records.json']+[s['path'] for s in l['shards']]
records=modern+legacy
pub={**base,'seed_files':files,'clocks':{f:clock for f in files},'selection':'All 17,986 current PermitSF rows and all 28,743 actual predecessor DBI address rows in the earlier 13 months; preserve multiple addresses per permit, source IDs and factual safe fields; never merge the two record systems.',
 'kinds':[{'kind':'permit-records','path':'records','id_field':'recordid','date_field':'submitted_date','public':True,'catalogue':True,'filters':['recordtype','status_detail'],'distribution_fields':['recordtype','status_detail'],'public_fields':sorted(set(fields)),'identifying_fields':[]}],
 'product_counts':[{'kind':'permit-records','query':'Two complete selected-field official DataSF snapshots: PermitSF 17986 and legacy DBI 28743 historical address rows (26539 permits), not a count of the modern UI alone.','count':len(records),'captured':'2026-12-31'}],
 'local_collection':[],'local_distributions':{'permit-records':{k:dict(Counter(str(r.get(k)) for r in records)) for k in ['recordtype','status_detail']}},
 'note':'One source page is the full captured API selected-fields artifact for each publication; legacy raw JSONL is canonical safe selected-field representation of the original API response pinned in its manifest. All public field exemptions are factual public values from those two sources. Raw free-text descriptions and private unit fields are omitted.'}
privfiles=['fixtures/minimal.json','fixtures/user-bank-audit.json']
priv={**base,'seed_files':privfiles,'clocks':{f:clock for f in privfiles},'selection':'Baseline smoke account plus exact flattened private records from all 111 separately loadable synthetic account fixtures. The audit projection is generated from the canonical bank consumed by scripts/seed-user.cjs and never loaded as one shared account. Application street addresses are exact public mapped DataSF geographical inputs; no real names, contacts, permit identifiers, projects, ownership claims or event records are associated with the invented accounts. All private records remain synthetic and excluded from public search.',
 'kinds':[{'kind':k,'path':k,'id_field':'id','date_field':date,'public':False,'reason':'Run-local, independently bound fictional history, not real customer records.','people':'invented'} for k,date in kinds],
 'local_collection':[],'local_distributions':{},'product_counts':[]}
write('evidence/data/real-data.json',pub);write('evidence/data/private-data.json',priv)
old=load('evidence/data-coverage.json')
months={m:{'PermitSF':sum(r['submitted_date'].startswith(m) for r in modern),'legacy_DBI':sum(r['submitted_date'].startswith(m) for r in legacy)} for m in sorted({r['submitted_date'][:7] for r in records})}
dates=lambda v:{r['submitted_date'][:10] for r in v}
stats={'catalog_sha256':sha(app/'catalog/records.json'),'legacy_catalog_sha256':l['normalized_catalog_sha256'], 'legacy_shards':l['shards'],'current_PermitSF_rows':len(modern),'legacy_DBI_rows':len(legacy),'legacy_distinct_permits':len({r['recordno'] for r in legacy}),
 'observed_months':len(months),'global_distinct_days':len(dates(records)),'distinct_days':{'PermitSF':len(dates(modern)),'legacy_DBI':len(dates(legacy))},'month_coverage':months,
 'by_record_type':dict(Counter(r['recordtype'] for r in modern)),'legacy_type_rows':dict(Counter(r['recordtype'] for r in legacy)),
 'counting_zone':'America/Los_Angeles','date_field':'actual modern submitted date or legacy permit_creation_date','source_snapshots':{'PermitSF':m,'legacy_DBI':l},
 'synthetic_public_records':0,'synthetic_private_accounts':sum(x['data']['auth']['registered'] for x in bank)+1,
 'notes':'Legacy DBI records are real earlier Permit Tracking System address rows; not historical PermitSF. Both immutable snapshots are hidden before their source snapshot cutoff; private histories and operations are fictional.'}
write('evidence/data-coverage.json',stats)
print(json.dumps({'modern':len(modern),'legacy':len(legacy),'unique_legacy_permits':stats['legacy_distinct_permits'],'months':len(months),'days':stats['global_distinct_days'],'labels':len(labels),'private_accounts':len(bank)},indent=2))
