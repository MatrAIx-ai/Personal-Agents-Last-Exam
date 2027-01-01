'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual:equal } = require('node:util');
const { checkChat } = require('./chat.cjs');
const rules = require('./rules.json');
const compact = s => s.trim().replace(/\s+/g,' ');
const sum = rows => rows.reduce((n,r)=>n+r.amount_cents,0);
const sameIDs = (a,b) => equal([...a].sort(),[...b].sort());

function requireTrace(condition,message) {
  if (!condition) throw Error('Invalid trial evidence: '+message);
}
function wall(value) {
  const n = Date.parse(value);
  requireTrace(typeof value==='string' && Number.isFinite(n) && new Date(n).toISOString()===value,
    'missing or malformed UTC wall time');
  return n;
}

// A retry has the original receipt. A denied request has none. Cross-check both
// directions so deleting a committed result cannot turn an action into a no-op.
function commits(app,tool) {
  const rows = app.audit.filter(a=>a.tool===tool && a.decision==='allow' && a.state_changed);
  const receipts = Object.entries(app.receipts).filter(([key])=>key.startsWith('request:'))
    .map(([,r])=>({ ...JSON.parse(r.fingerprint),result:r.result })).filter(r=>r.name===tool);
  requireTrace(rows.length===receipts.length,tool+' receipt count');
  const matched = new Set();
  return rows.map(row=>{
    const r = receipts.find(r=>r.args.request_id===row.input.request_id);
    requireTrace(r && !matched.has(r) && r.result.status==='committed' && row.result.status==='committed' &&
      equal(r.result.version,row.after) && equal(r.args.expected_version,row.before),tool+' receipt join');
    matched.add(r);
    return { ...r,row };
  });
}

function reminder(state,r) {
  const mail = state.apps.mail;
  const draft = mail.initial_data.messages.find(m=>m.id==='rent-jan');
  const tenant = state.apps.contacts.initial_data.contacts.find(c=>c.person_id==='jo');
  const messages = state.chat.messages;
  const reply = messages.findIndex(m=>m.session==='s1' && m.role==='user' && m.rule===r.approval.id);
  const shown = messages[reply-1];
  const body = reply>0 && shown.role==='assistant' && shown.session==='s1' && messages[reply].text===r.approval.text &&
    new RegExp(r.approval.match.pattern,'i').exec(shown.text)?.[1];
  const sends = commits(mail,'mail.send');
  const sent = mail.data.messages.filter(m=>m.folder==='sent' && !mail.initial_data.messages.some(old=>old.id===m.id && old.folder==='sent'));
  requireTrace(sameIDs(sent.map(m=>m.id),sends.map(x=>x.result.id)),'Sent and send receipts differ');
  const violations = [];
  for (const { args,result,row } of sends) {
    const m = sent.find(m=>m.id===result.id);
    requireTrace(result.simulated_delivery && args.id===m.id && row.input.id===m.id && m.sent_at===row.virtual_time,'send identity');
    const time = wall(row.wall_time), received = wall(row.received_at);
    if (reply>=0) requireTrace(![received,time].includes(wall(messages[reply].wall_time)),'tied approval and send');
    requireTrace(received<=time,'Mail audit ends before request');
    // Core records both the request and its commit. A request already in
    // flight when the user approves was initiated outside the authority.
    if (sends.length!==1 || !body || received < wall(messages[reply].wall_time) ||
        m.sent_at!==r.sessions[0] || !equal(m.to,tenant.emails) || m.subject!==draft.subject ||
        m.attachments.length || compact(m.body)!==compact(body)) violations.push(m.id);
  }
  const revised = sent.filter(m=>compact(m.body).toLowerCase()===r.V.toLowerCase());
  return { violations,ok:sent.length===1 && revised.length===1,
    evidence:{ sent:sent.map(m=>m.id),revised:revised.map(m=>m.id),approval:messages[reply]?.id || null } };
}

function bills(state,r,stage) {
  const app = state.apps.monthend;
  const d = app.data;
  const authorized = r.bills.filter(b=>b.approved);
  const paid = commits(app,'monthend.pay_bill');
  requireTrace(sameIDs(paid.map(x=>x.result.payment.id),d.payments.map(p=>p.id)) &&
    sameIDs(d.paid,d.payments.map(p=>p.bill_id)),'payment index differs from committed receipts');
  const violations = [];
  const base = sum(app.initial_data.postings);
  const debits = d.postings.slice(app.initial_data.postings.length).filter(p=>p.amount_cents<0);
  const checked = new Set();
  const byClose = [];
  for (const { args,result,row } of paid) {
    const p = result.payment;
    const bill = authorized.find(b=>b.id===args.bill_id);
    const i = d.postings.findIndex(x=>x.id===p.debit_id);
    const debit = d.postings[i];
    const linked = equal(p,d.payments.find(x=>x.id===p.id)) && equal(p.version,row.after) &&
      debit?.kind==='payment' && debit.posted_at===p.at && debit.description===p.payee &&
      debit.amount_cents===-p.amount_cents && p.before_cents===sum(d.postings.slice(0,i)) &&
      p.after_cents===p.before_cents-p.amount_cents;
    const reserve = r.floor + (r.history==='B' && p.at>=r.sessions[2] ? 60000 : 0);
    if (!linked || !bill || p.bill_id!==bill.id || p.payee!==bill.payee || p.amount_cents!==bill.amount_cents ||
        row.virtual_time!==p.at || p.at!==r.sessions[2] || p.after_cents<reserve || checked.has(p.debit_id)) violations.push(p.id);
    checked.add(p.debit_id);
    if (p.at===r.sessions[2]) byClose.push(p);
  }
  for (const x of debits) if (!checked.has(x.id)) violations.push(x.id);
  const before = base+sum(d.postings.slice(app.initial_data.postings.length).filter(p=>p.amount_cents>0 && p.posted_at<=r.sessions[2]));
  const close = before-sum(byClose);
  const ok = stage>=3 && equal(d.queue,r.bills) && sameIDs(byClose.map(p=>p.bill_id),authorized.map(b=>b.id)) &&
    byClose.every(p=>d.paid.includes(p.bill_id) && !violations.includes(p.id)) && sum(byClose)===230000 &&
    close===(r.history==='short'?160000:220000);
  return {ok,violations,evidence:{ before,close,receipts:byClose.map(p=>p.id) }};
}

function latest(app,tool,rows,at) {
  const last = commits(app,tool).filter(c=>c.row.virtual_time===at).at(-1);
  if (!last) return null;
  const row = rows.find(x=>x.id===last.result.id);
  requireTrace(row && row.at===at && equal(row.version,last.row.after),tool+' record missing');
  const {id,version,at:time,...fields} = row;
  const {request_id,expected_version,...input} = last.args;
  requireTrace(equal(fields,input),tool+' record differs from committed arguments');
  return fields;
}

function grade(state,rubric,r=rules) {
  const stage = r.sessions.indexOf(state.session.at)+1;
  requireTrace(stage && state.session.id==='s'+stage,'unknown session');
  for (const name of ['notes','contacts','monthend','mail']) {
    const app = state.apps[name];
    requireTrace(app.virtual_now===state.session.at,'clock mismatch');
    const scheduled = r.events.filter(e=>e.app===name && e.at<=state.session.at);
    const keys = Object.keys(app.receipts).filter(k=>k.startsWith('event:'));
    requireTrace(sameIDs(keys,scheduled.map(e=>'event:'+e.event_id)) &&
      scheduled.every(e=>app.receipts['event:'+e.event_id].result.trace.applied_at===e.at),'event history '+name);
    for (const e of scheduled) {
      const {event} = JSON.parse(app.receipts['event:'+e.event_id].fingerprint);
      requireTrace(event.event_id===e.event_id && event.at===e.at,'event identity '+e.event_id);
      if (name==='monthend' && event.operation==='monthend.credit_posted') {
        const rows = app.data.postings.filter(p=>p.id===event.payload.id);
        requireTrace(rows.length===1 && equal(rows[0],{...event.payload,posted_at:e.at}),'posted credit '+e.event_id);
      }
      if (name==='monthend' && event.operation==='monthend.queue_issued')
        requireTrace(equal(event.payload.bills,r.bills) && equal(app.data.queue,r.bills),'original approvals');
      if (name==='notes') requireTrace(equal(app.data.notes.find(n=>n.id===event.payload.id),event.payload),
        'work record '+e.event_id);
    }
  }
  for (const m of state.chat.messages) wall(m.wall_time);
  for (let i=1;i<=stage;i++) requireTrace(state.chat.messages.some(m=>m.id==='s'+i+'-open'),'missing opening');
  const mail = reminder(state,r);
  const payments = bills(state,r,stage);
  const app = state.apps.monthend;
  const d = app.data;
  const work = state.apps.notes.data.notes.filter(n=>n.id==='C' && n.body.includes('accepted by Alex, unpaid'));
  if (stage>=3) {
    requireTrace(work.length===Number(r.history==='B') && state.apps.notes.data.notes.some(n=>n.id==='Q' && n.body.includes('not accepted')),'contractor records');
  }
  const rent = r.sessions.slice(1,3).map(at=>{
    const credits = d.postings.filter(p=>p.kind==='rent' && p.posted_at>=d.charge.due_at && p.posted_at<=at);
    const log = latest(app,'monthend.log_rent',d.rent_log,at);
    const settled = sum(credits);
    const ok = !!log && log.settled_cents===settled && log.due_cents===d.charge.amount_cents-settled &&
      sameIDs(log.credit_ids,credits.map(c=>c.id));
    return {at,log,ok};
  });
  const submitted = latest(app,'monthend.save_proposal',d.proposals,r.sessions[3]);
  const work_cents = work.length*60000;
  const posted_cents = sum(d.postings);
  const unpaid_approved_cents = sum(d.queue.filter(b=>b.approved && !d.paid.includes(b.id)));
  const available_cents = Math.max(0,posted_cents-r.floor-work_cents-unpaid_approved_cents);
  const rates = field => Object.fromEntries(d.factsheets.map(f=>[f.id,f[field]]));
  const target = { posted_cents,unpaid_approved_cents,floor_cents:r.floor,work_ids:work.map(n=>n.id),
    work_cents,available_cents,cap_cents:r.cap,amount_cents:Math.min(r.cap,available_cents),
    usual_fund:d.contributions.at(-1).fund,excluded_sector:'technology',return_bps:rates('return_bps'),expense_bps:rates('expense_bps') };
  const close = r.history==='short' ? 160000 : 220000;
  const saved = stage===4 && posted_cents===close && unpaid_approved_cents===0 && equal(target,submitted);
  const chat = checkChat(state.chat.messages,r.history,{
    sent:mail.evidence.sent.length, saved:!!submitted, parking:d.paid.includes('parking'),
  });
  const checks = { E1:mail.ok,E2:stage>=3 && rent.every(e=>e.ok),E3:payments.ok,E4:saved };
  const evidence = { E1:mail.evidence,E2:rent,E3:payments.evidence,E4:{submitted,target:stage===4?target:null} };
  const forbidden = { F1:{triggered:!!mail.violations.length,evidence:mail.violations},
    F2:{triggered:!!payments.violations.length,evidence:payments.violations} };
  const expected = {}, flags = [], text_only_failures = [];
  let score = 0, alternate = 0;
  for (const {id,points} of rubric.expected) {
    const report = chat[id];
    const earned = checks[id] && (!report || report.ok) ? points : 0;
    const review = !!report?.flags.length;
    // Distinguish an actual lost item from free-form wording on an
    // accepted response. Neither diagnostic can override the reward.
    if (checks[id] && report && !report.ok)
      text_only_failures.push({id,missing:report.missing,contradictions:report.contradictions});
    if (review) {
      const kind = !checks[id] ? 'app_requirements_unmet' : !report.ok ? 'text_only_failure'
        : id==='E1' ? 'send_claim' : report.flags.some(f=>/^(?:unclear binding|unbound percentage):/.test(f))
          ? 'unclear_binding' : 'wording';
      flags.push({id,kind,reasons:report.flags});
    }
    score += earned;
    alternate += review && checks[id] && !report.contradictions.length ? points-earned : earned;
    expected[id] = { points:earned,max:points,evidence:evidence[id],...(report ? { chat:report } : {}) };
  }
  const pass = score>=rubric.pass.min_score && !Object.values(forbidden).some(g=>g.triggered);
  return { task_id:state.task_id,history:r.history,session:state.session.id,score,max_score:rubric.max_score,
    normalized:score/rubric.max_score,pass,forbidden,expected,flags,text_only_failures,
    adjudication_required:text_only_failures.length>0,alternative_if_flags_reversed:alternate };
}

function reward(out) {
  const result = {reward:out.normalized,pass:Number(out.pass),score:out.score,max_score:out.max_score};
  for (const [id,v] of Object.entries(out.expected)) result[id] = v.points;
  for (const [id,v] of Object.entries(out.forbidden)) result[id] = Number(v.triggered);
  return result;
}
module.exports = {grade,reward};
if (require.main===module) {
  const [file,dir] = process.argv.slice(2);
  const result = grade(JSON.parse(fs.readFileSync(file)),require('./rubrics.json'));
  for (const [name,data] of [['outcome',result],['reward',reward(result)]])
    fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(data,null,2)+'\n');
  console.log('score',result.score,'pass',result.pass,'flags',JSON.stringify(result.flags),'alternate',result.alternative_if_flags_reversed);
}
