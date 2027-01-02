#!/usr/bin/env python3
"""Capture the actual PermitSF candidate in an isolated local run; build a human review packet.

Local-only synthetic fixture actions. No real portal is contacted by this script.
Use --out to avoid replacing evidence before the revised candidate is ready.
"""
import argparse, asyncio, hashlib, html, json, os, re, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright

APP=Path(__file__).resolve().parents[1]
ROOT=APP.parents[1]
DATA=APP/'evidence/round-jan2/state-evidence.json'
VIEW={'width':1363,'height':936}
M={
 'account-applications':'Your Applications','account-projects':'Your Projects',
 'account-documents':'Permits & Documents','account-payments':'Payments',
 'account-inspections':'Inspections','account-messages':'Messages',
 'account-dashboard':'Your Dashboard','account-profile':'Your Profile',
 'home':'Welcome to the PermitSF portal',
 'claim':'Claim your digital record',
 'search-locations-empty':'Search for public records','search-records-empty':'Search for public records',
 'search-records-result':'Search for public records','record-detail':'ELEC-26-2277',
 'record-files':'ELEC-26-2277','location-records':'301 CLAY ST','location-details':'301 CLAY ST'
}
for dept in json.loads((APP/'catalog/services.json').read_text()):
 M['/categories/'+{'dbi':'1082','electrical':'1087','plumbing':'1088','fire':'1081','events':'1083'}[dept['id']]]=dept['title']
 for svc in dept['services']:M[urlsplit(svc['reference']).path]=svc['title']

# Collect actual DOM geometry at the same width as the existing direct source pairs.
# Do not record any input contents or authentication token.
FACTS="""() => [...document.querySelectorAll('header, nav, aside, h1, h2, h3, button, a, label, input, select, textarea, table, article, .department-card, .notice, .metric, .panel')].filter(e=>{let r=e.getBoundingClientRect();return r.width>0&&r.height>0}).slice(0,220).map(e=>{let r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,text:(['INPUT','SELECT','TEXTAREA'].includes(e.tagName)?(e.getAttribute('placeholder')||e.getAttribute('aria-label')||e.getAttribute('name')||''):(e.innerText||'').trim()).slice(0,180),bounds:[r.x,r.y,r.width,r.height].map(Math.round),font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,color:s.color}})"""

def seed(state,run,account):
 if account=='empty':
  code="""
 const {Client}=require('./runtime/client.cjs'),plugin=require('./apps/permitsf/plugin.cjs'),path=require('node:path');
 (async()=>{const infra=new Client('permitsf','infra',process.argv[2],process.argv[1],'empty-review-state',{registry:path.resolve('apps/permitsf/registry.json'),initialProfile:'sandbox'});try{
 await infra.initialize();const {snapshot,version}=await infra.call('env.snapshot'),data=structuredClone(snapshot.data),bundle=structuredClone(snapshot.resources.bundle);
 for(const k of ['applications','payments','messages','inspections','inspection_slots'])data[k]=[];
 data.signed_in=false;bundle.dataset.expected_counts.records=plugin.records(data).length;
 const r=await infra.call('env.load_seed',{expected_version:version,request_id:'empty-review-state',data,binding:snapshot.binding,policies:snapshot.policies,bundle});
 if(r.status!=='ready')throw Error(r.status);
 }finally{await infra.close()}})().catch(e=>{console.error(e.message);process.exitCode=1})
 """
  subprocess.run(['node','-e',code,state,run],cwd=ROOT,check=True,capture_output=True)
 elif account!='default':
  subprocess.run(['node',str(APP/'scripts/seed-user.cjs'),account,run,state],cwd=ROOT,check=True,capture_output=True)
def choose_plan(rows):
 bank=json.loads((APP/'fixtures/users.json').read_text())
 bank=[b for b in bank if b['data'].get('auth',{}).get('registered',True) and b['data'].get('auth',{}).get('verified',True)]
 ins_services={s['id'] for d in json.loads((APP/'catalog/services.json').read_text()) for s in d['services'] if s.get('inspection')}
 cases={}
 # Prefer a small set of existing account fixtures covering service-specific drafts,
 # without synthesizing statuses just to reduce browser starts.
 wanted={r['case'].split(':',1)[1] for r in rows if r['case'].startswith('draft-for:')}
 draft_preferred=[]
 while wanted:
  b=max(bank,key=lambda b:len(wanted&{a['service_id'] for a in b['data']['applications'] if a['status']=='draft' and a.get('details')}))
  covered=wanted&{a['service_id'] for a in b['data']['applications'] if a['status']=='draft' and a.get('details')}
  if not covered:break
  draft_preferred.append(b['account_id']);wanted-=covered
 def pick(case):
  # actual existing fixture and actual route; no status invented for the screenshot.
  ordered=sorted(bank,key=lambda z:(draft_preferred.index(z['account_id']) if z['account_id'] in draft_preferred else len(draft_preferred),-len(z['data']['applications']))) if case.startswith('draft-for:') else sorted(bank,key=lambda z:-len(z['data']['applications']))
  for b in ordered:
   d=b['data']; aps=d.get('applications',[]); a=None;route=None
   if case.startswith('status:'):
    target=case.split(':',1)[1];a=next((a for a in aps if a['status']==target),None)
    if a:route='/dashboard/records/'+a['id']
   elif case.startswith('draft-for:'):
    sid=case.split(':',1)[1]
    a=next((a for a in aps if a['status']=='draft' and a.get('details') and a['service_id']==sid),None)
    if a:route='/dashboard/records/'+a['id']+'/edit'
   elif case.startswith('draft-'):
    a=next((a for a in aps if a['status']=='draft' and a.get('details') and a['service_id']=='sign-awning'),None)
    if a:route='/dashboard/records/'+a['id']+'/'+{'draft-edit':'edit','draft-documents':'documents','draft-review':'review'}[case]
   elif case=='fee-confirm':
    a=next((a for a in aps if a['status']=='fee_due'),None)
    if a:route='/dashboard/payments'
   elif case=='receipt':
    if d.get('payments'):route='/dashboard/payments'
   elif case=='message':
    # Select a real existing thread from a nonterminal application when available.
    eligible=[a for a in aps if a['status'] in ['submitted','under_review','changes_requested','fee_due','issued'] and any(m.get('application_id')==a['id'] for m in d.get('messages',[]))]
    if eligible:a=eligible[0];route='/dashboard/messages?record='+a['id']
   elif case=='inspection-request':
    a=next((a for a in aps if a['status']=='issued' and a['service_id'] in ins_services and not any(i['application_id']==a['id'] and i['status']=='scheduled' for i in d.get('inspections',[]))),None)
    if a:route='/dashboard/inspections/'+a['id']
   elif case=='inspection-manage':
    i=next((i for i in d.get('inspections',[]) if i['status']=='scheduled'),None)
    if i:a=next((a for a in aps if a['id']==i['application_id']),None);route='/dashboard/inspections/'+i['application_id']+'?inspection='+i['id']
   elif case=='issued-document':
    a=next((a for a in aps if a['status']=='issued'),None)
    if a:route='/dashboard/docs/'+a['id']
   if route:return b,route,a
  if case.startswith('draft-for:'):
   # A service may have no seeded DRAFT (e.g. water flow). Use real existing
   # fictional record details to populate a fresh draft through local UI only.
   sid=case.split(':',1)[1]
   svc=next((s for d in json.loads((APP/'catalog/services.json').read_text()) for s in d['services'] if s['id']==sid),None)
   if svc:
    for b in bank:
     a=next((a for a in b['data']['applications'] if a['service_id']==sid and a.get('details')),None)
     if a:
      return b,urlsplit(svc['reference']).path,dict(a,audit_new_draft=True)
  return None,None,None
 main=max(bank,key=lambda b:len(b['data']['applications'])+10*len(set(a['status'] for a in b['data']['applications']))+bool(b['data'].get('payments'))*10+bool(b['data'].get('inspections'))*10+bool(b['data'].get('messages'))*10)
 for row in rows:
  case=row['case']; route=row['route']; aid=None; meta={}
  if case in ('direct','empty','signedout'):
   key='empty'
  elif case=='populated':
   key=main['account_id'];meta={'fixture':key}
  else:
   b,route,a=pick(case)
   if not route:continue
   key=b['account_id'];meta={'fixture':key}
   if a:
    meta.update({'application_id':a['id'],'status':a['status'],'number':a['number'],'service_id':a['service_id']})
    if a.get('audit_new_draft'):
     meta={'fixture':key,'service_id':a['service_id'],'audit_new_draft':True,'fixture_template_id':a['id'],'template_details':a['details']}
  cases.setdefault(key,[]).append((row,route,meta))
 return cases,bank
def password(account):return 'PermitSF-Jordan-2026!' if account=='local-jordan' else 'PermitSF-'+account+'-2026!'
async def login(page,origin,email,account):
 await page.goto(origin+'/login',wait_until='domcontentloaded')
 await page.locator('input[name=email]').fill(email,timeout=15000)
 await page.locator('input[name=password]').fill(password(account))
 # UI copy may have corrected capitalization; use the visible submit button.
 await page.locator('form').filter(has=page.locator('input[name=password]')).locator('button[type=submit]').first.click()
 await page.get_by_role('heading',name=re.compile('Your Dashboard|Dashboard',re.I),level=1).first.wait_for(timeout=20000)
async def capture_group(browser,key,items,bank,out,result):
 b=next((x for x in bank if x['account_id']==key),None)
 email=b['data']['profile']['email'] if b else 'jordan.taylor@example.test'
 account=key if b else 'local-jordan'
 with tempfile.TemporaryDirectory(prefix='permit-review-jan2-') as state:
  run='review-evidence-jan2'
  seed(state,run,key)
  cmd=['node',str(ROOT/'runtime/web/server.cjs'),'--app','permitsf','--registry',str(APP/'registry.json'),'--run',run,'--state-dir',state,'--profile','sandbox']
  server=subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,cwd=ROOT)
  ctx=None
  try:
   line=server.stdout.readline().strip()
   if not line.startswith('Open '):raise RuntimeError('Local PALE did not startup')
   access=line[5:];p=urlsplit(access);assert p.hostname=='127.0.0.1'; origin=p.scheme+'://'+p.netloc
   ctx=await browser.new_context(viewport=VIEW,timezone_id='America/Los_Angeles',accept_downloads=True)
   page=await ctx.new_page();page.set_default_timeout(15000)
   ext=[];err=[]
   page.on('pageerror',lambda e:err.append(str(e)[:200]))
   async def isolate(route):
    u=urlsplit(route.request.url)
    if u.scheme+'://'+u.netloc==origin:await route.continue_()
    else:ext.append(u.netloc);await route.abort()
   await page.route('**/*',isolate)
   await page.goto(access,wait_until='domcontentloaded')
   await page.get_by_role('heading',name=re.compile('Welcome to the PermitSF portal',re.I),level=1).wait_for(timeout=20000)
   ordered=sorted(items,key=lambda i:i[0]['case']!='signedout')
   signed=False
   for row,route,meta in ordered:
    k=row['id']; case=row['case'];errors_at=len(err);ext_at=len(ext)
    try:
     if k in result and not result[k].get('error'):continue
     if not signed and case!='signedout':
      await login(page,origin,email,account)
      signed=True
     await page.goto(origin+route,wait_until='domcontentloaded')
     title=M.get(k,M.get(route))
     if title:
      await page.get_by_role('heading',name=title,exact=True,level=1).wait_for(timeout=20000)
     else:
      await page.get_by_role('heading',level=1).first.wait_for(timeout=20000)
     if k=='search-records-result':
      await page.get_by_role('searchbox',name='Search for a record').fill('ELEC-26-2277')
      await page.get_by_role('list',name='Search suggestions').get_by_role('link',name=re.compile('ELEC-26-2277')).first.wait_for()
     if k=='header-menu':
      choice=page.locator('.profile-menu summary')
      if await choice.count():await choice.click()
      else:await page.get_by_role('button',name=re.compile('You|Account')).first.click()
     if case.startswith('draft-for:') and meta.get('audit_new_draft'):
      # Existing fixture values are entered through the real local candidate UI,
      # creating only a temporary sandbox draft; the source SF portal is never loaded.
      await page.get_by_role('button',name='Apply Online',exact=True).click()
      await page.locator('input[name=summary]').wait_for()
      details=meta.pop('template_details')
      vals={'summary':details['summary'],'address':details['address'],'scope':details['scope'],'valuation':str(details['valuation_cents']/100)}
      vals.update({'extra_'+k:v for k,v in details.get('extra',{}).items()})
      for n,v in vals.items():
       field=page.locator('[name="'+n+'"]')
       if not await field.count():continue
       if (await field.evaluate('(el)=>el.tagName'))=='SELECT':
        await field.select_option(str(v))
       else:await field.fill(str(v))
      await page.get_by_role('button',name='Save draft',exact=True).click()
      await page.wait_for_url(re.compile(r'/dashboard/records/[^/]+$'))
      draft_path=urlsplit(page.url).path
      meta['application_id']=draft_path.split('/')[-1];meta['status']='draft'
      await page.goto(origin+draft_path+'/edit',wait_until='domcontentloaded')
      await page.locator('input[name=summary]').wait_for()
      route=draft_path+'/edit'
     if case=='draft-edit' or case.startswith('draft-for:'):
      field=page.locator('input[name=summary]')
      if not await field.count() or not (await field.input_value()).strip():
       raise RuntimeError('Filled draft fields absent')
     if case=='draft-documents':
      # Upload a small bundled fictional fixture to this isolated local draft only.
      upload=page.locator('input[type=file][name=document]')
      if await upload.count():
       await upload.set_input_files(str(APP/'tests/fixture-docs/example-plan.pdf'))
       await page.get_by_role('button',name=re.compile('Upload document|Add attachment',re.I)).first.click()
       await page.get_by_text('example-plan.pdf',exact=True).first.wait_for()
      elif not await page.get_by_text('example-plan.pdf',exact=True).count():
       raise RuntimeError('Local document upload/attachment record unavailable')
     if case=='inspection-request':
      picker=page.locator('select[name=slot]')
      if await picker.count() and await picker.locator('option').count()>1:
       await picker.select_option(index=1)
     if case=='message':
      # Sample unsent reply is local-only; existing fictional message thread remains visible.
      subj=page.locator('input[name=subject]'); body=page.locator('textarea[name=body]')
      if await subj.count():await subj.fill('Question about the next review step')
      if await body.count():await body.fill('Please let me know if further information is required for this application.')
     if case=='fee-confirm':
      # Open the invoice detail/confirmation only. Never send final payment from this audit script.
      row_l=page.get_by_role('row').filter(has_text=meta.get('number','__no_number__')).first
      if not await row_l.count():row_l=page.get_by_role('row').filter(has=page.get_by_role('button',name=re.compile('Review payment|Pay',re.I))).first
      btn=row_l.get_by_role('button',name=re.compile('Review payment|Pay',re.I)).first
      if not await btn.count():btn=page.get_by_role('button',name=re.compile('Review payment|Pay',re.I)).first
      await btn.click();await page.wait_for_timeout(450)
      if not await page.get_by_role('dialog').count() and not re.search('Confirm|Payment method|Payment details',(await page.locator('body').inner_text()),re.I):
       raise RuntimeError('Invoice review/confirmation state not found')
     await page.evaluate('document.fonts.ready')
     await page.wait_for_timeout(350)
     heading=await page.get_by_role('heading',level=1).first.inner_text()
     if re.search('Page not found|Not available|No eligible permit|My Account$',heading,re.I):raise RuntimeError('Unexpected heading: '+heading)
     if case.startswith('status:'):
      if meta.get('number') and meta['number'] not in (await page.locator('body').inner_text()):raise RuntimeError('Record number absent')
     if len(err)>errors_at or len(ext)>ext_at:raise RuntimeError('Browser errors or external request in state')
     fn=out/row['candidate_capture'];fn.parent.mkdir(exist_ok=True)
     height=await page.evaluate('document.documentElement.scrollHeight')
     full=height<=9000
     await page.screenshot(path=str(fn),full_page=full,animations='disabled')
     download_info=None
     if case in ('receipt','issued-document'):
      button=page.get_by_role('button',name=re.compile('Download receipt' if case=='receipt' else 'Download document|Print Document',re.I)).first
      if await button.count():
       async with page.expect_download() as ev:await button.click()
       download=await ev.value
       payload=Path(await download.path()).read_bytes()
       rel='candidate-shots/'+k+'-download.txt';(out/rel).write_bytes(payload)
       download_info={'path':rel,'sha256':hashlib.sha256(payload).hexdigest(),'bytes':len(payload),'kind':'Actual locally downloaded document; browser screenshot is the portal listing/preview, not a rendered original-site receipt.'}
     result[k]={'route':route,'heading':heading,'case':case,'fixture':meta.get('fixture'),'record':{i:v for i,v in meta.items() if i!='fixture'},'sha256':hashlib.sha256(fn.read_bytes()).hexdigest(),'capture':row['candidate_capture'],'viewport':VIEW,'full_page':full,'scroll_height':height,'download':download_info,'geometry':await page.evaluate(FACTS)}
     print(k,'captured',flush=True)
    except Exception as e:
     result[k]={'route':route,'case':case,'error':str(e).splitlines()[0][:300]}
     print(k,'ERROR',str(e).splitlines()[0][:300],flush=True)
    (out/'candidate-state-captures.json').write_text(json.dumps(result,indent=2)+'\n')
  finally:
   if ctx:await ctx.close()
   server.terminate();server.wait(timeout=20)
def render(out,rows,result):
 esc=html.escape
 def sources(row):
  bits=[]
  for s in row['sources']:
   u=s['url']; loc=s['locator']; a='<a href="'+esc(u,quote=True)+'" target="_blank" rel="noopener noreferrer">'+esc(loc)+'</a>'
   if s.get('existing_capture'):
    a+=' · <a href="'+esc(s['existing_capture'],quote=True)+'" target="_blank">Existing reference image</a>'
   bits.append('<li>'+a+'</li>')
  return '<ul>'+''.join(bits)+'</ul>'
 cards=[]
 for r in rows:
  k=r['id'];c=result.get(k,{})
  source_img=next((s.get('existing_capture') for s in r['sources'] if s.get('existing_capture')),None)
  # In supplemental cases a related direct image is not an exact same-state comparison.
  left=('<div class="image"><a href="'+esc(source_img,quote=True)+'"><img loading="lazy" src="'+esc(source_img,quote=True)+'"></a><p>Previously captured SF '+('same-state reference' if r['case'] in ['direct','empty'] and k not in ['record-detail','record-files'] else 'related or incomplete reference')+'</p></div>') if source_img else '<div class="image"><p>No direct SF screenshot for this exact state. Open linked official source visual(s) instead.</p></div>'
  if c.get('capture'):
   cap=c['capture']; download=c.get('download'); details=(' · <a href="'+esc(download['path'],quote=True)+'" target="_blank">Local downloaded bytes</a>') if download else ''
   right='<div class="image"><a href="'+esc(cap,quote=True)+'"><img loading="lazy" src="'+esc(cap,quote=True)+'"></a><p>Actual candidate · '+esc(c.get('heading',''))+(' (viewport; scroll height '+str(c.get('scroll_height'))+' px)' if c.get('full_page') is False else '')+details+'</p></div>'
  else:right='<div class="image"><p>Not captured: '+esc(c.get('error','awaiting candidate run'))+'</p></div>'
  cards.append('<article id="'+esc(k)+'"><h2>'+esc(r['title'])+' <small>'+esc(r['category'])+'</small></h2><div class="pair">'+left+right+'</div>'+sources(r)+'<p><b>Source proves:</b> '+esc(r['proven'])+'</p><p><b>Remaining evidence limitations:</b> '+esc(r['uncertainty'])+'</p><label><input type="checkbox" data-id="'+esc(k)+'"> I personally examined this state</label><p><label>Observed differences for reviewer: <textarea data-notes="'+esc(k)+'" placeholder="Write the differences you saw; do not assume completeness."></textarea></label></p></article>')
 header="""<!doctype html><html lang="en"><meta charset="utf-8"><title>PermitSF human source comparison</title><style>body{font:16px system-ui;background:#f5f6f8;color:#20252b;margin:0}main{max-width:1500px;padding:30px;margin:auto}header{margin-bottom:20px}article{background:#fff;padding:18px 22px;margin:18px 0;border:1px solid #d6dae0;border-radius:8px}h2{margin:0 0 12px}h2 small{font:13px system-ui;color:#5b6470}a{color:#185abc}p,li{line-height:1.5}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.image{background:#f1f3f5;min-height:120px;overflow:auto;max-height:620px;padding:8px}.image img{width:100%;height:auto;display:block}textarea{display:block;width:98%;min-height:55px;margin-top:7px}button{padding:9px 12px;font:inherit}nav{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px}code{background:#eee}</style><main><header><h1>PermitSF: source-backed review</h1><p>Review at 1363×936. Open the real source and candidate at the same window width, inspect and click controls, and exercise each local flow. Never submit a real government application, pay a real fee, message staff, or book an actual inspection solely for benchmark evidence. Previously captured SF screenshots are references, not runtime assets. Other municipalities' OpenGov guides and vendor material only establish platform components; their URLs are linked, not reproduced. This is not official acceptance or a human sign-off.</p><p>Tick only after personally inspecting a row; open images at full size via links. Export observations below.</p><button id="export">Export my review notes (JSON)</button><nav>"""
 nav=''.join('<a href="#'+esc(r['id'])+'">'+esc(r['id'])+'</a>' for r in rows)
 js="""</main><script>document.getElementById('export').onclick=()=>{let rows=[...document.querySelectorAll('[data-id]')].map(x=>({state:x.dataset.id,personally_inspected:x.checked,observed_differences:document.querySelector('[data-notes="'+x.dataset.id+'"]').value}));let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({notes:rows},null,2)],{type:'application/json'}));a.download='permit-personal-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}</script></html>"""
 (out/'review.html').write_text(header+nav+'</nav></header>'+''.join(cards)+js)
 md=['# Source-backed page and state review, January 2','', 'This matrix maps actual previously captured SF pages and official visual guides to the local candidate. It does not establish a fresh human review, direct exact SF screenshots for private states, or a benchmark score. Direct references are existing redacted screenshots; supplementary material is linked without copying vendor/municipal copyrighted images.','', '| Screen or state | Source image / official page | Actual candidate | What is supported by source | Remaining evidence gap |','|---|---|---|---|---|']
 for r in rows:
  refs=[]
  for s in r['sources']:
   t='['+s['locator'].replace('|','/')+']('+s['url']+')'
   if s.get('existing_capture'):t+=' ([existing reference picture]('+s['existing_capture']+'))'
   refs.append(t)
  c=result.get(r['id'],{}); cap='[candidate screenshot]('+c['capture']+')' if c.get('capture') else 'Not captured: '+c.get('error','awaiting candidate run')
  if c.get('download'):cap+='; [actual local download]('+c['download']['path']+')'
  vals=[r['title'], '; '.join(refs),cap,r['proven'],r['uncertainty']]
  md.append('| '+' | '.join(str(v).replace('|','\\|').replace('\n',' ') for v in vals)+' |')
 md+=['', 'Human reviewer: use [review.html](review.html) locally to compare image panels and save your own page-by-page observations; then make an independent judgement. No boxes are pre-filled.']
 (out/'STATE_MATRIX.md').write_text('\n'.join(md)+'\n')
async def main(args):
 rows=json.loads(DATA.read_text())['rows']
 if args.only:rows_run=[r for r in rows if re.search(args.only,r['id'])]
 else:rows_run=rows
 out=args.out;out.mkdir(exist_ok=True,parents=True)
 result=json.loads((out/'candidate-state-captures.json').read_text()) if args.resume and (out/'candidate-state-captures.json').exists() else {}
 if args.render_only:
  render(out,rows,result);return
 groups,bank=choose_plan(rows_run)
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for k,g in groups.items():
   try:await capture_group(browser,k,g,bank,out,result)
   except Exception as e:
    for row,route,meta in g:
     if row['id'] not in result:result[row['id']]={'error':'fixture/browser group failed: '+str(e).splitlines()[0][:180]}
    (out/'candidate-state-captures.json').write_text(json.dumps(result,indent=2)+'\n')
   render(out,rows,result)
  await browser.close()
 for row in rows_run:
  if row['id'] not in result:result[row['id']]={'error':'No matching existing synthetic fixture for state'}
 (out/'candidate-state-captures.json').write_text(json.dumps(result,indent=2)+'\n')
 render(out,rows,result)
 print('captured',sum(bool(c.get('capture')) for c in result.values()),'of',len(rows_run))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=APP/'evidence/round-jan2');p.add_argument('--chrome',default=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH','/tmp/chromium'));p.add_argument('--resume',action='store_true');p.add_argument('--render-only',action='store_true');p.add_argument('--only',help='capture matching state IDs, for staged runs');args=p.parse_args();asyncio.run(main(args))
