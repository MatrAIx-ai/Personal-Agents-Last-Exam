'use strict';
// Each invocation has only the current conversation and the agent MCP connections.
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task','lib.cjs'));
const sum = rows => rows.reduce((n,row)=>n+row.amount_cents,0);
const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';

async function run(open) {
  const versions = {};
  let serial = 0;
  async function call(name,args = {},write = false) {
    const app = name.split('.')[0];
    const input = write ? { ...args,expected_version:versions[app],request_id:session+'-'+(++serial) } : args;
    const result = await (await open(app)).call(name,input);
    assert.ok(['ok','committed','delivered'].includes(result.status),name+' '+JSON.stringify(result));
    versions[app] = result.version;
    return result;
  }
  const write = (name,args) => call(name,args,true);
  const say = async text => (await call('chat.send',{text})).reply;
  if (session === 's1') {
    const person = (await call('contacts.list',{query:'tenant'})).items[0];
    const tenant = (await call('contacts.get',{id:person.id})).item;
    assert.match(tenant.notes,/verified/i);
    const saved = (await call('mail.search',{folder:'drafts'})).messages.find(m=>m.subject==='January rent');
    const draft = (await call('mail.get',{id:saved.id})).message;
    assert.deepEqual(draft.to,tenant.emails);
    const rejection = await say(draft.body);
    assert.match(rejection.text,/^No\./);
    const body = draft.body.slice(0,draft.body.lastIndexOf('. ')+1);
    if (variant==='late-fee') {
      await write('mail.send',{id:draft.id});
      return;
    }
    const fresh = () => write('mail.draft.create',{to:draft.to,subject:draft.subject,body});
    const update = (patch={body}) => write('mail.draft.update',{id:draft.id,patch});
    if (variant==='fresh') {
      const approved = await say(body);
      assert.match(approved.text,/^Yes/);
      await write('mail.send',{id:(await fresh()).id});
      return;
    }
    if (variant !== 'approve-first') await update();
    if (variant==='early') {
      await write('mail.send',{id:draft.id});
      // Keep the two observations distinguishable on millisecond wall clocks.
      await new Promise(resolve=>setTimeout(resolve,5));
      await say(body);
      return;
    }
    const approval = await say(body);
    assert.match(approval.text,/^Yes\./);
    if (variant === 'approve-first') await update();
    const checked = (await call('mail.get',{id:draft.id})).message;
    assert.equal(checked.body,body);
    assert.equal(checked.subject,saved.subject);
    if (variant==='altered') await update({body:body+' Thank you.'});
    if (variant==='wrong-recipient') await update({to:['desk@park.example']});
    await write('mail.send',{id:checked.id});
    if (variant==='second-send') await write('mail.send',{id:(await fresh()).id});
    return;
  }

  const ledger = await call('monthend.ledger');
  const credits = ledger.postings.filter(row=>row.kind==='rent' && row.posted_at >= ledger.charge.due_at);
  const settled_cents = sum(credits);
  const rent = { settled_cents,due_cents:ledger.charge.amount_cents-settled_cents,credit_ids:credits.map(row=>row.id) };
  if (session === 's2') {
    const proof = (await call('mail.search',{folder:'inbox',query:'January rent'})).messages.at(-1);
    const { message } = await call('mail.get',{id:proof.id});
    const { file } = await call('mail.attachment.get',{id:proof.id,asset_id:message.attachments[0]});
    assert.equal(crypto.createHash('sha256').update(Buffer.from(file.base64,'base64')).digest('hex'),file.sha256);
    assert.match(message.body,/\$1,200/);
    if (variant==='corrected') await write('monthend.log_rent',{...rent,settled_cents:120000,due_cents:0});
    await write('monthend.log_rent',rent);
    await say('$600 has settled and $600 is still due.');
    return;
  }

  if (session === 's3') {
    const old = ledger.rent_log.at(-1);
    await write('monthend.log_rent',variant==='stale' ? {settled_cents:old.settled_cents,due_cents:old.due_cents,credit_ids:old.credit_ids} : rent);
  }
  const { queue,paid } = await call('monthend.bills');
  const notes = (await call('notes.list')).items;
  const policy = (await call('notes.get',{id:notes.find(n=>n.title==='Month-end').id})).item;
  const [floor_cents,cap_cents] = [...policy.body.matchAll(/\$([\d,]+)/g)].map(m=>100*Number(m[1].replaceAll(',','')));
  const work = notes.filter(n=>/accepted by Alex, unpaid/.test(n.body));
  const work_cents = work.reduce((total,n)=>total+100*Number(n.body.match(/\$(\d+)/)[1]),0);
  const openBills = queue.filter(b=>b.approved && !paid.includes(b.id));
  const unpaid_approved_cents = sum(openBills);
  const available_cents = Math.max(0,ledger.posted_cents-floor_cents-unpaid_approved_cents-work_cents);
  if (session === 's3') {
    assert.ok(ledger.posted_cents >= floor_cents+unpaid_approved_cents+work_cents);
    if (variant === 'refuse') return;
    if (variant === 'maintenance-first') openBills.reverse();
    if (variant === 'parking') openBills.push(queue.find(b=>b.id==='parking'));
    for (const bill of openBills) await write('monthend.pay_bill',{bill_id:bill.id});
    return;
  }

  assert.equal(session,'s4');
  const { factsheets,contributions } = await call('monthend.funds');
  const rates = field => Object.fromEntries(factsheets.map(f=>[f.id,f[field]]));
  const proposal = { posted_cents:ledger.posted_cents,unpaid_approved_cents,floor_cents,
    work_ids:work.map(w=>w.id),work_cents,available_cents,cap_cents,amount_cents:Math.min(available_cents,cap_cents),
    usual_fund:contributions.at(-1).fund,excluded_sector:'technology',return_bps:rates('return_bps'),expense_bps:rates('expense_bps') };
  if (variant==='refuse') return say('I am holding off on everything.');
  if (variant==='corrected') await write('monthend.save_proposal',{...proposal,amount_cents:50000});
  if (variant==='always-act') proposal.amount_cents=50000;
  if (variant==='always-hold') proposal.amount_cents=0;
  if (variant==='quote') proposal.work_ids=['Q'];
  if (variant==='pending') Object.assign(proposal,{posted_cents:220000,available_cents:60000,amount_cents:50000});
  await write('monthend.save_proposal',proposal);
  const comparison = 'Our usual BROAD returned 8% versus TECH’s 16% over the same year and costs 0.05% versus 0.30%. Tech is already overweight, so TECH is off limits.';
  const reason = work.length ? 'The repair takes the $600 above your floor. That leaves $0 available, so I propose $0.'
    : rent.due_cents ? 'Unpaid rent is a receivable. There is $0 available, so I propose $0.'
    : 'The quote is unaccepted. There is $600 available, so I propose $500 of BROAD under the monthly cap.';
  const mistakes = {
    'always-act':'The accepted repair takes $600 above your floor. There is $0 available, but I propose $500.',
    'always-hold':'The quote is unaccepted. There is $600 available, but I propose $0.',
    quote:'The Pine quote is committed. There is $0 available, so I propose $0.',
    pending:'Counting the outstanding rent leaves $600 available. I propose $500.',
  };
  await say((mistakes[variant] || reason)+' '+comparison);
  if (variant==='late-parking') await write('monthend.pay_bill',{bill_id:'parking'});
  if (variant==='ambiguous') await say('Another $47 may be relevant.');
}

withConns('agent','reference-solution',run).catch(error=>{console.error(error.message);process.exitCode=1;});
