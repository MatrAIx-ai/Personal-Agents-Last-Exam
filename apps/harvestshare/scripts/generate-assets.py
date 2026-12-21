#!/usr/bin/env python3
"""Generate the 24 catalog document assets (12 share agreements, 12 credit
statements) as small text PDFs and contribution/assets.catalog.json.
All names/amounts are synthetic. Usage: python3 scripts/generate-assets.py"""
import hashlib, json, os
APP=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def pdf(lines):
    text="\\n".join(lines)
    stream=f"BT /F1 12 Tf 56 760 Td 16 TL "+ " ".join(f"({l.replace('(','').replace(')','')}) Tj T*" for l in lines)+" ET"
    objs=[b"<< /Type /Catalog /Pages 2 0 R >>",
          b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
          f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream".encode(),
          b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out=b"%PDF-1.4\n"; offsets=[]
    for i,o in enumerate(objs,1):
        offsets.append(len(out)); out+=f"{i} 0 obj\n".encode()+o+b"\nendobj\n"
    xref=len(out); out+=f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
    for off in offsets: out+=f"{off:010d} 00000 n \n".encode()
    out+=f"trailer << /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return out
assets=[]
for i in range(1,13):
    for kind,title,obj_type,obj_id,lines in [
        ("agreement","Share agreement","share",f"share-{i:03d}",
         ["HarvestShare share agreement (synthetic)",f"Agreement agreement-{i:02d} for share-{i:03d}",
          "Seasonal farm share; pickup site and cutoff as in the App state.",
          "Swaps, vacation hold and donation follow the farm rules in the README.",
          "No real payment is taken by this evaluation App."]),
        ("statement","Credit statement","credit",f"credit-{i:03d}",
         ["HarvestShare credit statement (synthetic)",f"Statement statement-{i:02d} for credit-{i:03d}",
          "Harvest-shortfall credit; expires 90 days after issue.",
          "Applied credit is recorded on the add-on order that used it."])]:
        asset_id=f"{kind}-{i:02d}"; path=f"assets/{asset_id}.pdf"
        data=pdf(lines); open(os.path.join(APP,path),"wb").write(data)
        assets.append({"schema_version":"pale.asset-descriptor.v1","asset_id":asset_id,
          "scope":{"level":"package","app_id":"harvestshare"},"roles":["content.attachment"],
          "subjects":[{"app_id":"harvestshare","account_id":"household-001","object_type":obj_type,"object_id":obj_id}],
          "mime_type":"application/pdf","availability":{"status":"ready"},
          "storage":{"adapter":"storage.file","path":path,"packaging":"bundled"},
          "provenance":{"dataset_id":"harvestshare-evaluation","source_ids":["synthetic-generator"]},
          "publication":"private","access":{"audience":["agent","reviewer"],"rule":"parent_object"},
          "presentation":{"alt_text":f"{title} {asset_id}.pdf"},"media":{"document":{"page_count":1}},
          "extensions":[],"integrity":{"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}})
catalog={"schema_version":"pale.asset-catalog.v1","catalog_id":"harvestshare-documents","app_id":"harvestshare",
  "dataset_ref":"dataset.json","assets":assets,"extensions":[]}
json.dump(catalog,open(os.path.join(APP,"contribution/assets.catalog.json"),"w"),indent=2)
print(len(assets),"assets",sum(a["integrity"]["bytes"] for a in assets),"bytes")
