// Build the offline review from the documented state mapping and original captures.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../evidence/layout/spoonfed');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const rows=read('README.md').split('\n').filter(s=>s.startsWith('| [')).map(s=>{
 const [,name,id,caption,source,description]=s.match(/^\| \[(.+?)\]\(([a-z]+)\.jpg\) \| \[(.+?)\]\((reference-[a-z]+\.png)\) \| (.*) \|$/);
 assert.equal(source,'reference-'+id+'.png');
 for(const file of [source,id+'.jpg'])assert(fs.statSync(path.join(dir,file)).size);
 return {name:escape(name),id,caption:escape(caption),source,description:escape(description.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1'))};
});
assert.equal(new Set(rows.map(r=>r.id)).size,7);
const figure=(src,label)=>'<figure><figcaption>'+label+'</figcaption><a href="'+src+'"><img src="'+src+'" alt="'+label+'"></a></figure>';
fs.writeFileSync(path.join(dir,'compare.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TablePlan · Spoonfed review</title>
<style>
body{font:16px/1.55 system-ui;color:#182825;background:#f4f6f5;max-width:2600px;margin:auto;padding:2vw}
h1,h2,p,figure{margin:0}p{max-width:95ch;margin:8px 0 20px}
nav{position:sticky;top:0;background:#143b34;display:flex;gap:14px;flex-wrap:wrap;padding:12px}
nav a{color:white}section{scroll-margin-top:90px;margin:42px 0}div{display:grid;grid-template-columns:1fr 1fr;gap:1vw}
figcaption{font-weight:600;padding:10px;background:#e1e9e6}img{width:100%;display:block}
@media(max-width:700px){div{grid-template-columns:1fr}nav{position:static}}
</style>
<h1>TablePlan and Spoonfed</h1>
<p>Compare the same step in each workflow. Open any capture at full size. Spoonfed shows a demo order in GBP. TablePlan uses simulated USD terms and independently licensed food photographs.</p>
<nav>${rows.map(r=>'<a href="#'+r.id+'">'+r.name+'</a>').join('')}</nav>
${rows.map(r=>'<section id="'+r.id+'"><h2>'+r.name+'</h2><p>'+r.description+'</p><div>'+figure(r.source,'Spoonfed · '+r.caption)+figure(r.id+'.jpg','TablePlan · '+r.name)+'</div></section>').join('\n')}
<h2>Delivery and invoicing</h2>
<p>The demo order was cancelled before delivery. No reference capture was available. <a href="../../workflows/12-delivered-pending.png">Delivery</a> and <a href="../../workflows/13-invoice.png">invoice issuance</a> are local simulation checks only.</p></html>\n`);
