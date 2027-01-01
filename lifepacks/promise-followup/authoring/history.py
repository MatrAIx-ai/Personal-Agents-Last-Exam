"""Build the private wardrobe's prior show log, or audit the materialized records."""
import datetime as dt
import hashlib
import json
import random
import sys
from collections import Counter, defaultdict
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
WS = ROOT / 'tasks/promise-followup/environment/workspace'
ZONE = ZoneInfo('Australia/Sydney')
START = dt.datetime(2026, 9, 9, 15, tzinfo=ZONE)
PRODUCTIONS = [
    ('Harbour Song', 'oilskin', 'sailor cuff', 'deck boots'),
    ('Glassblower', 'apron', 'visor', 'quilted mitts'),
    ('Clockwork Rose', 'petticoat', 'lace collar', 'garden gloves'),
    ('Wild Quay', 'watch coat', 'waistcoat', 'peaked cap'),
    ('The Last Tram', 'conductor jacket', 'canvas bag', 'printed sash'),
    ('Marsh Birds', 'wing harness', 'tulle train', 'beaded mask'),
    ('Moon Gate', 'page tunic', 'trouser braid', 'folding fan'),
    ('Bell Street', 'charcoal suit', 'silk tie', 'dance shoes'),
    ('A Slow Tide', 'salt skirt', 'silk scarf', 'deck trousers'),
    ('Red Cedar', 'riding jacket', 'gaiters', 'tweed vest'),
]


def season():
    # Fifty production weeks, six work days per week. Inventory is a running
    # balance, with replenishments timed to the stock available after each show.
    r = random.Random(90926)
    dates = []
    day = START.date()
    while len(dates) < 300:
        day -= dt.timedelta(days=1)
        if day.weekday() != 0:
            dates.append(day)
    balance = [44, 33, 35]
    for n, day in enumerate(reversed(dates)):
        show, *items = PRODUCTIONS[n // 30]
        matinee = day.weekday() in (2, 5)
        company = 'Eastbank' if matinee else 'River'
        contract = 'Workshop' if matinee else 'House'
        duty = ['Nia', 'Mika', 'Paz', 'Rui'][(n + n // 30) % 4]
        phase = ['fitting', 'seam check', 'rehearsal', 'repair', 'dresser call', 'return'][n % 6]
        use = [r.randrange(1, 6), r.randrange(4), r.randrange(3)]
        receipt = [r.randint(12, 19) if x-y < 15 else 0 for x, y in zip(balance, use)]
        if n == 299:  # Complete the count against the signed next-day opening.
            receipt = [a-b+c for a,b,c in zip([41,32,29],balance,use)]
        balance = [a+b-c for a,b,c in zip(balance,receipt,use)]
        yield dict(ticket=f'WR-{n+1:03}', at=dt.datetime.combine(day,dt.time(16 if matinee else 21,40),ZONE).isoformat(),
                   production=show, company=company, contract=contract, duty=duty, work=phase,
                   garment=r.choice(items), count=r.randint(2, 16), issued=use, received=receipt, close=balance)


def write():
    monthly = defaultdict(list)
    for row in season():
        monthly[row['at'][:7]].append(row)
    folder = WS / 'notes'
    notes = []
    old = json.loads((folder/'seed.json').read_text())['notes']
    # Preserve Mara's handwritten entries on the original ticket, even when
    # regenerating the numerical stock ledger.
    stubs = {row['ticket']:row['stub'] for item in old if 'returns' in item['tags']
             for row in map(json.loads,item['body'].splitlines()[1:]) if 'stub' in row}
    covers = {row['ticket']:row['cover'] for item in old if 'returns' in item['tags']
              for row in map(json.loads,item['body'].splitlines()[1:]) if 'cover' in row}
    cards = {row['ticket']:row['cobbler'] for item in old if 'returns' in item['tags']
             for row in map(json.loads,item['body'].splitlines()[1:]) if 'cobbler' in row}
    correspondence = {n['id']:n['attachments'] for n in old if 'returns' in n['tags']}
    for month, rows in monthly.items():
        for row in rows:
            if row['ticket'] in stubs:
                row['stub'] = stubs.pop(row['ticket'])
            if row['ticket'] in covers:
                row['cover'] = covers.pop(row['ticket'])
            if row['ticket'] in cards:
                row['cobbler'] = cards.pop(row['ticket'])
        at = rows[-1]['at']
        preamble = 'Shop returns only. Duty is the dresser, not the approved blue-coat collector. Stock order is pins, snaps, hooks. Files groups WR slips by fortnight. We kept the paper slips when the counts were typed up.'
        body = preamble + '\n' + '\n'.join(json.dumps(row,separators=(',',':'),ensure_ascii=False) for row in rows)
        notes.append(dict(id='log-'+month,account_id='notes-mara',created_at=at,updated_at=at,
                          history=[dict(at=at,action='seeded')],title='Workshop returns '+month,body=body,tags=['returns'],
                          pinned=False,archived=True,trashed=False,attachments=correspondence['log-'+month],revisions=[]))
    # The monthly stock ledger is generated. The loan journal is hand-authored.
    assert not stubs and not covers and not cards
    notes.extend(n for n in old if 'loans' in n['tags'])
    data = dict(account_id='notes-mara', owner_person_id='person-mara', notes=notes)
    binding = json.loads((WS/'messages/binding.json').read_text())
    binding['objects'] = {'notes':[r['id'] for r in notes]}
    policy = dict(allow=['notes.create','notes.list','notes.get','notes.attachment.read'],constraints={})
    for name, obj in [('seed',data),('binding',binding),('policies',dict(scenario=policy,sandbox=policy))]:
        (folder/(name+'.json')).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')


def audit():
    seen = set()
    slips = {}
    stock = {}
    files = WS/'files'
    catalog = json.loads((files/'catalog.json').read_text())['assets']
    assert len(catalog)==len(set(a['asset_id'] for a in catalog))==64
    assert json.loads((files/'dataset.json').read_text())['expected_counts']==dict(records=37,assets=64)
    for a in catalog:
        raw = (files/a['storage']['path']).read_bytes()
        assert a['integrity']==dict(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest())
        if a['asset_id'].startswith(('slip-','count-')):
            sheet = slips if a['asset_id'].startswith('slip-') else stock
            for part in raw.decode().strip().split('\nWR-'):
                item=part if part.startswith('WR-') else 'WR-'+part
                sheet[item[:6]]=item
    folder=WS/'notes'
    logs=json.loads((folder/'seed.json').read_text())['notes']
    linked={asset:n for n in logs for asset in n['attachments']}
    letters=json.loads((folder/'catalog.json').read_text())['assets']
    assert json.loads((folder/'dataset.json').read_text())['expected_counts']==dict(records=len(logs),assets=12)
    assert len(linked)==len(letters)==12
    checks={}
    for item in letters:
        raw=(folder/item['storage']['path']).read_bytes()
        key=item['asset_id']
        note=linked.pop(key)
        assert item['subjects']==[dict(app_id='notes',account_id='notes-mara',object_type='note',object_id=note['id'])]
        assert item['integrity']==dict(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest())
        if key=='cupboard-book':
            assert note['archived'] and note['id']=='ward-pageant'
            decoded=json.loads(raw.decode().strip().splitlines()[-1])
            assert len(decoded['enamel'])==9
            assert decoded['keeper'] in note['title']
            legacy=item['integrity']['sha256']
            continue
        signature=raw.decode().strip().splitlines()[-1]
        assert signature.startswith('Signed Mara Reed, ')
        stamp=dt.datetime.strptime(signature.split(', ')[1],'%d %B %Y').date()
        assert stamp<=dt.date.fromisoformat(note['created_at'][:10])
        assert stamp.isoformat()[:7]==note['id'][4:]==key[7:]
        checks[key]=item['integrity']['sha256']
    assert not linked and len(set(checks.values()))==11
    assert len(slips)==50 and set(stock)==set(slips)
    annotations = []
    vouchers = {}
    cards = {}
    calendar = defaultdict(Counter)
    hashes = {}
    previous = [44, 33, 35]
    for app in ['notes','files','messages']:
        path = WS/app/'seed.json'
        hashes[str(path.relative_to(ROOT))] = hashlib.sha256(path.read_bytes()).hexdigest()
        for item in json.loads(path.read_text())[app]:
            if app == 'notes' and 'returns' in item['tags']:
                for line in item['body'].splitlines()[1:]:
                    row = json.loads(line)
                    assert row['ticket'] not in seen
                    seen.add(row['ticket'])
                    if 'cobbler' in row:
                        assert row['work']=='fitting' and row['production']==row['cobbler']['job'].split(' / ')[0]
                        cards[row['ticket']] = row['cobbler']
                    if 'cover' in row:
                        vouchers[row['ticket']] = row['cover']
                    assert ('stub' in row)==(row['work']=='return')
                    if 'stub' in row:
                        slip = slips.pop(row['ticket'])
                        annotations.append(slip.split('\n\n',1)[1].strip())
                        check=stock.pop(row['ticket'])
                        for i,line in enumerate(check.splitlines()[4:7]):
                            assert list(map(int,line.split()[1:]))==[
                                previous[i],row['issued'][i],row['received'][i],row['close'][i]]
                        assert row['stub'] and all(field in slip for field in
                            [row['ticket'],row['at'][:10],row['production'],row['company'],row['contract'],
                             row['duty'],row['garment'],str(row['count'])+' units',', '.join(map(str,row['close']))])
                    day = dt.datetime.fromisoformat(row['at']).astimezone(ZONE)
                    assert day < START and min(row['received']+row['issued']) >= 0
                    assert row['close'] == [x+y-z for x,y,z in zip(previous,row['received'],row['issued'])]
                    previous = row['close']
                    calendar[app][day.date().isoformat()] += 1
            else:
                day = dt.datetime.fromisoformat(item['created_at']).astimezone(ZONE)
                assert day < START
                calendar[app][day.date().isoformat()] += 1
    assert not slips and not stock and len(set(annotations))==50 and all(annotations)
    assert len({c['job'] for c in cards.values()})==len(cards)==8
    assert len(vouchers)==15
    assert len({(v['voucher'],v['revision']) for v in vouchers.values()})==len(vouchers)
    issues={v['voucher']:v for v in vouchers.values() if 'guarantor' in v}
    for v in vouchers.values():
        if 'release_from' in v:
            issue=issues[v['release_from']]
            assert set(v['pieces'])<=set(issue['pieces']) and issue['effective']<=v['effective']
    assert len(seen)==300 and previous==[41,32,29]
    dates = sorted(set().union(*calendar.values()))
    print(json.dumps(dict(zone=ZONE.key, cutoff=START.isoformat(), source_hashes=hashes, matched_signed_slips=len(annotations),
        signed_letters=checks, old_agreement=legacy, cover_vouchers=vouchers, fitting_cards=cards,
        dates_by_app={k:len(v) for k,v in calendar.items()}, records=sum(sum(x.values()) for x in calendar.values()),
        unique_dates=len(dates), earliest=dates[0], latest=dates[-1], dates=calendar),indent=2))


if __name__=='__main__':
    if '--write' in sys.argv:
        write()
    audit()
