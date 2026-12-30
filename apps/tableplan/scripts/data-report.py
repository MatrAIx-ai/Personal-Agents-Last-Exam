"""Build the env-real-data manifest and an account-scoped monthly ledger from delivered seeds."""
import json, hashlib, csv
from collections import Counter, defaultdict
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

app=Path(__file__).resolve().parents[1]
out=app/'evidence/data'
tz=ZoneInfo('America/New_York')
def read(p): return json.loads(p.read_text())
def write(name,x): (out/name).write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
manifest=read(app/'fixtures/legacy/history/manifest.json')
labels=read(out/'legacy-public-labels.json')
kinds=[]
catalogue=read(app/'data/catalogue.json')
for k in catalogue:
    category=k in ('menus','items')
    kinds.append(dict(kind=k,path='data.observations.'+k,public=True,id_field='id',date_field='observed_at',
        catalogue=category,filters=['category','zone'] if category else [],distribution_fields=['zone'],
        time_sensitive=k in ('prices','windows','charges'),identifying_fields=[],
        public_fields=['name','category'] if category else [],
        text_policy='facts-only',text_fields=['name'] if category else []))
private={'occasions':'Customer gatherings','candidates':'Private drafts','quotes':'Account-specific price commitments',
         'orders':'Individual bookings','invoices':'Customer billing','notices':'Account notifications'}
for k,reason in private.items():
    kinds.append(dict(kind=k,path='data.'+k,id_field='id',date_field='issued_at' if k in ('invoices','quotes') else 'created_at',
        public=False,reason=reason+' are unpublished and simulated.',people='invented'))
files={}
counts=defaultdict(Counter)
ledger={}
matched={}
recipes={}
commitments=Counter()
item_lookup={i['id']:i for i in catalogue['items']}
public={x['id']:x for rows in catalogue.values() for x in rows}

def record(key,kind,stamp,lab):
    month=datetime.fromisoformat(stamp.replace('Z','+00:00')).astimezone(tz).strftime('%Y-%m')
    assert key not in ledger
    ledger[key]=dict(kind=kind,month=month,**lab)
    counts[kind,month][lab['label']]+=1
for entry in manifest['seeds']:
    path='fixtures/legacy/history/'+entry['file']
    assert hashlib.sha256((app/path).read_bytes()).hexdigest()==entry['sha256']
    seed=read(app/path)
    files[path]=seed['virtual_now']
    d=seed['data']
    for kind in kinds:
        name=kind['kind']
        for row in (d['observations'] if kind['public'] else d)[name]:
            rid=row['id']
            if kind['public']:
                assert rid not in matched and public[rid]==row
                matched[rid]=row
            lab=labels.setdefault(rid,dict(label='synthetic',reason='Simulated private history'))
            assert (lab['label']=='real')==kind['public']
            record(d['account_id']+'/'+rid,name,row[kind['date_field']],lab)
    for pkg,base in zip(d['packages'],[1,2,3,4,6,3],strict=True):
        basis='items-187' if pkg['id']=='package-6' else 'menus-'+str(base)
        adapted={**labels[basis], 'label':'mixed','based_on':basis,
                 'fields':['unit_price_cents','ingredients','options','declaration_status','contains','may_contain'],
                 'reason':'USD scenario rate and price revisions, simplified selections and simulated preparation rules'}
        assert labels.setdefault(pkg['id'],adapted)==adapted
        price=next(p['gbp_pence'] for p in catalogue['prices'] if p['subject']==basis)
        portion=next((p for p in catalogue['portions'] if p['subject']==basis),None)
        if portion is None:
            assert basis=='items-187'
            portion=dict(id=None,minimum_guests=4,choices=None)
        for v in pkg['versions']:
            definition=v['definition']
            assert definition['name']==public[basis]['name']
            assert definition['unit_price_cents']==(price*5+2)//4+50*(v['revision']-1)
            assert definition['minimum_headcount']==portion['minimum_guests']
            recipe=dict(menu=basis,price=next(p['id'] for p in catalogue['prices'] if p['subject']==basis),
                        portion=portion['id'],group_rules=[dict(name=g['name'],per_guest=g['per_guest'],
                        basis='published choice count' if portion['choices'] else 'modeled allocation per group',
                        item_ids=[i['id'] for i in g['items']]) for g in definition['choice_groups']])
            assert recipes.setdefault(pkg['id'],recipe)==recipe
            for group in definition['choice_groups']:
                assert group['per_guest']==(portion['choices'] or 1)
                for item in group['items']:
                    source=item_lookup[item['id']]
                    assert (source['menu'],source['name'],source['group'])==(basis,item['name'],group['name'])
            record(d['account_id']+'/'+pkg['id']+'/'+str(v['revision']),'scenario_offers',v['at'],
                   adapted if v['at']>=adapted['collected_at'] else dict(label='filled',based_on=basis,adaptation=pkg['id'],reason='Reconstructed earlier revision of the USD adaptation'))
    for w in d['windows']:
        labels[w['id']]=dict(label='synthetic',reason='Simulated New York delivery window')
        for t in w['terms']:
            record(d['account_id']+'/'+w['id']+'/'+str(t['revision']),'booking_windows' if w['id'].startswith('service-') else 'scenario_terms',t['at'],
                   dict(label='synthetic',reason='Simulated New York service, capacity, deadlines, tax and USD fee'))
    for o in d['orders']:
        for r,dis in zip(o['revisions'],o['disclosures'],strict=True):
            cfg=r['configuration']
            assert cfg==dis['fields']
            commitments['versions']+=1
            selected=cfg['selections']
            allocations={x['item_id']:x['quantity'] for x in selected}
            assert len(allocations)==len(selected)
            assert all(0<n<=cfg['headcount'] for n in allocations.values())
            for g in r['package_snapshot']['choice_groups']:
                assert sum(allocations.pop(x['id'],0) for x in g['items'])==g['per_guest']*cfg['headcount']
            assert not allocations
            commitments['with_choices' if selected else 'fixed']+=1
            for row in selected:
                key=f"{d['account_id']}/{o['id']}/selection/{r['revision']}/{row['item_id']}"
                record(key,'selection_lines',r['at'],dict(label='synthetic',based_on=row['item_id'],quantity=row['quantity'],reason='Simulated customer allocation'))
                commitments['lines']+=1
                commitments['units']+=row['quantity']
        for key in ('revisions','disclosures','fulfillment'):
            for i,row in enumerate(o[key]):
                record(d['account_id']+'/'+o['id']+'/'+key+'/'+str(i),key,row['at'],dict(label='synthetic',reason='Private simulation'))
        if o.get('cancelled_at'): record(d['account_id']+'/'+o['id']+'/cancel','cancellations',o['cancelled_at'],dict(label='synthetic',reason='Private simulation'))
    for c in d['candidates']:
        for v in c['revisions']:
            record(d['account_id']+'/'+c['id']+'/'+str(v['revision']),'draft_revisions',v['at'],dict(label='synthetic',reason='Private simulation'))
assert matched==public
write('legacy-business-coverage.json',dict(distinct_observations=len(matched),commitments=commitments,package_basis=recipes,
    public_observations_by_kind={k:len(rows) for k,rows in catalogue.items()},
    simulation_by_kind={k:dict(sum((c for (kind,m),c in counts.items() if kind==k),Counter())) for k in sorted(set(k for k,m in counts)-set(catalogue))}))
write('legacy-labels.json',labels)
write('legacy-account-labels.json',ledger)
with (out/'legacy-monthly.csv').open('w') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow(['kind','month','real','mixed','filled','synthetic','real_share'])
    for kind in sorted(set(k for k,m in counts)):
        for i in range(24):
            m=f'{2025+i//12}-{1+i%12:02}'
            c=counts[kind,m]
            writer.writerow([kind,m,*[c[k] for k in ('real','mixed','filled','synthetic')],c['real']/sum(c.values()) if c else 'N/A'])
write('legacy-real-data.json',dict(schema='pale.real-data.v1',app='tableplan',timezone=tz.key,product='Spoonfed',seed_files=list(files),
    labels='evidence/data/legacy-labels.json',kinds=kinds,clocks=files,product_domains=['getspoonfed.com'],
    selection='Two demo sites × six categories plus seven live merchant categories, partitioned by page. Include all menu entries and unique components per menu. Lunch carries site times and the observed basket charge where available. Account-local IDs can repeat across seeds. See legacy-account-labels.json and legacy-monthly.csv for all simulated revisions and terms.',
    product_counts=[dict(kind=k,query='Demo sites Dec 15 and merchant Dec 16 at noon. Count distinct entries per menu, excluding duplicate Includes markup.',count=read(out/'legacy-product-counts.json')[k],captured='2026-12-15') for k in ('menus','items')]))
