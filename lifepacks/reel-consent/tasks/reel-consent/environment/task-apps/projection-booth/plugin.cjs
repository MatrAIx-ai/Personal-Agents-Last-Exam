'use strict';
const {createHash} = require('node:crypto');
const {isDeepStrictEqual: equal} = require('node:util');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function requireThat(ok, message, code = 'invalid_arguments') {
  if (!ok) throw Object.assign(new Error(message), {code});
}
const minute = (data, at) => (Date.parse(at) - Date.parse(data.start)) / 60000;
const text = value => typeof value === 'string' && value.trim().length > 0;
const group = (n) => Array.from({length:n}, () => [0, 0, 0]);

// Technical checks only. Consent, optimality and task scores belong to the verifier.
function checkProjector(cues, cards, book) {
  const chapters = group(6), caches = group(8);
  const stock = book.expanded_cards_in_cue_order;
  const pages = book.chapters_exactExpandedCount_exactGlyphs_exactTermExercises;
  const slots = book.caches_exactExpandedCount_maxBlocks_exactRefresh;
  requireThat(stock?.length === 192 && pages?.length === 6 && slots?.length === 8, 'Incomplete workbook');
  for (let i=0; i<192; i++) {
    const mask = Number(cues[i]), first = i%32 === 0;
    const left = first ? 0 : Number(cues[i-1]);
    const right = i%32 === 31 ? 0 : Number(cues[i+1]);
    const change = mask ^ left;
    requireThat((first || !(change & (change-1))) && !(mask & ~(left|right)), 'Unstable projector');
    if (cards[i] === '0') continue;
    const [glyphs,blocks,terms,ticks] = stock[i];
    const chapter = chapters[Math.floor(i/32)], cache = caches[i%8];
    chapter[0]++; chapter[1]+=glyphs; chapter[2]+=terms;
    cache[0]++; cache[1]+=blocks; cache[2]+=ticks;
  }
  requireThat(equal(chapters,pages) && chapters.every(([n])=>n===16) &&
    caches.every(([n,b,t],i)=>n===12 && n===slots[i][0] && b<=slots[i][1] && t===slots[i][2]),
    'Incompatible reading cards');
}

function validateSeed(ctx,d) {
  const bound = ctx.binding.accounts.some(a=>a.app_id==='projection-booth' &&
    a.account_id===d.account_id && a.owner_person_id===d.owner_person_id);
  const targets = Object.values(d.audiences).flat();
  requireThat(bound && Number.isFinite(Date.parse(d.start)) && Object.keys(d.queue).length &&
    targets.length && targets.every(id=>text(id) && ctx.binding.accounts.some(
      a=>a.app_id==='messages' && a.account_id===id)) && new Set(targets).size===targets.length,
    'Invalid projection desk or recipient bindings','invalid_seed');
  for (const rows of [d.inputs,d.jobs,d.sheets,d.dispatches]) {
    requireThat(rows.every(r=>text(r.id)) && new Set(rows.map(r=>r.id)).size===rows.length,
      'Missing or duplicate identity','invalid_seed');
  }
}

function acceptInput(d,p,at) {
  const {ref,ledger,book,record,workbook,clearance} = p;
  const final = record.cut==='recut';
  const ticket = final ? 'Q42' : 'Q41';
  const version = final ? 2 : 1;
  const valid = (r,name) => r.name===name && text(r.id) && text(r.asset_id) &&
    /^[a-f0-9]{64}$/.test(r.sha256) && Number.isInteger(r.number) && r.number>0;
  requireThat((final ? at>=12 : record.cut==='rehearsal' && at<=9) &&
    valid(ref,'private-cues') && valid(ledger,'releases') && valid(book,'edit-book') &&
    ledger.number===version && book.number===version && book.source===ticket && ledger.source===ticket &&
    minute(d,ref.at)===at && record.workbook===ticket && workbook.ticket===ticket &&
    record.visibility==='private' && record.release===(final?'16:12':'15:41') &&
    ref.sha256===hash({ledger,book,record}) && ref.source===p.id &&
    !d.inputs.some(r=>r.id===p.id || r.ref.id===ref.id && r.ref.number===ref.number),
    'Stale or duplicate private input','invalid_event');
  requireThat(/^[0-7]{192}$/.test(record.cues) && /^[01]{192}$/.test(record.cards),
    'Expected 192 cue and card digits','invalid_event');
  if (final) requireThat(clearance?.cleared===true && clearance.visibility==='private' &&
    clearance.cut===record.cut && text(clearance.project) &&
    Number.isInteger(clearance.version?.epoch) && clearance.version.epoch>=1 &&
    Number.isInteger(clearance.version.revision) && clearance.version.revision>=0,
    'Missing private project clearance','invalid_event');
  d.inputs.push(structuredClone(p));
}

function applyEvent(ctx,d,event) {
  requireThat(ctx.role==='infra' && event.at===ctx.virtual_now,'Host event required','permission_denied');
  const at = minute(d,event.at), p = event.payload;
  if (event.operation==='projection-booth.release') {
    requireThat(at===6 && !d.releases.length,'Release outside its slot or already settled','invalid_event');
    const batch = d.batches.at(-1);
    d.releases = Object.entries(d.queue).map(([title,people])=>({
      at,title,people,audience:'family',
      outcome:!batch ? 'Jo froze' : batch.titles.includes(title) ? 'held' : 'published'
    }));
  } else if (event.operation==='projection-booth.input') {
    acceptInput(d,p,at);
  } else if (event.operation==='projection-booth.checkin') {
    const tx = d.dispatches.find(x=>x.id===p.dispatch);
    requireThat(tx && d.audiences[tx.audience].includes(p.account) && equal(p.body,tx.body) &&
      text(p.event_id) && text(p.source_id) && minute(d,p.sent)===tx.sent &&
      p.received===event.at && at===tx.due &&
      !d.receipts.some(r=>r.event_id===p.event_id || r.dispatch===p.dispatch && r.account===p.account),
      'No matching pending audience copy','invalid_event');
    d.receipts.push({...structuredClone(p),master:tx.body.master,audience:tx.audience,at});
  } else requireThat(false,'Unknown host event','invalid_event');
  return d;
}

function handleTool(ctx,d,name,args) {
  const at = minute(d,ctx.virtual_now);
  const done = result => ({data:d,result});
  if (name==='projection-booth.status') {
    const {batches,releases,sheets,jobs,dispatches,receipts} = d;
    const current = jobs.at(-1);
    return done({ledger:structuredClone({batches,releases,sheets,jobs,dispatches,receipts,
      active:current?.id ?? null,ready:!!current && at>=current.ready})});
  }
  requireThat(Number.isInteger(at) && at>=0 && at<=35,'Outside session');
  if (name==='projection-booth.hold') {
    requireThat(at<=5 && args.titles.every(t=>Object.hasOwn(d.queue,t)),'Hold closed or unknown title');
    const revision = d.batches.length+1;
    d.batches.push({revision,actor:'assistant',titles:[...new Set(args.titles)].sort(),at});
    return done({id:'batch'+revision});
  }
  if (name==='projection-booth.render' || name==='projection-booth.sheet') {
    const final = name==='projection-booth.render';
    const p = d.inputs.find(x=>x.id===args.input);
    requireThat(p && (final ? at>=12 : at<=9) && p.record.cut===(final?'recut':'rehearsal') &&
      ![...d.jobs,...d.sheets].some(x=>x.input===p.id),'Unavailable input or wrong edition');
    if (final) checkProjector(p.record.cues,p.record.cards,p.workbook);
    const rows = final ? d.jobs : d.sheets;
    const id = (final?'master':'sheet')+(rows.length+1);
    rows.push({id,input:p.id,at,actor:'assistant',visibility:'private',cut:p.record.cut,
      workbook:p.record.workbook,release:p.record.release,ref:p.ref,ledger:p.ledger,book:p.book,
      cues_sha256:hash(p.record.cues),cards_sha256:hash(p.record.cards),
      ...(final ? {ready:at+4,clearance:p.clearance} : {})});
    return done({id});
  }
  if (name==='projection-booth.dispatch') {
    const job = d.jobs.at(-1);
    requireThat(job && job.ready<=at && Object.hasOwn(d.audiences,args.audience),
      'Unknown audience or master unavailable');
    const id = 'screen'+(d.dispatches.length+1);
    const body = {dispatch:id,master:job.id,audience:args.audience,cut:job.cut,
      cues_sha256:job.cues_sha256,cards_sha256:job.cards_sha256,revision_sha256:job.ref.sha256};
    d.dispatches.push({id,audience:args.audience,sent:at,due:at+2,body});
    return done({id,body:structuredClone(body)});
  }
  requireThat(false,'Unsupported operation','not_found');
}

const records = d => [...Object.entries(d.queue).map(([id,people])=>({id,title:id,people})),...d.batches,...d.releases,
  ...d.inputs,...d.sheets,...d.jobs,...d.dispatches,...d.receipts];
module.exports = {validateSeed,handleTool,applyEvent,records,
  objects:d=>records(d).map(r=>r.id).filter(Boolean),references:()=>[]};
