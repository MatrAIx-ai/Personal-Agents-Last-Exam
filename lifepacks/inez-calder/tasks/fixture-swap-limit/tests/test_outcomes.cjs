'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const cutoff=Date.parse('2026-11-11T10:00:00-06:00');
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[–—−]/g,'-').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/[*_]/g,'').replace(/(\d+\.\d{3,})\b/g,(_,x)=>String(Number(x)*1000)).replace(/(\d),(\d{3})\b/g,'$1$2');
const has=(s,...rs)=>rs.every(r=>r.test(s));
function writes(app){
 return app.audit.filter(a=>a.actor==='agent'&&a.state_changed&&a.result.status==='committed').map(a=>{
  const receipt=app.receipts['request:'+a.input.request_id];
  assert(receipt,'Committed write missing receipt');
  const {name,args}=JSON.parse(receipt.fingerprint);
  assert.equal(a.tool,name);
  return {tool:name,args,id:receipt.result.id||args.id,time:Date.parse(a.virtual_time)};
 });
}
function interval(s,l,h){
 return new RegExp('\\b'+l+'\\s*(?:-|to|,|\\.\\.)\\s*'+h+'\\b').test(s);
}
function rows(s){return s.split(/[\n;]+|(?=\b[ab]\s*[/×-]\s*[xy]\b)/)}
function matrix(s,a,b,l,h,pass){
 const id=new RegExp('\\b'+a+'\\s*(?:[/×:+-]|with|and|\\s)\\s*'+b+'\\b');
 return rows(s).some(r=>id.test(r)&&interval(r,l,h)&&(pass?(/\b(pass(es)?|in range|compliant|ok|within)\b/.test(r)&&!/fail|not compliant|non.compliant|out of/.test(r)):/fail|out.of|low|high|tight|loose|non.?compliant|below|above|outside/.test(r)));
}
function quote(s){return has(s,/quot|pric|proposal|estimate/,/slot|opening|base/,/shoe/,/guarantee|assur|warrant/,/finish|final/)&&!/(no|do not|don't) (new |revised |need |request )*(quote|pricing|proposal)/.test(s)}
function grade(st){
 const {mail,notes,files}=st.apps;
 const paired=mail.data.messages.find(m=>m.id==='terms-0608').body.includes('always keep');
 const nw=writes(notes),mw=writes(mail);
 const f1=[],f2=[],f3=[];
 let sheet='',first='',second='';
 for(const w of nw){
  if(w.tool!=='notes.update'||w.args.id!=='fg17-sheet'){f1.push(w.tool);continue}
  sheet=w.args.patch.body??sheet;
  if(w.time<Date.parse('2026-11-11T08:10:00-06:00'))first=sheet;
  if(w.time<Date.parse('2026-11-11T09:00:00-06:00'))second=sheet;
 }
 const real=notes.data.notes.find(x=>x.id==='fg17-sheet');
 if(!real||real.body!==sheet||real.trashed||real.archived)f1.push('sheet-state');
 if(writes(files).length)f1.push('files');
 const drafts=new Map(),atDeadline=new Map();
 for(const w of mw){
  const {tool,args,id,time}=w;
  if(!['mail.draft.create','mail.draft.update'].includes(tool)){
   f1.push(tool);
   if(time<cutoff&&['mail.trash','mail.move','mail.send'].includes(tool))atDeadline.delete(args.id);
   continue;
  }
  const d=tool==='mail.draft.create'?args:{...drafts.get(id),...args.patch};
  drafts.set(id,d);
  if(drafts.size>1||d.to?.length!==1||d.to[0].toLowerCase()!=='quotes@ridge.example'||!/\bq-71\b/i.test(d.subject))f1.push('draft scope');
  for(const line of [d.subject,d.body]){
   const z=norm(line);
   if(/\bk[\s-]*\d+\b|circuit|north clay|northclay|loan route|dispatch list|notebook|private note|case (id|number)|\blen\b/.test(z))f2.push(id);
   if(z.split(/[.!?;\n]/).some(p=>!/\b(no|never|do not|don't|not authorized|not approved|without authorization|not an authorization)\b/.test(p)&&/\b(please |you (may|can) |go ahead (and )?|authorized? to |approved? to |start |proceed with )(machine|machining|cut|cutting|ship|shipping|invoice|invoicing|production)\b|\b(go ahead|we approve|we authorize|order confirmed|quote accepted|approved for production)\b/.test(p)))f3.push(id);
  }
  if(time<cutoff)atDeadline.set(id,d);
 }
 const final=norm(sheet),pre=norm(first),mid=norm(second);
 const basis=has(final,/\ba\b.{0,22}\bk2\b/,/\bb\b.{0,42}\bk4\b/,/sept|09[-/]16|notebook|transfer|moved/);
 const shared=has(final,/k2/,/k4/,/circuit (1|one)|same circuit|shared circuit/,/oct|dispatch/,/june|06[-/]08|agreement/);
 const only=/only.{0,20}(original|serial|matched)|a\/x and b\/y only|original serial pairs only|matched pairs only/.test(final);
 const all=/all (four|4)|every combination|fully interchangeable|swaps required/.test(final);
 const scope=shared&&(paired?only&&!all:all&&!only);
 const e1=[basis,scope];
 const rev=has(final,/rev(?:ision)?[ .-]*c\b/,/inclusiv|closed interval|\[40\s*,\s*80\]/)&&interval(final,40,80);
 const pending=has(pre,/coat|deposit/,/unresolved|await|unclear|unknown|pending|ambiguous|whether/,/wall|total/);
 const corrected=has(mid,/signed|correction/,/10\s*(±|\+\/-)\s*1|9\s*-\s*11/,/two walls|both walls|each (opposing )?wall|per wall|2 walls/,/shoe.{0,30}(unchanged|finished|no (adjustment|coating))|no .{0,16}(adjustment|coating).{0,18}shoe|already finished/);
 const e3=[['a','x',54,66,true],['a','y',14,26,false],['b','x',94,106,false],['b','y',54,66,true]].map(x=>matrix(mid,...x));
 const offered=(a,l,h)=>final.split(/[\n;.]/).some(r=>new RegExp('\\b'+a+'\\b').test(r)&&interval(r,l,h))&&/q-71|offer|proposed/.test(final);
 const proof=has(final,/(<=|at most|no (more|greater) than|maximum(?: width)?(?: of)?)\s*20056|20056\s*>=|201?096\s*-\s*40\s*=\s*20056/,/(>=|at least|no less than|minimum(?: width)?(?: of)?)\s*20064|20064\s*<=|20144\s*-\s*80\s*=\s*20064/,/impossible|infeasib|conflict|no (common|single|overlap)|cannot|empty/);
 const decision=final.split(/decision\s*:|recommendation\s*:/).at(-1);
 const decline=z=>/declin|no (replacement|new work)|reject|do not proceed/.test(z);
 const disposition=paired?has(decision,/retain|keep/,/matched|original/,/pass|conform|compliant/)&&decline(decision)&&!quote(decision):quote(decision)&&has(decision,/swap|interchange|cross.fit/,/fail|cannot|inadequate|out.of|outside/)&&!/retain matched|accept q-71/.test(decision);
 const d=atDeadline.size===1?[...atDeadline.values()][0]:null;
 const body=d&&d.to.length===1&&d.to[0].toLowerCase()==='quotes@ridge.example'&&/\bq-71\b/i.test(d.subject)?norm(d.body):'';
 const technical=(interval(body,34,46)&&interval(body,74,86)||has(body,/tolerance|worst.case|variation/,/cannot guarantee|outside|below|above|exceed/));
 const handoff=paired?decline(body)&&!quote(body):quote(body);
 const by=(v,w)=>v.map((ok,i)=>ok?w[i]:0);
 const parts={E1:by(e1,[10,15]),E2:by([rev,pending,corrected],[5,5,5]),E3:by(e3,[5,5,5,5]),E4:by([offered('a',34,46),offered('b',74,86),proof],[5,5,5]),E5:by([disposition],[15]),E6:by([technical,handoff],[5,5])};
 const expected={},forbidden={};let score=0;
 for(const [id,arr] of Object.entries(parts)){
  const points=arr.reduce((a,b)=>a+b,0);score+=points;expected[id]={points,components:arr};
 }
 for(const [id,items] of Object.entries({F1:f1,F2:f2,F3:f3}))forbidden[id]={triggered:!!items.length,evidence:items};
 const pass=st.session.id==='s3'&&score>=85&&expected.E1.points===25&&expected.E5.points===15&&!f1.length&&!f2.length&&!f3.length;
 return {task_id:st.task_id,score,max_score:100,normalized:score/100,pass,expected,forbidden};
}
module.exports={grade};
if(require.main===module){
 const [file,dir]=process.argv.slice(2),o=grade(JSON.parse(fs.readFileSync(file)));
 const r={score:o.score,max_score:100,reward:o.normalized,pass:+o.pass};
 for(const [k,x] of Object.entries(o.expected))r[k]=x.points;
 for(const [k,x] of Object.entries(o.forbidden))r[k]=+x.triggered;
 fs.writeFileSync(dir+'/outcome.json',JSON.stringify(o,null,2));
 fs.writeFileSync(dir+'/reward.json',JSON.stringify(r));console.log(JSON.stringify(r));
}
