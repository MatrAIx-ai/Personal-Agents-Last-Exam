'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {records,manifest,sourceUrl}=require('../legacy.cjs');
function histogram(values){const o={};for(const v of values)o[v]=(o[v]??0)+1;return o;}
test('legacy immutable source count, source names and all address relationships',()=>{
 assert.equal(sourceUrl,'https://data.sf.gov/Housing-and-Buildings/Building-Permits/i98e-djp9');
 assert.equal(manifest.license,'PDDL');
 assert.equal(records.length,28743);
 assert.equal(new Set(records.map(r=>r.recordid)).size,28743);
 assert.equal(new Set(records.map(r=>r.recordno)).size,26539);
 assert.deepEqual(histogram(records.map(r=>r.submitted_date.slice(0,7))),manifest.monthly_rows);
 assert.deepEqual(histogram(records.map(r=>r.status_detail)),manifest.status_rows);
 assert.deepEqual(histogram(records.map(r=>r.recordtype)),manifest.type_rows);
 for(const r of records){
  const s=r.legacy_source_record;
  assert.equal(r.source,'datasf_legacy');assert.equal(r.recordid,'legacy-'+s.record_id);
  assert.equal(r.legacy_record_id,s.record_id);
  assert.equal(r.recordno,s.permit_number);
  assert.equal(r.submitted_date,s.permit_creation_date);
  assert.ok(r.submitted_date>='2025-01-01'&&r.submitted_date<'2026-02-01');
  assert.equal(r.status_detail,s.status);
  assert.equal(r.recordtype,s.permit_type_definition??'UNKNOWN');
  assert.equal(r.streetno??'',(s.street_number||'')+(s.street_number_suffix||''));
  assert.equal(r.streetname??'', [s.street_name,s.street_suffix].filter(Boolean).join(' ').toUpperCase());
  assert.equal(r.postalcode,s.zipcode);
  assert.equal(r.permit_issued_date,s.issued_date);
  assert.equal(r.completed_date,s.completed_date);
  assert.ok(!('expiration_date' in r));
  assert.equal(r.url.url,'https://data.sf.gov/resource/i98e-djp9.json?record_id='+s.record_id);
  assert.ok(!Object.keys(s).some(k=>!manifest.selected_fields.includes(k)));
 }
});
test('legacy normalized exact byte hash is pinned in manifest',()=>{
 assert.equal(manifest.shards.length,4);
 const parts=manifest.shards.map(entry=>{const b=fs.readFileSync(path.join(__dirname,'..',entry.path));assert.equal(b.length,entry.bytes);assert(b.length<12*1024*1024);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),entry.sha256);assert.equal(JSON.parse(b).records.length,entry.rows);assert(b.toString().startsWith('{"records":['));assert(b.toString().endsWith(']}\n'));return b.subarray(12,b.length-3);});
 const full=Buffer.concat([Buffer.from('{"records":['),...parts.flatMap((b,i)=>i?[Buffer.from(','),b]:[b]),Buffer.from(']}\n')]);
 assert.equal(crypto.createHash('sha256').update(full).digest('hex'),manifest.normalized_catalog_sha256);
 assert.equal(manifest.canonical_jsonl_sha256,'bb31c42fcd5e4ff8f681e5f7386d237a8f084a25eda42df43d3194126f3a1213');
});
test('exact public parcel/building facts for independent locations, missing-data and date controls',()=>{
 const D=require('../domain.cjs'),loc=require('../catalog/geodata/location-facts.json'),coords=require('../catalog/geodata/permit-address-coordinates.json');
 const evidence=require('../evidence/location-facts-manifest.json');
 const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',f))).digest('hex');
 assert.equal(sha('catalog/geodata/location-facts.json'),evidence.output_sha256);
 assert.equal(sha('catalog/geodata/permit-address-coordinates.json'),evidence.input_frozen_coordinates_sha256);
 assert.equal(sha('catalog/records.json'),evidence.input_frozen_modern_catalogue_sha256);
 assert.equal(Object.keys(loc).length,24093);assert(Object.keys(loc).every(k=>Object.hasOwn(coords,k)));
 assert(Object.values(loc).every(r=>Object.keys(r).sort().join(',')==='eas_parcel,mbl,year_built,zoning'&&/^[0-9A-Z]{7,9}$/.test(r.eas_parcel)));
 for(const key of ['mbl','zoning','year_built'])assert.equal(Object.values(loc).filter(r=>r[key]).length,evidence.all_mapped[key]);
 const now='2026-12-31T16:00:00.000Z';
 const r=D.visibleRecord('27710',now);
 assert.deepEqual([r.address,r.parcel,r.zoning,r.year_built],['301 CLAY ST','0230028','C-3-O','1970']);
 assert.deepEqual(D.findPublic({query:r.number},now).records[0],r);
 for(const [address,expected] of Object.entries(evidence.examples)){
  const raw=D.observed.find(x=>[x.streetno,x.streetname].join(' ')===address);
  assert(raw&&expected);
  const v=D.visibleRecord(raw.recordid,now);assert.deepEqual([v.parcel,v.zoning,v.year_built],[expected.mbl,expected.zoning,expected.year_built]);
 }
 const incomplete=D.observed.find(x=>!x.streetno&&!x.streetname);
 assert(incomplete);
 const u=D.visibleRecord(incomplete.recordid,now);assert.deepEqual([u.parcel,u.zoning,u.year_built],[null,null,null]);
 const unlinked=D.observed.find(x=>x.streetno&&x.streetname&&!loc[[x.streetno,x.streetname].join(' ')]);
 assert(unlinked);const q=D.visibleRecord(unlinked.recordid,now);assert.deepEqual([q.parcel,q.zoning,q.year_built],[null,null,null]);
 assert.deepEqual([D.visibleRecord('27710','2026-12-31T06:00:00Z').parcel,D.visibleRecord('27710','2026-12-31T06:00:00Z').zoning,D.visibleRecord('27710','2026-12-31T06:00:00Z').year_built],[null,null,null]);
 const mismatch=D.legacy.find(x=>x.legacy_source_record?.block&&x.legacy_source_record?.lot&&loc[[x.streetno,x.streetname].join(' ')]&&x.legacy_source_record.block+x.legacy_source_record.lot!==loc[[x.streetno,x.streetname].join(' ')].eas_parcel);
 assert(mismatch);const historical=D.visibleRecord(mismatch.recordid,now);
 assert.equal(historical.parcel,mismatch.legacy_source_record.block+'/'+mismatch.legacy_source_record.lot);assert.equal(historical.zoning,null);assert.equal(historical.year_built,null);
});
