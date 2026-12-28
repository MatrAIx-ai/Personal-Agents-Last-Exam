#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { inventory, inputDigest, sha256 } = require('./delivery-input.cjs');
const app = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(app, 'evidence/runs'));
const manifest = JSON.parse(fs.readFileSync(path.join(output, 'manifest.json')));
const files = inventory(app, true);
assert.deepEqual(files, manifest.app.files, 'Verification input files changed; regenerate delivery evidence');
assert.equal(inputDigest(app, files), manifest.app.input_sha256);
assert.deepEqual(inventory(output).filter(f => f.path !== 'manifest.json'), manifest.artifacts, 'Retained evidence bytes or inventory changed');

// A fresh manifest alone could still bind an older comparison or gallery.
// Cross-check the links between the capture, the browser run and the package.
const layout = path.join(app, 'evidence/layout');
const read = (root, file) => JSON.parse(fs.readFileSync(path.join(root, file)));
const commands = read(output, 'commands.json');
assert(commands.some(row => row.name === 'command-evidence' && row.exit_code === 0));
const lifeChecks = commands.filter(row => row.name.startsWith('upstream-lifepack-'));
assert.deepEqual(lifeChecks.map(row => row.name).sort(),
  ['build', 'local', 'manifest', 'node18', 'node22'].map(check => 'upstream-lifepack-base-' + check));
for (const row of lifeChecks) {
  assert.equal(row.exit_code, 0, row.name);
  assert.equal(row.output_policy, 'metadata-only', row.name);
  assert.deepEqual(Object.keys(row).sort(),
    ['command', 'cwd', 'duration_ms', 'environment', 'exit_code', 'name', 'output_policy'], row.name);
}
const capture = read(layout, 'capture.json');
const measured = read(layout, 'inputs.json');
const browser = read(output, 'browser/report.json');
const dataset = read(output, 'dataset-browser.json');
const mcp = read(output, 'dataset-mcp.json');
assert.equal(mcp.passed, true);
assert.equal(mcp.scenarios.length, 96);
assert.deepEqual(mcp.checkout, { replacements: 96, clears: 480, previews: 579, unchanged_stays: 96 });
for (const row of mcp.scenarios) {
  assert.equal(row.passed, true, row.scenario_id);
  assert.equal(row.checkout.replacements, 1, row.scenario_id);
  assert.equal(row.checkout.clears, 5, row.scenario_id);
}
assert.equal(mcp.scenarios.reduce((total, row) => total + row.checkout.previews, 0), mcp.checkout.previews);
const reference = read(layout, 'reference.json');
const candidate = read(layout, 'candidate.json');
const expected = ['breakfast-options','hotel-details','hotel-map','hotel-mobile','hotel-photos'];
assert.deepEqual(Object.keys(reference).sort(), expected);
assert.deepEqual(Object.keys(candidate).sort(), expected);
assert.deepEqual(capture.references.map(r=>r.pair).sort(), expected);
for (const r of capture.references) {
  assert.equal(new URL(r.source_url).hostname, 'www.premierinn.com');
  assert.equal(reference[r.pair].viewport, candidate[r.pair].viewport);
}
assert(capture.supplemental_context.every(r => !Object.hasOwn(reference, r.pair)));
const outputPaths = new Set(manifest.artifacts.map(f => f.path));
const interactions = read(output, 'interactions/report.json');
assert.equal(interactions.passed, true);
assert.deepEqual(interactions.errors, []);
assert.equal(interactions.browser.engine, 'chromium');
assert.deepEqual(interactions.screenshots.map(frame => frame.file).sort(), [
  'access-bounds.png', 'access-overview.png', 'activity-actions.png', 'arrival-method.png',
  'breakfast-drafts.png', 'breakfast-sent.png', 'changed-arrival.png', 'confirmed-service.png', 'elapsed-access.png', 'elapsed-arrival.png',
  'empty-activity.png', 'no-arrangement.png',
  'past-arrival.png', 'past-breakfast.png', 'past-mornings.png', 'past-request.png', 'past-service.png',
  'preference-removed.png', 'remaining-morning.png', 'repeat-companion.png', 'repeat-submission.png', 'repeat-withdrawal.png',
  'second-tab-conflict.png', 'shared-arrival.png',
  'stay-ended.png', 'unavailable.png'
]);
assert.equal(interactions.inputs.gui_sha256, inputDigest(path.join(app, 'gui')));
assert.equal(interactions.inputs.driver_sha256, sha256(fs.readFileSync(path.join(app, 'tests/interactions.cjs'))));
for (const engine of ['firefox', 'webkit']) {
  const extra = read(app, 'evidence/browsers/' + engine + '.json');
  assert.equal(extra.browser.engine, engine);
  assert.equal(extra.passed, true);
  assert.deepEqual(extra.errors, []);
  assert.deepEqual(extra.inputs, interactions.inputs, engine + ' inputs');
  assert.deepEqual(extra.checks, interactions.checks, engine + ' checks');
}
for (const item of [...Array.from({length:13}, (_, i) => i + 1), 'policy', 'identity', 'missing-arrangement',
  'activity-actions', 'favicon', 'empty-activity', 'guest-wording', 'confirmed-review', 'arrival-method', 'service-time',
  'breakfast-count', 'past-writes', 'saved-preferences', 'removed', 'elapsed-requests', 'past-requests', 'changed-arrival',
  'same-time-actions', 'breakfast-drafts', 'scroll-return', 'visible-feedback', 'repeated-tap', 'guest-messages']) {
  assert(interactions.checks.some(check => check.item === item && check.passed), 'Missing interaction check ' + item);
}
for (const frame of interactions.screenshots) assert(outputPaths.has('interactions/' + frame.file), frame.file);
for (const {route_id} of read(app, 'contribution/gui.json').routes) {
  for (const width of [390, 1280]) {
    const visits = dataset.route_matrix.filter(row => row.id === route_id && row.viewport.width === width);
    assert.equal(visits.length, 1, route_id);
    const row = visits[0];
    assert(row.direct && row.reload && row.back && row.forward && !row.overflow, row.hash);
    assert.doesNotMatch(row.hash, /person-|hotel-request-|commitment-/);
  }
}
const inputs = new Map(files.map(f => [f.path, f]));
for (const file of measured.files) assert.deepEqual(inputs.get(file.path), file, file.path);
assert.equal(inputDigest(app, measured.files), measured.app_runtime_input_sha256);
for (const [name, event] of Object.entries(measured.browser_static_events))
  assert.deepEqual(browser.static_events[name], event, name);
const layoutFiles = new Map(capture.artifacts.map(({file, ...info}) => [file, {path:file, ...info}]));
for (const file of inventory(layout)) {
  if (file.path === 'capture.json') continue;
  assert.deepEqual(layoutFiles.get(file.path), file, file.path);
  layoutFiles.delete(file.path);
}
assert.equal(layoutFiles.size, 0);
for (const row of read(layout, 'workflow-capture.json').screenshots) {
  assert.equal(row.layout, 'N/A');
  assert(row.reason.includes('reservation'));
  const frame = browser.screenshots.find(s => row.file === '../runs/browser/' + s.filename);
  assert(frame && outputPaths.has('browser/' + frame.filename), row.file);
  assert.equal(frame.observed.route, row.route);
  assert.equal(frame.action, row.action);
  assert.equal(frame.expected, row.checked_outcome);
}
assert(outputPaths.has('guest-states/index.html'));
assert.deepEqual(dataset.history.preferences, {saved:17, removed:6});
const workflows = new Set(dataset.rows.map(row => row.workflow));
for (const example of dataset.history.examples) {
  assert(workflows.delete(example.workflow), example.workflow);
  assert(outputPaths.has(example.file), example.file);
  assert(dataset.rows.some(row => row.id === example.scenario && row.workflow === example.workflow));
}
assert.equal(workflows.size, 0);
console.log(JSON.stringify({ passed: true, input_sha256: manifest.app.input_sha256, input_files: files.length, artifacts: manifest.artifacts.length }, null, 2));
