"""Original, stylised synthetic snapshots. No personal photographs."""
import io
from random import Random
from textwrap import wrap
from PIL import Image, ImageDraw, ImageFont

def picture(seed, transcript):
    rng=Random(917+seed)
    im=Image.new('RGB',(900,630),'#f9f0d7')
    d=ImageDraw.Draw(im)
    if transcript:
        for y in range(84,620,54):
            d.line((0,y,900,y),'#a5bace',2)
        d.line((50,0,50,630),'#d39180',3)
        for n,line in enumerate(wrap(transcript,50)):
            d.text((76,105+54*n),line,font=ImageFont.load_default(size=29),fill='#424868')
    else:
        # Dappled scene. The two river prints have different light, people, clothing and trees.
        sky=['#b6d1da','#f4c899','#bacdd9','#aed1c9','#e6c6b4','#a6c8db'][seed]
        d.rectangle((0,0,900,630),sky)
        x=130+seed*127
        d.ellipse((x-52,60,x+52,164),'#fff2bd')
        for level,col in enumerate(['#84988a','#577873','#365851']):
            for j in range(12):
                x=j*98-100
                y=rng.randrange(150,245)+level*48
                d.ellipse((x-47,y,x+235,490),col)
        d.rectangle((0,344,900,460),'#76aaa6')
        for _ in range(98):
            x,y=rng.randrange(900),rng.randrange(348,441)
            d.line((x,y,x+rng.randrange(10,52),y),'#acc8b3',rng.randrange(1,5))
        d.polygon([(0,405),(900,456),(900,630),(0,630)],'#d3b57b')
        for x in [31,125,764,867]:
            d.polygon([(x-20,500),(x+26,507),(x,0),(x-32,0)],'#725948')
            for _ in range(36):
                u,v=x+rng.randrange(-152,145),rng.randrange(-86,160)
                d.ellipse((u,v,u+92,v+60),rng.choice(['#526341','#3d523b','#698453','#839755']))
        for _ in range(160):
            x,y=rng.randrange(900),rng.randrange(468,626)
            d.line((x,y,x+rng.randrange(3,26),y-3),'#b69362',4)
        if seed in (1,3):
            d.polygon([(79,453),(277,134),(574,163),(728,464)],'#3e6b90')
            d.polygon([(79,453),(277,134),(454,473)],'#80a3b3')
            d.polygon([(159,457),(276,200),(381,468)],'#223c4d')
            d.line((27,535,277,134,487,536),'#eee7bb',3)
        def person(x,y,adult,shirt):
            # Geometric keepsake portraits. Key faces stay inside the centre crop.
            hair='#e1d6c4' if adult else '#342c33'
            skin='#ebb589'
            d.ellipse((x-74,y-77,x+73,y+81),hair)
            d.ellipse((x-51,y-34,x+51,y+79),skin)
            d.rounded_rectangle((x-80,y+80,x+80,y+285),44,shirt)
            d.polygon([(x-29,y+80),(x+29,y+80),(x,y+120)],skin)
            for eye in (-20,20):
                d.ellipse((x+eye-4,y+21,x+eye+4,y+30),'#40353b')
                if adult:
                    d.ellipse((x+eye-18,y+9,x+eye+17,y+41),outline='#685456',width=3)
            d.arc((x-15,y+38,x+15,y+55),0,173,'#983f39',width=3)
            if not adult:
                d.ellipse((x-70,y-45,x-44,y-19),'#eb9351')
            for h in range(132,261,32):
                d.ellipse((x-3,y+h,x+3,y+h+6),'#f6eccc')
        person(564,273,True,'#a2483e' if seed==1 else '#39624d')
        person(395,362 if seed==1 else 392,False,['#669488','#e1a043','#643c45','#a65745','#516c88','#cca334'][seed])
        d.rectangle((0,0,899,629),outline='#ffefd2',width=14)
    out=io.BytesIO()
    im.save(out,format='JPEG',quality=87,optimize=True)
    return out.getvalue()
