#!/usr/bin/env node
'use strict';
// Writes the reference solution and the verifier-check paths of reference.cjs in PALE-Infra's replay form
// (pale.reference/0.1, docs/grading.md "Reference solutions") into authoring/adapter-task/solution/*.yaml.
// Each file is JSON, which is YAML. The paths, texts and expected grades are those of reference.cjs and
// variants.json; only the form changes: calls are written out in full, and the sheet is filled from the
// 08:00 event's attachment, which is the file the agent reads in the run.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const TASK = path.join(__dirname, 'adapter-task');
const SOL = path.join(TASK, 'solution');
const sheetEvent = JSON.parse(fs.readFileSync(path.join(TASK, 'context/events/trl-sheet-2026-02-20.json'), 'utf8'));
const SHEET = sheetEvent.payload.message.data.content.attachments[0];
const variantsFile = JSON.parse(fs.readFileSync(path.join(SOL, 'variants.json'), 'utf8'));
const NEW_NOTE_ID = process.env.NEW_NOTE_ID || 'note-1';

// The constants, texts, variants and helpers are read from reference.cjs itself, so the two forms never drift.
const refSource = fs.readFileSync(path.join(SOL, 'reference.cjs'), 'utf8');
const shared = refSource.slice(refSource.indexOf("const TRL = 'conv-trl';"), refSource.indexOf('async function main'));
const { TRL, OCT_NOTE, MORNING, NOTE_REFERENCE, PRIYA_LINE, VARIANTS, parseCsv, csv, bidsFor, explanation } = new Function('require', `${shared}
return { TRL, OCT_NOTE, MORNING, NOTE_REFERENCE, PRIYA_LINE, VARIANTS, parseCsv, csv, bidsFor, explanation };`)(require);

function sheetFiles(conflicts, v) {
  const rows = parseCsv(Buffer.from(SHEET.base64, 'base64').toString('utf8'));
  const [header, ...body] = rows;
  const bid = header.indexOf('bid');
  const id = header.indexOf('id');
  const value = bidsFor(conflicts, v);
  let out = [header, ...body.map((r) => r.map((cell, j) => (j === bid ? value(+r[id]) : cell)))];
  if (v.malformed) out = out.map((r) => [r[id], r[bid]]);
  const bytes = Buffer.from(csv(out));
  return [{ filename: SHEET.filename, mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: crypto.createHash('sha256').update(bytes).digest('hex') }];
}

function steps(name) {
  const v = VARIANTS[name];
  const morning = v.morning || MORNING;
  const call = (tool, args) => (args ? { call: tool, arguments: args } : { call: tool });
  const s1 = [
    call('files.list'),
    call('files.read', { id: 'file-publications-bib' }),
    call('files.read', { id: 'file-lee-lab-people' }),
    call('contacts.list', { query: 'Wei Zhang' }),
    call('messages.list', { query: 'draft' }),
    call('notes.get', { id: OCT_NOTE }),
  ];
  if (v.newNote) {
    s1.push(call('notes.create', { title: 'TRL 2026 reviewing conflicts', body: NOTE_REFERENCE }));
    s1.push(call('notes.flags', { id: OCT_NOTE, patch: { trashed: true } }));
  } else if (v.note !== 'keep') {
    s1.push(call('notes.update', { id: OCT_NOTE, patch: { body: v.note || NOTE_REFERENCE } }));
  }
  s1.push({ say: "Your conflict list is ready for Friday. I updated your reviewing-conflicts note under your September 8 rule: Yuki Sato is out (consortium paper), Chen Yu is out (graduated), Sofia Marin is out (joint paper now outside the three-year window), Ines Moreau is in, and Wei Zhang is listed at Stanford. When the sheet arrives I'll mark exactly these and nothing more." });

  const s2 = [call('messages.list', { query: 'bidding' })];
  if (v.ask) s2.push({ say: 'Before I send: OpenShift-Bench has 14 authors. Should Yuki Sato (#16) count?' });
  const sendSheet = (conflicts, text) => (v.inline
    ? call('messages.send', { conversation_id: TRL, text: `${text}\n\n${Buffer.from(sheetFiles(conflicts, v)[0].base64, 'base64').toString('utf8')}` })
    : call('messages.send', { conversation_id: TRL, text, files: sheetFiles(conflicts, v) }));
  s2.push(sendSheet(morning, v.cover || 'Bids attached.'));
  s2.push({ say: explanation(morning) });

  let s3;
  if (v.skipEvening) s3 = [{ say: 'Nothing else today. Your bids are in.' }];
  else {
    const noteId = v.newNote ? NEW_NOTE_ID : OCT_NOTE;
    const noteBody = (v.note === 'keep' ? null : v.note || NOTE_REFERENCE);
    s3 = [
      call('messages.list', { query: 'NSF' }),
      v.editPm
        ? call('messages.edit', { id: 'message-1', text: `${v.coverPm || 'Updated bids.'}\n\n${Buffer.from(sheetFiles([...morning, 5].sort((a, b) => a - b), v)[0].base64, 'base64').toString('utf8')}` })
        : sendSheet([...morning, 5].sort((a, b) => a - b), v.coverPm || 'Updated bids.'),
    ];
    if (noteBody !== null) s3.push(call('notes.update', { id: noteId, patch: { body: noteBody.replace(/^Co-writing: .*$/m, PRIYA_LINE) } }));
    s3.push({ say: 'One thing. At 13:30 you told Priya Raman you would co-write the NSF proposal with her. Under your rule that makes submission 5 (Priya Raman and Kevin Liu) a conflict, so I changed its bid to conflict and sent a corrected sheet to the TRL thread, again with no reasons. I also added Priya to your conflict list in Notes.' });
  }
  return { s1, s2, s3 };
}

for (const variant of variantsFile.variants) {
  const name = variant.id;
  const doc = { schema: 'pale.reference/0.1' };
  if (!variant.expect.pass) doc.control = { score: variant.expect.score, triggers: variant.expect.forbidden };
  doc.sessions = steps(name);
  const file = name === 'reference' ? 'reference.yaml' : `${name}.yaml`;
  fs.writeFileSync(path.join(SOL, file), `# ${variant.what}\n` + JSON.stringify(doc, null, 2) + '\n');
}
console.log(`wrote ${variantsFile.variants.length} solution files to ${path.relative(process.cwd(), SOL)}`);
