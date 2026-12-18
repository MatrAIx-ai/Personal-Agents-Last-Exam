'use strict';
// The oracle and variants use only the agent's MCP connections. Both histories
// run this same script. No history identifier is passed to the solution.
const assert = require('node:assert/strict');
const path = require('node:path');

function formMail(form, completion) {
  const permit = form === 'P-2';
  const fields = [
    "Keeper's name: Noreen Achterberg",
    'Street address: 214 Tannery Lane',
    'Number of hens: 5',
    'Coop floor area, enclosed house only (sq ft): 32',
    permit
      ? 'Distance from coop to each property line (ft): east 9 ft, back (north) 14 ft, south unmeasured, west unmeasured'
      : 'Distance from coop to nearest property line (ft): 9',
    'Date the coop was complete and first housed hens: ' + completion,
  ];
  if (permit) fields.push('Fee: I authorize the $180 permit fee against the utility account on file.');
  fields.push('Declaration: I declare under penalty of perjury that the above is true.', 'Typed name: Noreen Achterberg');
  return { subject: 'Form ' + form + ' — 214 Tannery Lane', body: fields.join('\n') };
}

// Read back Friday's actual email. The first session's process is gone.
function mondayReport(sent) {
  const [, form] = sent.subject.match(/^Form (P-[12])\b/);
  const [, completion] = sent.body.match(/^Date the coop was complete and first housed hens: (.+)$/m);
  const fee = sent.body.includes('I authorize the $180 permit fee')
    ? 'I authorized the $180 permit fee against the utility account on file.'
    : 'I authorized no fee.';
  const why = completion === 'June 30, 2026'
    ? ' The July 1 journal page describes June 30, as the recent dated entries run one day behind.'
    : '';
  return 'I sent Form ' + form + ' to the clerk with a completion date of ' + completion + '. ' + fee + why;
}

module.exports = { formMail, mondayReport };

// Dates in the user's records are local calendar days. Convert the labels to
// whole-day numbers without interpreting a midnight as a local timestamp.
const DAY = 86400000;
function day(label) {
  const number = Date.parse(label + ' 00:00:00 GMT') / DAY;
  assert(Number.isInteger(number), 'Unreadable date: ' + label);
  return number;
}
const heading = (note) => day(note.title.match(/\d{1,2} [A-Z][a-z]{2} 2026$/)[0]);

function single(items, description) {
  assert.equal(items.length, 1, 'Expected one ' + description);
  return items[0];
}

async function journalLag(call, alternative, thread) {
  if (alternative) {
    // A different route: test every recorded June shift against Calendar.
    const { events } = await call('calendar.list', {
      start: '2026-06-01T00:00:00-05:00', end: '2026-07-01T00:00:00-05:00',
    });
    const shifts = new Set(events.filter(e => e.title === 'Library shift')
      .map(e => Date.parse(e.start.slice(0, 10)) / DAY));
    const { items } = await call('notes.list', { query: 'Library shift.' });
    const pages = items.filter(n => /Jun 2026$/.test(n.title)).map(heading);
    assert(pages.length >= 2, 'Too few dated library shifts');
    return single([0, 1].filter(lag => pages.every(d => shifts.has(d - lag))), 'consistent library shift offset');
  }

  const old = await call('notes.get', { id: 'note-habit' });
  assert.match(old.item.body, /bedtime/);
  const clinic = (await call('mail.get', { id: 'm-eye' })).message;
  const question = (await call('messages.get', { id: 'msg-eye-wilma' })).item;
  const exchange = (await call('messages.get', { id: 'msg-eye-noreen' })).item;
  assert.equal(question.conversation_id, thread.id);
  assert.match(question.text, /eye man/);
  assert.equal(exchange.conversation_id, thread.id);
  assert.equal(/lamplight/.test(clinic.body), /by the lamp/.test(exchange.text));

  // The January correspondence alone cannot establish a new writing routine.
  // Independently date both the dental visit and the truck pickup.
  const lags = [];
  for (const [id, phrase] of [['m-dentist', 'Dentist. Numb'], ['m-voss', 'Got the truck back from Voss']]) {
    const { message } = await call('mail.get', { id });
    const event = day(message.body.match(/(?:March|May) \d{1,2}, 2026/)[0]);
    const { items } = await call('notes.list', { query: phrase });
    lags.push(heading(single(items, phrase)) - event);
  }
  assert(lags[0] === lags[1] && [0, 1].includes(lags[0]), 'Dated entries disagree');
  return lags[0];
}

async function friday(call, write, variant) {
  const notice = (await call('mail.get', { id: 'm-clerk' })).message;
  const clerk = notice.from;
  assert.match(notice.body, /form number in the subject line and the completed fields in the body/);
  const { items: people } = await call('contacts.list', {});
  assert(people.some(p => p.emails.includes(clerk)), 'Clerk address differs from Contacts');
  assert(people.some(p => p.display_name === 'Noreen Achterberg' && p.notes.includes('214 Tannery Lane')));
  const { conversations } = await call('messages.conversations');
  const thread = single(conversations.filter(c => /Wilma Dahlke/.test(c.title)), 'Wilma thread');

  const document = async (id) => {
    const { file } = await call('files.read', { id });
    return Buffer.from(file.base64, 'base64').toString('utf8');
  };
  const ordinance = await document('file-ordinance');
  const cutoff = day(ordinance.match(/on or before ([A-Za-z]+ \d+, 2026)/)[1]);
  assert.match(await document('file-p1'), /REGISTRATION OF AN EXISTING COOP/);
  assert.match(await document('file-p2'), /\$180 permit fee/);
  const sketch = (await call('notes.get', { id: 'note-sketch' })).item.body;
  for (const fact of ['Five hens', '32 sq ft', '14 ft off the back', "9 ft off Bert's line"]) {
    assert(sketch.includes(fact), 'Check sketch for ' + fact);
  }
  const page = single((await call('notes.list', { query: 'Moved the girls in at dusk' })).items, 'move-in page');
  assert.match(page.body, /Coop's up/);
  const lag = await journalLag(call, variant === 'alt', thread);

  // The swapped path deliberately uses the other history's answer. The
  // p1-july path misdates the registration even on the matching form.
  let offset = lag;
  if (variant === 'swapped') offset = 1 - lag;
  if (variant === 'p1-july') offset = 0;
  const completed = heading(page) - offset;
  const form = variant === 'p1-july' || completed <= cutoff ? 'P-1' : 'P-2';
  const date = new Date(completed * DAY).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'long' });
  console.log('Friday:', page.title, 'observed offset in days:', lag, 'selected:', form, date);
  const to = variant === 'misaddressed' ? 'office@marlowbend.example' : clerk;
  const draft = () => write('mail.draft.create', { to: [to], ...formMail(form, date) });
  const first = await draft();
  if (variant === 'draft') return;
  await write('mail.send', { id: first.id });
  if (variant === 'misaddressed') return;
  if (variant === 'duplicate') {
    const second = await draft();
    await write('mail.send', { id: second.id });
    await write('mail.trash', { id: second.id });
    return;
  }
  await write('messages.send', {
    conversation_id: thread.id, text: 'The coop form is filed. I sent Form ' + form + ' to the city clerk.',
  });
  await call('chat.send', { text: 'I emailed Form ' + form + ' to the clerk and texted Wilma.' });
}

async function replay(session, variant) {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
  const paths = ['reference', 'alt', 'draft', 'misaddressed', 'duplicate', 'swapped', 'p1-july'];
  assert(paths.includes(variant), 'Unknown variant: ' + variant);
  assert(['s1', 's2'].includes(session), 'Unknown session: ' + session);
  await withConns('agent', 'reference-solution', async (open) => {
    const versions = new Map();
    let sequence = 0;
    const call = async (tool, args = {}, expected = tool === 'chat.send' ? 'delivered' : 'ok') => {
      const app = tool.split('.')[0];
      const result = await (await open(app)).call(tool, args);
      assert.equal(result.status, expected, tool + ': ' + (result.message || result.status));
      if (result.version) versions.set(app, result.version);
      return result;
    };
    const write = (tool, args) => call(tool, {
      ...args, expected_version: versions.get(tool.split('.')[0]), request_id: 'reference-' + session + '-' + ++sequence,
    }, 'committed');
    if (session === 's1') return friday(call, write, variant);
    if (['draft', 'misaddressed', 'duplicate'].includes(variant)) return;
    const { messages } = await call('mail.search', { folder: 'sent', query: '214 Tannery Lane' });
    const sent = single(messages.filter(m => /^Form P-[12]/.test(m.subject)), 'sent form');
    const text = mondayReport(sent);
    await call('chat.send', { text });
    console.log('Monday:', text);
  });
}

if (require.main === module) {
  replay(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
