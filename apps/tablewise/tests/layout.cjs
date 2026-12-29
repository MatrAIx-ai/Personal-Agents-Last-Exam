'use strict';
// Optional evidence capture. Run in a checkout containing the public layout skill.
const fs=require('node:fs'),path=require('node:path');
const states={'search-desktop.png':'Search results','listing.png':'Restaurant details','booking-review.png':'Booking review','inquiry-entry.png':'Private dining inquiry'};
const dir=path.resolve(__dirname,'../evidence/layout');
const source=path.resolve(__dirname,'../../../skills/env/skills/gui-layout-compare/scripts/layout_facts.py');
const facts=fs.readFileSync(source,'utf8').split('FACTS = r"""')[1].split('"""')[0];
module.exports=async function capture(page,step){
  const name=states[step];
  if(!name)return;
  const file=path.join(dir,'candidate.json');
  const data=JSON.parse(fs.readFileSync(file)),shot=data[name].shot;
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  const result=await page.evaluate('('+facts+')()');
  if(!result?.facts_version)throw Error('Missing browser layout measurements');
  const height=await page.evaluate(()=>Math.min(2400,document.documentElement.scrollHeight));
  const width=page.viewportSize().width;
  await page.screenshot({path:path.join(dir,shot),quality:80,clip:{x:0,y:0,width,height},fullPage:true,animations:'disabled'});
  data[name]={...result,shot};
  fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
};
