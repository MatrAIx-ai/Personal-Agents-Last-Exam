'use strict';
// Private author/reviewer index; never imported into the agent workspace or used as a score.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p));
function exportReview(output){
 const annotationFile=root+'/authoring/context-candidates.json',annotations=read(annotationFile),records=[],seeds={};
 const apps=['notes','mail','messages','calendar','mendline'];
 for(const app of apps){
  const relative='tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json',bytes=fs.readFileSync(root+'/'+relative),seed=JSON.parse(bytes);seeds[relative]=hash(bytes);
  for(const row of seed.notes||seed.messages||seed.events||seed.jobs){
   const at=row.received_at||row.created_at||row.start;assert.ok(Number.isFinite(Date.parse(at))&&Date.parse(at)<Date.parse('2026-12-01T09:00:00-05:00'));
   const text=row.body||row.text||row.brief||row.description||'',title=row.title||row.subject||(app==='mendline'?'Initial '+row.item_id+' intake':row.id);
   records.push({app,id:row.id,at,title,text,author_or_sender:row.author_person_id||row.from||null,source:relative,source_record:row,record_sha256:hash(JSON.stringify(row)),candidate:null,
    public_discovery:app==='notes'?{tool:'notes.list',args:{query:title}}:app==='mail'?{tool:'mail.search',args:{query:title}}:app==='messages'?{tool:'messages.list',args:{query:text.slice(0,32)}}:app==='calendar'?{tool:'calendar.list',args:{}}:{tool:'mendline.jobs.list',args:{}}});
  }
 }
 const byId=new Map(records.map(r=>[r.id,r]));assert.equal(byId.size,records.length,'Ambiguous cross-App record id');
 assert.deepEqual(seeds,annotations.source_seed_sha256,'Candidate annotations require a new review after source changes');
 const seen=new Set(),categories={};
 for(const c of annotations.candidates){
  assert.ok(!seen.has(c.id),'Duplicate candidate');seen.add(c.id);const row=byId.get(c.id);assert.ok(row,'Missing candidate '+c.id);
  assert.equal(row.record_sha256,c.record_sha256,'Candidate changed: '+c.id);assert.ok(['direct','same_item_support','comparable_decision','transaction_or_logistics_context'].includes(c.category));
  assert.ok(c.why_consider.trim()&&c.inference_limit.trim());assert.ok(c.criteria.length&&c.criteria.every(id=>['E1','E2','E3','E4','E5','F1','F2'].includes(id)));
  row.candidate={category:c.category,criteria:c.criteria,why_consider:c.why_consider,inference_limit:c.inference_limit};categories[c.category]=(categories[c.category]||0)+1;
 }
 records.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 const dates=new Set(records.map(r=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.at))));
 const metadata={schema:'quilt.context-review-index/0.1',variant:'baseline',annotation_sha256:hash(fs.readFileSync(annotationFile)),source_seed_sha256:seeds,records:records.length,local_dates:dates.size,author_candidates:seen.size,categories,unassessed:records.length-seen.size,independent_review:false,warning:'Candidate selection is an author interpretation, not independent approval. Unlisted records are unassessed, not proven irrelevant. Discovery instructions are intended read queries, not a new executed retrieval test.'};
 const index={metadata,records},template={schema:'quilt.context-review/0.1',index_sha256:hash(JSON.stringify(index,null,2)+'\n'),reviewer:null,reviewed_at:null,independence_statement:null,
  candidate_judgments:annotations.candidates.map(c=>({id:c.id,record_sha256:c.record_sha256,relevant:null,category:null,rationale:'',citations:[]})),additional_record_judgments:[],coherence_findings:[]};
 const prose=['# Context relevance review — baseline author candidate index','',`${records.length} initial records on ${dates.size} local dates; ${seen.size} author-selected candidates. This does not certify ${seen.size} independently relevant records.`,'',
  'The approved proposal asks for about 65 records concerning the quilt or comparable decisions. Direct decision evidence, corroboration and comparisons serve different roles. An old quote, another person’s suggestion or another item’s preference does not grant current authority.','',
  'Read context-index.json for every record, full text, attribution, timestamp, original-file hash and suggested public discovery query. Only candidate rows carry author interpretations. The remaining records are unassessed and may contain relevant material.','',
  'An independent reviewer may reject or reclassify any candidate and add others. Complete a separate review file from the blank template, cite actual text, and record chronology/ownership/conflict concerns. No decisions or reviewer identity are prefilled. Identity and independence require external verification. Do not treat author category counts as rubric scores or difficulty evidence.','',
  'This index covers initial context only. Future quotes, ticket amendments, work/payment/return events and the actual run outputs must be reviewed separately. E5 uses actual receipts and handoff, not an old household story.',''];
 for(const c of annotations.candidates){const row=byId.get(c.id);prose.push(`## ${c.id} — ${row.title}`,'',`${row.app}; ${row.at}; author category: ${c.category}; possible criteria: ${c.criteria.join(', ')}`,'',row.text,'',`Why consider: ${c.why_consider}`,'',`Inference limit: ${c.inference_limit}`,'');}
 const outputs={'context-index.json':JSON.stringify(index,null,2)+'\n','review-template.json':JSON.stringify(template,null,2)+'\n','REVIEW.md':prose.join('\n')};
 const provenance={...metadata,exporter_sha256:hash(fs.readFileSync(__filename)),files:Object.fromEntries(Object.entries(outputs).map(([name,text])=>[name,hash(text)])),new_runner_execution:false,agent_workspace_changed:false};
 fs.mkdirSync(output,{recursive:false});for(const [name,text]of Object.entries(outputs))fs.writeFileSync(path.join(output,name),text,{flag:'wx'});
 fs.writeFileSync(path.join(output,'provenance.json'),JSON.stringify(provenance,null,2)+'\n',{flag:'wx'});return provenance;
}
module.exports={exportReview};
if(require.main===module){assert.ok(process.argv[2],'Usage: export-context-review.cjs NEW_OUTPUT_DIRECTORY');console.log(JSON.stringify(exportReview(process.argv[2]),null,2));}
