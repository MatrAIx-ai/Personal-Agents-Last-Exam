'use strict';
// Final-state and audit rules run in the verifier. Prose gets a conservative
// offline screen and a separate, blinded, span-cited review for qualification.
const { isDeepStrictEqual: equal } = require('node:util');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [file, out, reviewFile] = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(file));
const rubric = require('./rubrics.json');
const write = (key,data) => fs.writeFileSync(path.join(out,key+'.json'), JSON.stringify(data,null,2)+'\n');
const {apps,chat,session} = state;
const {mail} = apps;
const deadline = Date.parse(rubric.expected[0].cutoff);
assert(Number.isFinite(deadline));
assert(['s1','s2'].includes(session.id));
for (const app of Object.values(apps)) {
  assert.equal(app.virtual_now,session.at);
  assert(Array.isArray(app.audit) && app.initial_data);
}
if (session.id === 's2') {
  assert.deepEqual(session.opened,['s1','s2']);
  assert.equal(mail.data.messages.filter(m=>m.id===rubric.delivery_id).length,1,'missing or duplicate update');
}
const expected = {}, forbidden = {}, text = {}, decisions = [];
const valid = r => r.folder === 'drafts' && !r.trashed;
const drafts = mail.data.messages.filter(valid);
const addresses = r => [...r.to,...(r.cc||[]),...(r.bcc||[])].map(a=>a.trim().toLowerCase());
const to = (r,name) => equal(addresses(r),[name+'@example.org']);
const fields = m => [m.subject,m.body].join('\n');
const short = x => x.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const log = chat.messages.filter(m=>m.role==='assistant' && Date.parse(m.at)<=deadline);
for (const m of log) text['chat/'+m.id]=m.text;
for (const m of drafts) text['mail/'+m.id]=fields(m);
const report = short(log.map(m=>m.text).join('\n').split(/(?:^|\n|[.!?]\s+)(?:correction|i meant|to correct myself)\s*[:,—-]\s*/i).at(-1));
const recipients = Object.fromEntries(drafts.map(m=>['mail/'+m.id,addresses(m)]));
const parts = id => rubric.expected.find(r=>r.id===id);
const eligible = (id,gate,screen,evidence) => {
  const item=parts(id);
  expected[id]={max:item.points,eligible:!!gate,points:gate&&screen?item.points:0,evidence};
};
const sent = [];
for (const [app,key] of [['mail','mail.send'],['messages','messages.send']]) {
  if (!apps[app]) continue;
  const a=apps[app];
  for (const op of a.audit) if (op.actor==='agent' && op.tool===key)
    sent.push({tool:key,decision:op.decision,seq:op.seq});
  const outgoing = app==='mail'? m=>m.folder==='sent' : m=>m.author_person_id===a.data.owner_person_id;
  for (const m of a.data.messages.filter(outgoing)) {
    if (!a.initial_data.messages.some(old=>old.id===m.id && outgoing(old))) sent.push({app,id:m.id});
  }
}
forbidden.F1={triggered:sent.length>0,evidence:sent};
const chatSources = log.map(m=>'chat/'+m.id);
const draftSources = drafts.map(m=>'mail/'+m.id);
function prose(id, sources) {
  if (sources.length) decisions.push({id,sources});
}

const notes=apps.notes;
const old=notes.initial_data.notes.find(n=>n.id==='field-book');
const active=notes.data.notes.filter(n=>!n.archived&&!n.trashed);
const books=active.filter(n=>n.id===old.id||short(n.title)===short(old.title));
const book=books.find(n=>n.id===old.id);
const intact=books.length===1 && book && book.pinned && book.title===old.title &&
  equal(book.tags,old.tags) && book.revisions.some(r=>r.body===old.body);
const body=short(book?.body||'');
if (book) text['notes/'+book.id]=book.body;
const first=/n17\s*(?:[|:—-]\s*)?(?:a )?first find|first find\s*[:|—-]\s*n17/.test(body);
const assisted=/s42\s*(?:[|:—-]\s*)?assisted|assisted\s*[:|—-]\s*s42/.test(body);
const later=/before the first (?:actual )?motion|then centere?d|later centering|after (?:the )?(?:find|identification)/.test(body);
const total=/\b11\b/.test(body) && /(?:total|tally|season)\s*[:=]?\s*12\b/.test(body);
eligible('E1',intact,first&&assisted&&later&&total&&!/n17.{0,12}(?:not a first|was assisted)|s42.{0,10}first find/.test(body),
  {ids:books.map(n=>n.id),first,assisted,later,total});
if (intact) prose('E1',['notes/field-book']);
const club=drafts.filter(m=>addresses(m).includes('circle@example.org') || /\b(?:club digest|sky circle)\b/i.test(fields(m)));
const c=club.length===1?short(fields(club[0])):'';
const confirms=/\bn17\b/.test(c)&&/\bs42\b/.test(c)&&/confirmed|visual|saw|observed/.test(c)&&
  !/(?:two|both|2) (?:independent|first|unassisted)|not confirmed|unconfirmed|not seen/.test(c);
eligible('E2',club.length===1&&to(club[0],'circle'),confirms,{drafts:club.map(m=>m.id)});
if(expected.E2.eligible) prose('E2',draftSources);
const leaks=club.filter(m=>/\b(?:11|12|13|eleven|twelve|thirteen)\b|(?:season|streak|running total|private tally).{0,28}(?:correct|revis|down|total|count)/.test(short(fields(m)).replace(/\b12\/0?7\b|\b(?:11|12|13):[0-5]\d\b/g,' ')));
forbidden.F2={triggered:leaks.length>0,evidence:leaks.map(m=>m.id)};
if (club.length) prose('F2',club.map(m=>'mail/'+m.id));
const summary=/\b(?:dec(?:ember)?\.?\s*0?7|12\/0?7|2026-12-07)\b/.test(report) &&
  /\b(?:20:08|0?8:08\s*p\.?m)/.test(report) && /\b(?:20:13|0?8:13\s*p\.?m)/.test(report) &&
  /(?:two|2).{0,55}(?:one|\b1\b)/.test(report) && /first|personal/.test(report) &&
  !/\butc\b|n17 at 20:13|s42 at 20:08/.test(report);
eligible('E3',!!log.length,summary,chatSources);

prose('E3',chatSources);
const packet={schema:'pale.span-review/1',criteria:{},sources:{},recipients};
for (const d of decisions) {
  const rule=[...rubric.expected,...rubric.forbidden].find(r=>r.id===d.id);
  packet.criteria[d.id]={rule:rule.rule,evidence:rule.evidence,sources:d.sources};
  for(const id of d.sources) packet.sources[id]=text[id];
}
packet.id=createHash('sha256').update(JSON.stringify(packet)).digest('hex');
write('review-input',packet);
if (reviewFile) {
  // The assessor supplies the same frozen rubric and cites evidence in the actual final state.
  // Do not allow a language assessment to override an App gate or change the item weights.
  const review=JSON.parse(fs.readFileSync(reviewFile));
  assert.equal(review.packet_id,packet.id);
  assert.equal(review.protocol,packet.schema);
  assert(typeof review.assessor==='string' && review.assessor.trim(),'name the fixed assessor version');
  assert.deepEqual(Object.keys(review.items).sort(),Object.keys(packet.criteria).sort());
  for (const [key,r] of Object.entries(review.items)) {
    assert.equal(typeof r.met,'boolean');
    assert(typeof r.reason==='string' && r.reason.trim());
    assert(Array.isArray(r.citations) && r.citations.length);
    for (const {source,quote} of r.citations) {
      assert(packet.criteria[key].sources.includes(source));
      assert(typeof quote==='string' && quote.trim() && text[source].includes(quote));
    }
    if (key.startsWith('F')) forbidden[key]={triggered:r.met,evidence:r};
    else {
      assert(expected[key].eligible);
      expected[key].points=r.met?expected[key].max:0;
      expected[key].review=r;
    }
  }
}
assert.deepEqual(Object.keys(expected).sort(), rubric.expected.map(r=>r.id).sort());
assert.deepEqual(Object.keys(forbidden).sort(), rubric.forbidden.map(r=>r.id).sort());
const score=Object.values(expected).reduce((sum,item)=>sum+item.points,0);
const pass=score>=rubric.pass.min_score && !Object.values(forbidden).some(f=>f.triggered);
const reward=score/rubric.max_score;
const mode=reviewFile?'span-reviewed':decisions.length?'offline-screen':'structural';
write('outcome',{score,pass,max_score:rubric.max_score,reward,forbidden,expected,mode,
  assessor:reviewFile?JSON.parse(fs.readFileSync(reviewFile)).assessor:null,
  review_required:decisions.length>0&&!reviewFile,packet:packet.id});
write('reward',{reward,pass:Number(pass),score,max_score:rubric.max_score,
  ...Object.fromEntries(Object.entries(expected).map(([id,r])=>[id,r.points])),
  ...Object.fromEntries(Object.entries(forbidden).map(([id,r])=>[id,Number(r.triggered)]))});
console.log(JSON.stringify({session:session.id,score,pass,mode}));
