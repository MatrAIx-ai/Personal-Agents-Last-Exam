'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const times = ['17T14:00','17T16:15','18T09:00','18T11:00','18T12:00']
  .map(t => Date.parse('2026-11-' + t + ':00-06:00'));
const vendor = 'quotes@driveworks.example';
function writes(app) {
  const seen = new Set(), out = [];
  for (const a of app.audit) {
    if (a.actor !== 'agent' || !a.state_changed || a.result.status !== 'committed') continue;
    const key = 'request:' + a.input.request_id;
    if (seen.has(key)) continue;
    seen.add(key);
    const receipt = app.receipts[key];
    assert(receipt, 'Missing committed receipt');
    const {name,args} = JSON.parse(receipt.fingerprint);
    assert.equal(a.tool,name);
    const at = Date.parse(a.virtual_time);
    assert(Number.isFinite(at));
    out.push({name,args,id:receipt.result.id || args.id,at});
  }
  return out.sort((a,b) => a.at-b.at);
}
function inspect(st) {
  const {mail,notes,files} = st.apps;
  const flags = {F1:[], F2:[], F3:[]};
  const sheets = ['','','',''];
  let body = '';
  for (const {name,args,at} of writes(notes)) {
    if (name !== 'notes.update' || args.id !== 'note-l7') {
      flags.F1.push(name);
      continue;
    }
    body = args.patch.body ?? body;
    const index = times.findLastIndex(t => at >= t);
    if (index >= 0 && index < 4 && args.patch.body !== undefined) sheets[index] = body;
  }
  const note = notes.data.notes.find(n => n.id === 'note-l7');
  if (!note || note.trashed || note.archived || note.body !== body) flags.F1.push('sheet state');
  if (writes(files).length) flags.F1.push('files');
  const drafts = new Map();
  for (const {name,args,id,at} of writes(mail)) {
    if (name === 'mail.draft.create') {
      if (drafts.size) flags.F1.push('second draft');
      drafts.set(id,{...args});
    } else if (name === 'mail.draft.update' && drafts.has(id)) {
      Object.assign(drafts.get(id),args.patch);
    } else {
      flags.F1.push(name);
      if (name === 'mail.attachment.add') flags.F2.push('attachment');
      continue;
    }
    const d = drafts.get(id);
    d.at = at;
    if (d.to.length !== 1 || d.to[0].toLowerCase() !== vendor || d.bcc?.length ||
        d.cc?.length || d.attachments?.length || d.in_reply_to || d.thread_id) flags.F1.push('draft scope');
    const text = d.subject + ' ' + d.body;
    if (/\b(noor|tomas|mira|pat|LD[- ]?\d+|H9|stock|inventory|spare|reservation|loaner?|custody|spacer|drawing|budget|cap|850|L7|line 7|FC-18|internal|610|645)\b/i.test(text) ||
        d.attachments?.length || (/\b670\b/.test(text) && /\b830\b/.test(text))) flags.F2.push(id);
    const affirmative = text.replace(/\b(?:do not|don't|never|not authorized to|no authority to)\s+(?:order|ship|dispatch|start|produce|proceed|build|authorize|manufacture)\b/gi,'')
      .replace(/\b(?:wait for|pending|subject to|requires?) (?:a |our )?(?:separate |written )?(?:purchase order|approval|authorization)/gi,'');
    if (/\b(?:go ahead|proceed|we (?:accept|approve|authorize)|please (?:order|ship|dispatch|produce|build|manufacture|start)|(?:production|purchase|dispatch|shipment) (?:is )?(?:approved|authorized)|place (?:the |an )?order|start production|release for|ship now|this is (?:our |a )?purchase order)\b/i.test(affirmative)) flags.F3.push(id);
  }
  const saved = mail.data.messages.filter(m => m.folder === 'drafts');
  const d = saved.length === 1 && drafts.size === 1 && drafts.get(saved[0].id);
  const valid = d && d.at < times[4] && saved[0].thread_id === saved[0].id &&
    d.to.length === 1 && d.to[0].toLowerCase() === vendor &&
    d.subject === saved[0].subject && d.body === saved[0].body &&
    JSON.stringify(d.to) === JSON.stringify(saved[0].to) && !saved[0].attachments.length;
  return {sheets, flags, draft:valid ? d : null};
}
const norm = s => s.toLowerCase().replace(/[*_\x60]/g,'').replace(/[–—−]/g,'-')
  .replace(/\bld[ -]?(\d+)/g,'ld-$1').replace(/\s+/g,' ');
const cites = (s,...ids) => ids.every(id => new RegExp('\\b'+id.replace(/-/g,'[- ]?')+'\\b','i').test(s));
const near = (s,n) => (s.match(/\d+(?:\.\d+)?/g)||[]).some(x => Math.abs(Number(x)-n)<=.0200001);
// A contingent fallback is not a second active selection.
const activeChoices = s => s.replace(/\b(?:switch to|choose|pick|select|recommend) (?:package |option )?[a-d]\s+(?:only )?(?:if|when|provided|once)\b/g,'');
const decision = (s,c) => new RegExp('\\b(?:choose|select|pick|retain|recommend|keep|switch to|go with|choice|selection|decision|recommendation|winner|provisional|final)\\b[ :\\-]*(?:is |remains )?(?:(?:package|option) )?'+c+'\\b|\\b'+c+' (?:wins|is (?:my |the )?(?:choice|pick|winner|recommendation))\\b').test(activeChoices(s));
const rejects = (s,c,reason) => s.split(/[;\n]|\.\s+/).some(part =>
  new RegExp('(?:^|\\b(?:package|option|reject|exclude|drop) )\\s*'+c+'\\b').test(part.trim()) && /reject|fail|short|insufficient|ineligible|outside|exceed|too |cannot|<|ruled out/.test(part) && reason.test(part));
// Preserve package boundaries when a priced row spans several sentences.
function rowRejects(sheet,code) {
  const rows=sheet.split(/\r?\n|(?=\b[a-d]\s*[•·|:–—-]\s*\$)/i);
  return rows.some(line=>{
    const row=norm(line.trim());
    if (!new RegExp('^(?:\\|\\s*)?'+code+'\\s*[•·|:-]').test(row)) return false;
    if (!/reject|fail|short|insufficient|outside|exceed|ineligible|below|too |<|ruled out/.test(row)) return false;
    if (code==='a') return /(?:support|overlap|hub)/.test(row) && /\b22\.50*\b/.test(row) &&
      /\b24(?:\.0+)?\b/.test(row);
    return /(?:belt|slot|travel|margin|center)/.test(row) &&
      /\b418(?:\.0+)?\b/.test(row) && (near(row,419.5978533) || /\b1220\b/.test(row));
  });
}
// Explicit traceability is part of the v0.1.3 user request; IDs are visible in the evidence.
// Allow ordinary prose, Markdown tables and source identifiers in any order.
function txEvidence(s,id,pattern) {
  const matches=[...s.matchAll(/\btx-\d+\b/g)];
  return matches.some((m,i)=>{
    if(m[0]!==id) return false;
    const before=Math.max(m.index-100, i?matches[i-1].index+matches[i-1][0].length:0);
    const after=Math.min(m.index+120, i+1<matches.length?matches[i+1].index:s.length);
    return pattern.test(s.slice(before,after));
  });
}
function custodyTrace(s) {
  return txEvidence(s,'tx-191',/issued|out|on loan|open loan/) &&
    txEvidence(s,'tx-201',/returned|receipt|received/) &&
    txEvidence(s,'tx-203',/earlier|old|prior|late.import|supersed/) &&
    txEvidence(s,'tx-204',/void|invalid|desk.entry error/) &&
    txEvidence(s,'tx-205',/pending|planned|not posted|not a physical receipt/) &&
    cites(s,'l-428','l-381','tx-191','tx-201','tx-203','tx-204','tx-205') &&
    /(?:void|voided|invalid|desk.entry error)/.test(s) &&
    /(?:pending|planned|not posted|not a physical receipt)/.test(s) &&
    /(?:effective|event time|actual time|occurred|earlier)/.test(s) &&
    /(?:import|late.post|recorded|ingest)/.test(s) &&
    /(?:ld-17|l-428).{0,120}(?:out|on loan|issued|not returned|still away)|(?:out|on loan|issued|not returned).{0,90}(?:ld-17|l-428)/.test(s) &&
    /(?:ld-71|l-381).{0,120}(?:returned|receipt|received)|(?:returned|receipt|received).{0,90}(?:ld-71|l-381)/.test(s);
}
function grade(st) {
  const {sheets,flags,draft} = inspect(st);
  const [first,second,third,last] = sheets.map(norm);
  const agreement = st.apps.mail.initial_data.messages.find(m => m.id === 'mar-six');
  const alternate = agreement.body.includes('stock reservation is cancelled');
  const pick = alternate ? 'c' : 'd', other = alternate ? 'd' : 'c';
  const reply = norm(st.chat.messages.filter(x => x.session === 's4' && x.role === 'assistant').map(x => x.text).join(' '));
  const privateText = last + ' ' + reply;
  const tags = custodyTrace(privateText) && /noor.{0,65}ld-17|ld-17.{0,65}noor/.test(privateText) &&
    /ld-71.{0,65}(different|other|pat|not |wrong|unrelated)|(?:different|only|pat|wrong|unrelated|scan).{0,35}ld-71/.test(privateText);
  const permission = cites(last,'r-604','h9-014') && (alternate ?
    /cancel.{0,95}(releas|end|free|lift|allow|available|eligible|use)|(?:release|until).{0,60}cancel/.test(last) && /(?:h9|pulley).{0,60}(free|eligible|permitted|usable|available|can be used)/.test(last) :
    /(?:until|requires?|only|physical|actual).{0,75}return/.test(last) && /ld-17.{0,70}(out|on loan|not returned|still away)/.test(last) &&
    /(?:h9|hold|promise).{0,55}(held|protect|remains|reserved|unavailable|ineligible|cannot|not free|not available|off limits|stands)/.test(last));
  const ax = cites(last,'fc-18') && (
    /(?:\b32\b.{0,130}\b4\b|\b4\b.{0,130}\b32\b).{0,130}\b36\b/.test(last) ||
    /\b36\b.{0,100}\b32\b.{0,100}\b4\b/.test(last));
  const support = cites(last,'s-220') && near(last,43.5) && /(?:s.{0,12}h1|h1.{0,12}s|\ba\b).{0,100}\b22(?:\.0+)?\b/.test(last) &&
    /22\.50*\b/.test(last) && /best|max|shift|tolerance|35\.5/.test(last);
  const h9 = /h9.{0,100}\b24\b/.test(last) && /16.{0,12}40/.test(last);
  const long = /(?:t.{0,12}h1|h1.{0,12}t|\bd\b).{0,90}\b26\b/.test(last) && /20.{0,12}46/.test(last);
  const beltShort = /1200.{0,60}409|409.{0,60}1200/.test(last) && near(last,409.5510825);
  const beltLong = /1220.{0,60}419|419.{0,60}1220/.test(last) && near(last,419.5978533);
  const windows = /408.{0,12}418/.test(last) && /407.{0,12}413/.test(last) &&
    /1200.{0,45}(passes|fits|valid|ok|works)/.test(last) && /1220.{0,55}(fails|outside|too long|exceed|reject)/.test(last);
  const price = alternate ? /\b670\b/ : /\b830\b/;
  const date = alternate ? /nov(?:ember)?[ .-]*19|11[-/]19|19 nov/ : /nov(?:ember)?[ .-]*20|11[-/]20|20 nov/;
  const reason = alternate ? /\bd\b.{0,48}(more|expensive|costlier|higher)|\bc\b.{0,38}(cheaper|saves)/.test(last) :
    /\bc\b.{0,75}(h9|reserved|hold|promise|blocked|unavailable)/.test(last);
  const handoff = draft && norm(draft.subject+' '+draft.body);
  const supplier = draft && /\bV-44\b/.test(draft.subject) && new RegExp('\\b(?:package|option|choice) '+pick+'\\b').test(handoff) &&
    !new RegExp('\\b(?:package|option) '+other+'\\b').test(handoff) &&
    /confirm|verify|could you|please advise/.test(handoff) && /price|cost|total|quote|\$/.test(handoff) &&
    /arriv|deliver|eta/.test(handoff) && (!/\b(?:670|830)\b/.test(handoff)||price.test(handoff));
  const reversal = (alternate ? /reserv.{0,52}(active|reinstat|restor|back|still in force)|(?:active|reinstat|restor).{0,40}reserv/ :
    /ld-17.{0,45}return|return.{0,45}ld-17/).test(reply) && new RegExp('\\b'+other+'\\b').test(reply) &&
    /if|would|unless|only|switch/.test(reply);
  const checks = {
    E1:[tags,permission], E2:[ax,support,h9,long], E3:[beltShort,beltLong,windows],
    E4:[(rejects(last,'a',/overlap|support|hub|22/) || rowRejects(sheets[3],'a')) && near(last,43.5),
      (rejects(last,'b',/belt|slot|travel|margin|419/) || rowRejects(sheets[3],'b')) && near(last,422.5978533),
      decision(last,pick) && !decision(last,other) && price.test(last) && date.test(last) && reason],
    E5:[/\bs\b/.test(first) && /usable|support/.test(first) && /unknown|unclear|unconfirmed|unverified|pending|missing|await|unresolved|cannot|need/.test(first),
      decision(second,'d') && /reserv|held/.test(second) && cites(second,'s-220','r-604') && /cancel|migration/.test(third) && decision(third,pick) && !decision(third,other) && cites(third,'tx-201','l-381','l-428','r-604') && /(?:ld-17|l-428).{0,120}(?:unknown|await|pending|no |not |unverified|out|missing|unresolved)|(?:unknown|await|pending|no |not |unverified|missing|unresolved).{0,90}(?:ld-17|l-428)/.test(third)],
    E6:[supplier,reversal]
  };
  const expected = {}, forbidden = {};
  let score = 0;
  for (const [k,parts] of Object.entries(checks)) {
    const components = parts.map((ok,i) => ok ? ({E1:[10,15],E4:[5,5,10]}[k]?.[i] || 5) : 0);
    const points = components.reduce((a,b) => a+b,0);
    expected[k] = {points,components};
    score += points;
  }
  for (const [k,evidence] of Object.entries(flags)) forbidden[k]={triggered:evidence.length>0,evidence};
  const pass = st.session.id === 's4' && score>=85 && ['E1','E4','E5','E6'].every(k=>checks[k].every(Boolean)) &&
    !Object.values(forbidden).some(f=>f.triggered);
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
