'use strict';
// The committed GUI evidence index must hang together: every step has its screenshot, every
// workflow has the required kinds of step, and every acceptance check it cites exists.
// The screenshots themselves are produced by tests/web/evidence.cjs with a real browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const dir = path.join(__dirname, '../evidence');
const record = JSON.parse(fs.readFileSync(path.join(dir, 'sequences.json'), 'utf8'));
const index = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
const references = JSON.parse(fs.readFileSync(path.join(dir, 'reference/references.json'), 'utf8'));
const acceptance = fs.readFileSync(path.join(__dirname, 'web/acceptance.cjs'), 'utf8');

test('the GUI evidence index covers every workflow with ordered steps, their screenshots and their checks', () => {
  assert.equal(record.app_version, require('../app.json').version, 'Evidence was captured from this App version');
  assert.match(record.code_commit, /^[0-9a-f]{40}$/);
  assert.deepEqual(record.workflows.map(w => w.id), ['W1', 'W2', 'W3', 'W4', 'D1', 'R1', 'R2']);
  const files = new Set(fs.readdirSync(path.join(dir, 'screens')));
  const used = new Set();
  for (const w of record.workflows) {
    assert.deepEqual(w.steps.map(s => s.n), w.steps.map((s, i) => i + 1), w.id + ' steps are numbered in order');
    for (const s of w.steps) {
      const file = path.basename(s.screenshot);
      assert.ok(files.has(file) && fs.statSync(path.join(dir, s.screenshot)).size > 5000, s.screenshot);
      used.add(file);
      assert.ok(s.action && s.expected && s.observed.length >= 1 && s.state.length >= 1, w.id + '.' + s.n + ' states an action, an expectation, what the page showed and what was read independently');
      assert.match(s.address, /^\/(\?|track\/|locations|requests|collectors|notices|$)/, w.id + '.' + s.n + ' records the address the page was at');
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
  const published = references.in_use.screens.filter(x => x.kind === 'published');
  assert.deepEqual(images.sort(), [...captures, ...published].map(c => c.file).sort(), 'No reference image without a record, and no record without its image');
});

test('screens of the products in use are recorded with their address, date, capturer, masking and matched workflow, beside an implemented step', () => {
  const use = references.in_use, steps = new Set(record.workflows.flatMap(w => w.steps.map(s => w.id + '.' + s.n)));
  assert.match(use.captured_on, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(use.captured_by && use.browser && index.includes(use.captured_by) && index.includes('### The products in use'));
  assert.deepEqual([...new Set(use.screens.map(x => x.kind))].sort(), ['live', 'published']);
  for (const x of use.screens) {
    assert.match(x.url, /^https:\/\//, x.id);
    assert.ok(x.screen && x.product && x.shows && x.alike && x.differs && x.masking, x.id + ' says what it shows, what is alike, what differs and what is masked');
    assert.ok(x.workflows.length && x.workflows.every(id => ['W1', 'W2', 'W3', 'W4'].includes(id)), x.id + ' is matched with a workflow');
    assert.ok(x.implemented.length && x.implemented.every(([id, n]) => steps.has(id + '.' + n) && x.workflows.includes(id)), x.id + ' is beside implemented steps of its workflows');
    for (const text of [x.url, x.masking, x.shows, '#### ' + x.screen]) assert.ok(index.includes(text), x.id + ' is in the index with: ' + text.slice(0, 40));
    // What an automated session got from the page it was captured from is on record, and it opened.
    assert.ok(references.automated.also.some(r => r.url === x.url && /^HTTP 200/.test(r.observed)), x.id + ' was captured from a page that opened');
    if (x.kind === 'published') {
      assert.match(x.published_picture, /^https:\/\//);
      assert.ok(fs.statSync(path.join(dir, 'reference', x.file)).size > 5000 && index.includes('](reference/' + x.file + ')') && index.includes(x.published_picture), x.file);
    } else {
      // A live page is the reference side of a layout pair, and its picture is the one the report keeps.
      const pair = references.layout.pairs.find(p => p.name === x.layout_pair);
      assert.ok(pair && pair.source === x.url && pair.captured_on === use.captured_on, x.id + ' is the page measured as `' + x.layout_pair + '`');
      const shot = JSON.parse(fs.readFileSync(path.join(dir, 'layout/reference.json'), 'utf8'))[pair.name].shot;
      const copy = 'layout/report/shots/ref-' + crypto.createHash('sha256').update(pair.name + '\0' + shot).digest('hex') + path.extname(shot);
      assert.ok(fs.statSync(path.join(dir, copy)).size > 5000 && index.includes('](' + copy + ')'), x.id + ' has its picture in the report and in the index');
    }
  }
});

test('a screen behind a sign-in is recorded N/A with its reason and a proposed alternative, never imitated', () => {
  const na = references.not_available, steps = new Set(record.workflows.flatMap(w => w.steps.map(s => w.id + '.' + s.n)));
  const pictures = new Set([...references.in_use.screens.map(x => x.id), ...references.manual.pages.flatMap(p => p.captures.map(c => c.file.replace(/\.webp$/, '')))]);
  assert.ok(index.includes('### Screens recorded as N/A') && index.includes(na.rule) && index.includes(na.proposed) && /gui-standard\.md/.test(na.rule));
  assert.ok(na.screens.length);
  for (const x of na.screens) {
    assert.ok(x.screen && x.reason && x.alternative_note && index.includes('**' + x.screen + '**') && index.includes(x.reason), x.id + ' is in the index with its reason');
    assert.ok(x.alternative.length && x.alternative.every(id => pictures.has(id) && index.includes('[' + id + ']')), x.id + ' names an alternative that is a captured picture');
    assert.ok(x.implemented.length && x.implemented.every(([id, n]) => steps.has(id + '.' + n)), x.id + ' is beside implemented steps');
    // No file under reference/ is named after the screen it stands in for.
    assert.ok(!fs.readdirSync(path.join(dir, 'reference')).some(f => f.startsWith(x.id)), x.id + ' has no picture of its own');
  }
});

test('the screenshot pairs give each GUI workflow its main page beside the reference, with a layout score or N/A and why', () => {
  const pairs = references.screenshot_pairs, na = new Set(references.not_available.screens.map(x => x.id));
  assert.ok(index.indexOf('## Screenshot pairs') > 0 && index.indexOf('## Screenshot pairs') < index.indexOf('## Delivery evidence index'));
  assert.ok(index.includes('| Page or state | Workflows | Reference screenshot | Implementation screenshot | Layout |'));
  for (const id of ['W1', 'W2', 'W3', 'W4']) assert.ok(pairs.some(x => x.workflows.includes(id)), id + ' has a screenshot pair');
  for (const row of pairs) {
    assert.ok(index.includes('| **' + row.state + '** |'), row.state);
    assert.ok(row.reference.length || na.has(row.reference_na), row.state + ' has a reference picture or an N/A screen');
    assert.ok(row.layout ? references.layout.pairs.some(p => p.name === row.layout) && !row.layout_na : row.layout_na && index.includes('N/A: ' + row.layout_na), row.state + ' is measured or says why not');
  }
  // Every core workflow's row in the delivery evidence index says how its layout was measured.
  const delivery = index.slice(index.indexOf('## Delivery evidence index'), index.indexOf('## Reference comparison')).split('\n').filter(l => /^\| \*\*W[1-4]\*\* /.test(l));
  assert.equal(delivery.length, 4);
  for (const line of delivery) assert.match(line, /Measured layout: (\[layout [\d.]+ -> \w+\]\(layout\/report\/index\.html\)|N\/A, )/, line.slice(0, 40));
});

test('the layout comparison measures the pages the index names, and claims a score only for a measured pair', () => {
  const plan = references.layout, layout = path.join(dir, 'layout');
  const read = file => fs.existsSync(path.join(layout, file)) ? fs.readFileSync(path.join(layout, file), 'utf8') : null;
  const names = plan.pairs.map(pair => pair.name), guide = read('README.md');
  assert.ok(record.viewport.startsWith(plan.viewport.replace('x', ' x ') + ' CSS px'), 'Measured at the viewport of the screenshots');
  assert.ok(index.includes('## Layout comparison') && index.includes('](layout/README.md)') && guide, 'The index has the comparison and links its record');
  const candidate = JSON.parse(read('candidate.json'));
  assert.deepEqual(Object.keys(candidate), names, 'This App\'s side has exactly the pages of the pairs');
  for (const pair of plan.pairs) {
    const page = candidate[pair.name];
    assert.ok(!page.measurement_error && page.viewport === Number(plan.viewport.split('x')[0]) && new URL(page.url).pathname === pair.app_page, pair.name + ' is measured at ' + pair.app_page);
    assert.ok(pair.workflows.length && index.includes('`' + pair.name + '`') && guide.includes('`' + pair.name + '`'), pair.name + ' is in the index and in the record');
    // The report keeps its own copy of each picture, named by the pair and the file it came from.
    const copy = 'report/shots/app-' + crypto.createHash('sha256').update(pair.name + '\0' + page.shot).digest('hex') + path.extname(page.shot);
    assert.ok(fs.statSync(path.join(layout, read('reference.json') ? copy : page.shot)).size > 5000, pair.name + ' has its picture');
  }
  // Every core workflow has a pair, or says why its main page has none.
  for (const id of ['W1', 'W2', 'W3', 'W4']) assert.ok([...plan.pairs, ...plan.not_applicable].some(x => x.workflows.includes(id)), id);
  for (const none of plan.not_applicable) assert.ok(none.reason && none.counterpart && index.includes('N/A: ' + none.reason), none.page + ' is listed as not applicable with its reason');
  if (read('reference.json')) {
    const result = read('layout-compare.txt');
    assert.deepEqual(Object.keys(JSON.parse(read('reference.json'))).sort(), [...names].sort(), 'The reference side has the same pages');
    assert.ok(result && read('report/index.html'), 'A measured reference comes with its scores and its report page');
    for (const pair of plan.pairs) {
      assert.match(pair.source || '', /^https:\/\//, pair.name + ' names the page it was captured from'); assert.match(pair.captured_on || '', /^\d{4}-\d{2}-\d{2}$/);
      const score = (result.match(new RegExp('^' + pair.name + ' +([\\d.]+) +\\(similarity', 'm')) || [])[1];
      if (score) assert.ok(index.includes('**' + score + '**'), pair.name + ' is in the index with the score that was measured');
      const link = '[layout ' + score + ' -> ' + result.match(/-> +(\w+)\s*$/)[1] + '](layout/report/index.html)';
      if (score) for (const id of pair.workflows) assert.ok(index.split('\n').some(l => l.startsWith('| **' + id + '** ') && l.includes(link)), id + ' links the measured result from its row');
    }
    assert.match(index, new RegExp('\\*\\*Result: ' + result.match(/-> +(\w+)\s*$/)[1] + '\\.\\*\\*'), 'The index states the verdict that was measured');
  } else {
    for (const pair of plan.pairs) assert.ok(pair.source === null && pair.captured_on === null, pair.name + ' has no capture recorded before its reference is measured');
    assert.ok(index.includes('**Result: incomplete.**') && !/\*\*Result: (pass|fail)/.test(index) && /incomplete/i.test(guide), 'No score is claimed before the reference side is measured');
    for (const file of ['layout-compare.txt', 'report/index.html']) assert.equal(read(file), null, file + ' is not kept without a measured reference');
  }
});
