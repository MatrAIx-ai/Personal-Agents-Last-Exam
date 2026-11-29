'use strict';
// The committed GUI evidence index must hang together: every step has its screenshot, every
// workflow has the required kinds of step, and every acceptance check it cites exists.
// The screenshots themselves are produced by tests/web/evidence.cjs with a real browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '../evidence');
const record = JSON.parse(fs.readFileSync(path.join(dir, 'sequences.json'), 'utf8'));
const index = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
const references = JSON.parse(fs.readFileSync(path.join(dir, 'reference/references.json'), 'utf8'));
const acceptance = fs.readFileSync(path.join(__dirname, 'web/acceptance.cjs'), 'utf8');

test('the GUI evidence index covers every workflow with ordered steps, their screenshots and their checks', () => {
  assert.equal(record.app_version, require('../app.json').version, 'Evidence was captured from this App version');
  assert.match(record.code_commit, /^[0-9a-f]{40}$/);
  assert.deepEqual(record.workflows.map(w => w.id), ['W1', 'W2', 'W3', 'W4', 'D1']);
  const files = new Set(fs.readdirSync(path.join(dir, 'screens')));
  const used = new Set();
  for (const w of record.workflows) {
    assert.deepEqual(w.steps.map(s => s.n), w.steps.map((s, i) => i + 1), w.id + ' steps are numbered in order');
    for (const s of w.steps) {
      const file = path.basename(s.screenshot);
      assert.ok(files.has(file) && fs.statSync(path.join(dir, s.screenshot)).size > 5000, s.screenshot);
      used.add(file);
      assert.ok(s.action && s.expected && s.observed.length >= 1 && s.state.length >= 1, w.id + '.' + s.n + ' states an action, an expectation, what the page showed and what was read independently');
      assert.ok(index.includes('### ' + w.id + '.' + s.n + ' ' + s.title) && index.includes('](' + s.screenshot + ')'), w.id + '.' + s.n + ' is in the index');
      // Each cited acceptance check is a check that the browser acceptance really makes.
      for (const name of s.tests) assert.ok(acceptance.includes("record('" + name.replace(/'/g, "\\'") + "'"), w.id + '.' + s.n + ' cites an acceptance check that exists: ' + name);
    }
  }
  assert.deepEqual([...files].sort(), [...used].sort(), 'No screenshot is left unreferenced');
  // The kinds of step the evidence contract asks for, per core workflow.
  const titles = id => record.workflows.find(w => w.id === id).steps.map(s => s.title).join(' | ');
  for (const id of ['W1', 'W2', 'W3', 'W4']) {
    assert.match(titles(id), /Start/, id + ' has a starting state');
    assert.match(titles(id), /[Rr]eview/, id + ' has a review step');
    assert.match(titles(id), /Outcome/, id + ' has a visible outcome');
    assert.match(titles(id), /Refused|Denied/, id + ' has a refused or denied case');
  }
  assert.match(titles('W1'), /Edit/); assert.match(titles('W1'), /Cancel/); assert.match(titles('W1'), /Conflict/);
  assert.match(titles('W3'), /Edit/); assert.match(titles('W3'), /Cancel/);
  const text = JSON.stringify(record);
  for (const code of ['deadline_passed', 'date_out_of_range', 'stale_version', 'permission_denied', 'return_started']) assert.ok(text.includes(code), 'A step demonstrates ' + code);
});

test('reference captures are real pages with their source and date, and unavailable ones are recorded, not invented', () => {
  assert.ok(references.captured.length >= 1);
  for (const r of references.captured) {
    assert.match(r.url, /^https:\/\//); assert.match(r.captured_on, /^\d{4}-\d{2}-\d{2}$/); assert.equal(r.http_status, 200);
    assert.ok(fs.statSync(path.join(dir, 'reference', r.file)).size > 5000 && index.includes('reference/' + r.file) && index.includes(r.url), r.file);
    assert.ok(r.workflows.length && r.illustrates);
  }
  // The pages the approved proposal cites are either captured or listed with what they returned.
  const cited = references.unavailable.filter(r => r.cited_in === 'approved proposal');
  assert.equal(cited.length + references.captured.filter(r => /ups\.com|fedex\.com/.test(r.url)).length, 3);
  for (const r of references.unavailable) assert.ok(r.observed && r.tried_on && index.includes(r.url), r.url);
  assert.ok(fs.readdirSync(path.join(dir, 'reference')).filter(f => !f.endsWith('.json')).every(f => references.captured.some(r => r.file === f)), 'No reference image without a record');
});
