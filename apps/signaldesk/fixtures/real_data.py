"""Build the standard manifests and record labels from SignalDesk's loadable seeds.

Pass a private collection directory containing the 72 hashed raw HTML files.
Use collect_stats.py and check_real_data.py from the upstream env-real-data skill next.
"""
import gzip
import hashlib
import json
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
OUT = APP / 'evidence/data'
REASONS = {
    'accounts': 'One fictional subscriber household.',
    'lines': 'Private assignments of three fictional account members.',
    'usage': 'Private household usage events.',
    'charges': 'Private account ledger including monthly statements and activation charges.',
    'passes': 'Bookings made by fictional members.',
    'receipts': 'Private confirmations of account changes.',
    'notices': 'Private usage and billing notifications.',
    'previews': 'Private unconfirmed owner choices.',
    'pass_products': 'Two simulated add-ons offered only inside this benchmark account. Fi has no corresponding public product.'
}
PRIVATE_DATES = {'usage':'occurred_at', 'charges':'at', 'passes':'start', 'receipts':'at', 'notices':'at'}
SOURCE_KIND = {'plans':'plans', 'phones':'phones', 'rates':'international-rates'}


def load(file):
    return json.loads((APP/file).read_text(encoding='utf8'))


def write(file, obj):
    file.parent.mkdir(exist_ok=True, parents=True)
    file.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')


def classification(kind, row):
    if kind == 'phones' and row['cents'] is None:
        return {'label':'mixed','fields':['cents'],'reason':'Published model name. The archived card lacks the dynamic price response. cents is explicitly null.'}
    if kind == 'plans' and 'household' in row:
        reasons={
            'domestic_mb':'A single shared pool uses the published per-person high-speed quantity.',
            'roaming_mb':'The simulator allocates a separate per-line roaming bucket.',
            'coverage':'The booking workflow uses the approved six destinations, Canada/Mexico only, or domestic service.',
            'hotspot_mb':'Per-line hotspot use also consumes the shared pool. An uncapped published hotspot uses the data ceiling.'
        }
        return {'label':'mixed','fields':['household.'+f for f in reasons],'reason':' '.join(reasons.values()),'field_reasons':reasons}
    return {'label':'real'}


def main(private):
    sources=load('evidence/public-sources.json')
    full=load('fixtures/year-end.json')
    public_kinds=[dict(kind=k,path='catalogue.'+k,id_field='id',date_field='at',public=True,
                       catalogue=True,time_sensitive=True,text_policy='facts-only',
                       public_fields=['source.name' if k=='plans' else 'name'],
                       identifying_fields=[]) for k in SOURCE_KIND]
    kinds=public_kinds+[dict(kind=k,path=k,id_field='id',date_field=PRIVATE_DATES.get(k),
                            public=False,reason=v,people='invented') for k,v in REASONS.items()]
    labels={}
    parsed=[]
    for k,rows in full['catalogue'].items():
        for row in rows:
            month=row['at'][:7]
            src=sources[month][k]
            page=SOURCE_KIND[k]+'-'+month.replace('-','')+'.html.gz'
            labels[row['id']]={**classification(k,row),'source_id':'fi-'+k,
                                'collected_at':src['retrieved'],'page_sha256':src['sha256']}
            facts=row.get('source', {key:v for key,v in row.items() if key not in ('id','at')})
            parsed.append(dict(kind=k,source_id='fi-'+k,collected_at=src['retrieved'],page=page,date=row['at'],
                               fields={**facts,'page_url':src['url'],'archive_url':src['download']}))
    for month, batch in sources.items():
        for kind, src in batch.items():
            path=private/(SOURCE_KIND[kind]+'-'+month.replace('-','')+'.html.gz')
            assert hashlib.sha256(gzip.decompress(path.read_bytes())).hexdigest()==src['sha256']
    for name in ('default','year-end'):
        seed=load('fixtures/'+name+'.json')
        for k in REASONS:
            for r in seed[k]:
                labels[r['id']]={'label':'synthetic','reason':REASONS[k]}
        # No pending plan exists at either captured clock; its receipts are labelled.
        assert seed['pending'] is None
    write(OUT/'labels.json',labels)
    (private/'signaldesk-parsed.jsonl').write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in parsed),encoding='utf8')
    for name in ('default','year-end'):
        path='fixtures/'+name+'.json'
        seed=load(path)
        man=dict(schema='pale.real-data.v1',app='signaldesk',timezone='Etc/UTC',product='Google Fi Wireless',
                 seed_files=[path],clocks={path:seed['settled_at']},labels='evidence/data/labels.json',kinds=kinds,
                 selection='All verified monthly observations dated on or before this seed clock. November 18 at startup, December 31 for the full evaluation. Each manifest counts one independent snapshot.',
                 pictures={'policy':'Five licensed stock photos. Pictorial evidence uses public captures. See evidence/data.md.','licence':'Pexels License'},
                 product_domains=['fi.google.com'],product_counts=[
                     {'kind':k,'query':'All published monthly '+k+' observations through '+seed['settled_at'][:10],
                      'count':sum(1 for r in parsed if r['kind']==k and r['date']<=seed['settled_at']),
                      'captured':'2026-12-08'} for k in SOURCE_KIND],
                 source_pages='../public-sources.json')
        write(OUT/('real-data.json' if name=='default' else 'year-end.json'),man)


if __name__=='__main__':
    main(Path(sys.argv[1]))
