'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{credentials}=require('./harness.cjs');
const catalog=require('../catalog/services.json');
const root=path.resolve(__dirname,'..'),registry=path.join(root,'registry.json');
const routes=[['/','Welcome to the PermitSF portal'],...catalog.flatMap(g=>[[new URL(g.services[0].reference).pathname.split('/record-types')[0],g.title],...g.services.map(s=>[new URL(s.reference).pathname,s.title])]),
 ['/search','Search for public records'],['/search?mode=records','Search for public records'],['/search?mode=records&q=ELEC-26-2277','Search for public records'],['/search?mode=records&scope=legacy&q=202507221324','Search for public records'],
 ['/records/27710','ELEC-26-2277'],['/records/27710?tab=files','ELEC-26-2277'],['/locations/27710','301 CLAY ST'],['/locations/27710?tab=details','301 CLAY ST'],
 ['/records/legacy-172707177935','202507221324'],['/locations/legacy-172707177935','2416 PINE ST'],['/claimRecord','Claim your digital record'],
 ['/dashboard','Your Dashboard'],['/dashboard/messages','Messages'],['/dashboard/profile','Your Profile'],['/dashboard/profile?edit=1','Edit Profile'],['/dashboard/records','Your Applications'],['/dashboard/projects','Your Projects'],['/dashboard/docs','Permits & Documents'],['/dashboard/docs/app-1','Permit'],['/dashboard/payments','Payments'],['/dashboard/inspections','Inspections'],['/dashboard/inspections/app-1','Schedule inspection'],
 ['/dashboard/records/app-1','Roof covering replacement'],['/dashboard/records/app-3/edit','Kitchen or bath remodeling permit'],['/dashboard/records/app-3/documents','Kitchen or bath remodeling permit'],['/dashboard/records/app-3/review','Kitchen or bath remodeling permit'],
 ['/login','Sign in to your account'],['/sign-up','Create an account'],['/verify','Verify your email'],['/forgot-password','Forgot your password?'],['/reset-password','Reset your password']];
async function main(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'permit-responsive-')),out=process.env.PALE_WEB_REPORT_DIR||temp;
 fs.mkdirSync(out,{recursive:true});
 let browser,host;const report={pass:false,checks:[],errors:[]};
 try{
  host=await start({app:'permitsf',registry,run:'responsive-v2',stateDir:temp});
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
  const session=await browser.newPage();await session.goto(host.accessUrl);await session.getByRole('link',{name:'Login',exact:true}).click();
  await session.locator('[name=email]').fill(credentials.email);await session.locator('[name=password]').fill(credentials.password);await session.getByRole('button',{name:'Log In',exact:true}).click();
  await session.getByRole('heading',{name:'Your Dashboard',exact:true}).waitFor();await session.close();
  const widths=[320,360,390,414,1280,1920];
  // Measure all declared routes with real page reads at each viewport. Parallel contexts share exactly one local account.
  const run=async width=>{
   const context=await browser.newContext({viewport:{width,height:width<500?844:960},deviceScaleFactor:1,isMobile:width<500,hasTouch:width<500});
   const page=await context.newPage();page.setDefaultTimeout(20000);
   const errors=[],external=[],badResp=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==host.url)external.push(r.url());});
   page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))badResp.push([r.status(),new URL(r.url()).pathname]);});
   await page.route('**/*',async r=>new URL(r.request().url()).origin===host.url?await r.continue():await r.abort());
   await page.goto(host.accessUrl);await page.getByRole('heading',{name:'Welcome to the PermitSF portal',exact:true,level:1}).waitFor();
   for(const [route,heading] of routes){
    const e0=errors.length,b0=badResp.length;
    try{
     await page.goto(host.url+route,{waitUntil:'domcontentloaded'});
     await page.getByRole('heading',{name:heading,exact:true,level:1}).waitFor();
     if(route.startsWith('/locations/27710'))await page.getByRole('img',{name:'Map centered at 301 CLAY ST'}).waitFor();
     await page.evaluate(()=>document.fonts.ready);
     const measure=await page.evaluate(async()=>{
      await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
      return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,images:[...document.images].filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.getAttribute('src'))};
     });
     const ok=measure.documentWidth<=measure.viewport&&measure.images.length===0&&e0===errors.length&&b0===badResp.length;
     report.checks.push({width,route,heading,ok,...measure,errors:errors.slice(e0),failedRequests:badResp.slice(b0)});
     if(!ok)await page.screenshot({path:path.join(out,'responsive-defect-'+width+'-'+route.replace(/[^a-z0-9]+/gi,'_')+'.png')});
    }catch(error){report.checks.push({width,route,ok:false,error:String(error).slice(0,250)});}
   }
   if(external.length)report.errors.push({width,external});
   await context.close();
  };
  // Low-memory runners use fresh contexts serially; preserve every route/width check.
  for(const width of widths)await run(width);
  report.pass=report.checks.length===routes.length*widths.length&&report.checks.every(c=>c.ok)&&!report.errors.length;
 }catch(e){report.errors.push(String(e));}
 finally{fs.writeFileSync(path.join(out,'responsive-report.json'),JSON.stringify(report,null,2)+'\n');if(browser)await browser.close();if(host)await host.close();if(out!==temp)fs.rmSync(temp,{recursive:true,force:true});}
 console.log(JSON.stringify({pass:report.pass,total:report.checks.length,failed:report.checks.filter(x=>!x.ok),errors:report.errors},null,2));if(!report.pass)process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
