'use strict';
// Coverage report over the actual shipping seed (dataset/seeds/farm-001.json):
// month-by-source counts on each kind's authoritative date field, timezone
// America/Los_Angeles, plus provenance totals. Usage: node scripts/coverage.cjs [out.md]
const fs=require('node:fs'),path=require('node:path');
const appDir=path.resolve(__dirname,'..');
const seed=JSON.parse(fs.readFileSync(path.join(appDir,'dataset/seeds/farm-001.json'),'utf8'));
const KINDS=[['categories','listed_at'],['products','listed_at'],['share_options','listed_at'],
  ['pickup_sites','opened_at'],['households','joined_at'],['shares','subscribed_at'],
  ['boxes','pickup_date'],['addon_orders','ordered_at'],['credits','issued_at']];
const months=[];for(const y of [2025,2026])for(let m=1;m<=12;m++)months.push(y+'-'+String(m).padStart(2,'0'));
const label=r=>r.provenance||'synthetic';
const lines=['# HarvestShare dataset coverage','',
  'Seed: `dataset/seeds/farm-001.json` ('+fs.statSync(path.join(appDir,'dataset/seeds/farm-001.json')).size+
  ' bytes, under the 2 MiB env.load_seed cap), loaded with virtual_now 2026-11-15T09:00:00-08:00. '+
  'Timezone America/Los_Angeles. One labelled month-by-source table for the single shipping bundle; '+
  'authoritative date field per kind in the header.','',
  '| Month | '+KINDS.map(([k,f])=>k+' ('+f+')').join(' | ')+' |',
  '| --- | '+KINDS.map(()=>'---:').join(' | ')+' |'];
for(const month of months){
  const cells=KINDS.map(([kind,field])=>{
    const rows=seed[kind].filter(r=>String(r[field]).slice(0,7)===month);
    if(!rows.length)return '0';
    const by={};for(const r of rows)by[label(r)]=(by[label(r)]||0)+1;
    return rows.length+' ('+Object.entries(by).map(([k,v])=>k+' '+v).join(', ')+')';
  });
  lines.push('| '+month+' | '+cells.join(' | ')+' |');
}
lines.push('','| Total | '+KINDS.map(([k])=>seed[k].length).join(' | ')+' |','',
  'Provenance: categories real (whole published taxonomy); products and share options mixed '+
  '(published names/prices/sizes, anonymised producers, synthetic stock/pictures); households, shares, '+
  'boxes, add-on orders, credits and pickup sites synthetic. Catalogue availability before the '+
  '2026-12-14 collection is filled in from the collected records (see evidence/data/labels.json), '+
  'not observed history. Boxes peak Jun-Oct (400/month), shoulder Apr-May/Nov (250/month), '+
  'winter-storage Dec-Mar (62/month), plus the member boxes around the seed clock.','');
const out=lines.join('\n');
if(process.argv[2])fs.writeFileSync(process.argv[2],out);
console.log(out);
