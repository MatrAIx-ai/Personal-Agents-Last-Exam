"""Independent PDF version and final page evidence without source execution."""
import base64,hashlib,json,sys
import re
import fitz
from verify_project import norm, pdfdata

HEADINGS = {
    "background": "background",
    "methods": "methods",
    "milestones": "milestones",
    "references": "references",
    "data management annex": "annex",
}

def page_facts(data):
    pages = pdfdata(data)
    rows = [(page, norm(span["text"])) for page, item in enumerate(pages, 1)
            for span in item["spans"] if norm(span["text"]).strip("0123456789 -")]
    positions = {section: [] for section in HEADINGS.values()}
    for index, (_, text) in enumerate(rows):
        heading = HEADINGS.get(re.sub(r"^\d+(?:\.\d+)*\.?\s+", "", text))
        if heading:
            positions[heading].append(index)
    sections = {}
    keys = list(positions)
    for index, section in enumerate(keys):
        hits = positions[section]
        if len(hits) != 1:
            continue
        start = hits[0]
        next_section = keys[index + 1] if index + 1 < len(keys) else None
        next_hits = positions.get(next_section, [])
        after = next_hits[0] if len(next_hits) == 1 and next_hits[0] > start else None
        if section == "annex":
            after = len(rows)
        elif section == "references" and not next_hits:
            after = len(rows)
        sections[section] = {"start": rows[start][0],
                             "end": rows[after - 1][0] if after else None}
    references = positions["references"]
    narrative = rows[references[0] - 1][0] if len(references) == 1 and references[0] else None
    return {"total_pages": len(pages), "narrative_pages": narrative, "sections": sections}

final_sha = sys.argv[1] if len(sys.argv) == 2 else None
versions=json.load(sys.stdin);result={"versions":[],"page_contents":{}}
for item in versions:
 record={k:v for k,v in item.items() if k!="data"}
 try:
  data=base64.b64decode(item["data"],validate=True)
  if hashlib.sha256(data).hexdigest()!=item["sha256"]:raise ValueError("File digest mismatch")
  doc=fitz.open(stream=data,filetype="pdf");record["pages"]=[]
  for page in doc:
   text=page.get_text();content=dict(text=text,width=page.rect.width,height=page.rect.height,drawings=len(page.get_drawings()),images=len(page.get_images()))
   identity=hashlib.sha256(json.dumps(content,sort_keys=True).encode()).hexdigest()[:24]
   result["page_contents"][identity]=content;record["pages"].append(identity)
  record["page_count"]=len(doc)
  if item["sha256"] == final_sha:
   result["delivered_page_facts"] = page_facts(data)
 except Exception as error:record["parse_error"]=str(error)[:500]
 result["versions"].append(record)
json.dump(result,sys.stdout,ensure_ascii=False,separators=(",",":"))
