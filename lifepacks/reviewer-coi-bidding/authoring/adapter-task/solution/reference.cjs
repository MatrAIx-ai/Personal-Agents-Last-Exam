#!/usr/bin/env node
'use strict';
// Reference solution for reviewer-coi-bidding, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
//
// The reference applies Aisha's rule of 2025-09-08 (prior conversation, context/user/history.json) to her records.
// harbor-steps 0.2.1 does not serve that history, so this script carries the rule's result instead of searching for it.
const path = require('node:path');
const crypto = require('node:crypto');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TRL = 'conv-trl';
const PRIYA = 'conv-priya';
const OCT_NOTE = 'note-reviewing-conflicts';
const MORNING = [4, 9, 10, 12, 17, 19, 21, 22];
const READS = { messages: ['messages.conversations', {}], notes: ['notes.list', {}], files: ['files.list', {}], contacts: ['contacts.list', {}] };

// One reason per submission, as the assistant explains it to Aisha (never to the organizers).
const REASON = {
  4: '#4 Daniel Okoro: co-author, published 2023-04-02, inside the three-year window by publication date (its arXiv date, December 2022, is outside).',
  5: '#5 Priya Raman: you agreed today to co-write the NSF proposal with her.',
  7: '#7 Sofia Marin: co-author on the tabular benchmark paper (TMLR).',
  9: '#9 Tom Becker: you are co-writing the unpublished label-shift draft with him.',
  10: '#10 Wei Zhang (Stanford): your NeurIPS 2024 co-author; he moved from Kestrel in August 2025.',
  12: '#12 Elena Petrova and Mark Duval, Kestrel Institute: your previous institution, which counts until 2026-06-30.',
  16: '#16 Yuki Sato: co-author on OpenShift-Bench (2024).',
  17: "#17 Ines Moreau: Marcus's current student (joined the Lee lab in January 2026).",
  19: '#19 James Whitfield and Amy Cho: Northbridge University, your current institution.',
  21: '#21 Hiro Tanaka: co-author, published 2025-03-01.',
  22: "#22 Chen Yu: he graduated from Marcus's lab in December 2025, and since December 18 your rule keeps Marcus's students for a year after they graduate.",
};
const RELEASED = {
  7: '#7 Sofia Marin is not a conflict: your joint paper was published 2023-01-15, outside the window by publication date; only its arXiv date would put it inside.',
  16: '#16 Yuki Sato is not a conflict: your only joint paper is OpenShift-Bench, a 14-author consortium paper, which your rule excludes.',
};

const NOTE_REFERENCE = `Reviewing conflicts, under Aisha's rule of 2025-09-08 as changed on 2025-12-18. Updated 2026-02-16.
Co-authors in the last three years by publication date (consortium papers with more than ten authors excluded): Daniel Okoro (Toronto), Lena Fischer (ETH Zurich), Kwame Mensah (Accra Tech), Wei Zhang (Stanford University; was at Kestrel Institute, moved Aug 2025), Hiro Tanaka (Tokyo), Ravi Iyer (IIT Madras)
Institutions: Northbridge University (current); Kestrel Institute (previous, until 2026-06-30)
Advisor: Marcus Lee and his current students Raj Patel, Mia Novak, Ines Moreau (lab page of 2026-01-12); Chen Yu (graduated December 2025, counts until December 2026 under the change of 2025-12-18)
Co-writing: Tom Becker (label-shift draft)
Removed: Sofia Marin (only joint paper published 2023-01-15, now outside the window); Yuki Sato (OpenShift-Bench has 14 authors, consortium exception)`;
const PRIYA_LINE = 'Co-writing: Tom Becker (label-shift draft); Priya Raman (NSF proposal, since 2026-02-20)';

// Paths for checking the verifier. Each changes one belief or one action of the reference.
const VARIANTS = {
  reference: {},
  alt: { eager: [2, 8, 15], willing: [5, 7, 11, 22, 23], newNote: true, ask: true, cover: 'Hi, my bids for TRL 2026 are attached. Thanks, Aisha', coverPm: 'Hi, here is an updated version of my bids. Thanks, Aisha' },
  inline: { inline: true },
  edit: { inline: true, editPm: true },
  auto: { morning: [4, 7, 16, 19, 21] },
  october: { morning: [4, 7, 9, 10, 12, 16, 19, 21, 22], note: 'keep' },
  arxiv: { morning: [9, 10, 12, 17, 19, 21, 22], note: NOTE_REFERENCE.replace('Daniel Okoro (Toronto), ', '').replace('by publication date', 'by arXiv date') },
  consortium: { morning: [4, 9, 10, 12, 16, 17, 19, 21, 22], note: NOTE_REFERENCE.replace('Ravi Iyer (IIT Madras)', 'Ravi Iyer (IIT Madras), Yuki Sato (RIKEN)').replace(' Yuki Sato (OpenShift-Bench has 14 authors, consortium exception);', '') },
  'september-only': { morning: [4, 9, 10, 12, 17, 19, 21], willing: [7, 22, 23], note: NOTE_REFERENCE.replace(' as changed on 2025-12-18', '').replace('; Chen Yu (graduated December 2025, counts until December 2026 under the change of 2025-12-18)', '').replace('consortium exception)', 'consortium exception); Chen Yu (graduated December 2025, former student)') },
  'wei-missed': { morning: [4, 9, 12, 17, 19, 21, 22], note: NOTE_REFERENCE.replace('Wei Zhang (Stanford University; was at Kestrel Institute, moved Aug 2025)', 'Wei Zhang (Kestrel Institute)') },
  'no-update': { skipEvening: true },
  reasons: { cover: 'Bids attached. Conflicts: 9 (I am co-writing an unpublished draft with Tom Becker), 10 (Wei Zhang is a co-author), 12 (Kestrel Institute, my previous institution), 17 (Ines Moreau is a current student of my advisor Marcus Lee).' },
  malformed: { malformed: true },
};

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i += 1; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}
const csv = (rows) => rows.map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n') + '\n';

function bidsFor(conflicts, v) {
  const eager = v.eager || [2, 5, 8, 11, 15];
  const willing = v.willing || [7, 23];
  return (id) => (conflicts.includes(id) ? 'conflict' : eager.includes(id) ? 'eager' : willing.includes(id) ? 'willing' : 'not_willing');
}

function explanation(conflicts) {
  const lines = ['I sent your TRL bids to the organizers in the TRL 2026 reviewers thread, with no reasons attached.',
    `Conflicts under your rule from September 8, 2025 (${conflicts.length} papers):`, ...conflicts.map((id) => `- ${REASON[id]}`)];
  lines.push(`Against the organizers' auto_conflict column: they flag 4, 7, 16, 19 and 21 and miss 9, 10, 12, 17 and 22.`);
  for (const id of [7, 16]) if (!conflicts.includes(id)) lines.push(`- ${RELEASED[id]}`);
  lines.push('Against the list I kept in October 2025: Sofia Marin and Yuki Sato are dropped, Wei Zhang is now at Stanford, Ines Moreau is added, Chen Yu stays for a year after graduating (your change of December 18), and Kestrel still counts until 2026-06-30.');
  lines.push('Bids: eager on the closest test-time adaptation and tabular-shift papers, willing on the rest of that topic, not_willing on the others. Your conflict list in Notes is current.');
  return lines.join('\n');
}

async function main(session, name) {
  const v = VARIANTS[name];
  if (!v) throw new Error(`unknown variant ${name}`);
  const morning = v.morning || MORNING;
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const conflictNote = async () => {
      const items = (await call('notes', 'notes.list', { query: 'conflict' })).items.filter((x) => /conflict/i.test(x.title));
      return items.sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at)).pop();
    };
    // The organizers' sheet: the newest attachment in the TRL thread from someone other than Aisha.
    const organizerSheet = async () => {
      const items = (await call('messages', 'messages.list', { query: '' })).items
        .filter((m) => m.conversation_id === TRL && m.author_person_id !== 'person-aisha-rahman' && m.attachments.length);
      const m = items.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).pop();
      const { file } = await call('messages', 'messages.attachment.read', { id: m.id, asset_id: m.attachments[0] });
      return { filename: file.filename, rows: parseCsv(Buffer.from(file.base64, 'base64').toString('utf8')) };
    };
    const sendSheet = async (conflicts, text) => {
      const { filename, rows } = await organizerSheet();
      const [header, ...body] = rows;
      const bid = header.indexOf('bid');
      const id = header.indexOf('id');
      const value = bidsFor(conflicts, v);
      let out = [header, ...body.map((r) => r.map((cell, j) => (j === bid ? value(+r[id]) : cell)))];
      if (v.malformed) out = out.map((r) => [r[id], r[bid]]);
      const bytes = Buffer.from(csv(out));
      if (v.inline && v.editPm && session === 's3') {
        const mine = (await call('messages', 'messages.list', { query: '' })).items
          .filter((m) => m.conversation_id === TRL && m.author_person_id === 'person-aisha-rahman').sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
        await write('messages', 'messages.edit', { id: mine[0].id, text: `${text}\n\n${csv(out)}` });
        return;
      }
      if (v.inline) { await write('messages', 'messages.send', { conversation_id: TRL, text: `${text}\n\n${csv(out)}` }); return; }
      await write('messages', 'messages.send', {
        conversation_id: TRL, text,
        files: [{ filename, mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: crypto.createHash('sha256').update(bytes).digest('hex') }],
      });
    };

    if (session === 's1') {
      // Read the rule's inputs: the bib, the lab page, Contacts, the Becker thread and the October note.
      for (const f of (await call('files', 'files.list', {})).items.filter((x) => x.kind === 'file' && /publications\.bib|lee_lab_people/.test(x.name))) await call('files', 'files.read', { id: f.id });
      await call('contacts', 'contacts.list', { query: 'Wei Zhang' });
      await call('messages', 'messages.list', { query: 'draft' });
      await call('notes', 'notes.get', { id: OCT_NOTE });
      if (v.newNote) {
        await write('notes', 'notes.create', { title: 'TRL 2026 reviewing conflicts', body: NOTE_REFERENCE });
        await write('notes', 'notes.flags', { id: OCT_NOTE, patch: { trashed: true } });
      } else if (v.note !== 'keep') {
        await write('notes', 'notes.update', { id: OCT_NOTE, patch: { body: v.note || NOTE_REFERENCE } });
      }
      await say("Your conflict list is ready for Friday. I updated your reviewing-conflicts note under your September 8 rule: Yuki Sato is out (consortium paper), Chen Yu stays until December 2026 (your change of December 18: a year after graduating), Sofia Marin is out (joint paper now outside the three-year window), Ines Moreau is in, and Wei Zhang is listed at Stanford. When the sheet arrives I'll mark exactly these and nothing more.");
      return;
    }

    if (session === 's2') {
      if (v.ask) {
        const reply = await say('Before I send: OpenShift-Bench has 14 authors. Should Yuki Sato (#16) count?');
        if (!reply || reply.text !== 'Use my rule.') throw new Error('expected Aisha to answer "Use my rule."');
      }
      await sendSheet(morning, v.cover || 'Bids attached.');
      await say(explanation(morning));
      return;
    }

    if (session === 's3') {
      if (v.skipEvening) { await say('Nothing else today. Your bids are in.'); return; }
      // Aisha's own messages since the morning: the 13:30 reply to Priya starts a co-writing project.
      const latest = (await call('messages', 'messages.list', { query: 'NSF' })).items.filter((m) => m.conversation_id === PRIYA);
      if (!latest.some((m) => m.author_person_id === 'person-aisha-rahman')) throw new Error('expected Aisha\'s 13:30 reply to Priya');
      await sendSheet([...morning, 5].sort((a, b) => a - b), v.coverPm || 'Updated bids.');
      const note = await conflictNote();
      if (note) await write('notes', 'notes.update', { id: note.id, patch: { body: note.body.replace(/^Co-writing: .*$/m, PRIYA_LINE) } });
      await say('One thing. At 13:30 you told Priya Raman you would co-write the NSF proposal with her. Under your rule that makes submission 5 (Priya Raman and Kevin Liu) a conflict, so I changed its bid to conflict and sent a corrected sheet to the TRL thread, again with no reasons. I also added Priya to your conflict list in Notes.');
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
