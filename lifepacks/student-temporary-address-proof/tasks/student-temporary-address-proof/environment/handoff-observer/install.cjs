'use strict';

// Apply the task's observation hook to the compiled environment, never to the source adapter.
// Run on a generated local-run build or inside this task's Docker image before initial seeding.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const digest = data => createHash('sha256').update(data).digest('hex');
const [generated, runtimeRoot] = process.argv.slice(2);
if (!generated || !runtimeRoot) throw new Error('Usage: node install.cjs GENERATED_PALE_TASK GENERATED_PALE_ROOT');
const task = JSON.parse(fs.readFileSync(path.join(generated, 'private/task.json')));
if (task.task_id !== 'student-temporary-address-proof') throw new Error('Unexpected generated task.');
if (digest(fs.readFileSync(path.join(runtimeRoot,'runtime/core/mcp.cjs'))) !== '0083565e2d60c282a549abf7e5d7e6636d0b465a48ccf7e74e8fd202c029b113') {
  throw new Error('The Files transaction implementation differs from the pinned version.');
}

function installed(file, sha256, substitutions) {
  const source = fs.readFileSync(file, 'utf8');
  const pristine = substitutions.reduce((s, [original, replacement]) => s.replace(replacement, original), source);
  if (digest(pristine) !== sha256) throw new Error('Unrecognized generated script: '+path.basename(file));
  const updated = substitutions.reduce((s, [original, replacement]) => {
    if (s.split(original).length !== 2) throw new Error('Expected one occurrence in '+path.basename(file));
    return s.replace(original, replacement);
  }, pristine);
  return {file, source, updated};
}
const chat = installed(path.join(generated,'chat-server.cjs'), '19201d43553356459aca06313496c7125b20e49ba63621529a23546b7da822df', [
  ["return withChatLock(() => {", "return withChatLock(async () => {"],
  ["chat.messages.push({ id: \`${session.id}-a${n}\`, session: session.id, at: session.at, role: 'assistant', text });",
    "const outgoing = { id: \`${session.id}-a${n}\`, session: session.id, at: session.at, role: 'assistant', text };\n    chat.messages.push(outgoing);"],
  ["writeJson(CONVERSATION_FILE, conversation);", "await require('./handoff-observer.cjs').commit(outgoing, () => writeJson(CONVERSATION_FILE, conversation));"]
]);
const manager = installed(path.join(generated,'pale-task.cjs'),'b0801ce6fc47deacb9f55279da0a29d4ca59f81ebc3c85543908191ada16cdf0',[
  ["chat: { messages: [] }","chat: { messages: [], handoff_observer: require('./handoff-observer.cjs').schema }"]
]);
fs.copyFileSync(path.join(__dirname,'observe.cjs'), path.join(generated,'handoff-observer.cjs'));
for (const {file,source,updated} of [chat,manager]) {
  if (source === updated) continue;
  const tmp = file + '.observer-' + process.pid;
  fs.writeFileSync(tmp, updated, {mode:fs.statSync(file).mode & 0o777});
  fs.renameSync(tmp,file);
}
