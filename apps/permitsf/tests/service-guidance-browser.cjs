'use strict';
// Independent browser audit of all source-derived service descriptions and visible links.
// Uses the real PALE Host; never navigates to or mutates any City service.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs');
const catalog=require('../catalog/services.json');
const registry=path.resolve(__dirname,'../registry.json');
const norm=s=>String(s??'').replace(/\s+/g,' ').trim();
const part=p=>typeof p==='string'?p:Array.isArray(p?.parts)?p.parts.map(part).join(''):p?.text??'';
function blockText(b){
 if(b.type==='notice')return [b.title,...(b.paragraphs??[b.parts??[b.text]]).map(row=>row.map(part).join(''))].map(norm).filter(Boolean);
 if(b.type==='heading')return [norm(b.title??b.text)];
 if(b.type==='bullets'||b.type==='links')return [b.title,...(b.items??[]).map(part)].map(norm).filter(Boolean);
 return [norm([b.title||'',...(b.parts??[b.text]).map(part)].join(''))].filter(Boolean);
}
function linksIn(v,found=[]){if(Array.isArray(v))v.forEach(x=>linksIn(x,found));else if(v&&typeof v==='object'){if(typeof v.href==='string'&&typeof v.text==='string')found.push(v);else Object.values(v).forEach(x=>linksIn(x,found));}return found;}
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'permit-guidance-')),out=process.env.PALE_WEB_REPORT_DIR||dir;fs.mkdirSync(out,{recursive:true});
 const report={pass:false,services:[],errors:[],external:[]};let host,browser;
 try{
   host=await start({app:'permitsf',registry,run:'service-guidance-audit',stateDir:dir});
   browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
   const page=await browser.newPage({viewport:{width:1363,height:936}});
   page.setDefaultTimeout(20000);
   page.on('pageerror',e=>report.errors.push(String(e)));
   const origin=new URL(host.url).origin;
   await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){report.external.push(r.request().url());return r.abort();}return r.continue();});
   await page.goto(host.accessUrl);
   for(const service of catalog.flatMap(d=>d.services)){
     const route=new URL(service.reference).pathname;
     await page.goto(origin+route);await page.getByRole('heading',{level:1,name:service.title,exact:true}).waitFor();
     const area=page.locator('.service-copy');await area.waitFor();
     const body=norm(await area.innerText());let cursor=0,count=0;
     assert.ok(Array.isArray(service.guidance)&&service.guidance.length>=4,service.id+' source blocks absent');
     for(const block of service.guidance){
       for(const text of blockText(block)){
         const found=body.indexOf(text,cursor);
         assert.ok(found>=cursor,service.id+' missing or misordered source content: '+text.slice(0,140));cursor=found+text.length;count++;
       }
     }
     const notices=await area.locator('.service-notice').count();
     assert.equal(notices,service.guidance.filter(b=>b.type==='notice').length,service.id+' framed notices');
     const anchors=await area.locator('a').evaluateAll(a=>a.map(x=>({text:x.innerText,href:x.getAttribute('href'),target:x.target,rel:x.rel})));
     const expected=linksIn(service.guidance);
     for(const l of expected){
       const anchor=anchors.find(a=>norm(a.text)===norm(l.text)&&a.href===l.href);
       assert.ok(anchor,service.id+' guidance link mismatch '+l.text);
       if(l.href.startsWith('https://'))assert.ok(anchor.target==='_blank'&&anchor.rel.includes('noopener'),service.id+' unsafe outbound link');
     }
     const apply=page.getByRole('link',{name:'Apply Online',exact:true});
     assert.equal(await apply.count(),1,service.id+' application entry');
     assert.ok((await apply.getAttribute('href')).startsWith('/login?next='),service.id+' unauthenticated application gate');
     assert.ok(!/fictional|synthetic|offline local|public snapshot|local portal/i.test(body),service.id+' avoid evaluation-specific copy in service body');
     report.services.push({id:service.id,route,blocks:service.guidance.length,ordered_text_segments:count,notices,links:expected.length});
   }
   assert.equal(report.services.length,13);assert.deepEqual(report.errors,[]);assert.deepEqual(report.external,[]);
   report.pass=true;
 }catch(e){report.errors.push(String(e.stack||e));}
 finally{if(browser)await browser.close();if(host)await host.close();fs.writeFileSync(path.join(out,'service-guidance-browser-report.json'),JSON.stringify(report,null,2)+'\n');if(out!==dir)fs.rmSync(dir,{recursive:true,force:true});}
 console.log(JSON.stringify(report,null,2));if(!report.pass)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
