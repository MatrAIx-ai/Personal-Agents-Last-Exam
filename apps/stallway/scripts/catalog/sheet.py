"""Contact sheets for the review by eye. usage: python -I sheet.py CAND.json SMALL_DIR OUT_DIR"""
import json,sys,os
from PIL import Image,ImageDraw
cand,small,out=sys.argv[1:4];c=json.load(open(cand));os.makedirs(out,exist_ok=True)
for sid,ps in c.items():
    W=Image.new('RGB',(15*118,10*134),'white');d=ImageDraw.Draw(W)
    for n,p in enumerate(ps):
        cells=[('abc'[i],q['img']) for i,q in enumerate(p['colors'])]+[('xy'[i],e) for i,e in enumerate(p['extra'])]
        for j,(k,i) in enumerate(cells):
            x=(n%3*5+j)*118;y=n//3*134;f=f'{small}/{i}.jpg'
            if os.path.exists(f):
                m=Image.open(f).convert('RGB');m.thumbnail((114,114));W.paste(m,(x+2,y+15))
            d.text((x+2,y+2),f'{n}{k} '+(p['base'][:15] if j==0 else ''),fill='red' if j==0 else 'black')
    W.save(f'{out}/{sid}.png')
