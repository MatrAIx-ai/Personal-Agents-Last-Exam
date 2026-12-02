'use strict';
// Supplemental public workflow documentation, kept separate from scored product screens.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const pages={plans:'https://fi.google.com/about/plans/',changes:'https://support.google.com/fi/answer/9462005?hl=en',
  roles:'https://support.google.com/fi/answer/7131470?co=GENIE.Platform%3DAndroid&hl=en',
  passes:'https://www.t-mobile.com/support/plans-features/data-passes'};
async function main(){
  const b=await chromium.launch({channel:'chrome',headless:true});
  const dir=path.resolve(__dirname,'../evidence/references'),index={};
  try{
    for(const [name,url] of Object.entries(pages)){
      const page=await b.newPage({viewport:{width:1366,height:900}});
      try{
        const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
        await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(2500);
        const title=await page.title(),text=await page.locator('body').innerText();
        if(!response?.ok()||/access denied|verify you are human|checking your browser/i.test(title+' '+text.slice(0,200)))throw Error('Reference unavailable: '+response?.status()+' '+title);
        await page.screenshot({path:path.join(dir,name+'.jpg'),fullPage:true,type:'jpeg',quality:68,timeout:60000});
        index[name]={url,final_url:page.url(),title,shot:name+'.jpg'};
      }catch(error){index[name]={url,error:error.message.split('\n')[0]};}
      finally{await page.close();}
    }
    fs.writeFileSync(path.join(dir,'sources.json'),JSON.stringify({captured_utc:new Date().toISOString(),browser:b.version(),viewport:[1366,900],pages:index},null,2)+'\n');
    console.log(index);
  }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
