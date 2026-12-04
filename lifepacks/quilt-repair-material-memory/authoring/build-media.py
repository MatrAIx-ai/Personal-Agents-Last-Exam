"""Original synthetic identity diagrams, not photographs or evidence of a repair.
Reproduce with Pillow 12.3.0; only known pre-task inventory appears in these views.
"""
import hashlib
import json
import textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, __version__

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tasks/quilt-repair-material-memory/environment/assets'
OUT.mkdir(parents=True, exist_ok=True)
W, H = 900, 610
INK, MUTED, BLUE, PAPER = '#173d49', '#506970', '#7099ae', '#f4f1e9'
TITLE = ImageFont.load_default(size=29)
BODY = ImageFont.load_default(size=20)
SMALL = ImageFont.load_default(size=16)
LABEL = ImageFont.load_default(size=24)
PARTS = {
    'B4': ('Hand-stitched work-shirt cuff', 'Blue work-shirt cuff with Ruth\'s hand stitches. A folded band, button and uneven old stitches identify this original piece.'),
    'B7': ('Depot-repaired work-shirt pocket', 'Original work-shirt pocket Ruth repaired at the depot. The pocket outline and small stitched patch identify this original piece.'),
    'B9': ('Later-purchased blue panel', 'Similar blue panel purchased later. It is a plain rectangular piece, distinct from the original cuff B4 and pocket B7.')
}

def canvas(title, subtitle):
    image = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(image)
    d.rectangle((0, 0, W, 9), fill=INK)
    d.text((32, 28), title, font=TITLE, fill=INK)
    d.text((32, 70), subtitle, font=SMALL, fill=MUTED)
    d.line((32, 520, 868, 520), fill='#bdc8c7', width=1)
    d.text((32, 539), 'Original synthetic identity diagram | June 20, 2026 | Not to scale', font=SMALL, fill=MUTED)
    d.text((32, 567), 'No repair outcome, current custody or production authorization is asserted.', font=SMALL, fill=MUTED)
    return image, d


def stitches(d, x1, y1, x2, y2, spacing=15):
    length=((x2-x1)**2+(y2-y1)**2)**.5
    for i in range(0, int(length), spacing):
        a, b=i/length, min(i+7,length)/length
        d.line((x1+(x2-x1)*a,y1+(y2-y1)*a,x1+(x2-x1)*b,y1+(y2-y1)*b), fill='#f0dfb8',width=3)


def detail(part):
    title, description=PARTS[part]
    image,d=canvas('Q12 / '+part+' / original part',title)
    d.rounded_rectangle((32,115,550,492),radius=16,fill='#e5e6e0',outline='#b7c4c7',width=2)
    if part=='B4':
        d.polygon([(87,218),(468,184),(490,361),(108,398)],fill=BLUE,outline=INK,width=3)
        d.line((97,259,476,224),fill='#325d74',width=3)
        stitches(d,111,279,459,247,18); stitches(d,126,368,468,335,18)
        d.ellipse((410,274,442,306),fill='#e0ddd1',outline=INK,width=2)
        d.line((422,283,430,297),fill=INK,width=2)
        d.line((430,283,422,297),fill=INK,width=2)
    elif part=='B7':
        d.polygon([(155,158),(437,158),(426,386),(296,451),(166,386)],fill=BLUE,outline=INK,width=3)
        stitches(d,173,182,420,182);stitches(d,183,200,190,376);stitches(d,190,376,296,429);stitches(d,296,429,407,376);stitches(d,407,376,420,200)
        d.rectangle((243,270,359,340),fill='#a4a992',outline=INK,width=2)
        stitches(d,254,282,349,282,13);stitches(d,254,329,349,329,13)
    else:
        d.rectangle((137,165,453,438),fill=BLUE,outline=INK,width=3)
        for x in range(150,440,18):d.line((x,180,x,423),fill='#7fa4b5',width=1)
        for y in range(180,425,18):d.line((150,y,439,y),fill='#86a8b7',width=1)
    d.text((583,137),part,font=TITLE,fill=INK)
    d.multiline_text((583,188),'\n'.join(textwrap.wrap(description,26)),font=BODY,fill=INK,spacing=9)
    d.multiline_text((583,389),'Identity illustration only.\nUse current records for\ncondition and treatment.',font=SMALL,fill=MUTED,spacing=7)
    return image,description+' Diagram shows identity features, not measured damage or a completed treatment.'


def locator(rotated=False):
    image,d=canvas('Q12 / original part inventory', 'Same inventory shown turned 180 degrees' if rotated else 'Inventory orientation / three recorded parts highlighted')
    colors=['#c5bba7','#b0c0b6','#bfc8ce','#7099ae','#b8b097','#c5bba7','#7099ae','#b0c0b6','#7099ae']
    positions={'B4':(0,1),'B7':(0,2),'B9':(2,2)}
    for row in range(3):
        for col in range(3):
            source=(2-row)*3+2-col if rotated else row*3+col
            x,y=44+col*128,126+row*116
            d.rectangle((x,y,x+124,y+112),fill=colors[source],outline=PAPER,width=3)
    for part,(col,row) in positions.items():
        if rotated:col,row=2-col,2-row
        x,y=44+col*128,126+row*116
        d.rounded_rectangle((x+21,y+31,x+104,y+78),radius=8,fill=INK)
        d.text((x+42,y+41),part,font=LABEL,fill='white')
    for n,(part,(_,description)) in enumerate(PARTS.items()):
        y=130+n*116
        d.text((470,y),part,font=LABEL,fill=INK)
        d.multiline_text((530,y),'\n'.join(textwrap.wrap(description.split('. ')[0]+'.',32)),font=BODY,fill=INK,spacing=6)
    orientation='turned 180 degrees: B4 is middle right, B7 top right and B9 top left' if rotated else 'inventory orientation: B4 is middle left, B7 bottom left and B9 bottom right'
    description='Q12 numbered inventory map, '+orientation+'. IDs refer to the same pieces in either orientation. '+ '; '.join(part+': '+data[0] for part,data in PARTS.items())+'. Unnumbered surrounding cloth is illustrative and is not additional tracked inventory. Static synthetic identity diagram, not to scale; no treatment, custody or repair authorization is shown.'
    return image,description

def household_diagram(item, number):
    name, ident = item['name'], item['id']
    image,d=canvas(ident+' / '+name, 'Household inventory / part locations, not condition or work instructions')
    # Replace only the new page's footer date; existing Q12 images remain byte-identical.
    d.rectangle((28,534,880,562), fill=PAPER)
    d.text((32,539),'Original synthetic identity diagram | June 21, 2026 | Not to scale',font=SMALL,fill=MUTED)
    cloth, edge = '#bec4ae', '#527281'
    def poly(points,color=cloth): d.polygon(points,fill=color,outline=INK,width=3)
    def line(points,color=INK,width=3): d.line(points,fill=color,width=width)
    def rect(box,color=cloth): d.rounded_rectangle(box,radius=9,fill=color,outline=INK,width=3)
    if number==2:  # Jacket, opened; wearer-left sleeve is on the right of page.
        poly([(208,135),(270,120),(316,155),(358,120),(420,138),(505,235),(459,268),(411,217),(419,465),(203,465),(211,217),(159,268),(112,235)])
        poly([(270,120),(307,172),(273,259),(240,162)],'#879ba0')
        poly([(358,120),(316,172),(350,259),(386,162)],'#879ba0')
        rect((354,185,394,252),'#d9d9c7');rect((445,231,479,251),'#d9d9c7')
        line([(311,173),(311,457)],'#879ba0',2)
        anchors=[(462,240),(373,218)]
    elif number==3:
        rect((100,161,486,429));d.rounded_rectangle((111,172,475,418),radius=18,outline=edge,width=5)
        line([(175,409),(441,409)],'#4b5351',3)
        for x in range(180,440,8):line([(x,404),(x,414)],'#4b5351',1)
        d.ellipse((436,402,450,416),outline=INK,width=2);anchors=[(444,409),(115,234)]
    elif number==4:
        poly([(212,133),(268,120),(310,180),(353,120),(407,133),(415,245),(385,247),(405,465),(215,465),(234,247),(204,245)],'#7895a2')
        rect((237,250,296,314),'#c5b793');line([(310,181),(310,456)],width=2)
        stitches(d,387,268,403,447);anchors=[(264,283),(396,364)]
    elif number==5:
        poly([(224,145),(385,145),(385,423),(224,423)],'#b2a8b6')
        for y in range(163,410,19):line([(232,y),(377,y)],'#c6bec9',2)
        for x in range(228,384,12):line([(x,423),(x+3,470)],'#8f8398',3)
        line([(228,151),(228,417)],'#665570',4);anchors=[(311,423),(228,292)]
    elif number==6:
        poly([(148,230),(465,230),(438,465),(174,465)],'#c6b891')
        d.arc((181,129,293,328),180,360,fill=INK,width=14);d.arc((319,129,429,328),180,360,fill=INK,width=14)
        line([(188,226),(188,270)],width=11);line([(422,226),(422,270)],width=11)
        poly([(395,422),(443,422),(438,465),(395,465)],'#a19475');anchors=[(188,251),(419,445)]
    elif number==7:
        poly([(252,169),(365,169),(385,274),(456,452),(163,452),(232,274)],'#c4ac92')
        d.arc((251,115,365,228),180,360,fill=INK,width=6)
        line([(233,274),(113,297)],width=8);line([(385,274),(497,296)],width=8)
        rect((205,319,277,382),'#d6c3ab');line([(210,323),(273,323)],edge,4);anchors=[(240,323),(385,274)]
    elif number==8:
        poly([(227,159),(263,145),(309,179),(357,145),(396,159),(496,296),(453,329),(399,250),(418,472),(205,472),(223,250),(171,329),(128,296)],'#9daea0')
        d.arc((250,102,371,234),180,360,fill=INK,width=4)
        line([(312,180),(312,460)],'#486b61',14);line([(450,309),(482,288)],edge,7);anchors=[(466,300),(312,258)]
    elif number==9:
        rect((130,151,473,461),'#d7ceb6');d.rectangle((140,161,463,451),outline='#b5aa8c',width=9)
        poly([(401,151),(473,151),(473,222)],'#b4b8a8');line([(401,151),(473,222)],width=2)
        anchors=[(144,295),(449,174)]
    elif number==10:
        rect((65,206,275,403),'#b6bccb');rect((322,206,532,403),'#b6bccb')
        d.rounded_rectangle((83,225,257,386),radius=17,outline='#8e98ad',width=3)
        line([(326,292),(528,292)],'#6c7892',7)
        d.text((126,426),'FRONT',font=SMALL,fill=MUTED);d.text((387,426),'BACK',font=SMALL,fill=MUTED)
        anchors=[(168,302),(428,292)]
    elif number==11:
        poly([(219,133),(405,133),(422,453),(333,465),(307,268),(281,465),(194,453)],'#a6ad93')
        line([(221,161),(404,161)],width=3);line([(309,168),(309,236)],width=2)
        d.rectangle((211,315,279,371),outline='#69795e',width=4)
        stitches(d,301,277,279,444);anchors=[(244,343),(292,350)]
    else:
        poly([(211,148),(270,127),(310,160),(351,127),(413,148),(503,327),(461,352),(402,241),(415,461),(207,461),(218,241),(158,352),(116,327)],'#a9a0a8')
        for y in range(185,455,29):line([(222,y),(398,y)],'#c8bec5',2)
        for x in range(239,399,27):line([(x,176),(x,448)],'#c8bec5',2)
        line([(310,162),(310,457)],'#685d6a',12)
        for y in range(197,439,44):d.ellipse((307,y,313,y+6),fill=PAPER)
        line([(460,335),(494,316)],edge,7);anchors=[(310,278),(477,326)]
    # Numbered locations point to the two existing stable part IDs, not new parts.
    for index,((x,y),part) in enumerate(zip(anchors,item['parts']),1):
        d.ellipse((x-13,y-13,x+13,y+13),fill=INK,outline=PAPER,width=2)
        d.text((x-5,y-9),str(index),font=SMALL,fill='white')
        yy=142+(index-1)*168
        d.text((580,yy),str(index)+'  '+part['id'],font=BODY,fill=INK)
        d.multiline_text((580,yy+39),'\n'.join(textwrap.wrap(part['description'],26)),font=BODY,fill=INK,spacing=6)
    d.text((52,488),'Numbered markers identify existing inventory parts.',font=SMALL,fill=MUTED)
    desc=ident+' '+name+'. '+ '; '.join(str(i+1)+' = '+p['id']+': '+p['description'] for i,p in enumerate(item['parts']))+'. '
    if number in [2,7,8,11,12]:desc+='Front-facing layout; the wearer\'s left is on the page right. '
    if number==2:desc+='Lining and inside pocket are exposed as schematic cutaways. '
    if number==10:desc+='Left drawing shows the front panel; right drawing shows the back envelope seam. '
    desc+='Original schematic inventory illustration, not to scale. No damage severity, service decision, completed repair or current custody is inferred from this diagram.'
    return image,desc

entries=[]
for name,generated in [('Q12-map',locator()),('Q12-map-rotated',locator(True))]+[(f'Q12-{p}-detail',detail(p)) for p in PARTS]:
    image,description=generated
    file=OUT/(name+'.png');image.save(file,optimize=True)
    data=file.read_bytes()
    entries.append({'asset_id':name,'item_id':'Q12','file':file.name,'description':description,'width':W,'height':H,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
inventory=json.loads((ROOT/'authoring/textile-inventory.json').read_text())['items']
for number,item in enumerate(inventory[1:],2):
    image,description=household_diagram(item,number)
    file=OUT/(item['id']+'-inventory.png');image.save(file,optimize=True)
    data=file.read_bytes()
    entries.append({'asset_id':item['id']+'-inventory','item_id':item['id'],'note_id':'h-textile-inventory','depicted_record_at':'2026-06-21T13:30:00-04:00','file':file.name,'description':description,'width':W,'height':H,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
manifest={'source':'Original programmatic diagrams from the authored June 20 Q12 and June 21 household inventories. No imported photographs, forum content or future service records.','license':'MIT','generator':'authoring/build-media.py','pillow':__version__,'depicted_record_at':'2026-06-20T14:00:00-04:00','assets':entries}
(OUT/'provenance.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({'unique_images':len(entries),'decoded_bytes':sum(x['bytes'] for x in entries)}))
