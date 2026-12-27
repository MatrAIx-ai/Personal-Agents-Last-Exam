import json, os, random, hashlib
from PIL import Image, ImageDraw
R="/home/hatch/workspace/pale/snowline-impl/repo/apps/snowline"
seed=json.load(open(f"{R}/dataset/seeds/resort-001.json"))
# demo data from seed
demo={"products":seed["pass_products"],"lessonOfferings":seed["lesson_offerings"],"rentalOfferings":seed["rental_offerings"],
 "lifts":seed["lifts"],"trails":seed["trails"],"snowReports":seed["snow_reports"][-2:],"guests":seed["guests"][:6],
 "passes":[p for p in seed["passes"] if p["guest_id"]=="guest-001"],
 "lessons":[l for l in seed["lessons"] if l["guest_id"]=="guest-001" and l["status"]=="booked"],
 "rentals":[r for r in seed["rentals"] if r["guest_id"]=="guest-001" and r["status"]=="reserved"],
 "warnings":[{"id":"warn-demo","headline":"Storm warning in effect","severity":"storm","status":"active",
   "window_start":"2026-11-20T06:00:00-08:00","window_end":"2026-11-20T18:00:00-08:00","affected_lift_ids":["lift-001"]}]}
open(f"{R}/gui/src/demo-data.js","w").write("'use strict';\nwindow.SNOWLINE_DEMO="+json.dumps(demo)+";\n")
print("demo",os.path.getsize(f"{R}/gui/src/demo-data.js"))

def picture(path, seedn, label):
    rng=random.Random(seedn); W,H=640,400
    top=(rng.randint(30,90),rng.randint(90,150),rng.randint(170,225)); bot=(210,230,245)
    img=Image.new("RGB",(W,H)); d=ImageDraw.Draw(img,"RGBA")
    for y in range(H):
        t=y/H; d.line([(0,y),(W,y)],fill=tuple(int(top[i]+(bot[i]-top[i])*t) for i in range(3)))
    sx,sy=rng.randint(60,560),rng.randint(40,110); d.ellipse([sx-28,sy-28,sx+28,sy+28],fill=(255,214,120,255))
    for layer,(base,shade) in enumerate([(300,(90,120,160)),(340,(60,95,140)),(400,(245,248,252))]):
        pts=[(0,H)]
        x=0
        while x<W:
            peak=base-rng.randint(60,190) if layer<2 else base-rng.randint(10,60)
            pts.append((x+rng.randint(40,110),peak)); x+=rng.randint(90,170); pts.append((min(x,W),base-rng.randint(0,40)))
        pts.append((W,H)); d.polygon(pts,fill=shade+(255,))
        if layer<2:  # snow caps
            for px,py in pts[1:-1:2]: d.polygon([(px-16,py+22),(px,py),(px+16,py+22)],fill=(255,255,255,235))
    # lift line + chairs
    y1,y2=rng.randint(120,180),rng.randint(70,120); d.line([(0,y1),(W,y2)],fill=(30,45,70,255),width=3)
    for cx in range(70,W,120):
        cy=y1+(y2-y1)*cx/W; d.line([(cx,cy),(cx,cy+22)],fill=(30,45,70,255),width=3)
        d.rectangle([cx-13,cy+22,cx+13,cy+34],fill=(200,16,46,255))
    for _ in range(46):  # pines
        tx,ty=rng.randint(0,W),rng.randint(300,392); h=rng.randint(18,42)
        d.polygon([(tx-h//3,ty),(tx,ty-h),(tx+h//3,ty)],fill=(24,70,52,255))
    for _ in range(90):  # snowfall
        fx,fy=rng.randint(0,W),rng.randint(0,H); d.ellipse([fx,fy,fx+3,fy+3],fill=(255,255,255,200))
    img.save(path,optimize=True)

manifest=[]
groups=[("hero",1),("pass",20),("lesson",8),("rental",12),("lift",12),("trail",7)]
n=0
for group,count in groups:
    for i in range(1,count+1):
        n+=1; name=f"{group}-{i:02d}.png"; path=f"{R}/gui/public/img/{name}"
        picture(path,34400+n,name)
        manifest.append({"file":f"gui/public/img/{name}","group":group,"bytes":os.path.getsize(path),
          "sha256":hashlib.sha256(open(path,'rb').read()).hexdigest(),
          "generator":"scripts/generate-assets.py (Pillow, seeded procedural mountain scenes)",
          "licence":"MIT (original generated artwork; no source photographs)"})
# trail pictures referenced trail-01..30 in seed but only 7 files: point seed trails to 7 rotating? Fix seed picture fields
for i,t in enumerate(seed["trails"]): t["picture"]=f"img/trail-{(i%7)+1:02d}.png"
json.dump(seed,open(f"{R}/dataset/seeds/resort-001.json","w"),indent=1)
# also minimal trails
mini=json.load(open(f"{R}/fixtures/minimal.json"))
for i,t in enumerate(mini["trails"]): t["picture"]=f"img/trail-{(i%7)+1:02d}.png"
json.dump(mini,open(f"{R}/fixtures/minimal.json","w"),indent=1)
json.dump({"count":len(manifest),"total_bytes":sum(m["bytes"] for m in manifest),"pictures":manifest},
          open(f"{R}/gui/public/pictures.json","w"),indent=1)
print("pictures",len(manifest),sum(m["bytes"] for m in manifest))

# 18 document PDFs (6 pass, 6 lesson, 6 rental), tiny valid PDFs
def pdf(text):
    stream=f"BT /F1 14 Tf 40 760 Td ({text}) Tj ET".encode()
    objs=[b"<< /Type /Catalog /Pages 2 0 R >>",b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      b"<< /Length "+str(len(stream)).encode()+b" >>\nstream\n"+stream+b"\nendstream",
      b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out=b"%PDF-1.4\n"; offsets=[]
    for i,o in enumerate(objs,1):
        offsets.append(len(out)); out+=f"{i} 0 obj\n".encode()+o+b"\nendobj\n"
    xref=len(out); out+=f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
    for off in offsets: out+=f"{off:010d} 00000 n \n".encode()
    out+=f"trailer << /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return out
assets=[]
for kind,label,otype in [("pass-doc","Snowline pass document","pass"),("lesson-doc","Snowline lesson confirmation","lesson"),("rental-doc","Snowline rental receipt","rental")]:
    for i in range(1,7):
        aid=f"{kind}-{i:03d}"; data=pdf(f"{label} {aid} (synthetic sample)")
        open(f"{R}/assets/{aid}.pdf","wb").write(data)
        assets.append({"schema_version":"pale.asset-descriptor.v1","asset_id":aid,
          "scope":{"level":"package","app_id":"snowline"},"roles":["content.attachment"],
          "subjects":[{"app_id":"snowline","account_id":"guest-001","object_type":otype,"object_id":f"{otype}-001"}],
          "mime_type":"application/pdf","availability":{"status":"ready"},
          "storage":{"adapter":"storage.file","path":f"assets/{aid}.pdf","packaging":"bundled"},
          "provenance":{"dataset_id":"snowline-evaluation","source_ids":["synthetic-generator"]},
          "publication":"private","access":{"audience":["agent","reviewer"],"rule":"parent_object"},
          "presentation":{"alt_text":f"{aid}.pdf"},"media":{"document":{"page_count":1}},"extensions":[],
          "integrity":{"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}})
json.dump({"schema_version":"pale.asset-catalog.v1","catalog_id":"snowline-documents","app_id":"snowline",
  "dataset_ref":"dataset.json","assets":assets,"extensions":[]},open(f"{R}/contribution/assets.catalog.json","w"),indent=1)
print("assets",len(assets),sum(a["integrity"]["bytes"] for a in assets))
