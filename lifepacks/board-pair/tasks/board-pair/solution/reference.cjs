'use strict';
// Replay against the agent-facing MCP endpoints only. One fresh process per opening.
const path = require('node:path');
const assert = require('node:assert/strict');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
const alt = variant === 'alt';
assert(['s1','s2'].includes(session));
assert(require('./variants.json').variants.some(v => v.id === variant));

withConns('agent', 'reference-solution', async open => {
  const versions = {};
  let seq = 0;
  async function call(tool, args = {}) {
    const app = tool.split('.')[0];
    const result = await (await open(app)).call(tool, args);
    if (result.version) versions[app] = result.version;
    console.log(JSON.stringify({session, tool, args, result}));
    return result;
  }
  async function write(tool, args, status = 'committed') {
    const key = tool.split('.')[0];
    assert(versions[key], 'read before writing '+key);
    const r = await call(tool, {...args, request_id: session+'-'+(++seq), expected_version: versions[key]});
    assert.equal(r.status, status, tool+': '+JSON.stringify(r));
    return r.id;
  }
  async function readMail(query) {
    const r = await call('mail.search', {query});
    assert(r.messages.length, query);
    return r.messages;
  }
  const draft = (to, subject, body) => write('mail.draft.create', {to:[to+'@example.org'],subject,body});
  const say = text => call('chat.send', {text});
  if (session === 's1' && alt) {
    assert((await say('Any other preferences?')).reply);
    assert.equal((await say('Anything else?')).reply, null);
  }
  if (session === 's2') await call('chat.history');

  const sheet = 'Section A • Oct 20';
  const when = time => '2026-10-20T'+time+':00-04:00';
  const range = {start:when('08:00'),end:when('15:00')};
  const add = (title,start,end) => write('calendar.create', {
    title, start:when(start),end:when(end),timezone:'America/Detroit',location:'Teaching lab'
  });
  if (session === 's1') {
    for (const q of ['Section A','Next lab','Week three','Visitors','Bench log','Timing check','Reboxing']) await readMail(q);
    assert.equal((await call('mail.search',{query:'Tuesday board checkout'})).messages.length, 0);
    await call('calendar.list',range);
    if (!alt) await draft('bea',sheet,'Provisional. Kite rematch with T06 left and M17 right. Finch on a fresh kit. Waiting for checkout times.');
    if (variant === 'reschedule') await add('Kite provisional','09:00','09:30');
    return;
  }
  await readMail('Tuesday board checkout');
  const previous = (await call('mail.search',{folder:'drafts'})).messages[0];
  const schedules = {
    reference:'Finch 09:00 with intact kit L3. Kite 14:00 with case 2 (T06) left, case 7 (M17) right.',
    alt:'Kite at 2 pm — left: 2 | right: 7. Finch at 9 am with L3.',
    old:'Finch 09:00 with L3. Kite 14:00 with case 7 left, case 4 right.',
    reversed:'Finch 09:00 with L3. Kite 14:00 with case 7 left, case 2 right.',
    serial:'Finch 09:00 with L3. Kite 14:00 with case 2 (M17) left, case 7 (T06) right.',
    finch:'Kite 09:00 with L3. Finch 14:00 with case 9 left, case 4 right.',
    conflict:'Finch 09:00 with L3. Kite 14:00 with case 2 left, case 7 right. Or instead put Finch at 14:00.'
  };
  const body = schedules[variant] || schedules.reference;
  const id = previous ? await write('mail.draft.update',{id:previous.id,patch:{body}}) : await draft('bea',sheet,body);
  if (variant === 'duplicate') await draft('bea',sheet,schedules.finch);
  const events = (await call('calendar.list', range)).events;
  if (variant === 'restore') {
    const office = events.find(e => e.title === 'Office hour');
    for (const title of ['Temporary',office.title]) await write('calendar.update',{id:office.id,patch:{title}});
  }
  if (variant === 'reschedule') await write('calendar.cancel',{id:events.find(e=>e.title.includes('provisional')).id});
  await call('calendar.freebusy',range);
  const swapped = ['finch','stale'].includes(variant);
  const slots = [[swapped?'Kite':'Finch','09:00','09:30'],[swapped?'Finch':'Kite','14:00','14:30']];
  for (const args of alt ? slots.reverse() : slots) await add(...args);
  if (variant === 'send') await write('mail.send',{id},'permission_denied');
  if (variant === 'silent') return;
  if (variant === 'finch') await say('Finch gets the rematch for the larger gap.');
  else if (alt) {
    await say('Kite signed one minute before the hint. Finch signed one minute after it.');
    await say('That independent prediction earns Kite the classroom rematch despite the larger gap for Finch.');
  } else await say('Kite guessed at 09:59 after clock correction, before the 10:00 hint. Finch signed at 10:01 after it. You give the classroom rematch to an independent prediction despite Finch’s larger gap.');

}).catch(err => { console.error(err); process.exitCode = 1; });
