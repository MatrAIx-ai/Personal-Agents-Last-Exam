"""Build labels and a smoke seed envelope without changing either shipped dataset."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
out=root/'evidence/data'
def read(p):return json.loads((root/p).read_text())
def write(p,d):p.write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n')
minimal=read('fixtures/minimal.json')
history=read('data/history-v1/generated/load-seed.json')
binding=read('fixtures/binding.json')
clock=read('fixtures/clock.json')['initial_time']
projection={'data':minimal,'binding':binding,'virtual_now':clock}
write(out/'smoke-seed-projection.json',projection)
descriptions={
'libraries':('id','Account-local library and grant records, not published; invented principals.'),
'records':('id','Account-local saved bibliography, including private tags and reading status; fictional citations.'),
'catalog':('id','Approved fictional local import catalog, not a public Zotero catalog or observed source. A public bibliography extension would require separate review.'),
'notes':('record_id','Private account annotations; invented and linked to fictional records.'),
'collections':('id','Private/group account collections and memberships; invented.'),
'exports':('id','Private saved citation artifacts with fictional references.'),
'previews':('record_id','Account-held synthetic text preview, not published attachment text.'),
}
kinds=[{'kind':k,'path':'data.'+k,'id_field':idf,'date_field':None,'public':False,'reason':reason,'people':'invented'} for k,(idf,reason) in descriptions.items()]
for k,idf,reason in [('people','person_id','Synthetic principals used only for account binding.'),('accounts','account_id','Private account identifiers, generated for scenarios.')]:
 kinds.append({'kind':k,'path':'binding.'+k,'id_field':idf,'date_field':None,'public':False,'reason':reason,'people':'invented'})
labels={}
for seed in (projection,history):
 for k in kinds:
  obj=seed
  for key in k['path'].split('.'):obj=obj[key]
  for rec in obj:
   labels[str(rec[k['id_field']])]={'label':'synthetic','source_id':'authored','reason':'Fictional approved local scenario data; not collected observations.'}
write(out/'labels.json',labels)
manifest={'schema':'pale.real-data.v1','app':'research-library','product':'Zotero Web Library (workflow reference only)','timezone':'Asia/Shanghai','seed_files':['evidence/data/smoke-seed-projection.json','data/history-v1/generated/load-seed.json'],'labels':'evidence/data/labels.json','kinds':kinds,'local_collection':[],'local_distributions':{},'product_counts':[],'product_domains':['zotero.org'],'selection':'All approved smoke and opt-in history records; no public or private production data collected. Smoke envelope is a direct projection of the original fixture and binding. The fictional local import catalog is not a claim of public bibliography coverage. The only public-like fields are title, author and year; all are fictional here. A separately reviewed licensed public metadata sample is optional and not included.','clocks':{'evidence/data/smoke-seed-projection.json':clock,'data/history-v1/generated/load-seed.json':history['virtual_now']},'note':'The 486-entry synthetic activity ledger is separate source provenance, not a loaded record kind; the existing history coverage report independently checks it. The trash list holds record-ID references only and is empty in both shipped seeds. No copied Zotero content, real personal data, raw collection or collection date exists.'}
write(out/'real-data.json',manifest)
