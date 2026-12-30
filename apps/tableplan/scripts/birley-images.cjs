'use strict';
// Check the references a browser can decode. No image bytes are published.
const fs=require('node:fs'),{chromium}=require('playwright');
const [input,output]=process.argv.slice(2);
const read=file=>JSON.parse(fs.readFileSync(file));
const refs=[...new Set(Object.values(read(input)).flat().map(x=>x.image||x.logo).filter(Boolean))].sort();
const results=fs.existsSync(output)?read(output):{};
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();
  const safe=url=>url.startsWith('https://spoonimg.imgix.net/215/images/');
  await page.route('**/*',r=>safe(r.request().url())?r.continue():r.abort());
  let failures=0;
  for(const url of refs){
   if(!safe(url))throw Error('Unexpected image origin');
   if(results[url]?.width)continue;
   const dimensions=await page.evaluate(async src=>{
    const img=new Image();
    img.src=src;
    try{
     await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(reject,12000))]);
     return {width:img.naturalWidth,height:img.naturalHeight};
    }catch{return {error:'Not decoded'};}
   },url);
   results[url]={...dimensions,checked_at:new Date().toISOString()};
   fs.writeFileSync(output,JSON.stringify(results,null,2)+'\n');
   if(!dimensions.width&&++failures>=3)break;
   await page.waitForTimeout(1250);
  }
  console.log(refs.filter(url=>results[url]?.width).length,'decoded of',refs.length);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
