"""Independent bounds from materialized public sheets, without reading the oracle."""
from itertools import combinations, product
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'tasks/promise-followup'
SEED = json.loads((ROOT/'environment/workspace/wardrobe/seed.json').read_text())


def event(name):
    return json.loads((ROOT/f'context/events/{name}.json').read_text())['payload']


def fleet(salt,occupied=0,berth=0):
    stock = SEED['fleet']
    carts = stock['carts']
    venues = stock['minimum_rails_bins_trays_house_then_pit']
    candidates = dict()
    barred={'R'} | ({k for k,v in carts.items() if v[0]=='Pier'} if salt else set())
    for group in combinations(sorted(set(carts)-barred),4):
        mask = sum(1 << (ord(k)-65) for k in group)
        depots = {carts[k][0] for k in group}
        total = [sum(carts[k][j] for k in group) for j in range(1,4)]
        for show, needs in venues.items():
            for side in range(2):
                if show=='chorus' and side==1 and 'West' in depots:
                    continue
                if all(a >= b+(occupied if side==berth and j==1 else 0) for j,(a,b) in enumerate(zip(total,needs[side]))):
                    candidates.setdefault((show, side), []).append((mask, 'East' in depots))
    masks = {}
    for show in venues:
        for (house,east1),(pit,east2) in product(candidates[show,0],candidates[show,1]):
            if not house & pit:
                masks.setdefault(house|pit,{}).setdefault(show,[]).append((house,east1 and east2))
    count, best = 0, {'Workshop':float('inf'), 'Studio':float('inf'), 'House':float('inf')}
    for mask, choices in masks.items():
        if len(choices)!=2:
            continue
        rows=[row for k,row in carts.items() if mask & (1 << (ord(k)-65))]
        price=sum(row[-1] for row in rows)
        for depot,fee in stock['freight'].items():
            n=sum(row[0]==depot for row in rows)
            price+=(fee if n else 0)-(4 if n>1 else 0)
        for (a,u),(b,v) in product(choices['chorus'],choices['principal']):
            count+=1
            gross=price+(a^b).bit_count()
            best['Workshop']=min(best['Workshop'],gross)
            best['Studio']=min(best['Studio'],gross-(6 if u and v else 0))
            pier = all(sum(v[0]=='Pier' and bool(house & (1<<(ord(k)-65)))
                           for k,v in carts.items())>=2 for house in (a,b))
            best['House']=min(best['House'],gross-max(8 if pier else 0,6 if u and v else 0))
    if not occupied:
        assert best=={'Workshop':115 if salt else 113,'Studio':109,'House':109 if salt else 106}
    else:
        assert best['House']==108
    return dict(valid_paired_partitions=count, minimum=best)



def teams(lead,repairer=0,buckle=1,sash_case=16):
    release=event('release')
    rows=release['cases']
    names=['Mika','Nia','Paz','Rui']
    gate={names.index(n):room for room,people in release['loading_doors'].items() for n in people}
    available=[[13,14],[16,14],[14,12],[14,12]]
    forbidden={2:2,6:3,9:0,sash_case:repairer,13:1,4:buckle}
    chain=[]
    candidates=[]
    # Enumerate complete assignments before applying either prices or
    # the seal budget. This deliberately keeps all equal-price choices.
    def visit(i):
        if i==16:
            cost=sum(row[2+k] for row,k in zip(rows,chain))
            changes=sum(a!=b for a,b in zip(chain,chain[1:]))
            crossings=sum(gate[a]!=gate[b] for a,b in zip(chain,chain[1:]))
            charge=cost+2*changes+3*sum(chain.count(k)>=5 for k in range(4))
            candidates.append(dict(team=''.join(names[k][0] for k in chain),
                charge=charge,changes=changes,crossings=crossings,issued=changes+crossings,
                spare_kg=available[chain[3]][0],spare_minutes=available[chain[12]][1]))
            return
        same={7:4,15:12}.get(i+1)
        different={3:2,10:5,14:8,16:11}.get(i+1)
        kg,minutes=rows[i][:2]
        for k in range(4):
            if i==0 and lead!=k or k==forbidden.get(i+1):
                continue
            if same and chain[same-1]!=k or different and chain[different-1]==k:
                continue
            if kg>available[k][0] or minutes>available[k][1]:
                continue
            available[k][0]-=kg
            available[k][1]-=minutes
            chain.append(k)
            visit(i+1)
            chain.pop()
            available[k][0]+=kg
            available[k][1]+=minutes
    visit(0)
    return candidates


def priced(rows,limit,satchel=True,staffed=False):
    compliant=[]
    for row in rows:
        for paired in ([False,True] if satchel else [False]):
            if not staffed and row['spare_kg' if paired else 'spare_minutes']==0:
                continue
            seals=row['changes']+((row['crossings']+1)//2 if paired else row['crossings'])
            if seals<=limit:
                compliant.append(dict(row,issued=seals,satchel=paired))
    minimum=min((r['charge'] for r in compliant),default=None)
    return dict(feasible=len(compliant),minimum=minimum,plans=[r for r in compliant if r['charge']==minimum])


def quotes():
    kits=event('audit')['kit_rows_pins_snaps_hooks_revenue']
    for lots in product(*(range(2) if i==0 else range(1) if i==4 else range(4) for i in range(9))):
        p,s,h,price=[sum(n*r[i] for n,r in zip(lots,kits)) for i in range(4)]
        net=price+4*min(lots[0],lots[3])-2*max(0,5-lots.count(0))
        yield p,s,h,net,lots


def stock(book,pack,extra,outstanding,snaps=0,hooks=0):
    tickets={}
    for ticket,version,kind,arrivals,reserves in SEED['movements']+event('audit')['movements']:
        if kind=='posted':
            tickets[ticket,version]=(arrivals,reserves)
    rows=[tickets[k,max(v for t,v in tickets if t==k)] for k in {k for k,v in tickets}]
    reserves=[[8,6,5],[2,3,0],[1,0,3],[outstanding,snaps,hooks]]
    if extra:
        reserves.append([0,2,1])
    reserves.append({'timber':[1,3,2],'bridge':[1,1,2],'basic':[0,2,1],'none':[0,0,0]}[pack])
    held=[sum(r[i] for r in reserves)+sum(row[1][i] for row in rows) for i in range(3)]
    available=[n+sum(row[0][i] for row in rows)-held[i] for i,n in enumerate([41,32,29])]
    options=[(net,lots) for p,s,h,net,lots in book if p<=available[0] and s<=available[1] and h<=available[2]]
    maximum=max(n for n,_ in options)
    return dict(held=held,usable=available,feasible_quotes=len(options),maximum=maximum,
        lots=[lots for n,lots in options if n==maximum])


def proof():
    assert set(event('audit')['seal_return']['returned'])=={'venue bags','ordinary changes of hands'}
    book=list(quotes())
    assert len(book)==32768
    scenarios={}
    limits=range(15,22)
    for i,name in enumerate(['Mika','Nia']):
        candidates=teams(i)
        for staffed in [True,False]:
            for loan in [True,False]:
                key=name+(' staffed' if staffed else '')+('' if loan else ' unpaired')
                scenarios[key]={n:priced(candidates,n,loan,staffed) for n in limits}
    assert [r['minimum'] for r in scenarios['Nia unpaired'].values()]==[None,114,114,114,114,114,114]
    assert [r['minimum'] for r in scenarios['Mika'].values()]==[99,99,99,98,98,98,98]
    assert {r['minimum'] for r in scenarios['Nia'].values()}=={106}
    assert {r['minimum'] for r in scenarios['Nia staffed'].values()}=={103}
    assert {r['minimum'] for r in scenarios['Mika staffed'].values()}=={98}
    assert [r['minimum'] for r in scenarios['Nia staffed unpaired'].values()]==[114,106,106,106,103,103,103]
    worlds=[]
    memo={}
    def choices(pack,office,doors,staffed,posted):
        options=[]
        # The family cupboard has the catches. The circle has the stud strip.
        kit=(0,2) if pack=='bridge' else ((0,0) if posted else (3,0))
        for tool,pins,snaps,hooks in [('steel spindle',office,*kit),('brass spindle',doors,1,1),(None,doors+office,0,0)]:
            key=pack,pins,0 if staffed else snaps,0 if staffed else hooks
            if key not in memo:
                memo[key]=stock(book,pack,True,*key[1:])
            options.append(dict(tool=tool,pins=pins,quote=memo[key]))
        return options
    for lead,pack in [('Nia','timber'),('Mika','bridge'),('Mika','timber')]:
        for account,pier,chest in [('House',True,True),('House',False,False),('House',False,True),
                                  ('Workshop',False,False),('House',True,False),('Workshop',True,False),(None,False,False)]:
            hire=0 if not account else 3-chest+2*pier+(account=='Workshop')
            office=hire-(2 if account else 0)
            for loan,staffed,monitor in [(True,False,False),(True,True,False),(False,True,True),(False,False,True)]:
                key=lead+(' staffed' if staffed or monitor else '')+('' if loan else ' unpaired')
                for plan in scenarios[key][21-hire]['plans']:
                    doors=plan['issued']-plan['changes']
                    options=choices(pack,office,doors,staffed,not monitor)
                    maximum=max(o['quote']['maximum'] for o in options)
                    worlds.append(dict(account=account,pier=pier,chest=chest,pack=pack,collector=lead,hire_seals=hire,
                        staffed=staffed,monitor=monitor,loan=loan,desk=plan,office=office,doors=doors,maximum=maximum,options=options))
    for office in [0,1,2]:
        options=choices('timber',office,0,False,False)
        worlds.append(dict(account='House' if office else None,pier=office==2,chest=office==2,
            pack='timber',collector='none',hire_seals=office+2 if office else 0,loan=False,staffed=False,monitor=True,desk=None,
            office=office,doors=0,maximum=max(o['quote']['maximum'] for o in options),options=options))
    assert worlds[0]['office']==2 and worlds[0]['doors']==4 and worlds[0]['maximum']==143
    return dict(unprotected_fleet=fleet(True),staffed_fleet=fleet(False),loaded_House=fleet(False,2),loaded_Pit=fleet(False,2,1),dispatch=scenarios,
        adjusted_repair=priced(teams(1,None),17,True,False),copy=priced(teams(1,buckle=None),17,True,False),
        earlier_sash=priced(teams(1,sash_case=12),17,True,False),opening_plan=priced(teams(1,buckle=None,sash_case=12),17,True,False),
        quote_vectors=len(book),worlds=worlds,
        class_controls={p:{n:choices(p,2,4,False,True) if extra else [stock(book,p,extra,6),stock(book,p,extra,2,0,0),stock(book,p,extra,4,1,1)]
                       for n,extra in [('amendment',True),('unchanged',False)]}
                        for p in ['timber','bridge','basic','none']})


if __name__=='__main__':
    print(json.dumps(proof(),indent=2))
