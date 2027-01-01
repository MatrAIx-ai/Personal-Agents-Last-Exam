#!/usr/bin/env python3
"""Build and publish one city's provisional simulation endpoints and local OSRM routes."""
import argparse,importlib.util,json,os,subprocess,time,urllib.request,urllib.error,hashlib,xml.etree.ElementTree as ET
from pathlib import Path
from types import SimpleNamespace
APP=Path(__file__).resolve().parents[1];REPO=APP.parents[1]
spec=importlib.util.spec_from_file_location('routing',APP/'scripts/chicago-routing.py');routing=importlib.util.module_from_spec(spec);spec.loader.exec_module(routing)
class CityRouter(routing.Router):
 def get(self,service,coords,**options):
  try:return super().get(service,coords,**options)
  except urllib.error.HTTPError as error:
   result=json.loads(error.read())
   if result.get('code') in {'NoRoute','NoSegment'}:return result
   raise ValueError(f'OSRM {service} {coords}: {result}') from error
p=argparse.ArgumentParser(description=__doc__);p.add_argument('city',choices=[c['id'] for c in json.loads((APP/'data/cities/registry.json').read_text())['cities'] if c['id'] != 'chicago']);p.add_argument('--reuse-graph',action='store_true');a=p.parse_args()
DATA=APP/'data/cities'/a.city;RAW=REPO/'.artifacts/uber/cities'/a.city;area=json.loads((DATA/'area.json').read_text());routing.DATA=DATA
if not (RAW/'network.osm').exists():raise ValueError('Collect city sources first')
image=routing.IMAGE;container='pale-uber-build-'+a.city+'-'+str(os.getpid())
def write(path,data):path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def docker(*args,log=None):
 with (RAW/(log+'.log')).open('w') if log else open(os.devnull,'w') as out:
  subprocess.run(['docker',*args],check=True,stdout=out if log else None,stderr=subprocess.STDOUT if log else None)
if not a.reuse_graph:
 for command,extra in [('osrm-extract',['-p','/opt/car.lua']),('osrm-partition',[]),('osrm-customize',[])]:
  print('BUILD '+a.city+' '+command,flush=True)
  docker('run','--rm','--user',f'{os.getuid()}:{os.getgid()}','--network','none','--mount',f'type=bind,source={RAW},target=/data',image,command,'-t','4',*extra,'/data/network.'+('osm' if command=='osrm-extract' else 'osrm'),log=command)
try:
 docker('run','--rm','-d','--name',container,'--user',f'{os.getuid()}:{os.getgid()}','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--publish','127.0.0.1::5000','--mount',f'type=bind,source={RAW},target=/data,readonly',image,'osrm-routed','--algorithm','mld','-t','4','/data/network.osrm')
 port=subprocess.check_output(['docker','port',container,'5000/tcp'],text=True).strip().rsplit(':',1)[1];router=CityRouter('http://127.0.0.1:'+port)
 for i in range(60):
  try:router.get('nearest',[[(area['selection_bbox']['east']+area['selection_bbox']['west'])/2,(area['selection_bbox']['north']+area['selection_bbox']['south'])/2]],number=1);break
  except Exception:
   if i==59:raise
   time.sleep(.5)
 args=SimpleNamespace(raw=RAW)
 routing.review(args,router)
 access=json.loads((DATA/'locations.access.json').read_text());access['osm_endpoint']=json.loads((DATA/'collection.json').read_text())['endpoint'];access['city_id']=a.city
 kept=[];excluded=[]
 for place in access['locations']:
  place['curb_legality_status']='unverified';place['entrance_coordinate_verified']=False
  reason='no_eligible_road_endpoint' if not place['road_point'] else None
  if not reason and any(routing.distance(place['road_point']['location'],x['road_point']['location'])<5 for x in kept):reason='shared_endpoint_within_5m'
  if reason:excluded.append({**place,'exclusion_reason':reason})
  else:kept.append(place)
 write(DATA/'locations.excluded.json',{'city_id':a.city,'locations':excluded})
 access['locations']=kept;write(DATA/'locations.access.json',access)
 if len(kept)<2:raise ValueError('Not enough distinct usable simulation endpoints')
 routing.routes(args,router)
 initial=[json.loads(line) for line in (DATA/'routes.provisional.jsonl').read_text().splitlines()]
 failures=[r for r in initial if r['status']!='routed']
 if failures:
  write(DATA/'connectivity-exclusions.json',{'city_id':a.city,'failed_pairs':failures,'policy':'Remove the endpoint involved in most failed directed pairs until remaining pairs are all routable; ties use stable IDs.'})
  active={x['id'] for x in kept}
  while failures:
   counts={id:sum(id in (r['origin_id'],r['destination_id']) for r in failures) for id in active}
   removed=sorted(active,key=lambda id:(-counts[id],id))[0];active.remove(removed)
   excluded.append({**next(x for x in kept if x['id']==removed),'exclusion_reason':'disconnected_route_endpoint','failed_directed_pairs':counts[removed]})
   failures=[r for r in failures if r['origin_id'] in active and r['destination_id'] in active]
  kept=[x for x in kept if x['id'] in active];access['locations']=kept
  write(DATA/'locations.access.json',access);write(DATA/'locations.excluded.json',{'city_id':a.city,'locations':excluded})
  routing.routes(args,router)
finally:
 subprocess.run(['docker','stop',container],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
manifest=json.loads((DATA/'routes.manifest.json').read_text());manifest.update(city_id=a.city,builder_sha256=routing.digest(Path(__file__)),network_bbox=area['network_bbox'])
write(DATA/'routes.manifest.json',manifest)
subprocess.run(['python3',str(APP/'scripts/validate-city-routes.py'),'--city',a.city],check=True)
routes=[json.loads(line) for line in (DATA/'routes.provisional.jsonl').read_text().splitlines()]
if any(r['status']!='routed' for r in routes):raise ValueError('Unroutable pairs prevent publication')
seed=json.loads((APP/'fixtures/minimal.json').read_text());seed['quotes']=[];seed['trips']=[];seed['receipts']=[]
seed['city_id']=a.city
seed['locations']=[{'id':x['id'],'name':x['name'],'longitude':x['road_point']['location'][0],'latitude':x['road_point']['location'][1],'source_url':x['source_url'],'source_bookable':False,'simulation_enabled':True,'endpoint_status':'provisional'} for x in kept]
seed['routes']=[{'id':'route-'+r['origin_id']+'-'+r['destination_id'],'origin_id':r['origin_id'],'destination_id':r['destination_id'],'distance_m':r['distance_m'],'baseline_duration_s':r['baseline_duration_s'],'endpoint_status':'provisional'} for r in routes]
write(DATA/'seed.json',seed)
maps=APP/'gui/maps'/a.city;maps.mkdir(parents=True,exist_ok=True)
for origin in kept:
 (maps/(origin['id']+'.json')).write_text(json.dumps({r['destination_id']:r['geometry']['value'] for r in routes if r['origin_id']==origin['id']},separators=(',',':'))+'\n')
nodes={};roads=[];allowed={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street'};b=area['network_bbox']
for _,element in ET.iterparse(RAW/'network.osm',events=('end',)):
 if element.tag=='node':
  lon,lat=float(element.attrib['lon']),float(element.attrib['lat']);nodes[element.attrib['id']]=[round(lon,6),round(lat,6)];element.clear()
 elif element.tag=='way':
  tags={t.attrib['k']:t.attrib['v'] for t in element.findall('tag')}
  if tags.get('highway') in allowed:
   coords=[nodes[n.attrib['ref']] for n in element.findall('nd') if n.attrib['ref'] in nodes]
   if len(coords)>1:roads.append([tags['highway'],coords])
  element.clear()
 elif element.tag=='relation':element.clear()
(maps/'roads.json').write_text(json.dumps({'attribution':'© OpenStreetMap contributors','license':'ODbL-1.0','snapshot':access['requested_osm_snapshot'],'roads':roads},separators=(',',':'))+'\n')
write(maps/'provenance.json',{'city_id':a.city,'snapshot':access['requested_osm_snapshot'],'simulation_only':True,'route_count':len(routes),'locations':len(kept),'road_segments':len(roads),'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors','source_hashes':{x.name:routing.digest(x) for x in [RAW/'network.osm',DATA/'locations.access.json',DATA/'routes.provisional.jsonl']}})
registry=json.loads((APP/'data/cities/registry.json').read_text());city=next(x for x in registry['cities'] if x['id']==a.city);city.update(status='ready',locations=len(kept),routes=len(routes),excluded=len(excluded),snapshot=access['requested_osm_snapshot']);write(APP/'data/cities/registry.json',registry)
write(DATA/'build-report.json',{'city_id':a.city,'status':'passed','locations':len(kept),'routes':len(routes),'excluded':len(excluded),'mapped_entrances':sum(x['entrance'] is not None for x in kept),'legal_stopping_points_verified':0,'venue_identity_review':'pending','seed_sha256':routing.digest(DATA/'seed.json'),'script_sha256':routing.digest(Path(__file__))})
print('PUBLISHED '+json.dumps(city),flush=True)
