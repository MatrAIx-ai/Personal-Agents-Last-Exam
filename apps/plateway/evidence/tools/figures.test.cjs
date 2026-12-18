'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hashProblems, countProblems, shareProblems, changeDateProblems, captionProblems, captureProblems, seedProblems, feeProblems, recordProblems, recordFigures, digestProblems, figures, COUNTS, DOCS, RECORD } = require('./figures.cjs');

const root = path.resolve(__dirname, '..', '..', '..', '..');
const put = (file, text) => { fs.writeFileSync(file + '.new', text); fs.renameSync(file + '.new', file); };

test('every hash and figure the evidence index and the validation report quote is the generated one', () => {
  assert.deepEqual([...hashProblems(), ...countProblems()], []);
  assert.deepEqual([...shareProblems(), ...changeDateProblems()], []);
});

test('a stale hash or count in either document is found', () => {
  const doc = path.join(root, DOCS[0]);
  const kept = fs.readFileSync(doc, 'utf8');
  const now = figures();
  try {
    put(doc, kept.replace('`dataset/base.json` (`', '`dataset/base.json` (`0000'));
    assert.ok(hashProblems().some(problem => problem.includes('dataset/base.json is `')));
    put(doc, kept.replace(now.replay_steps.toLocaleString('en-US') + ' dated steps', '1 dated steps'));
    assert.ok(countProblems().some(problem => problem.includes('replay_steps is ' + now.replay_steps.toLocaleString('en-US') + ', not 1')));
  } finally { put(doc, kept); }
  assert.deepEqual(hashProblems().filter(problem => problem.includes('0000')), []);
  const report = path.join(root, DOCS[1]), before = fs.readFileSync(report, 'utf8'), shares = before.match(/\((\d+\.\d)% observed, (\d+\.\d)% observed or inferred\)/);
  try {
    put(report, before.replace(shares[0], '(9.2% observed, 42.3% observed or inferred)'));
    assert.deepEqual(shareProblems().map(one => one.replace(/ line \d+/, '')), [DOCS[1] + ': the window shares are ' + shares[1] + '% and ' + shares[2] + '%, the report says 9.2% and 42.3%']);
  } finally { put(report, before); }
  assert.deepEqual(shareProblems(), []);
});

test('every reference capture the evidence index cites is captioned with the size and the coverings its record gives', () => {
  assert.deepEqual(captionProblems(), []);
  const record = path.join(__dirname, '..', 'reference', 'doordash', 'captures-signed-in.json');
  const kept = fs.readFileSync(record, 'utf8');
  try {
    const one = JSON.parse(kept);
    one.captures[0].masked.push('the card digits, covered with solid grey');
    put(record, JSON.stringify(one, null, 2) + '\n');
    assert.ok(captionProblems().some(problem => problem.includes('25-checkout-desktop-1.jpg is recorded as covering') && problem.includes('the card digits')));
  } finally { put(record, kept); }
  assert.deepEqual(captionProblems(), []);
});

test('every reference capture in the package has the hash and the size its record gives', () => {
  assert.deepEqual(captureProblems(), []);
  const record = path.join(__dirname, '..', 'reference', 'doordash', 'captures.json');
  const kept = fs.readFileSync(record, 'utf8');
  const first = JSON.parse(kept).captures[0].file;
  try {
    const one = JSON.parse(kept);
    one.captures[0].sha256 = '0'.repeat(64);
    put(record, JSON.stringify(one, null, 1) + '\n');
    assert.ok(captureProblems().some(problem => problem.includes(first) && problem.includes('the record says `000000000000')));
    const two = JSON.parse(kept);
    two.captures[0].pixels = [1, 2];
    put(record, JSON.stringify(two, null, 1) + '\n');
    assert.ok(captureProblems().some(problem => problem.includes(first) && problem.includes('the record says 1 \u00d7 2 px')));
  } finally { put(record, kept); }
  assert.deepEqual(captureProblems(), []);
});

test('every as-of seed id the two documents quote is one a generated record holds', () => {
  assert.deepEqual(seedProblems(), []);
  const doc = path.join(root, DOCS[0]);
  const kept = fs.readFileSync(doc, 'utf8');
  try {
    put(doc, kept.replace(/plateway-delivery-asof-([0-9A-Za-z.]+)-([0-9a-f]{12})/, 'plateway-delivery-asof-$1-000000000000'));
    assert.ok(seedProblems().some(problem => problem.includes('000000000000 is in no generated record')));
  } finally { put(doc, kept); }
  assert.deepEqual(seedProblems(), []);
});

test('each count the documents quote is tied to a generated figure, and every kind of count is quoted at least once', () => {
  const held = new Set();
  assert.deepEqual(countProblems(held), []);
  const now = figures();
  assert.deepEqual([...new Set(COUNTS.map(([key]) => key))].filter(key => !Number.isInteger(now[key])), []);
  assert.deepEqual([...new Set(COUNTS.map(([key]) => key))].filter(key => !held.has(key)), []);
});

test('a wrong event, photo, price, order, copy or fee count is found, in digits and in words', () => {
  const now = figures();
  for (const [file, before, after, problem] of [
    ['apps/plateway/README.md', now.price_observed.toLocaleString('en-US') + ' observed, ' + now.price_derived + ' derived', now.price_observed.toLocaleString('en-US') + ' observed, 4 derived', 'price_derived is 5, not 4'],
    ['apps/plateway/README.md', '37 of the 1,203 dishes) are illustrative', '37 of the 1,162 dishes) are illustrative', 'dishes is 1,203, not 1,162'],
    ['apps/plateway/evidence/README.md', '37 of the 1,203 dishes, illustrative', '37 of the 1,162 dishes, illustrative', 'dishes is 1,203, not 1,162'],
    ['apps/plateway/README.md', 'seventeen of the eighteen archived copies', 'sixteen of the eighteen archived copies', 'copies_with_rate is 17, not sixteen'],
    ['apps/plateway/README.md', '39 prices stand only on a page with Pickup chosen', '33 prices stand only on a page with Pickup chosen', 'pickup_prices is 39, not 33'],
    ['docs/validation/plateway-v1.0.0.md', 'Eight December prices are printed with a plus', 'Seven December prices are printed with a plus', 'plus_prices is 8, not Seven'],
    ['docs/validation/plateway-v1.0.0.md', '203 dish-months from a two-for offer and 183 from', '203 dish-months from a two-for offer and 180 from', 'pickup_months is 183, not 180'],
    ['apps/plateway/README.md', now.fixture_generated + ' orders (45 delivered, 2 rejected', now.fixture_generated + ' orders (45 delivered, 6 rejected', 'history_rejected is 2, not 6'],
    ['apps/plateway/README.md', 'Four dishes have no printed price', 'Three dishes have no printed price', 'unpriced is 4, not Three'],
    ['apps/plateway/README.md', 'eighteen archived copies', 'fifteen archived copies', 'copies is 18, not fifteen'],
    ['docs/validation/plateway-v1.0.0.md', now.fee_stores + ' stores carry a fee text', '331 stores carry a fee text', 'fee_stores is 330, not 331'],
    ['apps/plateway/gui/README.md', 'The ' + now.photos + ' photos (6 restaurants at 1260 x 840, ' + now.dish_photos + ' dishes', 'The ' + now.photos + ' photos (6 restaurants at 1260 x 840, 40 dishes', 'dish_photos is 37, not 40'],
    ['apps/plateway/contribution/dataset.json', now.fixture_generated + ' orders (45 delivered', '45 orders (45 delivered', 'fixture_generated is 48, not 45'],
    ['docs/validation/plateway-v1.0.0.md', 'all ' + now.fixture_orders + ' orders, including', 'all 57 orders, including', 'fixture_orders is 60, not 57'],
    ['docs/validation/plateway-v1.0.0.md', '(48 synthetic orders to July', '(45 synthetic orders to July', 'fixture_generated is 48, not 45'],
    ['docs/validation/plateway-v1.0.0.md', 'two rejections by restaurants', 'six rejections by restaurants', 'history_rejected is 2, not six'],
    ['docs/validation/plateway-v1.0.0.md', 'eighteen archived copies, of sixteen dates', 'eighteen archived copies, of eighteen dates', 'copy_dates is 16, not eighteen'],
    ['docs/validation/plateway-v1.0.0.md', now.shown_prices + ' of ' + now.shown_dishes + ' prices are real', '957 of 957 prices are real', 'shown_prices is 946, not 957'],
    ['docs/validation/plateway-v1.0.0.md', now.shown_descriptions + ' of ' + now.shown_dishes + ' descriptions are real', '957 of 957 descriptions are real', 'shown_descriptions is 878, not 957'],
    ['apps/plateway/README.md', 'the account has 183 orders', 'the account has 184 orders', 'orders_now is 183, not 184'],
    ['apps/plateway/README.md', '5 restaurant pauses and 5 reopenings', '10 restaurant pauses and 5 reopenings', 'paused is 5, not 10'],
    ['apps/plateway/contribution/dataset.json', '4 to 12 orders in every month', '4 to 10 orders in every month', 'month_high is 12, not 10'],
    ['apps/plateway/gui/src/app.js', 'six dishes have invented prices for part of the time (seven changes)', 'five dishes have invented prices for part of the time (seven changes)', 'changed_by_hand is 6, not five'],
    ['docs/validation/plateway-v1.0.0.md', now.hours_changes + ' events over ' + now.hours_days, '2 events over ' + now.hours_days, 'hours_changes is 5, not 2'],
    ['docs/validation/plateway-v1.0.0.md', '27 copies were fetched in all', '26 copies were fetched in all', 'copies_fetched is 27, not 26'],
    ['docs/validation/plateway-v1.0.0.md', 'Nine were read and not used', 'Eight were read and not used', 'copies_not_used is 9, not Eight'],
    ['docs/validation/plateway-v1.0.0.md', 'each of the 246 dishes that only a copy lists', 'each of the 205 dishes that only a copy lists', 'withdrawn_dishes is 246, not 205'],
    ['apps/plateway/README.md', '246 dishes that an archived copy', '205 dishes that an archived copy', 'withdrawn_dishes is 246, not 205'],
    ['apps/plateway/README.md', "253 when the replay log's", "252 when the replay log's", 'dates_with_log is 253, not 252'],
    ['docs/validation/plateway-v1.0.0.md', 'no Mail history for its 618 notices', 'no Mail history for its 619 notices', 'notices is 618, not 619'],
  ]) {
    const doc = path.join(root, file), kept = fs.readFileSync(doc, 'utf8');
    assert.ok(kept.includes(before), file + ' says ' + before);
    try {
      put(doc, kept.replace(before, after));
      assert.deepEqual(countProblems().map(one => one.slice(one.indexOf(': ') + 2)), [problem]);
    } finally { put(doc, kept); }
  }
  assert.deepEqual(countProblems(), []);
});

test('every document gives the delivery-fee sentence of the coverage report word for word, and none says more than the saved sessions show', () => {
  assert.deepEqual(feeProblems(), []);
  for (const file of ['apps/plateway/app.json', 'apps/plateway/dataset/COVERAGE.md', 'apps/plateway/evidence/README.md', 'docs/validation/plateway-v1.0.0.md']) {
    const doc = path.join(root, file), kept = fs.readFileSync(doc, 'utf8');
    try {
      put(doc, kept.replace('so a standard fee can\'t be read from the saved sessions', 'so no standard fee is published'));
      assert.deepEqual(feeProblems().map(one => one.slice(0, file.length + 2)), [file + ': ']);
    } finally { put(doc, kept); }
  }
  const doc = path.join(root, 'apps/plateway/app.json'), kept = fs.readFileSync(doc, 'utf8');
  try {
    for (const claim of ["other stores' cards do show a standard amount", 'a standard delivery fee appears only at a signed-in checkout', 'cards at $0.99 or $1.99 delivery fee']) {
      put(doc, kept.replace('no real payment data', claim));
      assert.ok(feeProblems().length > 0 && feeProblems().every(one => one.startsWith('apps/plateway/app.json line ')), claim);
    }
  } finally { put(doc, kept); }
});

test('the validation record in JSON holds the generated figures of the fixture, the dataset, the catalogue and the real share', () => {
  assert.deepEqual(recordProblems(), []);
  assert.equal(Object.keys(recordFigures()).length, 48);
  const doc = path.join(root, RECORD), kept = fs.readFileSync(doc, 'utf8');
  try {
    for (const [at, value] of [['delivery_dataset.real_share.window', { observed_or_inferred_percent: 34.4 }], ['fixture.orders', 57], ['delivery_dataset.catalog.price_changes', { total: 538, observed: 531, synthetic: 7 }], ['delivery_dataset.loading.orders_read_back', [36, 99, 182, 191, 198]]]) {
      const record = JSON.parse(kept), keys = at.split('.'), last = keys.pop();
      keys.reduce((node, key) => node[key], record)[last] = value;
      put(doc, JSON.stringify(record, null, 2) + '\n');
      const found = recordProblems();
      assert.equal(found.length, 1, at);
      assert.ok(found[0].startsWith(RECORD + ': ' + at + ' is '), found[0]);
    }
  } finally { put(doc, kept); }
  assert.deepEqual(recordProblems(), []);
});

test('every document and record of the evidence gives the App load digest and the file count of the files as they are', () => {
  assert.deepEqual(digestProblems(), []);
  for (const [file, change, problem] of [
    ['apps/plateway/evidence/layout/README.md', text => text.replace(/(load digest `)[0-9a-f]{4}/, '$10000'), ': the App load digest is `'],
    ['apps/plateway/evidence/README.md', text => text.replace(/the \d+ files Core and the Host load/, 'the 1 files Core and the Host load'), ' files, not 1'],
    ['apps/plateway/evidence/gui/README.md', text => text.replace(/over \d+ files/, 'over 1 files'), ' files, not 1'],
    [RECORD, text => text.replace(/("app_load_digest": \{\s*"sha256": ")[0-9a-f]{4}/, '$10000'), ': the App load digest is `'],
    ['apps/plateway/evidence/mail/README.md', text => text.replace('App load digest', 'App digest'), ': gives no App load digest'],
  ]) {
    const doc = path.join(root, file), kept = fs.readFileSync(doc, 'utf8');
    try {
      put(doc, change(kept));
      const found = digestProblems();
      assert.equal(found.length, 1, file);
      assert.ok(found[0].startsWith(file) && found[0].includes(problem), found[0]);
    } finally { put(doc, kept); }
  }
  assert.deepEqual(digestProblems(), []);
});
