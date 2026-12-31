#!/usr/bin/env node
'use strict';
// Measures this App's side of the layout comparison: evidence/layout/candidate.json and pictures.
// PYTHON=python3 node apps/lifedepot/scripts/measure-layout.cjs   (the Python needs: pip install playwright)
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{open}=require('./serve.cjs');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'apps/lifedepot/evidence/layout');
const PAGES={home:'/',department:'/d/hardware',search:'/s?q=cabinet+hinge',product:'/p/LD-HW-04417',store:'/stores/S-03',rental:'/rentals'};
(async()=>{
  const host=await open('okafor',{run:'layout'});fs.mkdirSync(out,{recursive:true});fs.rmSync(path.join(out,'shots-app'),{recursive:true,force:true});
  const args=[path.join(root,'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'),'candidate.json','--width','1920','--height','1080','--shots','shots-app','--first',host.accessUrl,...Object.entries(PAGES).map(([k,p])=>`${k}=${host.url}${p}`)];
  const code=await new Promise(done=>spawn(process.env.PYTHON||'python3',args,{cwd:out,stdio:'inherit'}).on('close',done));await host.close();
  // The port changes on every run; keep only the path.
  const f=path.join(out,'candidate.json');if(fs.existsSync(f))fs.writeFileSync(f,fs.readFileSync(f,'utf8').replaceAll(host.url,''));process.exitCode=code;
})().catch(e=>{console.error(e);process.exitCode=1;});
