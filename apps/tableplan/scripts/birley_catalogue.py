"""Build a public-fact catalogue from private Playwright captures. No network."""
import argparse
import hashlib
import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from bs4 import BeautifulSoup

APP = Path(__file__).resolve().parents[1]
URL = 'https://api.getspoonfed.com/215/birley-sandwiches/'
SOURCE = 'birley-store-215'
ROOT = 'evidence/data/birley/'
FIELDS = {
    'selections': ['postcode', 'date', 'time', 'delivery', 'times'],
    'boundaries': ['postcode', 'date', 'times', 'message'],
    'categories': ['name', 'category_id', 'image'],
    'menus': ['name', 'category', 'menu_id', 'minimum', 'image', 'pence'],
    'items': ['name', 'category', 'menu_id', 'item_id', 'section', 'pence', 'marks', 'allergens', 'image'],
    'branding': ['logo'],
}


def clean(value):
    return ' '.join(value.split())


def text(node):
    return clean(node.get_text(' ')) if node else ''


def price(node):
    prices = re.findall(r'£([0-9,]+)\.(\d{2})', text(node))
    if not prices:
        return None
    assert len(prices) == 1
    pounds, pennies = prices[0]
    return 100 * int(pounds.replace(',', '')) + int(pennies)


def image(node):
    if node is None:
        return None
    url = node.get('src') or node['srcset'].split()[0]
    assert url.startswith('https://spoonimg.imgix.net/215/images/'), url
    return url


def save(file, obj):
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n')


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def parse(raw, output, partial=False):
    if not __debug__:
        raise RuntimeError('Run with Python assertions enabled for source checks')
    records = {k: {} for k in FIELDS}
    parsed, labels, sources = [], {}, {}
    counts = defaultdict(set)

    def add(kind, fields, page):
        # Content versions are immutable. Keep distinct merchant IDs even for equal display names.
        encoded = json.dumps(fields, ensure_ascii=False, sort_keys=True).encode()
        # Delimit hash blocks so long runs of digits cannot be mistaken for phone numbers.
        rid = 'b215-' + kind + '-' + hashlib.sha256(encoded).digest()[:8].hex('_', 2)
        parsed.append(dict(kind=kind, source_id=SOURCE, collected_at=page['observed_at'],
                           page=page['sha256']+'.html', date=page['observed_at'], fields=fields))
        if rid not in records[kind]:
            records[kind][rid] = dict(id=rid, observed_at=page['observed_at'], **fields)
            labels[rid] = dict(label='real', source_id=SOURCE, collected_at=page['observed_at'],
                               page_sha256=page['sha256'])
        else:
            assert records[kind][rid] == dict(id=rid, observed_at=records[kind][rid]['observed_at'], **fields)
        return rid

    def read(page, url):
        content = (raw / (page['sha256']+'.html')).read_bytes()
        assert digest(content) == page['sha256']
        assert page['sha256'] not in sources, 'Unexpected identical page hash, check session and delivery selection'
        soup = BeautifulSoup(content.decode(), 'html.parser')
        assert soup.select_one('#hlLogin') and soup.select_one('#imgLogo')
        sources[page['sha256']] = dict(url=url, observed_at=page['observed_at'])
        return soup

    rows = [json.loads(f.read_text()) for f in raw.glob('*.json')]
    for row in sorted((r for r in rows if r.get('complete')), key=lambda r:r['pages'][0]['observed_at']):
        pages = {p['name']:p for p in row['pages']}
        postcode = row['postcode']
        if row['status'] == 'initial':
            p = pages['first']
            dom = read(p, URL)
            times = [text(o) for o in dom.select('select[id$=ddlSelectionTime] option') if re.fullmatch(r'\d\d:\d\d',text(o))]
            assert times and times == row['default_times']
            add('boundaries',dict(postcode=postcode, date=str(datetime.strptime(row['first_date'],'%d/%m/%Y').date()),
                                  state='initial',times=times),p)
            continue
        if row['status'] == 'refused':
            p = pages['refused']
            msg = 'This location is outside of our normal delivery zone.'
            assert msg in text(read(p, URL))
            add('boundaries', dict(postcode=postcode, state='refused', message=msg), p)
            continue
        if row['status'] == 'probe' or 'weekend' in row:
            probe = row['status'] == 'probe'
            p = pages['past_deadline' if probe else 'weekend']
            check = row['schedule' if probe else 'weekend']
            d = datetime.strptime(check['value'], '%d/%m/%Y').date()
            at = datetime.fromisoformat(p['observed_at'].replace('Z','+00:00')).astimezone(ZoneInfo('Europe/London'))
            assert (d == at.date() and at.hour < 8) if probe else d.weekday() == 5
            assert not check['loading']
            dom = read(p, URL)
            assert [text(o) for o in dom.select('select[id$=ddlSelectionTime] option') if re.fullmatch(r'\d\d:\d\d',text(o))] == check['options']
            add('boundaries', dict(postcode=postcode, date=str(d), state='past_deadline' if probe else 'weekend',
                                    times=check['options'], continue_visible=check['continue']), p)
            control = pages['control' if probe else 'first']
            times = row['control']['options'] if probe else row['default_times']
            control_dom = read(control, URL)
            assert times == [text(o) for o in control_dom.select('select[id$=ddlSelectionTime] option') if re.fullmatch(r'\d\d:\d\d',text(o))]
            if 'loading' in text(control_dom.select_one('select[id$=ddlSelectionTime]')).lower():
                assert not probe and not times
                del sources[control['sha256']]
            else:
                add('boundaries', dict(postcode=postcode, date=str(datetime.strptime(row['control']['value'] if probe else row['first_date'],'%d/%m/%Y').date()),
                                        state='control' if probe else 'initial', times=times), control)
            if probe:
                continue
        origin = pages['menu']
        landing = read(origin, URL+'menus/')
        stamp = datetime.strptime(row['date'], '%Y-%m-%d').strftime('%d %b')+' '+row['time']
        assert stamp in text(landing) and row['delivery'] in text(landing)
        assert row['time'] in row['schedule']['options']
        add('branding', dict(logo=image(landing.select_one('#imgLogo'))), origin)
        categories = []
        links = landing.select('.menu-category-item')
        assert len(links) == len(row['categories']) > 0
        for link, c in zip(links, row['categories']):
            cid = c['id']
            assert c['url'] == URL+'menus/?c='+cid and link['href'].endswith('?c='+cid)
            assert clean(c['name']) == text(link)
            cat = add('categories', dict(category_id=cid, name=text(link), image=image(link.select_one('img'))), origin)
            page = pages[cid]
            soup = read(page, c['url'])
            assert stamp in text(soup) and row['delivery'] in text(soup)
            assert soup.select_one('.nav-categorylist a.active')['href'].endswith('?c='+cid)
            menus = []
            for menu in soup.select('.menu-item-wapper'):
                mid = menu.select_one('[data-menuid]')['data-menuid']
                counts['menus'].add(mid)
                bundle = menu.select_one('.txtNumPerson')
                amount = price(menu.select_one('.menu-item-title'))
                assert (amount is not None) == bool(bundle), (mid,amount)
                items = []
                for item in menu.select('.mod-item'):
                    code = item.select_one('[data-item]')['data-item']
                    section = text(item.find_parent(class_='menusection').select_one('.accordion-button'))
                    counts['items'].add((mid, code, section))
                    marks = sorted({a['aria-label'] for a in item.select('[aria-label]')} -
                                   {'Add Notes','Decrease quantity','Increase quantity','Number of Items'})
                    allergens = text(item.select_one('.allergen-list')).removeprefix('Allergens:').strip()
                    item_fields = dict(item_id=code, menu_id=mid, category=text(link), section=section,
                                       name=text(item.select_one('.product-name')), component=bool(bundle),
                                       pence=price(item.select_one('.item-amount')), marks=marks, allergens=allergens or None,
                                       image=image(item.select_one('.mod-item-details img')))
                    assert item_fields['name']
                    items.append(add('items', item_fields, page))
                assert items and len(items)==len(menu.select('.mod-item .product-name')), (mid,len(items))
                menus.append(add('menus', dict(menu_id=mid, name=text(menu.select_one('h2.m-0')), category=text(link),
                     pence=amount, minimum=int(bundle['data-minqty']) if bundle else None,
                     image=image(menu.select_one('.menu-item-image img')), items=items), page))
            assert menus
            categories.append(dict(category=cat, menus=menus))
            sources[page['sha256']].update(selection=row['id'], category=cat, menus=menus)
        add('selections', dict(postcode=postcode, date=row['date'], time=row['time'], times=row['schedule']['options'],
                              delivery=row['delivery'], categories=categories), origin)
    data = {k:list(v.values()) for k,v in records.items()}
    print({k:len(v) for k,v in data.items()},len(sources),'pages',flush=True)
    if not partial:
        assert len(data['selections'])==54 and len(data['boundaries'])==38
    # Derive prices after hashing the source so IDs and raw observations stay stable.
    rate = json.loads((APP/'data/exchange-rate.json').read_text())
    numerator = int(rate['usd_per_gbp'].replace('.', ''))
    for row in data['menus'] + data['items']:
        if row['pence'] is not None and not row.get('component'):
            row['usd_cents'] = (row['pence'] * numerator + 5000) // 10000
            labels[row['id']].update(label='mixed', fields=['usd_cents'],
                reason=f"Derived from published pence using {rate['series']} {rate['date']} at {rate['usd_per_gbp']} USD/GBP, rounded per unit.")
    # Keep the independently authored GUI summaries outside the source records.
    save(output/'catalogue.json',data)
    save((output if partial else output.parent)/'labels.json',labels)
    save(output/'pages.json',sources)
    with (raw/'parsed.jsonl').open('w') as stream:
        for r in parsed:
            print(json.dumps(r,ensure_ascii=False),file=stream)
    if partial:
        return
    kinds = []
    for kind, fields in FIELDS.items():
        k = dict(kind=kind, path=kind, public=True, id_field='id', date_field='observed_at',
                 identifying_fields=[], public_fields=fields, time_sensitive=True)
        if 'name' in fields:
            k.update(text_fields=['name'], text_policy='facts-only')
        if kind in counts:
            k.update(catalogue=True, filters=['category'], distribution_fields=['category'])
        kinds.append(k)
    clock=max(p['observed_at'] for p in sources.values())
    manifest=dict(schema='pale.real-data.v1', app='tableplan', product='Birley Sandwiches on Spoonfed',
        timezone='Europe/London', seed_files=[ROOT+'catalogue.json'], clocks={ROOT+'catalogue.json':clock},
        labels='evidence/data/labels.json', kinds=kinds, product_domains=['getspoonfed.com','imgix.net'],
        selection='All observed public listings. Keep source IDs, menu membership and versions. No private orders or synthetic menu facts.',
        product_counts=[dict(kind=k,count=len(v),query='Distinct menu IDs or menu, section and item ID tuples in all selected category pages') for k,v in counts.items()])
    manifest['runtime'] = dict(currency='USD', exchange_rate='data/exchange-rate.json', seed='fixtures/catalogue.json', history='fixtures/history/manifest.json',
        offers=ROOT+'offer-index.json', descriptions=ROOT+'descriptions.json', text_policy='rewritten', mapping='scripts/birley-seed.cjs', delivery_probes=ROOT+'delivery-probes.json')
    save(output.parent/'real-data.json',manifest)
    dataset=APP/'contribution/dataset.json'
    ds=json.loads(dataset.read_text())
    ds['description']='Revised scope under #633. Birley store 215 source prices in GBP, mixed USD prices at the fixed DEXUSUK rate and Europe/London dates. TablePlan supplies original summaries. Customers, orders and invoices are simulated.'
    ds['review']['notes']='Public display rights for the 170 images and original menu copy are not asserted. Use text branding and independently written summaries. Review source terms and comparison evidence separately. No grantor or grant date is claimed.'
    ds['sources']=[s for s in ds['sources'] if s['source_id']!=SOURCE]+[dict(source_id=SOURCE,kind='collected',
        description='Public business names, prices, menu membership and scheduling observations. Image URLs and hashes are provenance metadata only.',
        uri=URL,license='No merchant licence claimed. The 170 original images and merchant menu prose are excluded from the App. Third-party content in comparison screenshots is outside the MIT licence.',
        usage='review_required',collection=dict(method='Anonymous Chromium delivery selection and linked category pages. See evidence/data/birley/pages.json.',
        collected_at=min(p['observed_at'] for p in sources.values())),generation=None)]
    save(dataset,ds)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('raw',type=Path)
    parser.add_argument('--preview',type=Path)
    args=parser.parse_args()
    parse(args.raw,args.preview or APP/ROOT,bool(args.preview))
