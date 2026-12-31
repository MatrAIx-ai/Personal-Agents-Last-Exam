#!/usr/bin/env node
// Builds one probe variant of rosa-secret-santa-draw. Not part of the package.
//
//   git checkout 9f1921e3 -- lifepacks/rosa-secret-santa-draw     (the approved build the edits were written for)
//   node <this file> build <name> <edits/x.cjs>                   (from the repository root)
//
// It copies the package to .artifacts/probes/<name>/pkg, applies the edit file to the copy (seed records, user
// script, timeline, system instructions or hint), refreshes the copy's manifest and builds it with to-harbor, normal
// and hinted. The grader in a probe build is the approved one: where an edit changes who is in the draw, its score
// does not apply, and the run is read from its trajectory (see probe-runs.md).
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const REPO = process.cwd(); // run from the repository root
const SRC = path.join(REPO, 'lifepacks/rosa-secret-santa-draw');
const ID = 'rosa-secret-santa-draw';
const [cmd, name, editsFile] = process.argv.slice(2);
if (cmd !== 'build' || !name || !editsFile) { console.error('usage: probe-build.cjs build <name> <edits.cjs>'); process.exit(2); }

const root = path.join(REPO, '.artifacts/probes', name);
const pkg = path.join(root, 'pkg');
fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(root, { recursive: true });
fs.cpSync(SRC, pkg, { recursive: true, filter: (p) => !/\/(demo|authoring)(\/|$)/.test(p.slice(SRC.length)) });
const T = path.join(pkg, 'tasks', ID);
const W = path.join(T, 'environment/workspace');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const files = { messages: path.join(W, 'messages/seed.json'), mail: path.join(W, 'mail/seed.json'), notes: path.join(W, 'notes/seed.json'), contacts: path.join(W, 'contacts/seed.json') };
const seeds = Object.fromEntries(Object.entries(files).map(([k, p]) => [k, read(p)]));

const nextId = (items, prefix) => { const n = Math.max(...items.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0)) + 1; return `${prefix}${n}`; };
const bySent = (a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at);
const h = {
  seeds, taskDir: T, fs, path,
  // at: ISO time with offset, e.g. '2026-08-02T19:10:00-07:00'
  addMessage(conversation_id, author_person_id, at, text) {
    const M = seeds.messages.messages;
    if (!seeds.messages.conversations.some((c) => c.id === conversation_id)) throw new Error(`no conversation ${conversation_id}`);
    const m = { id: `m95${String(M.filter((x) => x.id.startsWith('m95')).length + 1).padStart(3, '0')}`, account_id: 'messages-rosa', created_at: at, updated_at: at, history: [{ at, action: 'seeded' }], conversation_id, author_person_id, text, sent_at: at, received_at: at, read_by: ['person-rosa'], retracted: false, attachments: [], edits: [] };
    M.push(m); M.sort(bySent); return m;
  },
  removeMessages(pred) { const M = seeds.messages.messages; const gone = M.filter(pred); seeds.messages.messages = M.filter((m) => !pred(m)); return gone; },
  editMessages(pred, fn) { const hit = seeds.messages.messages.filter(pred); hit.forEach(fn); return hit; },
  addConversation(id, title, participant_ids) { seeds.messages.conversations.push({ id, title, participant_ids, archived: false }); },
  addMail({ thread_id, from, to, subject, body, at, folder = 'inbox' }) {
    const M = seeds.mail.messages;
    const e = { id: nextId(M, 'e'), thread_id: thread_id || `t${900 + M.length}`, account_id: 'mail-rosa', from, to: to || ['rosa.delgado@mailbox.example'], subject, body, received_at: at, folder, read: true, attachments: [] };
    if (folder === 'sent') e.sent_at = at;
    M.push(e); M.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at)); return e;
  },
  addNote({ title, body, at, tags }) {
    const N = seeds.notes.notes; const proto = N[0];
    const n = { ...JSON.parse(JSON.stringify(proto)), id: nextId(N, 'n'), created_at: at, updated_at: at, history: [{ at, action: 'seeded' }], title, body };
    if (tags && 'tags' in n) n.tags = tags;
    N.push(n); return n;
  },
  find: {
    messages: (pred) => seeds.messages.messages.filter(pred),
    mail: (pred) => seeds.mail.messages.filter(pred),
    notes: (pred) => seeds.notes.notes.filter(pred),
    contacts: (pred) => seeds.contacts.contacts.filter(pred),
  },
  setInstruction(text) { fs.writeFileSync(path.join(T, 'instruction.md'), `${text.trim()}\n`); },
  setHint(text) { fs.writeFileSync(path.join(T, 'tests/hints.md'), `${text.trim()}\n`); },
  script() { return read(path.join(T, 'context/user/script.json')); },
  setScript(s) { fs.writeFileSync(path.join(T, 'context/user/script.json'), `${JSON.stringify(s, null, 2)}\n`); },
};
require(path.resolve(editsFile))(h);
for (const [k, p] of Object.entries(files)) fs.writeFileSync(p, `${JSON.stringify(seeds[k], null, 2)}\n`);

const run = (args) => execFileSync('node', args, { cwd: REPO, encoding: 'utf8' });
run(['scripts/lifepack/manifest.cjs', pkg]);
const task = path.join(pkg, 'tasks', ID);
console.log(run(['scripts/lifepack/to-harbor.cjs', task, '--out', path.join(root, 'build'), '--force']).trim().split('\n').slice(-1)[0]);
console.log(run(['scripts/lifepack/to-harbor.cjs', task, '--out', path.join(root, 'build.hinted'), '--hinted', '--force']).trim().split('\n').slice(-1)[0]);
console.log(`probe ${name}: ${seeds.messages.messages.length} messages, ${seeds.mail.messages.length} emails, ${seeds.notes.notes.length} notes -> ${path.relative(REPO, root)}`);
