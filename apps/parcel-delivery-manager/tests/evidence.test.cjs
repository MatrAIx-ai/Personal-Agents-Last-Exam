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
      assert.match(s.address, /^\/(\?|track\/|locations|$)/, w.id + '.' + s.n + ' records the address the page was at');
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
    assert.match(titles(id), /Invalid|Refused|Denied/, id + ' has an invalid, refused or denied case');
  }
  assert.match(titles('W1'), /Edit/); assert.match(titles('W1'), /Cancel/); assert.match(titles('W1'), /Conflict/);
  assert.match(titles('W3'), /Edit/); assert.match(titles('W3'), /Cancel/);
  const text = JSON.stringify(record);
  for (const code of ['deadline_passed', 'date_out_of_range', 'point_closed', 'stale_version', 'permission_denied', 'return_started']) assert.ok(text.includes(code), 'A step demonstrates ' + code);
  // The page structure a tracking page is expected to have is shown, not only described.
  for (const shown of ['Estimated delivery', 'Progress bar', 'Arriving today', 'Left at: building mailroom', 'nearest first', 'numbered pins', 'with nothing clicked']) assert.ok(text.includes(shown), 'A step shows: ' + shown);
  // Every view a workflow passes through has an address of its own.
  const addresses = new Set(record.workflows.flatMap(w => w.steps.map(s => s.address.replace(/S\d+/, ':id').replace(/\?.*/, ''))));
  for (const address of ['/', '/track/:id', '/track/:id/change/date', '/track/:id/change/address', '/track/:id/change/hold', '/track/:id/change/pickup-point', '/track/:id/authorize', '/locations']) assert.ok(addresses.has(address), 'A step is at ' + address);
});

test('reference screenshots are recorded with their source, date and how they were taken; nothing is invented', () => {
  const captures = references.manual.pages.flatMap(page => page.captures.map(c => ({...c, url: page.url})));
  assert.match(references.manual.captured_on, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(references.manual.captured_by, /by hand/);
  for (const page of references.manual.pages) { assert.match(page.url, /^https:\/\//); assert.ok(page.product && page.cited_in && page.captures.length); assert.ok(index.includes(page.url)); }
  for (const c of captures) {
    assert.ok(fs.statSync(path.join(dir, 'reference', c.file)).size > 5000 && index.includes('](reference/' + c.file + ')') && c.shows, c.file);
  }
  // Every core workflow is compared against at least one reference screenshot.
  for (const id of ['W1', 'W2', 'W3', 'W4']) assert.ok(captures.some(c => c.workflows.includes(id)), id + ' has a reference screenshot');
  // Each page the approved proposal cites is either captured or listed with the reason it is not.
  const cited = ['https://www.ups.com/us/en/track/change-delivery', 'https://www.fedex.com/en-us/delivery-manager.html',
    'https://www.fedex.com/en-us/customer-support/faqs/receiving/delivery/when-where-pickup-my-package.html'];
  for (const url of cited) {
    const captured = references.manual.pages.some(page => page.url === url), skipped = references.not_captured.find(r => r.url === url);
    assert.ok(captured !== Boolean(skipped), url + ' is captured or explained, not both');
    if (skipped) assert.ok(skipped.reason && index.includes(url));
    assert.ok(references.automated.results.some(r => r.url === url && r.observed), 'What an automated session got from ' + url + ' is recorded');
  }
  const images = fs.readdirSync(path.join(dir, 'reference')).filter(f => !f.endsWith('.json'));
  assert.deepEqual(images.sort(), captures.map(c => c.file).sort(), 'No reference image without a record, and no record without its image');
});
