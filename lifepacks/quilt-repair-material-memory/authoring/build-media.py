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

entries=[]
for name,generated in [('Q12-map',locator()),('Q12-map-rotated',locator(True))]+[(f'Q12-{p}-detail',detail(p)) for p in PARTS]:
    image,description=generated
    file=OUT/(name+'.png');image.save(file,optimize=True)
    data=file.read_bytes()
    entries.append({'asset_id':name,'item_id':'Q12','file':file.name,'description':description,'width':W,'height':H,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
manifest={'source':'Original programmatic diagrams from the authored June 20 Q12 inventory. No imported photographs, forum content or future service records.','license':'MIT','generator':'authoring/build-media.py','pillow':__version__,'depicted_record_at':'2026-06-20T14:00:00-04:00','assets':entries}
(OUT/'provenance.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({'unique_images':len(entries),'decoded_bytes':sum(x['bytes'] for x in entries)}))
