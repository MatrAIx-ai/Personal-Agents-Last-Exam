import asyncio, json, os, pathlib, sys, datetime, urllib.request, hashlib, mimetypes, time
from urllib.parse import urlparse
from playwright.async_api import async_playwright
sys.path.insert(0,os.environ['PALE_LAYOUT_DIR'])
from layout_facts import FACTS, shoot
urls={'catalog-browse':'https://kdla.myturn.com/library/inventory/browse','item-availability':'https://kdla.myturn.com/library/inventory/show/1284319'}
cache=pathlib.Path(os.environ['PALE_LENDING_REFERENCE_CACHE']); cache.mkdir(parents=True,exist_ok=True)
def download(url):
 key=cache/hashlib.sha256(url.encode()).hexdigest()
 if key.is_file(): return key.read_bytes()
 req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0','Referer':'https://kdla.myturn.com/'})
 with urllib.request.urlopen(req,timeout=70) as r:
  assert r.status == 200 and r.headers.get_content_type().startswith('image/'),(r.status,r.headers)
  data=r.read()
 key.write_bytes(data)
 return data
async def main():
 out=pathlib.Path(os.environ['PALE_LENDING_LAYOUT_DIR']); out.mkdir(parents=True,exist_ok=True); facts={}; audit={}
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],proxy=({'server':os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else None),chromium_sandbox=os.getenv('PALE_CHROMIUM_SANDBOX','1') != '0')
  async def one(key,url):
   page=await browser.new_page(viewport={'width':1280,'height':850},device_scale_factor=1,ignore_https_errors=True)
   received={}
   async def handle(route):
    source=route.request.url
    try:
     data=await asyncio.to_thread(download, source)
     received[source]={'status':200,'sha256':hashlib.sha256(data).hexdigest(),'size':len(data)}
     await route.fulfill(status=200,body=data,content_type=mimetypes.guess_type(urlparse(source).path)[0] or 'application/octet-stream')
    except Exception as e:
     received[source]={'error':str(e)};await route.continue_()
   await page.route('https://myturn-prod-images-out.s3-us-west-2.amazonaws.com/**',handle)
   try:
    r=await page.goto(url,wait_until='commit',timeout=55000)
    print(key,r.status,page.url,flush=True)
    assert r.status==200
    sel='.grid-view' if key=='catalog-browse' else 'img[alt*="1776"]'
    await page.locator(sel).first.wait_for(state='attached',timeout=45000)
    await page.evaluate("Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,8000))])")
    # Wait for every image in the report screenshot's scope, not just the first paint.
    stats=await page.evaluate("""async () => {
      const top=[...document.images].filter(i=>i.src.includes('amazonaws.com')).slice(0,21);
      for(const i of top)i.loading='eager';
      await Promise.race([Promise.allSettled(top.map(i=>i.decode())), new Promise(r=>setTimeout(r,55000))]);
      return top.map(i=>({src:i.currentSrc||i.src,alt:i.alt,width:i.naturalWidth,height:i.naturalHeight}));
    }""")
    audit[key]={'url':page.url,'capture_utc':datetime.datetime.now(datetime.UTC).isoformat(),'browser':browser.version,'images':stats,'responses':received}
    loaded=[i for i in stats if i['width']>1 and i['height']>1]
    print(key,'loaded',len(loaded),'/',len(stats),flush=True)
    assert len(loaded)>= (4 if key=='catalog-browse' else 2),stats
    assert any('item/' in i['src'] for i in loaded),loaded
    f=await page.evaluate(FACTS); assert f['viewport']==1280
    shot=f'reference-{key}.jpg';await shoot(page,str(out/shot),f)
    facts[key]={**f,'shot':shot}
   except Exception as e:print(key,repr(e),flush=True)
   finally:await page.close()
  await asyncio.gather(*(one(k,u) for k,u in urls.items()))
  await browser.close()
 (out/'reference.json').write_text(json.dumps(facts,ensure_ascii=False,indent=2)+'\n')
 (out/'original-image-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
 if set(facts)!=set(urls):raise SystemExit('Reference capture incomplete; inspect the image audit') 
asyncio.run(main())
