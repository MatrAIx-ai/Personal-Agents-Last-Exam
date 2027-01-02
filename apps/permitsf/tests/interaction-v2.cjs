'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{Client}=require('../../../runtime/client.cjs');
const {credentials}=require('./harness.cjs');
const registry=path.resolve(__dirname,'../registry.json');
const delays=[60,250,450,700,900,1100,1500];
async function main(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'permit-interaction-')),out=process.env.PALE_WEB_REPORT_DIR||dir;fs.mkdirSync(out,{recursive:true});
 let browser;const report={pass:false,checks:[],errors:[]};
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
  const flow=async width=>{
   let host,infra,ctx;const check=(name,result=true)=>{assert.ok(result,name);report.checks.push({width,name,ok:true});};
   try{
    host=await start({app:'permitsf',registry,run:'interaction-'+width,stateDir:dir});
    infra=new Client('permitsf','infra',host.run,dir,'permit-interaction',{registry});await infra.initialize();
    ctx=await browser.newContext({viewport:{width,height:width<500?844:960},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
    const page=await ctx.newPage();page.setDefaultTimeout(12000);
    const snap=()=>infra.call('env.snapshot'),h=text=>page.getByRole('heading',{name:text,level:1,exact:true});
    const tap=(x,y)=>width<500?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    const button=async(name)=>page.getByRole('button',{name,exact:true});
    await page.goto(host.accessUrl);await page.getByRole('link',{name:'Login',exact:true}).click();
    await page.locator('[name=email]').fill(credentials.email);await page.locator('[name=password]').fill(credentials.password);await (await button('Log In')).click();await h('Your Dashboard').waitFor();
    for(const delay of delays){
     await page.goto(host.url+'/services/reroofing');await h('Reroofing permit').waitFor();
     const begin=(await snap()).snapshot.data.applications.length,apply=await button('Apply Online');await apply.scrollIntoViewIfNeeded();
     const box=await apply.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
     await tap(x,y);await page.waitForTimeout(delay);await tap(x,y);
     await page.getByLabel('Project title',{exact:true}).waitFor();
     const state=(await snap()).snapshot.data;
     check('Repeated '+delay+' ms same-coordinate '+(width<500?'touch':'click')+' starts exactly one draft and cannot submit/navigate',state.applications.length===begin+1&&state.applications.at(-1).status==='draft'&&page.url().endsWith('/edit'));
     // A deliberately separate later click at a different location must still work.
     await page.waitForTimeout(1750);
     await page.getByRole('link',{name:'Back to application',exact:true}).click();
     await page.getByRole('heading',{name:'Reroofing permit',exact:true}).waitFor();
     check('Separate Back remains available after '+delay+' ms repeated-click test',!page.url().endsWith('/edit'));
    }
    // On mobile, validate input at the bottom; route transitions may scroll but feedback must remain visible.
    await page.goto(host.url+'/dashboard/records');await h('Your Applications').waitFor();
    const body=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    check('No page-sideways overflow after repeated local writes',body);
    await page.screenshot({path:path.join(out,'interaction-'+width+'.png')});
   }catch(e){report.errors.push({width,error:String(e).slice(0,500)});}
   finally{if(ctx)await ctx.close();if(infra)await infra.close();if(host)await host.close();}
  };
  await flow(390);await flow(1280);report.pass=!report.errors.length&&report.checks.length===30;
 }catch(e){report.errors.push(String(e));}
 finally{fs.writeFileSync(path.join(out,'interaction-report.json'),JSON.stringify(report,null,2)+'\n');if(browser)await browser.close();if(out!==dir)fs.rmSync(dir,{recursive:true,force:true});}
 console.log(JSON.stringify(report,null,2));if(!report.pass)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
