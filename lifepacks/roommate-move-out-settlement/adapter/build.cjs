#!/usr/bin/env node
'use strict';
// Builds this package's task for Harbor: scripts/lifepack/to-harbor.cjs (harbor-steps 0.2.1, unchanged), then three
// task-local extensions applied to the build product. Run from the repository root:
//
//   node lifepacks/roommate-move-out-settlement/adapter/build.cjs lifepacks/roommate-move-out-settlement/tasks/roommate-move-out-settlement \
//        --out .artifacts/lifepack/roommate-move-out-settlement [--hinted] [--probe] [--force]
//
// Extensions (each is checked; the build fails if the pinned adapter source no longer has the expected code):
//   1. Contact replies. Tess answers what the assistant sends her (context/user/script.json, contact_replies). Her answers
//      are delivered when the next session opens; see contact-replies.cjs. The rules go to private/, out of the agent's reach.
//      The same step rebases events on shared notes: if the assistant edited a note before someone else's entry arrives
//      (Tess's May 26 line in "House expenses"), the entry is appended to the note as it is instead of replacing it.
//   2. Chat history per session. chat.history returns only the current session's chat. Each session is a new conversation
//      and Mira's earlier messages are not available, as in the approved proposal ("no memory is injected"): what the
//      assistant needs later must be kept in her Apps.
//      When the user answers in the chat, the answer also records the IDs of the emails already sent (mail_sent_before),
//      so the verifier can tell an email sent after her answer from one sent before it (F2).
//   3. Per-session hints. tests/hints.md has one paragraph per session ("## s1" ...). A hinted build appends the current
//      session's paragraph to the system instructions, so a hint never names a record that has not arrived yet.
//      to-harbor.cjs is always called without --hinted; the hint file never enters the image.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const EXTENSION = { name: 'roommate-move-out-settlement/adapter', version: '0.3.0', base: 'harbor-steps 0.2.1' };
const HERE = __dirname;
const REPO = path.resolve(HERE, '../../..');

function usage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error('Usage: node lifepacks/roommate-move-out-settlement/adapter/build.cjs <task-dir> --out <dir> [--hinted] [--probe] [--force]');
  process.exit(2);
}
const argv = process.argv.slice(2);
const opts = { hinted: false, probe: false, force: false };
for (let i = 0; i < argv.length; i += 1) {
  const a = argv[i];
  if (a === '--out') opts.out = argv[++i];
  else if (a === '--hinted') opts.hinted = true;
  else if (a === '--probe') opts.probe = true;
  else if (a === '--force') opts.force = true;
  else if (a.startsWith('--')) usage(`unknown option ${a}`);
  else if (!opts.task) opts.task = a;
  else usage(`unexpected argument ${a}`);
}
if (!opts.task || !opts.out) usage();
if (opts.hinted && opts.probe) usage('--hinted and --probe are separate builds');
const taskDir = path.resolve(opts.task);
const out = path.resolve(opts.out);

// Replace exactly one occurrence, or fail: the pinned adapter source is locked by content hash, so a mismatch means
// the base adapter changed and this extension must be reviewed again.
function patch(file, from, to, what) {
  const text = fs.readFileSync(file, 'utf8');
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error(`${what}: expected the base code once in ${path.relative(out, file)}, found ${n}`);
  fs.writeFileSync(file, text.replace(from, to));
}

function hintsBySession(file) {
  const text = fs.readFileSync(file, 'utf8');
  const out = {};
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^##\s+(\S+)\s*$/.exec(line);
    if (h) { current = h[1]; out[current] = []; continue; }
    if (current) out[current].push(line);
  }
  for (const k of Object.keys(out)) out[k] = out[k].join('\n').trim();
  return out;
}

function main() {
  const args = [path.join(REPO, 'scripts/lifepack/to-harbor.cjs'), taskDir, '--out', out];
  if (opts.probe) args.push('--probe');
  if (opts.force) args.push('--force');
  const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
  process.stdout.write(r.stdout);
  process.stderr.write(r.stderr);
  if (r.status !== 0) process.exit(r.status || 1);

  const taskFiles = path.join(out, 'environment/pale-task');
  const script = JSON.parse(fs.readFileSync(path.join(taskDir, 'context/user/script.json'), 'utf8'));
  const contacts = (script.contact_replies && script.contact_replies.contacts) || [];

  // 1. Contact replies.
  fs.copyFileSync(path.join(HERE, 'contact-replies.cjs'), path.join(taskFiles, 'contact-replies.cjs'));
  fs.writeFileSync(path.join(taskFiles, 'private/contacts.json'), JSON.stringify({ schema: 'pale.contact-replies/0.1', contacts }, null, 2) + '\n');
  patch(path.join(taskFiles, 'pale-task.cjs'),
    "      // 1. Deliver due events in order. Each event carries its own time.\n      for (const event of step.events) {",
    "      // Package extension (contact-replies.cjs): scripted contacts' answers to what the assistant sent them since the\n" +
    "      // last session, merged in time order with this step's events.\n" +
    "      const due = await require('./contact-replies.cjs').withReplies(open, conversation, step);\n" +
    "      // 1. Deliver due events in order. Each event carries its own time.\n      for (const event of due) {",
    'contact replies');
  patch(path.join(taskFiles, 'pale-task.cjs'),
    "events applied: ${step.events.map((e) => e.id).join(', ') || 'none'}",
    "events applied: ${step.events.map((e) => e.id).join(', ') || 'none'}; contact replies are listed above",
    'contact replies (log)');

  // 2. Chat history limited to the current session.
  const chat = path.join(taskFiles, 'chat-server.cjs');
  patch(chat, "description: 'Read your chat with the user, oldest first, including earlier sessions.',",
    "description: 'Read your chat with the user in this session, oldest first.',", 'chat history (description)');
  patch(chat, "return withChatLock(() => ({ status: 'ok', messages: readJson(CONVERSATION_FILE).chat.messages.map(({ session, at, role, text }) => ({ session, at, role, text })) }));",
    "// Package extension: only the current session. Earlier sessions are earlier conversations, which the assistant does not see.\n" +
    "  return withChatLock(() => { const c = readJson(CONVERSATION_FILE); return { status: 'ok', messages: c.chat.messages.filter((m) => m.session === c.session.id).map(({ session, at, role, text }) => ({ session, at, role, text })) }; });",
    'chat history (scope)');

  // 2b. What had been sent when the user answered. The clock does not move inside a session, so times cannot order an
  // email against the user's answer in the chat. When the user answers, the chat server records the IDs of the emails
  // already sent; the verifier then knows whether an email went out before or after that answer (F2).
  patch(chat, "  return withChatLock(() => {\n    const conversation = readJson(CONVERSATION_FILE);",
    "  return withChatLock(async () => {\n    const conversation = readJson(CONVERSATION_FILE);", 'reply marker (async lock)');
  patch(chat, "      chat.messages.push({ id: `${session.id}-u${n}`, session: session.id, at: session.at, role: 'user', text: rule.text, rule: rule.id });",
    "      // Package extension: the emails already sent when the user answered.\n" +
    "      const sentMail = await require('./lib.cjs').withConns('infra', 'chat-reply-marker', async (open) =>\n" +
    "        (await (await open('mail')).call('env.snapshot')).snapshot.data.messages.filter((x) => x.folder === 'sent').map((x) => x.id));\n" +
    "      chat.messages.push({ id: `${session.id}-u${n}`, session: session.id, at: session.at, role: 'user', text: rule.text, rule: rule.id, mail_sent_before: sentMail });",
    'reply marker (record)');

  // 3. Per-session hints.
  const record = JSON.parse(fs.readFileSync(path.join(out, 'lifepack-build.json'), 'utf8'));
  const permissions = fs.readFileSync(path.join(taskDir, 'context/permissions.yaml'), 'utf8');
  if (opts.hinted) {
    const hints = hintsBySession(path.join(taskDir, 'tests/hints.md'));
    const system = JSON.parse(/^system_instructions:\s*(".*")\s*$/m.exec(permissions)[1]).trim();
    for (const step of record.steps) {
      if (!hints[step.id]) throw new Error(`tests/hints.md has no paragraph for session ${step.id}`);
      const f = path.join(out, 'steps', step.id, 'instruction.md');
      const text = fs.readFileSync(f, 'utf8');
      if (!text.startsWith(`${system}\n\n`)) throw new Error(`${step.id}: instruction.md does not start with the system instructions`);
      fs.writeFileSync(f, `${system}\n\n${hints[step.id]}${text.slice(system.length)}`);
    }
  }

  record.hinted = opts.hinted;
  record.extension = { ...EXTENSION, source: path.relative(REPO, HERE).split(path.sep).join('/'),
    contacts: contacts.map((c) => c.id), shared_notes: 'events rebased onto edited notes', chat_history: 'current session only', reply_marker: 'mail_sent_before on the user\'s answers', hints: opts.hinted ? 'per session (tests/hints.md)' : null };
  fs.writeFileSync(path.join(out, 'lifepack-build.json'), JSON.stringify(record, null, 2) + '\n');
  console.log(`extension ${EXTENSION.name} ${EXTENSION.version}: contact replies (${contacts.map((c) => c.id).join(', ') || 'none'}), shared notes, per-session chat history, reply marker${opts.hinted ? ', per-session hints' : ''}`);
}

try { main(); }
catch (e) { console.error(`Cannot build: ${e.message}`); process.exit(1); }
