"""Independent historical PDF evidence; never executes project source or shell."""
import base64,hashlib,json,sys
import fitz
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
 except Exception as error:record["parse_error"]=str(error)[:500]
 result["versions"].append(record)
json.dump(result,sys.stdout,ensure_ascii=False,separators=(",",":"))
