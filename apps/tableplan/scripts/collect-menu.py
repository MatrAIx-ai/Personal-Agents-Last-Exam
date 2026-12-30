"""Parse local, unauthenticated demo captures. Raw HTML and screenshots stay outside Git."""
import hashlib, json, re, sys
from pathlib import Path
from bs4 import BeautifulSoup

app = Path(__file__).resolve().parents[1]
raw = Path(sys.argv[1])
out = app / 'evidence/data'
out.mkdir(parents=True, exist_ok=True)
def write(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False)+'\n')

def money(text):
    match = re.search(r'£(\d+)\.(\d\d)', text)
    return int(''.join(match.groups())) if match else None

def clean(name):
    # Retain published product names and internal punctuation.
    return name.strip()

sources={}
rows=[]
labels={}
catalogue={}
index={}
product_counts={'menus':0,'items':0}
def page(key):
    global info, digest, filename, sid, soup
    info=json.loads((raw/(key+'.json')).read_text())
    filename=key+'.html'
    html=(raw/filename).read_bytes()
    soup=BeautifulSoup(html,'html.parser')
    digest=hashlib.sha256(html).hexdigest()
    assert 'blocked' not in info['text'].lower()
    sid='menu-'+hashlib.sha256(info['url'].encode()).hexdigest()[:10]
    sources.setdefault(sid,dict(source_id=sid,kind='collected',uri=info['url'],description='Public Spoonfed menu or scheduling controls, anonymous browser session.',license='Source retains original content. Factual values and product names only.',usage='review_required',collection=dict(method='Rendered Chromium DOM, anonymous public menu and scheduling controls',collected_at=info['at']),generation=None))
    index[key]=dict(source_id=sid,page_sha256=digest,collected_at=info['at'])

def add(kind, **fields):
    group=catalogue.setdefault(kind,[])
    rid=kind+'-'+str(len(group)+1)
    row=dict(id=rid,observed_at=info['at'],zone=zone,**fields)
    labels[rid]=dict(label='real',source_id=sid,collected_at=info['at'],page_sha256=digest)
    group.append(row)
    rows.append(dict(kind=kind,source_id=sid,collected_at=info['at'],page=filename,date=info['at'],fields=dict(**fields,zone=zone,location='Mark Lane' if zone=='Catering' else 'Campus '+str(n),identifiers=identifiers,url=info['url'],contact=[a.get_text(strip=True) for a in soup.select('a[href^="mailto:"]')])))
    return rid

identifiers=['chco-demo-site','Birley','Mark Lane','EC2M 7PY']
for key in ('site1','site2'):
    text=json.loads((raw/(key+'.json')).read_text())['text']
    identifiers.extend(text.split('reach out to me here:')[-1].strip().splitlines()[:1])
for n,zone in enumerate(['North','South'],1):
    for i,category in enumerate(['Breakfast','Lunch','Bowl Food','Cakes, Bakes & Snacks','Finger Food','Drinks'],10681):
        page(f'site{n}-{i}')
        assert 'Tue, 15 Dec 12:00' in info['text'] and 'Campus '+str(n) in info['text']
        menus=soup.select('.menu-item-wapper')
        assert menus
        product_counts['menus']+=len(soup.select('h2.m-0'))
        for menu in menus:
            product_counts['items']+=len({e.get_text(strip=True) for e in menu.select('.product-name')})
            title=clean(menu.select_one('h2.m-0').get_text(strip=True))
            header=menu.select_one('.menu-item-basics').get_text(' ',strip=True)
            qty=menu.select_one('.txtNumPerson')
            parent=add('menus',category=category,name=title,pricing='per_guest' if qty else 'per_item')
            if qty:
                price=money(header)
                assert price is not None
                add('prices',subject=parent,gbp_pence=price)
                add('portions',subject=parent,minimum_units=None,minimum_guests=int(qty['data-minqty']),choices={10683:3,10685:4}.get(i))
            seen=set()
            for item in menu.select('.mod-item'):
                name=clean(item.select_one('.product-name').get_text(strip=True))
                if name in seen: continue  # repeated Includes markup
                seen.add(name)
                heading=item.find_parent(class_='menusection')
                section=heading.select_one('h2').get_text(strip=True) if heading else ''
                group=re.sub(r'^\d+\.\s*','',section).strip(':') if re.match(r'^\d+\.',section) else ('Included' if qty else 'Individual')
                child=add('items',menu=parent,name=name,group=group,category=category)
                price=money(item.get_text(' ',strip=True))
                if price is not None: add('prices',subject=child,gbp_pence=price)
                tags=sorted({el['aria-label'] for el in item.select('[aria-label]') if el['aria-label'] in ('Vegetarian','Vegan','Gluten Free')})
                allergen=item.select_one('.allergen-list')
                allergens=allergen.get_text(' ',strip=True).split(':')[-1].strip().split(', ') if allergen else []
                if tags or allergens: add('dietary',subject=child,tags=tags,allergens=allergens)
    page('site'+str(n))
    times=[el.text.strip() for el in soup.select('[id$=ddlSelectionTime] option') if re.fullmatch(r'\d\d:\d\d',el.text.strip())]
    assert times and '12:00' in times
    add('windows',service_date='2026-12-15',local_times=times)
page('basket')
assert 'Charge Total\n£0.00' in info['text'] and '£42.50' in info['text'] and 'Campus 2' in info['text']
add('charges',guests=5,subtotal_gbp_pence=4250,charge_gbp_pence=0,tax_gbp_pence=0)
# Live merchant records are separate from the sample sites. The order of
# categories is fixed so IDs survive a reparse of the same captures.
zone='Catering'
for code in (23452,19825,19826,2322,1065,19810,1046):
    page('live-'+str(code))
    assert 'Wed, 16 Dec 12:00' in info['text'] and 'Login' in info['text']
    category=soup.select_one(f'a[href$="menus/?c={code}"]').get_text(strip=True)
    menus=soup.select('.menu-item-wapper')
    assert menus
    product_counts['menus']+=len(soup.select('h2.m-0'))
    for m in menus:
        product_counts['items']+=len({e.get_text(strip=True) for e in m.select('.product-name')})
        title=m.select_one('h2.m-0').get_text(strip=True)
        bundle=m.select_one('.txtNumPerson')
        parent=add('menus',category=category,name=title,pricing='per_bundle' if bundle else 'per_item')
        if bundle:
            value=money(m.select_one('.menu-item-basics').get_text(' ',strip=True))
            assert value is not None
            add('prices',subject=parent,gbp_pence=value)
            add('portions',subject=parent,minimum_guests=None,minimum_units=int(bundle['data-minqty']),choices=None)
        seen=set()
        for item in m.select('.mod-item'):
            name=item.select_one('.product-name').get_text(strip=True)
            if name in seen: continue
            seen.add(name)
            child=add('items',menu=parent,name=name,group='Bundle component' if bundle else 'Individual',category=category)
            price=money(item.get_text(' ',strip=True))
            if price is not None: add('prices',subject=child,gbp_pence=price)
            tags=sorted({el['aria-label'] for el in item.select('[aria-label]') if el['aria-label'] in ('Vegetarian','Vegan','Gluten Free')})
            field=item.select_one('.allergen-list')
            allergens=field.get_text(' ',strip=True).split(':')[-1].strip().split(', ') if field else []
            if tags or allergens:add('dietary',subject=child,tags=tags,allergens=allergens)
(raw/'parsed.jsonl').write_text(''.join(json.dumps(r)+'\n' for r in rows))
assert all(len(catalogue[k])==v for k,v in product_counts.items())
write(out/'legacy-product-counts.json',product_counts)
write(out/'legacy-captures.json',index)
write(out/'legacy-public-labels.json',labels)
write(app/'data/catalogue.json',catalogue)
dataset=app/'contribution/dataset.json'
ds=json.loads(dataset.read_text())
ds['sources']=[s for s in ds['sources'] if not s['source_id'].startswith('menu-')]+list(sources.values())
write(dataset,ds)
print({k:len(v) for k,v in catalogue.items()})
