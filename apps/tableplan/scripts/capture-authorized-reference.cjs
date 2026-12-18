'use strict';
// Run on the desktop that can access ezCater. The operator navigates; this
// script only measures the visible state and saves local evidence.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {createInterface}=require('node:readline/promises');
const pairs={menu:'Restaurant menu',draft:'Delivery / quantity configuration',quote:'Order review / pricing before purchase',orders:'Customer orders list',detail:'Existing order details',amendment:'Existing order edit review, WITHOUT submitting changes',cancellation:'Cancellation confirmation dialog, WITHOUT confirming cancellation'};
async function main(){
 const args=process.argv.slice(2);
 if(args.includes('--help')){console.log('Usage: node capture-authorized-reference.cjs OUTPUT_DIR [--cdp http://127.0.0.1:9222]\nRun on the desktop with normal ezCater access. Without --cdp, launches installed Google Chrome in an isolated temporary profile. Navigate manually, then type capture in this terminal. Output must be outside the repository; it may contain private data. No purchases or order changes are automated.');return;}
 const outArg=args[0],cdpIndex=args.indexOf('--cdp'),endpoint=cdpIndex<0?null:args[cdpIndex+1];
 if(!outArg||outArg.startsWith('--')||(cdpIndex>=0&&!endpoint))throw Error('Use --help for usage.');
 const root=path.resolve(__dirname,'../../..'),out=path.resolve(outArg);
 if(out===root||out.startsWith(root+path.sep))throw Error('Store private captures outside the repository.');
 if(endpoint){const u=new URL(endpoint);if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Use a local CDP endpoint; do not expose the debugging port publicly.');}
 const python=process.env.TABLEPLAN_PYTHON||'python3';
 const factsCode=execFileSync(python,['-c','import runpy,sys; print(runpy.run_path(sys.argv[1])["FACTS"])',path.join(root,'skills/env/skills/gui-layout-compare/scripts/layout_facts.py')],{encoding:'utf8'});
 const {chromium}=require('playwright');fs.mkdirSync(out,{recursive:true,mode:0o700});
 if(fs.existsSync(path.join(out,'reference.json')))throw Error('Use a new output directory; existing evidence will not be overwritten.');
 const rl=createInterface({input:process.stdin,output:process.stdout});let browser,context,profile;
 const reference=Object.fromEntries(Object.keys(pairs).map(name=>[name,{facts_version:9,url:'https://www.ezcater.com/',measurement_error:'Not captured in this session.'}]));
 const session={captured_at:new Date().toISOString(),viewport:{width:1280,height:900},settle_ms:1200,method:'Operator-selected live pages; unchanged repository FACTS v9; no automatic writes',pages:[]};
 const save=()=>{fs.writeFileSync(path.join(out,'reference.json'),JSON.stringify(reference,null,2)+'\n',{mode:0o600});fs.writeFileSync(path.join(out,'capture-session.json'),JSON.stringify(session,null,2)+'\n',{mode:0o600});};
 try{
  if(endpoint){browser=await chromium.connectOverCDP(endpoint);context=browser.contexts()[0];if(!context)throw Error('No browser context available.');}
  else{profile=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-reference-'));context=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:false,viewport:{width:1280,height:900}});browser=context.browser();const p=context.pages()[0]||await context.newPage();await p.goto('https://www.ezcater.com/catering/meal-new-york',{waitUntil:'domcontentloaded'});}
  session.browser=browser?.version();save();
  for(const [name,label] of Object.entries(pairs)){
   console.log('\n'+name+': '+label+'. Navigate manually in the browser.');
   while(true){const command=(await rl.question('Type capture when this exact state is visible, skip if unavailable, or quit: ')).trim();
    if(command==='quit')return;
    if(command==='skip'){const reason=(await rl.question('Reason (recorded as incomplete, not automatically N/A): ')).trim();reference[name].measurement_error=reason||'Operator skipped unavailable state.';save();break;}
    if(command!=='capture')continue;
    try{
     const pages=context.pages().filter(p=>{try{return new URL(p.url()).hostname==='www.ezcater.com';}catch{return false;}});
     if(!pages.length)throw Error('No www.ezcater.com tab.');let page;
     if(pages.length===1)page=pages[0];else{pages.forEach((p,i)=>console.log(i+': '+new URL(p.url()).pathname));const i=Number(await rl.question('Tab number: '));if(!Number.isInteger(i)||!pages[i])throw Error('Invalid tab number.');page=pages[i];}
     await page.bringToFront();await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1200);
     const title=await page.title(),body=await page.locator('body').innerText();
     if(/just a moment|performing security verification|verify you are human|access denied/i.test(title+' '+body.slice(0,1500)))throw Error('Access challenge is not a reference workflow.');
     if((await rl.question('Confirm the '+name+' state is visible (not a login/error page), type yes: ')).trim()!=='yes')continue;
     const facts=await page.evaluate('('+factsCode+')()'),file=name+'.jpg';
     await page.screenshot({path:path.join(out,file),fullPage:true,type:'jpeg',quality:70,clip:{x:0,y:0,width:facts.viewport,height:Math.min(2400,facts.scroll_h)}});
     const cdp=await context.newCDPSession(page);try{const snapshot=await cdp.send('Page.captureSnapshot',{format:'mhtml'});fs.writeFileSync(path.join(out,name+'.mhtml'),snapshot.data,{mode:0o600});}finally{await cdp.detach();}
     reference[name]={...facts,url:page.url(),title,shot:file};session.pages.push({name,source_url:page.url(),captured_at:new Date().toISOString(),mhtml:name+'.mhtml',operator_state_confirmed:true});save();console.log('Captured '+name+' locally. Review for personal information before sharing.');break;
    }catch(e){reference[name].measurement_error=e.message;save();console.error('Capture failed: '+e.message);}
   }
  }
 }finally{save();rl.close();if(endpoint)await browser?.close();else await context?.close();if(profile)fs.rmSync(profile,{recursive:true,force:true});}
 console.log('Finished. Only states without measurement_error can be scored. Keep MHTML outside Git.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
