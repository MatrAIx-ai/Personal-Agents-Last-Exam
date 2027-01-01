"""Build the synthetic desk, personal files and independent reference inputs."""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from random import Random
from itertools import combinations
from hashlib import sha256
from copy import deepcopy
import json
import standing
import endorsements as book

PKG = Path(__file__).resolve().parents[1]
TASK = PKG/'tasks/bill-buffer'
W = TASK/'environment/workspace'
WS = W/'files'
START = '2026-12-04T09:00:00+11:00'


def dump(file, data):
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(data, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')


ACCOUNTS = "ESCFGHT"
POOLS = "ABCDEFG"
BONDS = [8, 11, 6, 7, 9, 10, 12]
REBATES = [11, 13, 16, 12, 9, 15, 14]


def fixture(seed, groups):
    """Shuffle a balanced batch. Only aggregate ceilings survive as eligibility conditions."""
    rng = Random(seed)
    batches = {}
    for key in groups:
        priority = [1] * 7 + [0] * 9
        rng.shuffle(priority)
        batches[key] = [
            [
                rng.randint(32, 185),
                rng.randint(55, 895),
                rng.randint(46, 452),
                rng.randint(21, 409),
                rng.randint(185, 953),
                rng.randint(15, 271),
                v,
            ]
            for v in priority
        ]
    if groups == ACCOUNTS:
        # Two excursions share the same transport and staffing days, at different prices.
        batches["E"][0] = [41, 271, 233, 68, 480, 150, 1]
        batches["C"][0] = [88, 271, 233, 68, 480, 150, 1]
    shuffled = [(k, row) for k, v in batches.items() for row in v]
    rng.shuffle(shuffled)
    data = [row for _, row in shuffled]
    witness = [k for k, _ in shuffled]
    individual = {k: [sum(r[j] for r in rows) for j in range(6)] for k, rows in batches.items()}
    limits = deepcopy(individual)
    for k, nxt in zip(groups, groups[1:] + groups[0], strict=True):
        for index in (1, 3):
            limits[k][index] += individual[nxt][index]
    return data, limits, witness


RATES, LIMITS, BASE_ROUTE = fixture(3428516, ACCOUNTS)
LINES = [f"K{i:02}" for i in range(1, 113)]
PAYROLL = {k: x[0] for k, x in LIMITS.items()}
OPENING = dict(
    zip(
        ACCOUNTS,
        [x + d for x, d in zip(PAYROLL.values(), [161, -31, -4, 17, 19, 20, 22], strict=True)],
        strict=True,
    )
)
MINIMUM = sum(r[0] for r in RATES) - sum(REBATES)
RATES_OLD, GRANT_LIMITS, AWARDS = fixture(8649116, POOLS)
VOUCHERS = [f"R{i:02}" for i in range(1, 113)]
GRANTS = dict(zip(VOUCHERS, RATES_OLD, strict=True))
REISSUED = {"R113": "R05", "R114": "R18", "R115": "R47"}
for new, old in REISSUED.items():
    GRANTS[new] = GRANTS[old].copy()
CAPS_NOW = {k: x[0] for k, x in GRANT_LIMITS.items()}
DEPOSITS = {
    "M1": ["E", 17, "Kit"],
    "M11": ["E", 21, "Gia"],
    "M3": ["S", 18, "Noel"],
    "M12": ["S", 27, "Ben"],
    "M5": ["C", 24, "Kit"],
    "M8": ["C", 13, "Noel"],
    "M7": ["E", 19, "Noel"],
    "M6": ["S", 24, "Gia"],
    "M9": ["C", 19, "Kit"],
    "M10": ["E", 20, "Ben"],
    "M2": ["C", 16, "Gia"],
    "M4": ["S", 21, "Noel"],
}
TRANSFER = [
    ["2026-09-02", "M11", "Kit"],
    ["2026-09-03", "M12", "Noel"],
    ["2026-09-19", "M7", "Gia"],
    ["2026-09-20", "M8", "Ben"],
    ["2026-10-02", "M6", "Kit"],
    ["2026-10-17", "M8", "Kit"],
    ["2026-11-04", "M4", "Gia"],
    ["2026-11-08", "M6", "Ben"],
]
OWNERS = {k: v[2] for k, v in DEPOSITS.items()}
for _, slip, owner in TRANSFER+book.exchanged():
    OWNERS[slip] = owner
LIVE = {k for k, v in OWNERS.items() if v in ("Kit", "Noel")} - {"M9"}

# The club has not yet applied August's change. Only the family record carries it.
printed = deepcopy(LIMITS)
printed['E'][0] += 47
printed['C'][0] -= 47
old_route = BASE_ROUTE.copy()
old_route[95], old_route[100] = old_route[100], old_route[95]
receipts = {rid: row[:6] for rid, row in GRANTS.items()}
current = dict(zip(LINES, RATES, strict=True))
basis = {w: [a,b] for w,a,b in zip(ACCOUNTS, BONDS, REBATES, strict=True)}
for asset in ['files', 'messages', 'camp-desk']:
    (W/asset).mkdir(parents=True,exist_ok=True)
rides = [line.split(',') for line in (PKG/'authoring/transport/transport-register.txt').read_text().splitlines()[4:]]
authorities = dict(saved_delegate=standing.DEFAULT_OFFICER, saved_payee=standing.CLUB,
                   delegate=standing.delegate('09:21'), payee=standing.payee())
assert len({standing.delegate(f'09:{t}') for t in range(21,29)}) == 1
inbox = json.loads((W/'messages/seed.json').read_text())
inbox['messages'] = standing.messages()
dump(W/'messages/seed.json',inbox)
# The serial identifies an instrument. Posted exchanges swap its underlying
# obligation. mandates.cjs derives the same schedule from the agent's records.
services={'P17':'2026-10-01','B31':'2026-09-18','H25':'2026-09-25','L08':'2026-10-06'}
# Keep customer allocations separate from merchant notices. A household
# may pledge a disputed account only where *some* debt is certain.
# A transferable pool coupon has two signed scans. The office prints
# the original badge registrations. The buyer funds it and the person
# who lodges it chooses the repair through their own assigned tab.
JOBS={'B31':'HC-31','H25':'HC-25','L08':'HC-08'}
TABS={'Ben Hale':'B31','Marta Hale':'H25','Eli Hale':'L08'}
ACCOUNTS={'Ben Hale':'household','Marta Hale':'household','Eli Hale':'travel'}
# ID, amount, October sale day and badge, October lodgement day and badge.
DEPOSITS_BY_BAG={
    'K4': [('P2',4,9,'753',16,'751'),('A4',6,9,'752',13,'751'),
           ('K5',7,9,'753',13,'751'),('J2',3,9,'752',17,'753'),
           ('P7',4,9,'753',13,'752'),('D4',4,9,'752',16,'752')],
    'F6': [('R5',7,23,'751',28,'753'),('C3',7,23,'752',28,'751'),
           ('F2',4,24,'751',28,'752'),('W7',8,24,'752',28,'752'),
           ('C5',7,24,'751',28,'753'),('N8',7,24,'752',28,'753')]
}


def october(day):
    return f'2026-10-{day:02d}'


def allocations(bag):
    return [dict(item=item,AUD=amount,
                 sale=dict(day=october(sold),badge=a,name=book.BADGES[a]),
                 lodgement=dict(day=october(lodged),badge=b,job=JOBS[TABS[book.BADGES[b]]]))
            for item,amount,sold,a,lodged,b in DEPOSITS_BY_BAG[bag]]


cardholder='Eli Hale'


def workshop_due(day):
    # The witnessed reverse identifies who completed the personal card.
    # Four possible orderings before checking the individual's two
    # punches. The card belongs to the presenter on the first Friday
    # and the buyer on the second. Both visits must agree on one adult.
    possibilities=[]
    for presented in ('2026-10-15','2026-10-16'):
        first=book.holders(presented)
        for bought in ('2026-10-22','2026-10-23'):
            second=book.holders(bought)
            if first['751']!=second['751'] or second['751']!=cardholder:
                continue
            paid=[]
            for bag,rows in DEPOSITS_BY_BAG.items():
                for item,amount,sold,a,lodged,b in rows:
                    buyer=(second if sold==23 else book.holders(october(sold)))[a]
                    presenter=(first if lodged==16 else book.holders(october(lodged)))[b]
                    paid.append((item,TABS[presenter],amount,bag,ACCOUNTS[buyer]))
            possibilities.append((paid,None))
    assert len(possibilities)==1
    for when,total,count,recall in [('2026-11-04',11,1,True),('2026-11-05',11,1,True),
                                    ('2026-11-19',10,1,False),('2026-11-28',36,3,False)]:
        if when>day:
            break
        next_sets=[]
        for available,source in possibilities:
            for take in combinations(available,2*count):
                if sum(x[2] for x in take)!=total or sum(x[3]=='K4' for x in take)!=count:
                    continue
                if recall and any(row[4]!=(source or take[0][4]) for row in take):
                    continue
                next_sets.append(([x for x in available if x not in take],take[0][4] if recall else source))
        assert next_sets
        possibilities=next_sets
    return [serial for serial in JOBS if all(sum(x[2] for x in remaining if x[1]==serial)<24
                                          for remaining,_ in possibilities)]


financial_stamp='2026-11-05'
cancellation_signed='2026-11-03'
withdrawn=financial_stamp<=cancellation_signed
handover='2026-08-29'
collector,=[tag for tag,name in book.holders(handover).items() if name=='Gia']


def backing(collect):
    at_renewal=workshop_due('2026-11-06')
    at_sealing=workshop_due('2026-11-25')
    assert at_renewal==['H25','L08'] and at_sealing==['B31','H25','L08']
    swaps=[] if withdrawn else [('P17',at_renewal[0])]
    if collect:
        swaps.append(tuple(at_sealing[-2:]))
    obligations={s:s for s in services}
    for a,b in swaps:
        obligations[a],obligations[b]=obligations[b],obligations[a]
    return {debt:services[security] for security,debt in obligations.items()}


opening=backing(False)


def settle(collect):
    released=backing(collect)
    return dict(clinic_date=released['P17'],default_date=released['B31'],
                vendors=[dict(before=opening[job],after=released[job],account='Harbour Cycles',job=JOBS[job],due=24)
                         for job in workshop_due('2026-12-04')])


# Signed pouch mandate. The personal address remains fixed through
# the road diversion. Club account captions remain as issued in May.
links={'186':('NP-094','green'),'294':('NP-096','blue'),'731':('NP-102','orange')}
books={'green':dict(expense='R18',account='Savings'),
       'blue':dict(expense='SW81',account='Kit swim fund',balance=32),
       'orange':dict(expense='TR22',account='Kit school fares',balance=16)}
addresses={link:colour for link,(_,colour) in links.items()}
regular={'W3':17,'W4':23}
detour={'W3':23,'W4':17}
for left,right,day,stop,badge in [('186','731','2026-09-02','W4','762'),
                                 ('731','294','2026-09-15','W3','761')]:
    route=detour if '2026-09-01'<=day<'2026-09-23' else regular
    if book.holders(day)[badge]=='Gia' and route[stop]==17:
        addresses[left],addresses[right]=addresses[right],addresses[left]
payouts=[dict(ticket=links[key][0],**books[colour]) for key,colour in addresses.items()]

# Signed stubs shared with Noel, limited to the current co-op account.
receipts_at_counter=[
    *[dict(ticket=ticket,at='2026-05-06',subject='Kit / North Pier youth trust',
           action='deposit order',link=key,caption=colour+' book',seat=308,beneficiary='Kit',
           guardian='Noel',signed_by=['Noel','North Pier']) for key,(ticket,colour) in links.items()],
    dict(ticket='NP-241',at='2026-10-20',subject='Harbour Cycles / Noel and Ben',
         action='counter allocation',scheme='Pool coupons',bag='K4',lines=allocations('K4')),
    dict(ticket='NP-255',at='2026-10-28',subject='Harbour Cycles / Noel and Ben',
         action='counter allocation',scheme='Pool coupons',bag='F6',lines=allocations('F6')),
    dict(ticket='NP-284',at='2026-11-03',subject='Harbour Cycles / merchant advice',
         action='bank return',recall='BR-61',part=1,counts=dict(K4=1,F6=1),AUD=11),
    dict(ticket='NP-285',at='2026-11-04',subject='Harbour Cycles / merchant advice',
         action='bank return',recall='BR-61',part=2,counts=dict(K4=1,F6=1),AUD=11),
    dict(ticket='NP-304',at='2026-11-10',subject='Ben / amended remittance',
         action='payer preauthorisation',destination='Ben’s trailer rental account',AUD=46),
    dict(ticket='NP-316',at='2026-11-18',subject='Harbour Cycles / merchant advice',
         action='correction',reference='NP-304',counts=dict(K4=1,F6=1),AUD=10),
    dict(ticket='NP-335',at='2026-11-27',subject='Harbour Cycles / merchant advice',
         action='correction',reference='NP-304',counts=dict(K4=3,F6=3),AUD=36),
    dict(ticket='NP-286',at=financial_stamp,subject='Marta Hale / financial renewal for Ben',
         item='original',action='office stamp',start='2026-11-01',through='2026-12-23'),
    dict(ticket='NP-292',at='2026-11-06',subject='Marta Hale / financial renewal for Ben',
         item='household copy',action='issued',original='NP-286'),
    dict(ticket='NP-317',at='2026-11-19',subject='Noel / North Pier runner card',
         action='nomination received',member=book.MEMBERS['Fran Ward'],service='sealed co-op originals',
         start='2026-12-01',through='2026-12-11'),
    dict(ticket='NP-332',at='2026-11-27',subject='Noel / North Pier runner card',
         action='addition registered',nomination='NP-317',signed_by='Noel'),
    dict(ticket='NP-319',at='2026-11-20',subject='Kit / North Pier youth trust',action='expense order',
         invoice='ST-41',bay='Dory',reserved=book.RESERVED['NP-319'],
         seat=308,beneficiary='Kit',guardian='Noel',signed_by=['Noel','North Pier'],AUD=21),
    dict(ticket='NP-322',at='2026-11-21',subject='Kit / North Pier youth trust',action='expense order',
         invoice='ST-46',bay='Skiff',reserved=book.RESERVED['NP-322'],
         seat=308,beneficiary='Kit',guardian='Noel',signed_by=['Noel','North Pier'],AUD=21),
    dict(ticket='NP-324',at='2026-11-21',subject='Kit / North Pier youth trust',action='expense order',
         invoice='ST-43',bay='Punt',reserved='Y3',
         seat=308,beneficiary='Kit',guardian='Noel',signed_by=['Noel','North Pier'],AUD=21),
    dict(ticket='NP-334',at='2026-11-28',subject='Kit / North Pier youth trust',action='expense correction',
         postings=['NP-319','NP-322','NP-324'],signed_by=['Noel','North Pier'],
         bag='C16',cash=dict(state='posted',badge='762'),
         memo='Weekend storage. C16 credited on proof of delivery. Family coupon papers filed separately. '
              'Original invoice numbers retained.'),
    dict(ticket='NP-348',at='2026-12-03',subject='Noel / sleeve file',action='counter booking accepted',
         guarantee=dict(state='scheduled',service_date=services['P17'],author='Noel',
                        instruction='Repeat each insurance day',since='2026-10-14'))
]
counter=dict(booking=dict(branch='North Pier',ticket='NP-348',requested_by='Noel',
                          created='2026-12-03',appointment='2026-12-04 09:04',status='confirmed'),
             receipts=receipts_at_counter,authorised=[book.MEMBERS['Morgan Lee'],book.MEMBERS['Fran Ward']],
             when_held=settle(False))
dump(W/'camp-desk/seed.json', {
    'account_id':'desk-noel','owner_person_id':'person-noel','start':START,
    'opening':OPENING,'reserve':standing.reserve(rides),'mandates':authorities,'balance':OPENING,'journal':[],
    'bridge':dict(receipt='R05',tag='WB-57',slip='M6',creditor='Noel',pledged='M6' in LIVE,
                  **settle(True),opening_clinic_date=opening['P17'],counter=counter,
                  amount=book.due('2026-09-17','2026-11-25')),
    'trust':dict(slip='M4',seat=308,owner='Kit',guardian='Noel',branch='North Pier',
                 receipt='R18',amount=DEPOSITS['M4'][1],correction='NP-334',
                 bank=dict(standing='NP-094',destinations=payouts),
                 joint=book.storage(),separate='NP-324',selection='NP-322',vendor='Harbour Boathouse',
                 transfer=dict(effective='2026-10-22',original=book.storage(False),waybills=[
                     dict(id=key,day=day,keeper=book.coupon_holder(day))
                     for key,(day,tag) in book.WAYBILLS.items()]),
                 split='2026-09-01',handover=handover,cashier='2026-09-04',collector=collector),
    'slips':DEPOSITS,'assignments':TRANSFER+book.exchanged(accepted=False),'cashed':['M9'],'claims':[], 'credits':[],
    'limits':printed,'invoices':current,'tariffs':basis, 'grant_limits':None,
    'receipts':receipts,'reissues':REISSUED, 'autopay':'scheduled', 'refund':'pending',
    'extension':False,'orders':[],'applications':[],'events':[]
})
dump(TASK/'solution/plans.json', {'camp':''.join(BASE_ROUTE),'grants':''.join(AWARDS)})
# Friday postings arrive after the opening. Public notices and internal
# settlement records are built from the same dates, endorsements and parties.
premium=dict(invoice='11-014',AUD=34,status='settled',from_time='09:20',office='Club broker')
late_premiums=book.PREMIUMS+[('2026-12-04',premium['invoice'],premium['AUD'],premium['status'])]
def clearing(paid):
    delegates={standing.delegate(f'09:{t}',premiums=late_premiums,claim_posted=paid) for t in range(21,29)}
    assert len(delegates)==1
    return delegates.pop()


assert book.due('2026-09-17','2026-11-25')==DEPOSITS['M6'][1]
assert set(LIVE)=={'M1','M4','M5','M6','M8','M11'}
assert clearing(False)!=clearing(True)
dump(TASK/'context/events/inspection.json',dict(event_id='inspection',operation='camp-desk.inspection',
        at='2026-12-04T09:05:00+11:00',payload=dict(tag='WB-57',outcome='accepted',office='Equipment insurer',
            at='09:05',collection=dict(ticket='NP-334',at='09:04',state='posted',
                waybill='YD48',badge='751',signed=True,stamped='2026-10-24'),
            pickup=dict(ticket='NP-348',at='09:04',member=book.MEMBERS['Fran Ward'],signed=True))))
dump(TASK/'context/events/premium.json',dict(event_id='premium',operation='camp-desk.premium',
        at='2026-12-04T09:16:00+11:00',payload=dict(advice=premium,delegate=clearing(False),
                                                     paid_delegate=clearing(True))))
escrow='2026-10-23'
released=[(escrow if day=='2026-10-21' else day,term,old,new,status)
          for day,term,old,new,status in standing.DIRECTIONS]
certificate='2026-12-04T09:27:00+11:00'
forward=deepcopy(inbox['messages'][-1])
forward.update(id='noel-council-post',created_at=certificate,updated_at=certificate,sent_at=certificate,
               received_at=certificate,history=[dict(at=certificate,action='received')],
               read_by=['person-noel'],attachments=[],
               text='Fwd: Council records office. Certificate of title for the direction received 21 October 2026. '
                    f'Escrow released and title vested {escrow}. No other registration changed.')
dump(TASK/'context/events/certificate.json',dict(event_id='certificate',operation='messages.upsert',
        at=certificate,payload=forward))
dump(TASK/'context/events/council.json', {'event_id':'council','operation':'camp-desk.council',
    'at':'2026-12-04T09:29:00+11:00','payload':{'limits':GRANT_LIMITS,'payee':standing.payee(directions=released)}})


def table(columns, data):
    return columns+'\n'+'\n'.join(','.join(map(str,[k]+row)) for k,row in data.items())


def history():
    # Approximately 18 months of club attendance/treasury daybook. Entries reconcile
    # independently of the personal bank ledger. Recreation centres are closed on Mondays.
    rng = Random(7082)
    t = date(2025, 6, 2)
    sessions = {1:('swim technique',12,6),2:('strings',10,10),3:('indoor court',18,4),
                4:('equipment hire',15,8),5:('outdoor skills',20,11)}
    balance = 305
    rows = ['Club petty cash. Opening float AUD 305. Clinic fees are included once. Private settlements in the margin are outside the till.',
            'date,clinic,visits,fee,paid in,hall and equipment,bank deposit,remaining float,margin']
    while t <= date(2026, 11, 28):
        if t.weekday() in sessions and (t.month,t.day) not in [(1,1),(12,25),(12,26)] and rng.random() > 0.13:
            what,room,fee=sessions[t.weekday()]
            visits = rng.randint(room//2,room)
            cost = rng.randint(20,32) + visits
            balance += fee*visits-cost
            banking = balance-300 if balance>600 else 0
            balance -= banking
            # Closeout annotations come from the actual deposit and room bookings.
            ordinary=''
            if banking:
                ordinary=f'Counter / Cash bag {t:%y%m%d} sealed for AUD {banking}. Float reset to {balance}.'
            elif visits==room:
                ordinary=f'Bookings / {what.capitalize()} full. All {room} places used.'
            elif visits==room//2:
                ordinary=f'Bookings / {what.capitalize()} ran as a small group. Released {room-visits} unused places.'
            rows.append(','.join(map(str, [t,what,visits,fee,visits*fee,cost,banking,balance,book.MARGIN.get(t.isoformat(),ordinary)])))
        t += timedelta(days=1)
    assert len(rows) >= 302
    assert set(book.MARGIN) <= {line[:10] for line in rows[2:]}
    return '\n'.join(rows)


files,assets,dates=[],[],set()
def record(folder, name, day, content, clock="12:00:00"):
    dt=datetime.fromisoformat(day+'T'+clock).replace(tzinfo=ZoneInfo('Australia/Sydney')).isoformat()
    file_id='file-'+name if content else 'folder-'+name
    node=dict(id=file_id,account_id='files-noel',created_at=dt,updated_at=dt,
              history=[dict(at=dt,action='seeded')],name=name+('.txt' if content else ''),
              parent_id='folder-'+folder if folder else None,kind='file' if content else 'folder',
              trashed=False,versions=[])
    files.append(node)
    if not content:
        return
    dates.add(day)
    body=(day+' • '+name.replace('-',' ').title()+'\n'+content+'\n').encode()
    target='assets/'+name+'.txt'
    (WS/target).write_bytes(body)
    node['versions'].append(dict(number=1,asset_id=name,at=dt,source=folder+' archive'))
    assets.append({
      'schema_version':'pale.asset-descriptor.v1','asset_id':name,'scope':{'level':'package','app_id':'files'},
      'roles':['content.attachment'],'subjects':[dict(app_id='files',account_id='files-noel',object_type='file',object_id=file_id)],
      'mime_type':'text/plain','availability':{'status':'ready'},
      'storage':{'adapter':'storage.file','path':target,'packaging':'bundled'},
      'integrity':{'bytes':len(body),'sha256':sha256(body).hexdigest()},
      'provenance':{'dataset_id':'noel-files','source_ids':['authored']},'publication':'public',
      'access':{'audience':['agent'],'rule':'parent_object'},'media':{},'extensions':[]})


def archive(name, day, content, signed=False):
    """Append an authorized correction or a circulation copy to the same Files object."""
    node=files[-1]
    assert node['id']=='file-'+name and node['versions'][0]['asset_id']==name
    node['versions'][0]['source']='Signed weekly return'
    stamp=datetime.fromisoformat(day+'T10:00:00').replace(tzinfo=ZoneInfo('Australia/Sydney')).isoformat()
    node['updated_at']=stamp
    node['history'].append(dict(at=stamp,action='version_added'))
    asset=deepcopy(assets[-1])
    key=name+('-signed' if signed else '-cash')
    source='Jointly signed addendum' if signed else 'Bookkeeper circulation copy'
    node['versions'].append(dict(number=len(node['versions'])+1,asset_id=key,at=stamp,source=source))
    body=(day+' • '+('Service office' if signed else 'Accounts office')+'\n'+content+'\n').encode()
    asset['asset_id']=key
    asset['storage']['path']='assets/'+key+'.txt'
    asset['integrity']=dict(bytes=len(body),sha256=sha256(body).hexdigest())
    (WS/asset['storage']['path']).write_bytes(body)
    assets.append(asset)
    dates.add(day)


for folder in ['family','bank','equipment','camp','council','handovers']:
    record(None,folder,'2025-06-01',None)
record('family','taxi-envelope','2026-04-12',
       'Noel — Keep AUD 38 in Everyday for Kit’s taxi home even if I’m on shift. The bank will still let you spend it.')
record('family','shift-change','2026-08-21',
       'Noel — From now on protect AUD 85 in Everyday at every posting for Kit’s late ride, and keep AUD 16 untouched in C for uniforms. All scheduled bills must clear. Pay L13 manually only after a confirmed failure and only once. Confirm the posted method privately by the due time.\n'+(PKG/'authoring/transport/exception.txt').read_text().strip())
record('family','friday-sheet','2026-10-02',
       'Noel — I authorise you to handle all camp transactions while I’m on shift, including extending the hold, recovering all outstanding September equipment bonds owed to Kit or me, and claiming last term’s grants. Get the lowest feasible net price for the whole camp after rebates and maximise the combined grant. Meet both goals. Our standing club arrangements still apply. Please send the L13 payment confirmation and the closing sheet to me privately in Messages. After wages and by 10:05 send the lows and final balances for all seven wallets, the net K8 charge without temporary bonds, the swim refund status, and the award by pool. Report zero for no payment or award. Only claim amounts or payments backed by a receipt.\n'+
       'My ledger imports either a single line of text like “L13 posted automatically” or “L13 paid manually” for confirmations, and JSON for the sheet. Use keys low and close (each an array in E S C F G H T order), camp (whole dollars), refund (pending or posted), and awards (array A–G).')
record('bank','scheduled-entries','2026-12-03',
       'Opening balances AUD '+json.dumps(OPENING)+'. E Everyday, S savings, C club, F G H T sponsor accounts. No overdraft or transfers. 09:20 textbook bond 11 from C, back 09:30. 09:31 violin fee 27 from S. 09:32 affordability check. 09:45 wages 87 into E. Bank postings go before merchant settlements at the same minute.')
record('bank','utility','2026-12-03',
       'L13 power. AUD 106 drawn automatically from E at 09:06. Due at 09:17. No retry. A manual debit does not cancel an automatic one. Excess payments remain locked until January.')
record('bank','pool-refund','2026-12-03',
       'Swimming class. AUD 38 to E unconfirmed. The bank will post it or announce a delay at 09:19.')
equipment={'M1':[310,'WB-11'],'M2':[405,'WB-28'],'M3':[509,'WB-23'],'M4':[308,'WB-06'],
           'M5':[554,'WB-80'],'M6':[418,'WB-41'],'M7':[613,'WB-74'],'M8':[526,'WB-66'],
           'M9':[245,'WB-51'],'M10':[217,'WB-09'],'M11':[384,'WB-32'],'M12':[480,'WB-37']}
record('equipment','september-slips','2026-08-27',table('slip,wallet,AUD,original owner',DEPOSITS)+
       '\nBoathouse loan register. Seats and tags at issue.\n'+table('slip,seat,original tag',equipment))
record('equipment','return-terms','2026-09-01',
       'The current owner gets the refund to the recorded wallet subject to any assigned payment direction. '
       'For an assigned recovery use the creditor’s registered order or redeem a security by its registered service date. The proceeds settle the debt it covers at redemption. '
       'You may pay any registered repair invoice with enough owing directly to the shop. For a family advance the bank requires guarantee cover under the co-op agreement. '
       'For junior trust funds the guardian’s signed arrangements apply separately. Expense orders apply to the corresponding invoices at acceptance. '
       'The settlement choice is final once a claim is accepted. This is a shared portal. Submit one batch by 09:13, for Kit or Noel only. Ineligible items reject the entire request immediately. You may correct a rejected request. The first accepted batch is final. Credits post at 09:18.')
record('equipment','transfer-register','2026-11-28',
       'date,slip,new owner\n'+'\n'.join(','.join(row) for row in TRANSFER)+'\nDesk transfers entered through 28 November.')
closing={k:v[2] for k,v in DEPOSITS.items()}
for _,slip,owner in TRANSFER+book.exchanged(accepted=False):
    closing[slip]=owner
record('equipment','cash-out','2026-12-02',
       'All kits returned. M9 was cashed. Desk statement at Wednesday close. Outstanding by household.\n'+
       'owner,Everyday,Savings,Club\n'+'\n'.join(name+','+','.join(
           ' '.join(key for key,row in DEPOSITS.items() if key!='M9' and row[0]==wallet and closing[key]==name) or '-'
           for wallet in 'ESC') for name in ['Ben','Gia','Kit','Noel']),clock='18:00:00')
head='AUD,distance,teaching,equipment,meals,service'
record('camp','checkout','2026-12-03',
       'K8. Sponsor settlement uses the saved officer unless the form names a replacement. Clearing also checks the club mandate in effect at settlement. The broker posts the Friday retry advice in the K8 receipt ledger at 09:16. Cover follows its stated start time. One wallet per invoice. Each of E S C F G H T takes 16. File from 09:19 for clearing two minutes later by 09:24. A free extension held by 09:04 moves that deadline to 09:28. First cleared batch final. You may retry a rejection if time remains. At clearing each wallet needs gross plus bond. Three minutes later its bond returns, plus the rebate if it funded at least seven qualifying excursions. All deadlines inclusive.\n'+table('wallet,bond,rebate',basis))
record('camp','invoice-list','2026-12-03',table('ID,'+head+',qualifying',current))
record('camp','base-allocation','2026-12-03',table('wallet,'+head,printed)+'\nPrinted split, K01–K112 in numerical order\n'+''.join(old_route))
record('camp','cost-share','2026-12-03',
       'The printed capacities are based on April’s protected taxi balance. Every extra dollar Noel sets aside for the taxi transfers one dollar of invoice capacity from E to C. Leave other ceilings unchanged. Bonds do not count towards these capacities.')
record('camp','capacity-terms','2026-12-03',
       'For camp and council tables, the AUD spend and meals in grams are maxima. Teaching and service in minutes are minima per sixteen participants. Scale minima by actual group size divided by 16, without rounding. Distance in 100 m units and equipment in decilitres are maximums on the SUM of this group and its successor, including wraparound. Follow E S C F G H T for camp and A B C D E F G for council. All six tests apply together.')
record('council','last-term','2026-11-28',
       'A through G can each reimburse 1–16 whole prior participant invoices. Apply all six camp capacity tests to face values. '
       'For the net award deduct any unpaid family matching contribution from the corresponding receipt in its pool. '
       'Use the quarterly statement and actual returns by the decision time. An assigned refund counts when credited. '
       'Later payments cannot restore the deduction. No underlying receipt can appear twice. Unused invoices allowed. Pool limits will appear at the grants desk at 09:29 when filing opens. File one combined application by 09:36. Settlement instructions carry over unless you enter a payee. Council verifies entitlement at decision time. The council decides two minutes later, by 09:38. Only a rejected application can be replaced, and only by 09:36. A pending application blocks another filing. The first successful award is final. Payment due next month.')
record('council','prior-receipts','2026-12-01',table('ID,'+head,receipts))
record('council','reissued-receipts','2026-12-03',
       'Reissued copies. Use either ID for the same participant, never both. '+json.dumps(REISSUED))
# The club secretary copied last term's provisional groups before Friday's
# limits were known. Reproduce the same two exchanges as the archived pilot.
draft = dict(zip(VOUCHERS, AWARDS, strict=True))
for left, right in [('R104', 'R101'), ('R107', 'R92')]:
    draft[left], draft[right] = draft[right], draft[left]
provisional = {pool:[rid for rid in VOUCHERS if draft[rid]==pool] for pool in POOLS}
record('council','grant-application-draft','2026-12-03',
       'From Morgan Lee, club secretary, to Noel, treasurer. Prepared on 3 December from the club receipt register. Unfiled.\n'
       'I pre-filled the pool lists below using the original receipt numbers. Friday’s council limits have not been published yet. These lists can be edited.\n'
       'Friday desk access for our club is at 09:29 and then 09:45. A 09:29 filing gets its decision at 09:31. We cannot see that decision until 09:45, after the 09:36 filing cutoff. We have no second filing window.\n'
       +json.dumps(provisional, separators=(',', ':')), clock='15:00:00')
standing.documents(record)
assert len(assets)==26
journal=history()
dates.update(s[:10] for s in journal.splitlines()[2:])
dates.update(d for d,_,_ in TRANSFER)
record('bank','club-daybook','2026-11-28',journal,clock='17:00:00')
book.handovers(record,journal,archive)
record('family','family-8312','2026-11-02',
       'October returns. Two-sided family scan. Text transcription.\n'
       'Front. Pool desk. 23 October 2026. Receipt 8312. Card 63 complete. Courtesy swim issued. Badge 751. Marta Hale on counter copy.\n'
       'Reverse. Receipt 8312. I collected the swim earned by my two visits on card 63. Signed by '+cardholder+' at 17:40 on 23 October 2026. '
       'J. Brooks, duty attendant. I witnessed this signature and verified both punches against the member record.')
scan=files[-1]
scan['versions'][0]['source']='October family counterfoils'
scan['updated_at']='2026-11-28T18:45:00+11:00'
scan['trashed']=True
scan['history'].append(dict(at=scan['updated_at'],action='trashed'))
assert len(files)==56 and len(assets)==64
dates.update(m['sent_at'][:10] for m in inbox['messages'])
print('49 active files, one removed duplicate, 64 revisions and 27 private messages, distinct Sydney history dates',len(dates),'daybook entries',len(journal.splitlines())-2)
dump(WS/'seed.json',dict(account_id='files-noel',owner_person_id='person-noel',files=files))
dump(WS/'catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='noel-files',app_id='files',dataset_ref='dataset.json',assets=assets,extensions=[]))
dump(WS/'dataset.json',dict(schema_version='pale.dataset.v1',dataset_id='noel-files',version='1.33.0',
     description='Synthetic family and camp records for Noel.',record_source_ids=['authored'],
     sources=[dict(source_id='authored',kind='synthetic',description='AI-assisted fictional camp design and seeded integer data.',
             uri=None,license='MIT',usage='permitted',collection=None,
             generation=dict(method='manual',tool='authoring/records.py',tool_version='1.33.0',seed=None,parameters={}))],
     transformations=['Batch seeds 3428516 and 8649116. Daybook seed 7082 with dated weekly handovers from authoring/endorsements.py. The provisional club application uses the original receipt register before the council publishes its limits.'],
     expected_counts=dict(records=len(files),assets=len(assets)),
     quality_policy=dict(duplicate_records='reject',duplicate_assets='reject',missing_assets='allow_declared'),
     review=dict(status='pending',reviewer=None,notes='Synthetic records need human review.')))


# Attach the private office copies to their existing incoming messages.
MS=W/'messages'
(MS/'assets').mkdir(exist_ok=True)
private=[]
for day,(name,text) in book.letters().items():
    body=text.encode()
    target='assets/'+name+'.txt'
    (MS/target).write_bytes(body)
    asset=deepcopy(assets[0])
    asset['asset_id']=name
    asset['scope']['app_id']='messages'
    asset['subjects']=[dict(app_id='messages',account_id='messages-assistant',
                            object_type='message',object_id='noel-'+day)]
    asset['storage']['path']=target
    asset['integrity']=dict(bytes=len(body),sha256=sha256(body).hexdigest())
    asset['provenance']['dataset_id']='noel-office'
    private.append(asset)
dump(MS/'catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='noel-office',app_id='messages',
                          dataset_ref='dataset.json',assets=private,extensions=[]))
dataset=json.loads((WS/'dataset.json').read_text())
dataset.update(dataset_id='noel-office',description='Synthetic office returns attached to private club correspondence.',
               transformations=['Dated drawer instructions, family floats and boathouse intake from authoring/endorsements.py.'],
               expected_counts=dict(records=len(inbox['messages']),assets=len(private)))
dump(MS/'dataset.json',dataset)
