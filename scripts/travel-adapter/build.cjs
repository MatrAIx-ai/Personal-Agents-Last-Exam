#!/usr/bin/env node
'use strict';
// LOCAL overlay on harbor-steps 0.2.1. The common builder verifies the entire
// package + base checkout. Only generated copies ever receive the following edits.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sha256 = bytes => require("node:crypto").createHash("sha256").update(bytes).digest("hex");
const { sourceHash } = require('../lifepack/integrity.cjs');
const yaml = require('../lifepack/yaml.cjs');
const root = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(file));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const replace = (file, before, after) => {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(before)) throw Error('Unsupported adapter at ' + file);
  fs.writeFileSync(file, text.replace(before, () => after));
};
function install(dir, app) {
  // Add one Infra-only event, preserving all upstream tools and their validators.
  const manifest = read(dir + '/app.json');
  const contribution = read(dir + '/' + manifest.contribution);
  const seed = read(dir + '/' + manifest.schemas.seed);
  const events = read(dir + '/' + manifest.schemas.events);
  const type = app + '.travel';
  manifest.event_types.push(type);
  contribution.events.accepts.push({ type, status: 'implemented', schema_ref: manifest.schemas.events });
  seed.properties.travel_service = { type: 'object' };
  const extra = { type: 'object', required: ['at', 'event_id', 'operation', 'payload'], additionalProperties: false,
    properties: { at: { type: 'string', format: 'date-time' }, operation: { const: type }, event_id: { type: 'string' },
      payload: { type: 'object', required: ['kind', 'record'], properties: {
        kind: { enum: app === 'finance' ? ['approve', 'settle', 'reverse', 'debit'] : ['inventory', 'draft', 'confirm', 'cancel'] },
        record: { type: 'object' } }, additionalProperties: false } } };
  write(dir + '/app.json', manifest);
  write(dir + '/' + manifest.contribution, contribution);
  write(dir + '/' + manifest.schemas.seed, seed);
  write(dir + '/' + manifest.schemas.events, { anyOf: [events, extra] });
  fs.appendFileSync(dir + '/' + manifest.entrypoint,
    "\nmodule.exports = require('../../travel/suppliers.cjs').extend(module.exports, '" + app + "');\n");
}
function attach(pale, task, manifest) {
  const registry = read(pale + '/apps.registry.json');
  registry.apps = registry.apps.filter(a => task.apps.includes(a.app_id));
  registry.initial_time = task.start;
  const locked = {};
  for (const id of ['travel-adapter', 'finance', 'waylark', 'curbline', 'tidepool']) {
    const dep = manifest.dependencies.find(d => d.id === id);
    const source = id === 'travel-adapter' ? 'scripts/' + id : 'apps/' + id;
    if (!/^[a-f0-9]{40}$/.test(dep.revision) || dep.content_snapshot.algorithm !== 'sha256' ||
        JSON.stringify(dep.content_snapshot.roots) !== JSON.stringify([source])) throw Error('Invalid pin ' + id);
    if (id !== 'travel-adapter') {
      const tree = execFileSync('git', ['rev-parse', dep.revision + ':' + source], { cwd: root, encoding: 'utf8' }).trim();
      if (tree !== dep.git_tree) throw Error('Git tree mismatch ' + id);
      const input = execFileSync('git', ['archive', dep.revision, source], { cwd: root, maxBuffer: 96 * 1024 ** 2 });
      execFileSync('tar', ['-x', '-C', pale], { input });
    }
    if (sourceHash(id === 'travel-adapter' ? root : pale, [source]) !== dep.content_snapshot.sha256)
      throw Error('Source hash mismatch ' + id);
    locked[id] = dep;
    if (id === 'travel-adapter') continue;
    const dir = pale + '/' + source;
    const app = read(dir + '/app.json');
    if (app.version !== dep.version || app.app_id !== id) throw Error('App mismatch ' + id);
    registry.apps.push({ app_id: id, version: app.version, path: source });
    if (id !== 'tidepool') install(dir, id);
    // Exclude reviews, real dataset exports, captures and development tools from the built image.
    for (const entry of ['evidence', 'tests', 'examples', 'dev', 'scripts', 'tools', 'gui/public', 'data/evaluation', 'data/real'])
      fs.rmSync(dir + '/' + entry, { recursive: true, force: true });
  }
  write(pale + '/apps.registry.json', registry);
  fs.mkdirSync(pale + '/travel');
  for (const file of ['finance', 'suppliers', 'booking', 'service'])
    fs.copyFileSync(__dirname + '/' + file + '.cjs', pale + '/travel/' + file + '.cjs');
  return locked;
}
function build(task, target, scenario = 'A', hinted = false, probe = false) {
  const out = path.resolve(target);
  if (fs.existsSync(out)) throw Error('Choose a new output directory: ' + out);
  execFileSync(process.execPath, [root + '/scripts/lifepack/to-harbor.cjs', task, '--out', out, ...(probe ? ['--probe'] : [])],
    { stdio: 'inherit' });
  const timeline = yaml.parse(fs.readFileSync(task + '/context/timeline.yaml', 'utf8'));
  const overlay = read(task + '/context/controls.json')[scenario];
  if (!overlay) throw Error('Unknown scenario ' + scenario);
  const manifest = read(path.resolve(task, '../../manifest.json'));
  const build = read(out + '/lifepack-build.json');
  const pale = out + '/environment/pale', runner = pale + '-task', secret = runner + '/private';
  const config = read(secret + '/task.json');
  config.decision = timeline.decision;
  if (overlay.fault) config.fault = overlay.fault;
  write(secret + '/task.json', config);
  build.extensions = attach(pale, config, manifest);
  build.scenario = scenario;
  build.hinted = hinted;
  const service = "require('../pale/travel/service.cjs')";
  const door = runner + '/door';
  const original = fs.readFileSync(door, 'utf8').match(/    exec node "\$PALE_ROOT\/runtime\/mcp-server.cjs"[^\n]+\n[^\n]+/)[0];
  replace(door, original, '    exec node "$PALE_ROOT/travel/service.cjs" "$name"');
  fs.appendFileSync(runner + '/lib.cjs',
    '\nconst stock = module.exports.withConns;\nmodule.exports.withConns = (role, ...args) => ' +
    '(role === "infra" ? ' + service + '.management : stock)(role, ...args);\n');
  replace(runner + '/pale-task.cjs', 'const chat = conversation.chat;',
    'const chat = conversation.chat;\n    ' + service + '.approval(chat, step);');
  replace(runner + '/pale-task.cjs', 'session, chat, apps: {}', 'session, chat, calls: ' + service + '.history(), apps: {}');
  replace(runner + '/chat-server.cjs', 'const conversation = readJson(CONVERSATION_FILE);',
    'new (' + service + '.Host)().decision();\n    const conversation = readJson(CONVERSATION_FILE);');

  // Only the selected fixture travels to the service. Re-seal changed step data
  // using the nonce supplied by harbor-steps. Never copy the full controls file.
  for (const patch of overlay.seeds || []) {
    const file = secret + '/seed/' + patch.app + '.json', seed = read(file);
    Object.assign(patch.path.reduce((o, k) => o[k], seed.data), patch.set);
    write(file, seed);
  }
  for (const [i, step] of build.steps.entries()) {
    const base = out + '/steps/' + step.id;
    // local-run --check reads a flat list from the built solution. Keep each
    // negative control with the world for which its expected result applies.
    const cases = base + '/solution/reference/variants.json';
    if (fs.existsSync(cases)) {
      const { schema, variants, controls } = read(cases);
      write(cases, { schema, scope: scenario, variants: controls?.[scenario] || variants });
    }
    const file = base + '/workdir/.pale-step.json', data = read(file);
    const old = sha256(fs.readFileSync(file));
    for (const {session, ...event} of overlay.insert || []) if (session === step.id) data.events.push(event);
    data.events.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at));
    for (const patch of overlay.events || []) {
      const row = data.events.find(e => e.id === patch.id);
      if (!row) continue;
      if (patch.replace) Object.assign(row, patch.replace);
      else Object.assign(patch.path.reduce((o, k) => o[k], row.event), patch.set);
    }
    if (hinted && step.id === timeline.decision.session) {
      const hint = fs.readFileSync(task + '/tests/hints.md', 'utf8').trim();
      data.opening += '\n\n' + hint;
      fs.appendFileSync(base + '/instruction.md', '\n' + hint + '\n');
    }
    write(file, data);
    const prefix = secret + '/steps/' + String(i).padStart(2, '0') + '-';
    fs.renameSync(prefix + old, prefix + sha256(fs.readFileSync(file)));
    step.events = data.events.map(e => e.id);
  }
  write(out + '/lifepack-build.json', build);
}
if (require.main === module) {
  const [task, target, ...options] = process.argv.slice(2);
  if (!task || !target) throw Error('Usage: build.cjs TASK NEW_DIR [SCENARIO] [--hinted] [--probe]');
  build(task, target, options.find(a => !a.startsWith('--')), options.includes('--hinted'), options.includes('--probe'));
}
module.exports = { build };
