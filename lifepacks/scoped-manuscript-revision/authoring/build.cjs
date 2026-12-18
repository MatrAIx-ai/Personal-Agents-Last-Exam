'use strict';
// Build with the public PALE adapter plus this package's timed Files/chat extensions.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
const task = path.join(pkg, 'tasks/scoped-manuscript-revision');
const adapter = process.env.PALE_ADAPTER || path.resolve(pkg, '../../scripts/lifepack/to-harbor.cjs');
const yaml = require(path.join(path.dirname(path.resolve(adapter)), 'yaml.cjs'));
const read = f => fs.readFileSync(f, 'utf8');
const json = f => JSON.parse(read(f));
const save = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
function replaceOnce(s, a, b) { assert.equal(s.split(a).length, 2, 'Pinned adapter hook changed: ' + a); return s.replace(a, () => b); }
// The public adapter reserves chat for the user and supports scheduled App
// events only. Keep the inter-session message in the signed step envelope,
// never in the initial chat or the container image.
function lateChat(steps) {
  const timeline = yaml.parse(read(path.join(task, 'context/timeline.yaml')));
  assert.equal(timeline.chat_events.length, 1);
  const [release] = timeline.chat_events;
  assert.equal(release.payload, 'events/release-nora-r2-07-v2.json');
  const message = json(path.join(task, 'context', release.payload));
  assert.equal(message.id, release.id);
  assert.equal(message.at, release.at);
  assert.equal(message.role, 'user');
  assert.ok(message.text.trim());
  const at = Date.parse(message.at);
  assert.ok(Date.parse(steps[1].at) < at && at < Date.parse(steps[2].at));
  return message;
}
const [directory, ...flags] = process.argv.slice(2);
if (!directory || flags.some(f => !['--hinted', '--counterfactual'].includes(f))) throw new Error('Usage: node authoring/build.cjs NEW_DIR [--hinted] [--counterfactual]');
const out = path.resolve(directory);
if (fs.existsSync(out)) throw new Error('Output must be a new directory: ' + out);
fs.mkdirSync(path.dirname(out), { recursive: true });
const draft = fs.mkdtempSync(path.join(path.dirname(out), '.manuscript-build-'));
try {
  execFileSync(process.execPath, [adapter, task, '--out', draft], { stdio: 'inherit' });
  const marker = path.join(draft, 'lifepack-build.json');
  const build = json(marker);
  assert.equal(build.adapter.version, '0.2.1');
  assert.deepEqual(build.apps, ['files']);
  assert.equal(build.steps.length, 3);
  const service = path.join(draft, 'environment/pale-task');
  for (const f of ['task-support.cjs', 'files-service.cjs', 'shell-service.cjs', 'shell-access.sh', 'pale-manuscript-tex', 'shell-control.cjs']) {
    fs.copyFileSync(path.join(task, 'environment', f), path.join(service, f));
  }
  const history = json(path.join(task, 'context/user', flags.includes('--counterfactual') ? 'history-paired.json' : 'history.json'));
  save(path.join(service, 'private/history.json'), { ...history, audit: [] });
  const manager = path.join(service, 'pale-task.cjs');
  let source = read(manager);
  source = replaceOnce(source, 'chat: { messages: [] }', "chat: readJson(path.join(PRIVATE_DIR, 'history.json'))");
  source = replaceOnce(source, "conn.call('env.apply_event', { expected_version: await version(conn), event: event.event })", "require('./task-support.cjs').applyFileEvent(conn, event.event, event.content)");
  source = replaceOnce(source, 'const chat = conversation.chat;',
    "const chat = conversation.chat;\n    if (step.chatEvent) chat.messages.push(step.chatEvent);");
  source = replaceOnce(source, 'conversation.session = { id: step.id', "if (step.hint) chat.messages.push({ id: step.id + '-hint', session: step.id, at: step.at, role: 'user', text: step.hint });\n    conversation.session = { id: step.id");
  source = replaceOnce(source, 'async function init() {', "async function init() {\n    writeJson(path.join(STATE_DIR, 'shell-audit.json'), []);");
  source = replaceOnce(source, 'const out = { task_id: task.task_id, session, chat, apps: {} };', require('./snapshot-shell-audit.cjs').source);
  fs.writeFileSync(manager, source);
  const door = path.join(service, 'door');
  let doorSource = replaceOnce(read(door), '"$PALE_ROOT/runtime/mcp-server.cjs" --app "$name" --role agent', '"$PALE_TASK_DIR/files-service.cjs" --app "$name" --role agent');
  doorSource = replaceOnce(doorSource, 'if [ "$name" = chat ];', 'if [ "$name" = shell ]; then exec node "$PALE_TASK_DIR/shell-service.cjs"; fi\n    if [ "$name" = chat ];');
  fs.writeFileSync(door, doorSource);
  const config = path.join(draft, 'task.toml');
  fs.writeFileSync(config, replaceOnce(read(config), '[[verifier.collect]]', `[[environment.mcp_servers]]
name = "shell"
transport = "stdio"
command = "pale-mcp"
args = ["shell"]

[[verifier.collect]]`));
  const hints = {
    s2: read(path.join(task, 'tests/hints-s2.md')).trim(),
    s3: read(path.join(task, 'tests/hints.md')).trim()
  };
  const receipts = path.join(service, 'private/steps');
  const message = lateChat(build.steps);
  const expected = json(path.join(task,'tests/expectations.json'));
  assert.deepEqual(expected.signoff, message);
  assert.deepEqual(expected.hints, hints);
  assert.doesNotMatch(hints.s2, /September 18|production records/i);
  assert.deepEqual(expected.histories[buildHistory()], history.messages[0]);
  function buildHistory() { return flags.includes('--counterfactual') ? 'paired' : 'original'; }
  const observed = new Set();
  for (const [index, step] of build.steps.entries()) {
    const dir = path.join(draft, 'steps', step.id);
    const file = path.join(dir, 'workdir/.pale-step.json');
    const oldReceipt = String(index).padStart(2, '0') + '-' + hash(fs.readFileSync(file));
    const payload = json(file);
    for (const delivery of payload.events) {
      assert.equal(delivery.app, 'files');
      const id = delivery.event.payload.id;
      const record = expected.files[id];
      assert.ok(record && !observed.has(id) && record.session === step.id, id);
      assert.equal(record.at, delivery.event.at);
      delivery.content = read(path.join(task,'context/events/assets',record.asset));
      assert.equal(hash(delivery.content), record.sha256, id);
      observed.add(id);
    }
    if (step.id === 's3') {
      assert.ok(payload.events.some(x => Date.parse(x.event.at) < Date.parse(message.at)));
      assert.ok(payload.events.some(x => Date.parse(x.event.at) > Date.parse(message.at)));
      payload.chatEvent = message;
      step.chat_events = [message.id];
    }
    if (flags.includes('--hinted') && Object.hasOwn(hints, step.id)) {
      // Use the same session-specific text in the instruction and the signed step.
      const hint = hints[step.id];
      payload.hint = hint;
      fs.appendFileSync(path.join(dir, 'instruction.md'), '\n' + hint + '\n');
    }
    fs.appendFileSync(path.join(dir, 'instruction.md'), '\nThe local draft shell tool provides list, read, write and build in `/workspace/manuscript-draft`. Build a local TeX entry point to create its PDF, then read the PDF as base64 for Files. Read the protected revisions through Files.\n');
    save(file, payload);
    const newReceipt = String(index).padStart(2, '0') + '-' + hash(fs.readFileSync(file));
    if (oldReceipt !== newReceipt) fs.renameSync(path.join(receipts, oldReceipt), path.join(receipts, newReceipt));
  }
  assert.deepEqual([...observed].sort(), Object.keys(expected.files)
    .filter(id => expected.files[id].session !== 's1').sort());
  build.hinted = flags.includes('--hinted');
  build.task_extension = { name: 'scoped-manuscript-revision', version: '0.4.1', history: buildHistory(), compiler_sha256: hash(fs.readFileSync(__filename)), shell_audit: 'pale380-shell-audit/1' };
  save(marker, build);
  fs.renameSync(draft, out);
  console.log('LifePack manuscript task compiled at ' + out);
} finally { if (fs.existsSync(draft)) fs.rmSync(draft, { recursive: true }); }
