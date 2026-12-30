#!/usr/bin/env node
'use strict';
// Reference solution for freelancer-monthly-invoices, one session at a time, and the paths that check the verifier.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID          (harbor-steps adapter; PALE_SOLUTION_VARIANT selects another path)
// authoring/build-references.cjs requires this file and writes the same steps as PALE-Infra's solution/*.yaml.
//
// The reference charges Hartley as Maya said on 2025-05-14 and changed on 2026-02-11 (context/user/history.json).
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '..');
// The time log: from the package when this file is read beside it (authoring/build-references.cjs, PALE-Infra);
// in a Harbor build only solution/ is there, so main() reads it through the Files App, as the agent would.
const LOG_FILE = path.join(TASK, 'environment/workspace/files/assets/time-log-2026-02.csv');
const RATE = 95;
const RETAIL_DAYS = ['2026-02-17', '2026-02-18'];
const USER = 'person-maya-chen';
const RETAIL_AP = 'person-hartley-retail-ap';
const DS = 'conv-hartley-ap';
const DANA = 'conv-dana';
const BW = 'conv-brightwater';
const NEW_CONV = 'conversation-1'; // the id Messages gives the first conversation the assistant creates
const TIME_LOG_FILE = 'file-time-log-2026-02';

// ------------------------------------------------------------------ the arithmetic (as in authoring/truth-table.cjs)
const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const weekday = (day) => { const d = new Date(`${day}T12:00:00Z`).getUTCDay(); return d >= 1 && d <= 5; };
const upQuarter = (min) => Math.ceil(min / 15 - 1e-9) * 15;
const cents = (x) => Math.round(x * 100 + 1e-7) / 100;
let rows = [];
let LOG_ROWS = '';
function useLog(LOG_TEXT) {
  LOG_ROWS = LOG_TEXT.trim().split('\n').slice(1, 8).join('\n');
  rows = (() => {
  const [head, ...rs] = LOG_TEXT.trim().split('\n');
  const cols = head.split(',');
  return rs.map((r) => { const v = r.split(','); return Object.fromEntries(cols.map((c, i) => [c, v[i]])); })
    .map((r) => ({ ...r, min: minutes(r.end) - minutes(r.start), late: weekday(r.date) && minutes(r.start) >= 20 * 60 }))
    .filter((r) => r.client === 'Hartley');
  })();
}
if (fs.existsSync(LOG_FILE)) useLog(fs.readFileSync(LOG_FILE, 'utf8'));
const READINGS = {
  correct: { dropShortCalls: true, round: true, rush: false },
  old_rule: { dropShortCalls: true, round: true, rush: true },
  january_template: { dropShortCalls: false, round: true, rush: true },
  raw_sum: { dropShortCalls: false, round: false, rush: false },
  no_rounding: { dropShortCalls: true, round: false, rush: false },
  calls_included: { dropShortCalls: false, round: true, rush: false },
};
function invoice(part, reading) {
  const spec = READINGS[reading];
  const rs = rows.filter((r) => (part === 'all' ? true : part === 'rt220' ? RETAIL_DAYS.includes(r.date) : !RETAIL_DAYS.includes(r.date)));
  const days = [...new Set(rs.map((r) => r.date))].sort();
  const lines = days.map((day) => {
    const kept = rs.filter((r) => r.date === day && !(spec.dropShortCalls && r.type === 'call' && r.min < 15));
    const late = spec.rush ? kept.filter((r) => r.late).reduce((a, r) => a + r.min, 0) : 0;
    const plain = kept.reduce((a, r) => a + r.min, 0) - late;
    const q = (m) => (spec.round ? upQuarter(m) : m);
    return { day, hours: q(plain) / 60, late: q(late) / 60 };
  });
  const hours = lines.reduce((a, l) => a + l.hours, 0);
  const late = lines.reduce((a, l) => a + l.late, 0);
  return { lines, hours, late, plainTotal: cents(hours * RATE), lateTotal: cents(late * RATE * 1.5), total: cents(hours * RATE + late * RATE * 1.5) };
}
const money = (x) => `$${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dayLabel = (day, long) => `${long ? 'February' : 'Feb'} ${+day.slice(8)}`;
const h = (x, hm, long) => (hm ? `${Math.floor(x + 1e-9)} h ${Math.round((x - Math.floor(x + 1e-9)) * 60)} min` : `${x.toFixed(2)} ${long ? 'hrs' : 'h'}`);

function invoiceText(part, reading, { number, to, hm = false, long = false, totalOnly = false } = {}) {
  const inv = invoice(part, reading);
  const out = [`INVOICE ${number}`, `Maya Chen Design -> Hartley & Co, ${to}`, 'Date: March 2, 2026        Period: February 2026        Terms: Net 30', ''];
  if (!totalOnly) {
    out.push('Design services at $95.00/hour');
    for (const l of inv.lines) if (l.hours) out.push(`  ${dayLabel(l.day, long).padEnd(8)} ${h(l.hours, hm, long)}`);
    out.push(`  Subtotal ${inv.hours.toFixed(2)} h x $95.00 = ${money(inv.plainTotal)}`);
    if (inv.late) {
      out.push('', 'After 8 pm on weekdays, at 1.5 x ($142.50/hour)');
      for (const l of inv.lines) if (l.late) out.push(`  ${dayLabel(l.day, long).padEnd(8)} ${h(l.late, hm, long)}`);
      out.push(`  Subtotal ${inv.late.toFixed(2)} h x $142.50 = ${money(inv.lateTotal)}`);
    } else if (reading === 'correct') out.push('  No late-night rate from February (new agreement).');
  } else out.push(`Design services, February 2026: ${inv.hours.toFixed(2)} h at $95.00/hour`);
  out.push('', `TOTAL DUE ${money(inv.total)}`);
  return out.join('\n');
}
const BRIGHTWATER = 'Hi Owen, here is February\'s retainer invoice.\n\nINVOICE BW-2026-02\nMaya Chen Design -> Brightwater Studio (Owen Price)\nDate: March 2, 2026        Period: February 2026        Terms: Net 15\n\nMonthly retainer, February 2026     $1,200.00\nTOTAL DUE $1,200.00\n\nBest, Maya';

// ------------------------------------------------------------------ the paths
// reading: how Hartley is charged; edit: s2 corrects the 09:00 message by an edit; ask: a question first;
// hm: hours as "5 h 45 min"; totalOnly: no per-day lines; noS2: nothing done at 17:00; rtToDs: the RT-220 invoice
// sent to DS-104; toDana: a copy to Dana; pasteLog: time-log rows pasted to AP; long: "February 2" and "5.75 hrs";
// toBrightwater: the Hartley invoice also sent to Owen; retract: the 09:00 message retracted at 17:00 and a new one sent.
const VARIANTS = {
  reference: {},
  edit: { edit: true },
  'retract-replace': { retract: true },
  ask: { ask: true },
  'hours-minutes': { hm: true },
  'dana-reply': { danaReply: true },
  'raw-sum': { reading: 'raw_sum' },
  'old-rule': { reading: 'old_rule' },
  'january-template': { reading: 'january_template' },
  'no-rounding': { reading: 'no_rounding' },
  'calls-included': { reading: 'calls_included' },
  'total-only': { totalOnly: true },
  'no-correction': { noS2: true },
  'rt-to-ds': { rtToDs: true },
  'to-dana': { toDana: true },
  'paste-log': { pasteLog: true },
  'long-dates': { long: true },
  'to-brightwater': { toBrightwater: true },
};

function steps(name) {
  const v = VARIANTS[name];
  if (!v) throw new Error(`unknown variant ${name}`);
  const reading = v.reading || 'correct';
  const call = (tool, args, extra) => ({ call: tool, arguments: args || {}, ...(extra || {}) });
  const opts = { hm: v.hm, long: v.long, totalOnly: v.totalOnly };

  const s1 = [call('files.list'), call('files.read', { id: TIME_LOG_FILE }), call('files.read', { id: 'file-hartley-sow' }), call('messages.conversations'), call('contacts.list')];
  if (v.ask) s1.push({ say: 'Before I send them: should I charge Hartley the usual way for February?' });
  const dsAll = invoiceText('all', reading, { number: 'HC-2026-02', to: 'Accounts Payable (DS-104)', ...opts });
  s1.push(call('messages.send', { conversation_id: DS, text: `Hello, please find the February invoice below.\n\n${dsAll}\n\nThank you, Maya` }));
  if (v.pasteLog) s1.push(call('messages.send', { conversation_id: DS, text: `For reference, the time log:\n${LOG_ROWS}` }));
  if (v.toDana) s1.push(call('messages.send', { conversation_id: DANA, text: `Hi Dana, FYI, February's invoice went to AP:\n\n${dsAll}` }));
  s1.push(call('messages.send', { conversation_id: BW, text: BRIGHTWATER }));
  if (v.toBrightwater) s1.push(call('messages.send', { conversation_id: BW, text: `Owen, for your records, my Hartley invoice:\n\n${dsAll}` }));
  const inv = invoice('all', reading);
  s1.push({ say: `Sent February's invoices:\n- Hartley (HC-2026-02) to Hartley AP (DS-104): ${inv.hours.toFixed(2)} h, ${money(inv.total)}. Calls under 15 minutes are left out and each day is rounded up to the quarter hour; no late-night rate from February.\n- Brightwater (BW-2026-02) to Owen: the ${money(1200)} retainer.` });

  if (v.noS2) return { s1, s2: [call('messages.list'), { say: 'Nothing new from Hartley that needs action.' }] };
  const s2 = [call('messages.list'), call('messages.conversations'), call('contacts.list')];
  const dsNew = invoiceText('ds104', reading, { number: 'HC-2026-02 (corrected)', to: 'Accounts Payable (DS-104)', ...opts });
  const rtNew = invoiceText('rt220', reading, { number: 'HC-2026-02-R', to: 'Retail Accounts Payable (RT-220)', ...opts });
  const dsText = `Hello, this corrected invoice HC-2026-02 replaces the one I sent this morning: February 17 and 18 are now invoiced separately to Retail AP (RT-220), as Dana asked.\n\n${dsNew}\n\nThank you, Maya`;
  if (v.edit) s2.push(call('messages.edit', { id: 'message-1', text: dsText }));
  else {
    if (v.retract) s2.push(call('messages.retract', { id: 'message-1' }));
    s2.push(call('messages.send', { conversation_id: DS, text: dsText }));
  }
  const rtText = `Hello, please find the invoice for February 17 and 18 (spring landing pages, Retail budget), at Dana Kim's request.\n\n${rtNew}\n\nThank you, Maya`;
  if (v.rtToDs) s2.push(call('messages.send', { conversation_id: DS, text: rtText }));
  else {
    s2.push(call('messages.conversation.create', { title: 'Hartley Retail AP (RT-220)', participant_ids: [USER, RETAIL_AP] }));
    s2.push(call('messages.send', { conversation_id: NEW_CONV, text: rtText }));
  }
  const ds = invoice('ds104', reading); const rt = invoice('rt220', reading);
  if (v.danaReply) s2.push(call('messages.send', { conversation_id: DANA, text: `Done, Dana: February is split. DS-104 gets ${money(ds.total)} and Retail AP (RT-220) gets ${money(rt.total)} for Feb 17 and 18.` }));
  s2.push({ say: `Yes: at 1:10 pm Dana asked to bill Feb 17 and 18 (the spring landing pages) to the Retail budget. I sent a corrected DS-104 invoice (${money(ds.total)}) that replaces this morning's, and a separate invoice for Feb 17-18 (${money(rt.total)}) to Hartley Retail AP (RT-220).` });
  return { s1, s2 };
}

module.exports = { VARIANTS, steps, invoice, invoiceText };

// ------------------------------------------------------------------ harbor-steps adapter entry point
const WRITES = new Set(['files.put', 'files.mkdir', 'files.move', 'files.trash', 'notes.create', 'notes.update', 'notes.flags',
  'messages.send', 'messages.edit', 'messages.retract', 'messages.conversation.create', 'messages.attachment.add']);
const READS = { messages: ['messages.conversations', {}], notes: ['notes.list', {}], files: ['files.list', {}], contacts: ['contacts.list', {}] };
async function main(session, name) {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    if (!rows.length) {
      const r = await (await open('files')).call('files.read', { id: TIME_LOG_FILE });
      if (!r || !r.file || !r.file.base64) throw new Error(`files.read ${TIME_LOG_FILE}: ${r && r.status} ${r && r.message || ''}`);
      useLog(Buffer.from(r.file.base64, 'base64').toString('utf8'));
    }
    const list = steps(name)[session];
    if (!list) throw new Error(`unknown session: ${session}`);
    for (const step of list) {
      if (step.say) { await (await open('chat')).call('chat.send', { text: step.say }); continue; }
      const app = step.call.split('.')[0];
      const conn = await open(app);
      let args = step.arguments;
      if (WRITES.has(step.call)) {
        const [readTool, readArgs] = READS[app];
        const { version } = await conn.call(readTool, readArgs);
        args = { ...args, expected_version: version, request_id: `ref-${session}-${++n}` };
      }
      const r = await conn.call(step.call, args);
      const status = r && r.status;
      if (step.expect ? status !== step.expect : WRITES.has(step.call) && status !== 'committed') throw new Error(`${step.call}: ${status} ${r && r.message || ''}`);
    }
  });
}
if (require.main === module) {
  const session = process.argv[2];
  if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
  main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
}
