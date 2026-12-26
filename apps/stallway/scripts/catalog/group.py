"""Step 2 of the catalogue: shorten titles, join color and size variants, and share the groups out to stores. usage: python -I group.py ROWS.json GROUPS.json"""
import json,re,sys,random,collections as C
R=json.load(open(sys.argv[1]))
S=[ # id, brands, types, extra title filter
('halden-fir',['Rivet'],'CHAIR STOOL_SEATING OTTOMAN',None),('marrow-lane',['Rivet'],'SOFA',None),
('old-quarry',['Stone & Beam'],'SOFA CHAIR',None),('thistledown',['Stone & Beam','Ravenna Home'],'BED HEADBOARD',None),
('pell-ostler',['Rivet'],'TABLE DESK SHELF CABINET DRESSER',None),('corriedale',['Stone & Beam','Ravenna Home'],'TABLE DESK SHELF CABINET DRESSER STOOL_SEATING',None),
('lumenwright',['Rivet'],'LAMP LIGHT_FIXTURE',None),('brass-acorn',['Stone & Beam'],'LAMP LIGHT_FIXTURE',None),('wickfield',['Ravenna Home'],'LAMP LIGHT_FIXTURE',None),
('loomhaven',['Rivet'],'RUG',None),('kettle-weft',['Stone & Beam','Ravenna Home'],'RUG',None),
('gallery-nine',['Rivet'],'WALL_ART',None),('barnowl',['Stone & Beam'],'WALL_ART',None),
('terrapot',['Rivet','Stone & Beam'],'PLANTER VASE',None),('mirrorworks',['Stone & Beam','Rivet'],'HOME_MIRROR CLOCK',None),
('dovecote',['Rivet','Stone & Beam','Ravenna Home'],'PILLOW',None),('nightjar',['Pinzon by Amazon','Pinzon','Rivet','Stone & Beam'],'HOME HOME_BED_AND_BATH',r'sheet|duvet|quilt|blanket|throw|coverlet|comforter|towel|sham'),
('slipware',['Stone & Beam','Rivet'],'HOME_FURNITURE_AND_DECOR',None),
('porchlight',['Strathwood by Amazon.com','Strathwood'],'OUTDOOR_LIVING CHAIR TABLE SOFA',None),
('copperheel',['The Fix'],'SHOES BOOT SANDAL HANDBAG',None),('field-ferrule',['206 Collective'],'SHOES BOOT SANDAL',None),('tilde',['find.'],'SHOES BOOT SANDAL',None),
('orrery',['Amazon Collection'],'FINERING RING',None),('small-planet',['Amazon Collection'],'FINEEARRING EARRING FINENECKLACEBRACELETANKLET NECKLACE BRACELET',None)]
BR=re.compile(r'\b(amazon brand|amazon collection|amazon essentials|amazon\.com|amazon|rivet|stone\s*(&|and)\s*beam|ravenna home|the fix|206 collective|find\.|strathwood|pinzon( by amazon)?)(?=\W|$)',re.I)
def clean(n):
    n=re.sub(r'\s+',' ',n).replace('–','-').replace('’',"'").replace('”','"').replace('“','"')
    n=BR.sub('',n); n=re.sub(r'^\W*(-|by)?\s*','',n) if not n.startswith('"') else n
    return re.sub(r'\s+([,.])',r'\1',re.sub(r'\s+',' ',n)).strip(' -,')
SIZE=re.compile(r'''\d+(\.\d+)?\s*("|''|'|in\b|inch|ft|foot|cm|x\b|"?[WHLD]\b)|\b(king|queen|full|twin|cal(ifornia)? king)\b|\bsize \d|\bset of \d|\d+-?pack|pack of|^\d+(\.\d+)?$|\b\d+(\.\d)?\s*([BDMW]|2E|EE)?(\(M\))?\s*(US|UK|us|uk)\b''',re.I)
BAD=re.compile(r'swatch|sample|renewed|refurb|replacement|ingram|fabric only|slipcover only|hardware|cover only|swarovski|disney|starter|nuloom|\\bMFL\\b|component|modular piece|&nbsp',re.I)
def split(x):
    n=clean(x['n']); segs=[s.strip() for s in n.split(',') if s.strip()]; base=segs[0]; size=[];rest=[]
    for s in segs[1:]:
        (size if SIZE.search(s) else rest).append(s)
    m=re.search(r'\s*\((\d[^)]*)\)\s*$',base)
    if m: size.append(m.group(1)); base=base[:m.start()]
    m=re.search(r'\s*-\s*(\d[^-]*)$',base)
    if m: size.append(m.group(1)); base=base[:m.start()]
    c=x['c'] or ''
    if c and len(c)>2 and base.lower().endswith(' '+c.lower()): base=base[:-len(c)].strip(' -')
    return base.strip(' -'),size,rest
def main():
    random.seed(20261125); out={}
    seen=set()
    for sid,br,ty,flt in S:
        g=C.OrderedDict()
        for x in R:
            if x['cc']!='US' or x['b'] not in br or x['t'] not in ty.split() or BAD.search(x['n']) or (flt and not re.search(flt,x['n'],re.I)): continue
            if len(x['bl'])<(1 if sid in('copperheel','field-ferrule','tilde') else 3) or x['id'] in seen: continue
            b,sz,rest=split(x)
            if len(b)<8 or len(b)>95: continue
            seen.add(x['id']); g.setdefault((x['t'],b.lower()),[]).append(dict(id=x['id'],t=x['t'],base=b,size=sz,rest=rest,c=x['c'],img=x['img'],oth=x['oth'],bl=x['bl'],dim=x['dim'],w=x['w'],mat=x['mat'],st=x['st'],m=x['m'],mn=x['mn'],raw=x['n'],brand=x['b']))
        out[sid]=list(g.values())
        multi=sum(len({v['c'] for v in q})>1 for q in g.values())
        print(f"{sid:14} groups={len(g):4} multicolor={multi:4} | "+' | '.join(q[0]['base'][:46]+'×'+str(len(q))+' '+str(q[0]['size'][:2])+str(q[0]['c'])[:16] for q in random.sample(list(g.values()),min(4,len(g)))))
    json.dump(out,open(sys.argv[2],'w'))
if __name__=='__main__': main()
