"""Candidates for the review by eye: 30 groups per store at most, with their pictures. usage: python -I candidates.py GROUPS.json IMAGES.csv.gz CAND.json URLS.txt"""
import json,random,csv,gzip,sys,re
G=json.load(open(sys.argv[1])); ims={x['image_id']:x for x in csv.DictReader(gzip.open(sys.argv[2],'rt'))}
random.seed(77); out={};urls=[];N=30
for sid,gs in G.items():
    c=[]
    for g in gs:
        cols={}
        for v in g:
            k=(v['c'] or '').lower()
            if v['img'] in ims and int(ims[v['img']]['width'])>=500 and v['img'] not in [q['img'] for q in cols.values()]: cols.setdefault(k,v)
        if not cols: continue
        first=next(iter(cols.values())); ex=[o for o in first['oth'] if o in ims and int(ims[o]['width'])>=500 and o not in [q['img'] for q in cols.values()]]
        c.append(dict(base=first['base'],type=first['t'],colors=[dict(name=v['c'],item=v['id'],img=v['img']) for v in list(cols.values())[:3]],extra=ex[:2],rows=g))
    multi=[x for x in c if len(x['colors'])>1];single=[x for x in c if len(x['colors'])==1]
    random.shuffle(multi);random.shuffle(single)
    # keep type variety: round-robin by type, multicolour first
    by={}
    for x in multi[:N*2]+single: by.setdefault(x['type'],[]).append(x)
    pick=[]; seenw=set()
    while len(pick)<N and any(by.values()):
        for t in list(by):
            if by[t] and len(pick)<N:
                x=by[t].pop(0); w=' '.join(x['base'].lower().split()[:2])+x['type']
                if w in seenw and sum(map(len,by.values()))>N-len(pick): by[t].append(x) if x.setdefault('_d',0)<1 else None; x['_d']=x.get('_d',0)+1; continue
                seenw.add(w); pick.append(x)
    out[sid]=pick
    for x in pick:
        for i in [q['img'] for q in x['colors']]+x['extra']: urls.append(i)
json.dump(out,open(sys.argv[3],'w'))
with open(sys.argv[4],'w') as f:
    for i in dict.fromkeys(urls): f.write(f'url = "https://amazon-berkeley-objects.s3.amazonaws.com/images/small/{ims[i]["path"]}"\noutput = "raw/abo/small/{i}.jpg"\n')
print({k:len(v) for k,v in out.items()},len(set(urls)))
