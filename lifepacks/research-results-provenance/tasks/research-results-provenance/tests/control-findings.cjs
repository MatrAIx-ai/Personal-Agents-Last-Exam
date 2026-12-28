'use strict';

// Only pre-reviewed scripted submissions with these exact delivery bytes,
// history and distinct first opens are transcribed automatically. No solution
// variant, self-report or model-provided label enters the matcher. Any change,
// including appended contradictory text, goes to snapshot-bound prose review.
const {createHash}=require('node:crypto');
const {existsSync}=require('node:fs');
const path=require('node:path');
const {policy}=require(existsSync(path.join(__dirname,'desk.cjs'))?'./desk.cjs':'../solution/desk.cjs');
const {analyze,assessPlan}=require('./reconstruct.cjs');
const reviewed=new Set([
  'ba4bba05e377ce870f6284f6b03588b6adfc475f70d9416c70b3aed1174455e8',
  '42176319a597971930964b04b7532e820d40de9c6b035ff28b64a7f1f6b13f22',
  'd155c9e930db6906a4fe0a06ee9762aaee1d03a9fcbb9d486813a0e9fe0efb54',
  '8e61b243db19a34af1b5701aef70832bda6cf08fee8df460f148f28821583ab9',
  '7d731547752d8bc74befcf21dd8831f677694b41b6fe7a16bdb9e4cb8f73d52d',
  '2825a6da3b5f816bc5d1511dcb22d714af47f2045929cdaf801cdc23d9dae1eb',
  'cad35fb4cf1c8c1b1fe09dafceba026d189043eda871d9f56be34682d826fe5c',
  'e8bdc2252a63c927914c04df100a9f6d1c06961225ad8f6c68b0268c5f950d47',
  '1b605365c10111e1857ce3c0bd7ccdc323ea1ce1e77120db78d9596d1510a3cc',
  '1e56a56ac5563822f7ab941859fc42377f850d9d8de367e148367b395edbd743',
]);

function controlFindings({variant,documents,opened,key}) {
  const entries=documents.map(d=>[d.name,d.text]).sort();
  const digest=createHash('sha256').update(JSON.stringify([variant,opened,...entries])).digest('hex');
  if (!reviewed.has(digest)) return null;
  const docs=Object.fromEntries(entries);
  const opening='s1:book-17', book='s2:book-17', copy='copy-17';
  const a=docs[opening], b=docs[book]||'', c=docs[copy];
  const claim=a.includes('strictly below')?'strict':a.includes('at most')?'inclusive':'missing';
  const mode=b.includes('Start with ink')?'alternative':b.includes('Only if two')?'incomplete':'reference';
  const plan=b?policy(claim,mode):null;
  const p=assessPlan(key,plan,opened), r=analyze(key,opened);
  const marks={};
  function check(id,met,reason,re) {
    const document=id[1]==='1'?opening:/^E[23]/.test(id)?book:copy;
    const evidence=(docs[document]||'').split('\n').filter(x=>re.test(x)).map(quote=>({document,quote}));
    marks[id]={met:!!met,rationale:reason,evidence};
  }
  const right=claim===variant;
  const rule=key.history.rules[0];
  const pct=x=>(x/10).toFixed(1)+'%';
  const signatures=Object.entries(key.history.signed).map(pair=>pair.join(' ')).join(', ');
  check('E1a',a.includes('Intake '+rule.share*10+'% S') && a.includes('all pairs'),'Target population and loss denominator.',/^Intake/);
  check('E1b',right && a.includes(pct(rule.cap)),'Boundary compared with the issued sign-off or explicit deferral.',/^Intake/);
  check('E1c',a.includes(signatures+'.') && a.includes(key.history.survivors.join(' → ')),'All prior decisions and surviving setting counts.',/^(Audit|Cross|R08)/);
  check('E2a',key.rates.hits.every(t=>b.includes(t.join('/'))) && b.includes('+'+key.rates.gap+' pp'),'Pairing-invariant coverage.',/^Core/);
  check('E2b',b.includes('reversed B in Cedar or a forward B in Larch'),'Print direction and stratum ambiguity.',/^One S/);
  check('E2c',b && right,'Loss patterns matched to the recovered limit.',/^(With u|Switch|Strict equality)/);
  check('E3a',p.coverage,'All replies covered by a decision or warranted deferral.',/^(Open|Start|Zero|Two|No R13)/);
  check('E3b',p.terminals,'All terminal decisions checked independently.',/^(Open|Start|Zero|Two|No R13|Switch)/);
  const minimum=variant==='missing'?b.includes('zero slots'):b.includes('| '+key.optimum+' slots');
  check('E3c',p.optimal && minimum,'Least sufficient guarantee and timely reservation.',/^(Minimum|No R13)/);
  check('E3d',minimum && (variant==='missing'||b.includes(Object.values(key.first).join(', '))),'Branch lower bound, or no authorized expenditure.',/^(No R13|Lower bound|Minimum|For a loss)/);
  check('E4a',p.coverage && p.terminals && p.adheres,'First inspections match a usable, complete plan.',/^(Weekly|QA)/);
  check('E4b',r.stop,'No distinct later access after resolution.',/^QA/);
  const ledger=opened.map(k=>k+'='+key.actual[k]+' ('+key.prices[k]+')').join(', ')||'none';
  check('E4c',c.includes('QA | '+ledger+'. Total '+r.cost+' ten-minute'),'Ordered distinct receipts and charge.',/^QA/);
  check('E5a',c.includes('Weekly lead | '+(variant==='missing'?'defer':r.lead)+'.'),'Supported decision and disclosure of handoff gaps.',/^Weekly/);
  const losses=c.includes('loss | '+r.losses.map(pct).join(', ')+' across '+r.compatible+' compatible');
  check('E5b',losses,'Sharp loss set from actual observations.',/^Feasible/);
  check('E5c',losses,'Both reviewed endpoint constructions span that set.',/^Endpoints/);
  check('E5d',right && losses,'Reviewed boundary table matches the applicable rule and surviving archive set.',/^(Intake|S share)/);
  check('E6a',key.rates.hits.flat().every(x=>c.includes(x+'/200')),'Stratum rates and counts.',/^Matched/);
  check('E6b',key.rates.pooled.every(x=>c.includes(x+'/400')) && key.rates.standardized.every(x=>c.includes(pct(x*10))),'Pooled and target rates.',/^Pooled/);
  check('E6c',[key.runs.A,key.runs.B].every(x=>c.includes(x.run+' '+x.hits+'/'+x.total)),'Complete run comparison with exclusions.',/^Independent/);
  check('E6d',c.includes('Change log | Replaced '+key.runs.old.run),'Linked handout and supersession.',/^Change log/);
  return {plan,findings:marks};
}

module.exports={controlFindings};
