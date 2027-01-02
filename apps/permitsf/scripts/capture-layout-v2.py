#!/usr/bin/env python3
"""Measure 35 local reference-matched states using unmodified upstream FACTS v9."""
import argparse, asyncio, datetime as dt, importlib.util, json, os, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright

APP=Path(__file__).resolve().parents[1]
ROOT=APP.parents[1]
OFFICIAL=ROOT/'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'
DEFAULT_REF=APP/'evidence/layout/reference.json'
SETTLE=1200
VIEW={'width':1363,'height':936}
ACCOUNT={
 'account-applications':'Your Applications','account-projects':'Your Projects',
 'account-documents':'Permits & Documents','account-payments':'Payments','account-inspections':'Inspections',
 'account-messages':'Messages','account-dashboard':'Your Dashboard','account-profile':'Your Profile'
}
CATS={'dbi':'1082','electrical':'1087','plumbing':'1088','fire':'1081','events':'1083'}
HEADINGS={
 'home':'Welcome to the PermitSF portal','claim':'Claim your digital record',
 'search-locations-empty':'Search for public records','search-records-empty':'Search for public records','search-records-result':'Search for public records',
 'record-detail':'ELEC-26-2277','record-files':'ELEC-26-2277',
 'location-records':'301 CLAY ST','location-details':'301 CLAY ST',**ACCOUNT
}
for dept in json.loads((APP/'catalog/services.json').read_text()):
 HEADINGS['/categories/'+CATS[dept['id']]]=dept['title']
 for svc in dept['services']:HEADINGS[urlsplit(svc['reference']).path]=svc['title']
ROUTES={'search-records-empty':'/search?mode=records','search-records-result':'/search?mode=records','location-records':'/locations/27710','location-details':'/locations/27710?tab=details','record-files':'/records/27710?tab=files'}
def load_oracle():
 spec=importlib.util.spec_from_file_location('layout_facts',OFFICIAL);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def make_empty_account(state):
 # Only Infra can replace seed; it is a synthetic copy of the fixture, not a real account.
 code="""
 const {Client}=require('./runtime/client.cjs'),plugin=require('./apps/permitsf/plugin.cjs'),path=require('node:path');
 (async()=>{const infra=new Client('permitsf','infra','layout-v2',process.argv[1],'synthetic-layout-seed',{registry:path.resolve('apps/permitsf/registry.json'),initialProfile:'sandbox'});try{
 await infra.initialize();const s=await infra.call('env.snapshot'),data=structuredClone(s.snapshot.data),bundle=structuredClone(s.snapshot.resources.bundle);
 for(const k of ['applications','payments','messages','inspections','inspection_slots'])data[k]=[];
 data.signed_in=false;
 bundle.dataset.expected_counts.records=plugin.records(data).length;
 const r=await infra.call('env.load_seed',{expected_version:s.version,request_id:'empty-layout-fixture',data,binding:s.snapshot.binding,policies:s.snapshot.policies,bundle});
 if(r.status!=='ready')throw Error(JSON.stringify(r));
 console.log('Empty fictional account obtained');
 }finally{await infra.close()}})().catch(e=>{console.error(e.message);process.exitCode=1})
 """
 subprocess.run(['node','-e',code,state],cwd=ROOT,check=True)
async def capture(a,access,ref):
 oracle=load_oracle();parts=urlsplit(access);assert parts.hostname=='127.0.0.1'
 origin=parts.scheme+'://'+parts.netloc
 shots=a.out/'candidate-shots';shots.mkdir(exist_ok=True,parents=True)
 result=json.loads((a.out/'candidate.json').read_text()) if a.resume and (a.out/'candidate.json').exists() else {};route_log={}
 async with async_playwright() as p:
  launch={'headless':True,'args':['--no-sandbox']}
  if a.chrome:launch['executable_path']=str(a.chrome)
  browser=await p.chromium.launch(**launch)
  context=await browser.new_context(viewport=VIEW,timezone_id='America/Los_Angeles')
  page=await context.new_page()
  async def isolate(route):
   u=urlsplit(route.request.url)
   if u.scheme+'://'+u.netloc!=origin:await route.abort()
   else:await route.continue_()
  await page.route('**/*',isolate)
  await page.goto(access)
  await page.get_by_role('heading',name=HEADINGS['home'],exact=True).wait_for(timeout=20000)
  await page.goto(origin+'/login')
  await page.get_by_role('heading',name='Sign in to your account').wait_for(timeout=15000)
  await page.locator('input[name=email]').fill('jordan.taylor@example.test')
  await page.locator('input[name=password]').fill('PermitSF-Jordan-2026!')
  await page.get_by_role('button',name='Log In',exact=True).click()
  await page.get_by_role('heading',name='Your Dashboard',exact=True).wait_for(timeout=15000)
  for key,rf in ref.items():
   path=urlsplit(rf['url']).path or '/'
   route=ROUTES.get(key,path)
   title=HEADINGS.get(key,HEADINGS.get(path))
   fact={'facts_version':9,'url':route}
   route_log[key]=route
   if key in result and not result[key].get('measurement_error'):continue
   try:
    if not title:raise ValueError('No matched expected heading')
    await page.goto(origin+route,wait_until='domcontentloaded')
    await page.get_by_role('heading',name=title,level=1,exact=True).wait_for(timeout=15000)
    if key=='search-records-result':
     await page.get_by_label('Search for a record').fill('ELEC-26-2277')
     await page.get_by_role('list',name='Search suggestions').get_by_role('link',name='ELEC-26-2277 · Electrical permit (standard)',exact=True).wait_for(timeout=15000)
    if key.startswith('location-') or key.startswith('record-'):
     await page.get_by_role('img',name='Map centered at 301 CLAY ST').wait_for(timeout=12000)
    await page.wait_for_timeout(SETTLE)
    fact.update(await page.evaluate(oracle.FACTS))
    filename=oracle.shot_name(key)
    await oracle.shoot(page,str(shots/filename),fact)
    fact['shot']='candidate-shots/'+filename
   except Exception as e:
    fact['measurement_error']=str(e).replace(origin,'[local]')[:450]
   result[key]=fact
   (a.out/'candidate.json').write_text(json.dumps(result,indent=2)+'\n')
   print(key,'ok' if not fact.get('measurement_error') else fact['measurement_error'],flush=True)
  metadata={'viewport':[1363,936],'settle_ms':SETTLE,'chromium_version':browser.version,'run':'layout-v2','captured_utc':dt.datetime.now(dt.timezone.utc).isoformat(),'reference_scope':'35 supplied actual matched states. No original login source measure. Signed-in fictional empty account for candidate; no external requests permitted.','local_routes':route_log,'resumed_failed_states':a.resume,'retry_note':'Browser renderer crashed on the initial run after measuring 32 states; three failed states remeasured in a new browser with identical source fixture and viewport.' if a.resume else None}
  (a.out/'capture-info.json').write_text(json.dumps(metadata,indent=2)+'\n')
  await browser.close()
 print('Candidate pages measured:',sum('measurement_error' not in f for f in result.values()),'/',len(result),flush=True)
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--out',type=Path,required=True);ap.add_argument('--reference',type=Path,default=DEFAULT_REF);ap.add_argument('--chrome',type=Path,default=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'));ap.add_argument('--resume',action='store_true',help='Resume a failed sweep, retaining successful exact-state facts');a=ap.parse_args()
 a.out.mkdir(parents=True,exist_ok=True)
 ref=json.loads(a.reference.read_text());assert len(ref)==35
 with tempfile.TemporaryDirectory(prefix='permit-layout-v2-') as state:
  make_empty_account(state)
  cmd=['node',str(ROOT/'runtime/web/server.cjs'),'--app','permitsf','--registry',str(APP/'registry.json'),'--run','layout-v2','--state-dir',state,'--profile','sandbox']
  server=subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
  try:
   line=server.stdout.readline().strip()
   if not line.startswith('Open '):raise RuntimeError('Local PALE startup did not report access: '+server.stderr.read(500))
   asyncio.run(capture(a,line[5:],ref))
  finally:
   server.terminate();server.wait(timeout=15)
if __name__=='__main__':main()
