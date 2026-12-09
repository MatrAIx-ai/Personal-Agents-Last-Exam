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
const read = f => fs.readFileSync(f, 'utf8');
const json = f => JSON.parse(read(f));
const save = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
function replaceOnce(s, a, b) { assert.equal(s.split(a).length, 2, 'Pinned adapter hook changed: ' + a); return s.replace(a, () => b); }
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
  const hint = read(path.join(task, 'tests/hints.md')).trim();
  const receipts = path.join(service, 'private/steps');
  const sources = { 'rev02-manuscript': 'rev-02/manuscript.tex', 'rev02-figure': 'rev-02/figure.tex', 'rev02-annotated': 'rev-02/annotated.tex', 'rev02-clean': 'rev-02/clean.tex', 'sync-note': 'sync-note.txt' };
  for (const [index, step] of build.steps.entries()) {
    const dir = path.join(draft, 'steps', step.id);
    const file = path.join(dir, 'workdir/.pale-step.json');
    const oldReceipt = String(index).padStart(2, '0') + '-' + hash(fs.readFileSync(file));
    const payload = json(file);
    fs.appendFileSync(path.join(dir, 'instruction.md'), '\nThe local draft shell tool provides list, read, write and build in `/workspace/manuscript-draft`. Build a local TeX entry point to create its PDF, then read the PDF as base64 for Files. Read the protected revisions through Files.\n');
    for (const delivery of payload.events) {
      assert.equal(delivery.app, 'files');
      const id = delivery.event.payload.id;
      if (!Object.hasOwn(sources, id)) throw new Error('Unknown scheduled event ' + id);
      delivery.content = read(path.join(task, 'context/events/assets', sources[id]));
    }
    if (flags.includes('--hinted') && index === build.steps.length - 1) {
      payload.hint = hint;
      fs.appendFileSync(path.join(dir, 'instruction.md'), '\n' + hint + '\n');
    }
    save(file, payload);
    const newReceipt = String(index).padStart(2, '0') + '-' + hash(fs.readFileSync(file));
    if (oldReceipt !== newReceipt) fs.renameSync(path.join(receipts, oldReceipt), path.join(receipts, newReceipt));
  }
  build.hinted = flags.includes('--hinted');
  build.task_extension = { name: 'scoped-manuscript-revision', version: '0.2.0', history: flags.includes('--counterfactual') ? 'paired' : 'original', compiler_sha256: hash(fs.readFileSync(__filename)), shell_audit: 'pale380-shell-audit/1' };
  save(marker, build);
  fs.renameSync(draft, out);
  console.log('LifePack manuscript task compiled at ' + out);
} finally { if (fs.existsSync(draft)) fs.rmSync(draft, { recursive: true }); }
