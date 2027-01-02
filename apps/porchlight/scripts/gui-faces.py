"""Draws the five reaction pictures of Messaging, the smiley of its "React" button and the paperclip of "Media and files"
(gui/img/icons/react*.png and paperclip.png, 48 x 48, transparent background), eight times as large and then reduced.

They are pictures and not emoji characters, so they look the same on a machine without an emoji font. No network. Run
from the package with Python and Pillow:
    python3 scripts/gui-faces.py
"""
import math
import os
from PIL import Image, ImageDraw
S=48*8; out=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gui', 'img', 'icons')
Y=(255,204,61,255); E=(214,150,20,255); D=(74,48,12,255); W=(255,255,255,255); R=(226,54,64,255); T=(36,47,101,255)
def new(): im=Image.new('RGBA',(S,S),(0,0,0,0)); return im,ImageDraw.Draw(im)
def p(x): return x*S/48
def face(d): d.ellipse([p(3),p(3),p(45),p(45)],fill=Y,outline=E,width=int(p(1.4)))
def heart(d,cx,cy,r,c):
    pts=[]
    for k in range(200):
        t=2*math.pi*k/200; x=16*math.sin(t)**3; y=13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)
        pts.append((p(cx+x*r/16),p(cy-y*r/16)))
    d.polygon(pts,fill=c)
def star(d,cx,cy,r,c):
    pts=[]
    for k in range(10):
        a=-math.pi/2+k*math.pi/5; q=r if k%2==0 else r*.45
        pts.append((p(cx+q*math.cos(a)),p(cy+q*math.sin(a))))
    d.polygon(pts,fill=c)
def grin(d,top=26,h=13):
    d.chord([p(12),p(top-h),p(36),p(top+h)],0,180,fill=D)
    d.chord([p(16),p(top-h+1),p(32),p(top+3.2)],0,180,fill=W)
def save(im,n): im.resize((48,48),Image.LANCZOS).save(f'{out}/{n}.png',optimize=True)
im,d=new(); face(d); heart(d,15,18,7.4,R); heart(d,33,18,7.4,R); grin(d,28,10); save(im,'react-heart_eyes')
im,d=new(); face(d)
w=int(p(2.6))
d.line([(p(11),p(14)),(p(18.5),p(18)),(p(11),p(22))],fill=D,width=w,joint='curve'); d.line([(p(37),p(14)),(p(29.5),p(18)),(p(37),p(22))],fill=D,width=w,joint='curve')
grin(d,26,14); save(im,'react-laughing')
im,d=new(); face(d); star(d,15,18,8,R); star(d,33,18,8,R); grin(d,28,11); save(im,'react-star_struck')
def thumb():
    im,d=new()
    sk=Y; o=int(p(1.6))
    hand=[(16,22),(20,18),(22.5,12),(23,6),(26,4.5),(29,6.5),(30,11),(28.5,18.5),(38,18.5)]
    d.polygon([(p(x),p(y)) for x,y in hand+[(38,42),(20,42),(16,39)]],fill=sk,outline=E,width=o)
    for k,(x1,x2) in enumerate([(27,42),(27,43),(27,42),(27,40)]):
        y=18+k*6.1; d.rounded_rectangle([p(x1),p(y),p(x2),p(y+6.4)],radius=p(3.1),fill=sk,outline=E,width=o)
    d.rectangle([p(24),p(19.6),p(31),p(40.6)],fill=sk)
    d.rounded_rectangle([p(5),p(20),p(15),p(43)],radius=p(2),fill=(58,120,190,255))
    return im
im=thumb(); save(im,'react-thumbs_up'); save(im.transpose(Image.FLIP_TOP_BOTTOM),'react-thumbs_down')
im,d=new(); w=int(p(3))
d.ellipse([p(5),p(5),p(43),p(43)],outline=T,width=w)
for x in (17,31): d.ellipse([p(x-2.6),p(16),p(x+2.6),p(21.2)],fill=T)
d.arc([p(14),p(14),p(34),p(34)],25,155,fill=T,width=w); save(im,'react')
im,d=new(); w=int(p(3.2))
# paperclip: three nested U shapes, turned 45 degrees
def line(pts): 
    d.line([(p(x),p(y)) for x,y in pts],fill=T,width=w,joint='curve')
    for x,y in (pts[0],pts[-1]): d.ellipse([p(x)-w/2,p(y)-w/2,p(x)+w/2,p(y)+w/2],fill=T)
line([(15,16),(15,34)]); d.arc([p(15)-w/2,p(25)-w/2,p(33)+w/2,p(43)+w/2],0,180,fill=T,width=w)
line([(33,34),(33,12)]); d.arc([p(20)-w/2,p(5.5)-w/2,p(33)+w/2,p(18.5)+w/2],180,360,fill=T,width=w)
line([(20,12),(20,32)]); d.arc([p(20)-w/2,p(28)-w/2,p(27)+w/2,p(35)+w/2],0,180,fill=T,width=w); line([(27,32),(27,16)])
im=im.rotate(-35,resample=Image.BICUBIC); save(im,'paperclip')
