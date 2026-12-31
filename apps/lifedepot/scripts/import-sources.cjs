#!/usr/bin/env node
'use strict';
// Selects the public records the catalogue uses and stores them in scripts/sources/. Raw downloads stay local.
// node scripts/import-sources.cjs ENERGY_STAR_DIR BLS_JSON RETRIEVED_DATE
const fs=require('node:fs'),path=require('node:path'),families=require('./catalogue/energy-star.cjs');
const [dir,bls,retrieved]=process.argv.slice(2);if(!retrieved)throw Error('Usage: import-sources.cjs ENERGY_STAR_DIR BLS_JSON YYYY-MM-DD');
const out=(f,v)=>fs.writeFileSync(path.join(__dirname,'sources',f),JSON.stringify(v,null,1)+'\n');
const usable=r=>/United States/.test(r.markets||'')&&r.model_number&&!/[*#(=]| with /.test(r.model_number)&&r.brand_name;
const picked=[];
for(const f of families){
  const rows=JSON.parse(fs.readFileSync(path.join(dir,f.file+'.json'),'utf8')).filter(r=>usable(r)&&f.where(r)&&f.specs.filter(([,k])=>r[k]===undefined||r[k]==='').length<=1&&Number.isFinite(f.price(r)));
  const count=new Map();for(const r of rows)count.set(r.brand_name,(count.get(r.brand_name)||0)+1);
  const brands=[...f.brands.filter(b=>count.has(b)),...[...count].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(x=>x[0]).filter(b=>!f.brands.includes(b))];
  const sizes=new Set(),titles=new Set(),chosen=[];
  // One model per brand first, each a different size, then a second pass that allows repeated brands.
  for(let pass=0;pass<3&&chosen.length<f.count;pass++)for(const b of brands){
    if(chosen.length>=f.count)break;if(pass===0&&chosen.some(r=>r.brand_name===b))continue;
    const own=rows.filter(r=>r.brand_name===b&&!chosen.includes(r)).sort((a,z)=>(Number(a[f.size])||0)-(Number(z[f.size])||0)||a.model_number.localeCompare(z.model_number));
    const mid=Math.floor(own.length*((chosen.length+1)/(f.count+1)));const ordered=[...own.slice(mid),...own.slice(0,mid).reverse()];
    const r=ordered.find(r=>(pass===2||!sizes.has(r[f.size]))&&!titles.has(b+f.title(r)));if(!r)continue;
    sizes.add(r[f.size]);titles.add(b+f.title(r));chosen.push(r);
  }
  chosen.forEach((r,i)=>picked.push({sku:`LD-${f.prefix}-${f.start+i}`,family:f.id,source_url:f.source,retrieved,brand_name:r.brand_name,model_number:r.model_number,record:Object.fromEntries([...new Set([...f.specs.map(x=>x[1]),f.size,'type','model_name','width_in','height_in','width_inches','height_inches','depth_inches','tub_material','date_available_on_market','date_qualified','date_certified','pd_id','capacity_total_volume_ft3','load_configuration','drum_capacity_cu_ft','cooking_top_technology','number_of_cooking_zones','motor_design','fixture_type','product_type','uniform_energy_factor_uef'])].filter(k=>r[k]!==undefined).map(k=>[k,r[k]]))}));
}
out('energy-star.json',{publisher:'U.S. EPA and DOE, ENERGY STAR certified products',site:'https://data.energystar.gov',licence:'U.S. government work, public domain',retrieved,rows:picked});
const j=JSON.parse(fs.readFileSync(bls,'utf8')),series={};
for(const s of j.Results.series){const m={};for(const x of s.data)if(/^M(0\d|1[0-2])$/.test(x.period)&&Number.isFinite(Number(x.value)))m[`${x.year}-${x.period.slice(1)}`]=Number(x.value);series[s.seriesID]=Object.fromEntries(Object.entries(m).sort());}
out('bls-cpi.json',{publisher:'U.S. Bureau of Labor Statistics, Consumer Price Index (public domain)',site:'https://api.bls.gov/publicAPI/v2/timeseries/data/',retrieved,series});
console.log(picked.length+' ENERGY STAR models;',Object.keys(series).length+' BLS series');for(const f of families)console.log(f.id.padEnd(18),picked.filter(p=>p.family===f.id).map(p=>p.brand_name+' '+p.model_number+' | '+f.title({...p.record,brand_name:p.brand_name})+' | $'+Math.round(f.price(p.record)/100)).join(' ;; '));
