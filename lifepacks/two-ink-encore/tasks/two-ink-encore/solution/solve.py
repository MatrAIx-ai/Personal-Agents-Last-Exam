"""Draw the chosen rooms from the current take book and compensate the whole screen."""
import base64
import csv
import io
import json
import re
import sys
from PIL import Image, ImageChops, ImageDraw, ImageOps

data = json.load(sys.stdin)
mode = data["variant"]
final = data["session"]=="s2"
def content(key):
    return base64.b64decode(data["inputs"][key])

def rows(key):
    return csv.DictReader(io.StringIO(content(key).decode()))

def image(key):
    return Image.open(io.BytesIO(content(key)))

def encode(layer):
    buf = io.BytesIO()
    layer.save(buf,format="PNG",compress_level=1 if mode=="alternative" else 9)
    return base64.b64encode(buf.getvalue()).decode()

entry = data["entries"]
shell, reed = entry["sheet"].split("\nReed\n")
flyleaf = shell if "marked shell" in entry["n1"] else reed
slips, stock = entry["docket"].split("Stock book")
cuts = {line[0]:line.split()[2] for line in slips.splitlines() if line.startswith(("J ", "K ", "L "))}
grains = dict(line.split(maxsplit=1) for line in stock.splitlines() if line.strip())
book_stock = re.search(r"send the (short|long) grain pull to my sister", entry["n18"]).group(1).lower()
stitched = grains[cuts["K"]].split()[0] == book_stock
shop = mode=="shop" or not stitched or "First ticketed" in flyleaf
rooms = {}
for row in rows("book"):
    whole = row["Extent"]=="complete" or (mode=="old" and row["Room"]=="Star")
    if row["Players"]=="both" and whole and (not shop or row["Ticketed"]=="yes"):
        rooms.setdefault(row["Song"],row["Room"])
if mode=="alternative":
    blue,amber = image("partner"),image("backup")
    for n in range(1,7):
        pane = ImageOps.invert(image("pane"+str(n)))
        blue.paste(0,(0,0),pane)
        amber.paste(255,(0,0),pane)
else:
    blue,amber = image("building"),image("title")
dx,dy = map(int,re.findall(r"\d+",content("strip").decode())) if final else (0,0)
if mode=="reverse":
    dx,dy=-dx,-dy
for pane in rows("key"):
    if pane["Room"] != rooms[pane["Song"]]:
        continue
    mask=image("pane"+pane["Pane"])
    x,y,r,b = ImageOps.invert(mask).getbbox()
    amber=ImageChops.darker(amber,mask)
    if mode=="cutouts":
        x,r,y,b=x-dx,r-dx,y-dy,b-dy
    ImageDraw.Draw(blue).rectangle((x+1,y+1,r-2,b-2),fill=255)
    if mode=="rim" and final:
        blue.putpixel((x,y),255)
if mode!="cutouts":
    canvas=Image.new("L",blue.size,255)
    if mode=="alternative":
        canvas=blue.transform(blue.size,Image.Transform.AFFINE,(1,0,dx,0,1,dy),fillcolor=255)
    else:
        canvas.paste(blue,(-dx,-dy))
    blue=canvas
if mode=="clipped" and final:
    blue.putpixel((127,79),0)
result = {"amber":encode(amber),"blue":encode(blue)}
if mode=="missing":
    del result["blue"]
if mode=="late" and not final:
    result={}
print(json.dumps(result))
