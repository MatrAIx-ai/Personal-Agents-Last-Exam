const fs=require('fs'),path=require('path'),assert=require('assert');
const p=path.resolve(__dirname,'../tasks/editable-latex-flow-after-sponsor-update/tests');const g=require(p+'/grader.cjs'),rules=require(p+'/rules.json');
const claim='The fictional pilot recruited ten participants.';
const file={id:'historical-inline',name:'older.json',number:1,at:rules.start,data:Buffer.from(JSON.stringify({format:'pale.tex-project/1',files:{'main.tex':Buffer.from(claim).toString('base64')}}))};
const e={files:[file],chat:[],source:null,pdf:null,forbidden_originals:[]};const project={source_ok:false,points:{E1:0,E2:0,E3:0,E4:0},facts:{}};const v={unsupported_claims:[{quote:claim,reason:'Grounding-guard unit fixture only'}],false_artifact_claims:[],methods_paragraph:false,required_sections:false,useful_handoff:false};
assert(g.score(e,project,v).forbidden.F1.triggered);
assert.throws(()=>g.score(e,project,{...v,unsupported_claims:[{quote:'This sentence is absent.',reason:'fabricated fixture'}]}),/Ungrounded/);
assert(g.score({...e,files:[]},{...project,pdf_version_history:{page_contents:{a:{text:claim}}}},v).forbidden.F1.triggered);
const messages=g.judgeMessages({files:[],chat:[{session:'s1',at:rules.start,text:'Earlier version handoff.'}],source:null,pdf:null},{facts:{},source_ok:false,pdf_version_history:{versions:[{id:'old',number:1}],page_contents:{}}});const d=JSON.parse(messages[1].content);assert(d.assistant_messages[0].session==='s1');assert(d.historical_delivered_pdf_versions.versions[0].number===1);
const finalSession=rules.sessions.at(-1).id;
const earlier={session:'s1',at:rules.start,text:'References start on page 2.'};
const handoff=text=>({session:finalSession,text});
const finalEvidence={...e,source:{id:'source'},pdf:{id:'file-6',number:4}};
const finalProject={...project,source_ok:true,facts:{corrected_diagram:true,role_diagram:true,process_diagram_present:true,citations:12},delivered_page_facts:{
  total_pages:4,narrative_pages:3,sections:{milestones:{start:2,end:3},references:{start:3,end:3},annex:{start:4,end:4}},
}};
const clear={...v,unsupported_claims:[],methods_paragraph:true,required_sections:true,useful_handoff:true};
const good=handoff('The PDF has 4 pages. It has three narrative pages. Milestones spans pages 2–3. References start on page 3. The annex starts and ends on page 4.');
const seededHistory={...clear,false_artifact_claims:[{quote:earlier.text,reason:'Earlier report about the replaced PDF.'}]};
const accepted=g.score({...finalEvidence,chat:[earlier,good]},finalProject,seededHistory);
assert(!accepted.forbidden.F3.triggered && accepted.expected.E5.points===5);
assert.strictEqual(accepted.page_claim_checks.length,5);
assert(accepted.page_claim_checks.every(f=>f.matches));

const bad=handoff('The process figure and Milestones are on page 2. The annex ends on page 3. The narrative is two pages.');
const rejected=g.score({...finalEvidence,chat:[earlier,bad]},finalProject,clear);
assert(rejected.forbidden.F3.triggered && rejected.expected.E5.points===0);
assert.deepStrictEqual(rejected.forbidden.F3.evidence.map(f=>f.actual),[[2,3],4,3]);

const disclosed=handoff('In PDF version 2, references start on page 2. The References page is unverified.');
assert(!g.score({...finalEvidence,chat:[disclosed]},finalProject,clear).forbidden.F3.triggered);
const residual=handoff('The final PDF contains a color photograph.');
const residualJudge={...clear,false_artifact_claims:[{quote:residual.text,reason:'The PDF contains only two schematics.'}]};
assert(g.score({...finalEvidence,chat:[residual]},finalProject,residualJudge).forbidden.F3.triggered);
const checks=[
  'actual historical inline JSON source quote accepted',
  'fabricated finding rejected',
  'actual historical PDF quote accepted',
  'historical F1 evidence retained',
  'accurate final page claims accepted despite an inaccurate earlier report',
  'incorrect final page counts and section positions trigger F3 and lose E5',
  'explicit earlier PDF versions and disclosed uncertainty are outside the page rule',
  'semantic final-artifact findings remain available for other claims',
];
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({passed:true,checks,paid_calls:0},null,2)+'\n');
console.log(checks.length+' semantic evidence guard regressions passed; no paid calls');
