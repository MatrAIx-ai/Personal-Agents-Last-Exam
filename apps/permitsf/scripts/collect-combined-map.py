from pathlib import Path
import json,urllib.request,urllib.parse,hashlib,collections,datetime,concurrent.futures
import argparse
parser=argparse.ArgumentParser(description='Explicit manual DataSF address refresh; not a runtime dependency')
parser.add_argument('--modern-raw',type=Path,required=True);parser.add_argument('--legacy-raw',type=Path,required=True);parser.add_argument('--out',type=Path,required=True);args=parser.parse_args()
out=args.out;out.mkdir(parents=True,exist_ok=True)
def fetch(endpoint,query):
 u='https://data.sf.gov/resource/'+endpoint+'.json?'+urllib.parse.urlencode(query)
 req=urllib.request.Request(u,headers={'User-Agent':'PermitSF PALE reproducibility audit','Accept':'application/json'})
 with urllib.request.urlopen(req,timeout=90) as f:b=f.read()
 return u,b,json.loads(b)
def norm(s):return ' '.join(str(s or '').upper().split())
def key(a,b):return norm(str(a or '')+' '+str(b or ''))
modern=json.loads(args.modern_raw.read_text())
legacy=[json.loads(x) for x in args.legacy_raw.open()]
# Map standard, explicit source suffix variants; ambiguous rare abbreviations
# are kept unchanged, not geocoded via a fuzzy match.
suffix={'ST':'ST','AV':'AVE','BL':'BLVD','DR':'DR','WY':'WAY','CT':'CT','TR':'TER','LN':'LN','PL':'PL','HY':'HWY','CR':'CIR','RD':'RD','PZ':'PLZ','PK':'PARK','AL':'ALY','RW':'ROW','WK':'WALK'}
modkeys={key(r.get('streetno'),r.get('streetname')) for r in modern if r.get('streetno') and r.get('streetname')}
def legkey(r):
 n=norm(r.get('street_number'))+norm(r.get('street_number_suffix'))
 st=norm(r.get('street_name'))
 sx=norm(r.get('street_suffix'));sx=suffix.get(sx,sx)
 return key(n,st+' '+sx)
legkeys={legkey(r) for r in legacy}
requested=modkeys|legkeys
print('requested modern',len(modkeys),'legacy',len(legkeys),'union',len(requested),flush=True)
q={'$select':'address_number,address_number_suffix,street_full_street_name,address,longitude,latitude','$where':'longitude is not null and latitude is not null','$order':'eas_baseid','$limit':50000}
count=int(fetch('3mea-di5p',{'$select':'count(*)','$where':q['$where']})[2][0]['count'])
def collect(off):
 u,b,data=fetch('3mea-di5p',{**q,'$offset':off})
 found=[]
 for v in data:
  k=key(str(v.get('address_number',''))+str(v.get('address_number_suffix','')),v.get('street_full_street_name',''))
  alt=norm(v.get('address',''))
  # Each key itself has to match. All matching exact aliases gathered to find ambiguities.
  for s in set([k,alt])&requested:
   found.append((s,(round(float(v['longitude']),7),round(float(v['latitude']),7))))
 return {'uri':u,'sha256':hashlib.sha256(b).hexdigest(),'rows':len(data)},found
matched=collections.defaultdict(set);shards=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
 for m,found in ex.map(collect,range(0,count,50000)):
  shards.append(m)
  for k,v in found:matched[k].add(v)
assert sum(x['rows'] for x in shards)==count
coords={k:list(next(iter(v))) for k,v in sorted(matched.items()) if len(v)==1}
ambig={k:len(v) for k,v in matched.items() if len(v)>1}
b=(json.dumps(coords,separators=(',',':'))+'\n').encode();(out/'permit-address-coordinates.json').write_bytes(b)
def coverage(keys):return {'requested':len(keys),'unique':sum(k in coords for k in keys),'ambiguous':sum(k in ambig for k in keys),'unmatched':sum(k not in matched for k in keys)}
m={'source':'https://data.sf.gov/d/3mea-di5p','license':'PDDL','collected_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_total_geocoded_points':count,'source_queries':shards,'suffix_aliases':suffix,'normalization':'uppercase/whitespace, concatenate numeric suffix; standardized explicitly listed street suffixes; no fuzzy match; ambiguous or unmatched omitted','modern':coverage(modkeys),'legacy':coverage(legkeys),'combined':coverage(requested),'output_sha256':hashlib.sha256(b).hexdigest(),'legacy_row_unique_coord_count':sum(legkey(r) in coords for r in legacy)}
(out/'combined-map-manifest.json').write_text(json.dumps(m,indent=2,sort_keys=True)+'\n')
print(m['modern'],m['legacy'],m['combined'],'legacy address rows mapped',m['legacy_row_unique_coord_count'],'SHA',m['output_sha256'],flush=True)
