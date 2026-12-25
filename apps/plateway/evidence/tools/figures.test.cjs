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

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const STYLES = { '': n => n.toLocaleString('en-US'), word: n => WORDS[n], Word: n => WORDS[n][0].toUpperCase() + WORDS[n].slice(1) };
const fill = (text, now, wrong) => text.replace(/\{(?:(word|Word):)?(!?)([a-z_]+)\}/g, (all, style = '', chosen, key) => STYLES[style](wrong && chosen ? now[key] + 1 : now[key]));

test('a wrong event, photo, price, order, copy or fee count is found, in digits and in words', () => {
  const now = figures();
  for (const [file, text] of [
    ['apps/plateway/README.md', '{price_observed} observed, where both observations of the dish print its price, and {!price_derived} derived'],
    ['apps/plateway/README.md', 'representative seed: {fixture_records} records, which are {restaurants} restaurants, {!dishes} dishes of whole menus, {card_dishes} dishes of the other restaurants and {fixture_orders} orders'],
    ['apps/plateway/README.md', 'representative seed: {!fixture_records} records, which are {restaurants} restaurants'],
    ['apps/plateway/README.md', 'dishes on their menus have one, and each of the {!card_restaurants} other restaurants has one'],
    ['apps/plateway/README.md', 'the {!card_gaps} other dishes of the listed restaurants'],
    ['apps/plateway/README.md', '{!list_cards} cards of {list_stores} stores'],
    ['apps/plateway/evidence/README.md', 'The catalog now has {!dishes} dishes'],
    ['apps/plateway/README.md', '{word:!copies_with_rate} of the {word:copies} archived copies'],
    ['apps/plateway/README.md', '{!pickup_prices} prices stand only on a page with Pickup chosen'],
    ['docs/validation/plateway-v1.0.0.md', '{word:!plus_prices} prices are printed with a plus, {word:plus_on_cards} of them for dishes of a listed restaurant'],
    ['docs/validation/plateway-v1.0.0.md', '{derived_months} dish-months from a two-for offer and {!pickup_months} from'],
    ['apps/plateway/README.md', '{fixture_generated} orders ({history_delivered} delivered, {!history_rejected} rejected'],
    ['apps/plateway/README.md', '{Word:!unpriced} dishes have no printed price'],
    ['docs/validation/plateway-v1.0.0.md', '{word:!copies} archived copies'],
    ['docs/validation/plateway-v1.0.0.md', '{!fee_stores} stores carry a fee text'],
    ['apps/plateway/gui/README.md', 'The {!photos} photos are files in'],
    ['apps/plateway/contribution/dataset.json', '{photos} photos: {wide_photos} wide ones for the restaurants with a whole menu, {!menu_photos} of dishes'],
    ['apps/plateway/contribution/dataset.json', '{!fixture_generated} orders ({history_delivered} delivered'],
    ['docs/validation/plateway-v1.0.0.md', 'all {!fixture_orders} orders, including'],
    ['docs/validation/plateway-v1.0.0.md', '{!fixture_generated} synthetic orders to July'],
    ['docs/validation/plateway-v1.0.0.md', '{fixture_orders} orders ({fixture_generated} generated, {!fixture_authored} authored)'],
    ['docs/validation/plateway-v1.0.0.md', '{!shown_prices} of {shown_dishes} prices are real'],
    ['docs/validation/plateway-v1.0.0.md', '{!shown_descriptions} of {shown_dishes} descriptions are real'],
    ['apps/plateway/README.md', 'the account has {!orders_now} orders'],
    ['apps/plateway/README.md', '{!paused} restaurant pauses and {reopened} reopenings'],
    ['apps/plateway/contribution/dataset.json', '{month_low} to {!month_high} orders in every month'],
    ['apps/plateway/gui/src/app.js', '{word:!unpriced} dishes had no printed price'],
    ['docs/validation/plateway-v1.0.0.md', '{!hours_changes} hours changes'],
    ['docs/validation/plateway-v1.0.0.md', '{!copies_fetched} copies were fetched in all'],
    ['docs/validation/plateway-v1.0.0.md', '{word:!copies_not_used} were read and not used'],
    ['docs/validation/plateway-v1.0.0.md', '{!withdrawn_dishes} dishes that only an archived copy'],
    ['apps/plateway/README.md', '{!withdrawn_dishes} more dishes stand on archived copies of'],
    ['apps/plateway/README.md', "{!dates_with_log} when the replay log's"],
    ['docs/validation/plateway-v1.0.0.md', 'no Mail history for its {!notices} notices'],
  ]) {
    const doc = path.join(root, file), kept = fs.readFileSync(doc, 'utf8'), before = fill(text, now), [, style = '', key] = /\{(?:(word|Word):)?!([a-z_]+)\}/.exec(text);
    assert.ok(kept.includes(before), file + ' says ' + before);
    try {
      put(doc, kept.replace(before, fill(text, now, true)));
      assert.deepEqual(countProblems().map(one => one.slice(one.indexOf(': ') + 2)), [key + ' is ' + STYLES[''](now[key]) + ', not ' + STYLES[style](now[key] + 1)]);
    } finally { put(doc, kept); }
  }
  assert.deepEqual(countProblems(), []);
});

test('every document gives the delivery-fee sentence of the coverage report word for word, and none says more than the saved sessions show', () => {
  assert.deepEqual(feeProblems(), []);
  for (const file of ['apps/plateway/app.json', 'apps/plateway/dataset/COVERAGE.md', 'apps/plateway/evidence/README.md', 'docs/validation/plateway-v1.0.0.md']) {
    const doc = path.join(root, file), kept = fs.readFileSync(doc, 'utf8');
    try {
      put(doc, kept.replace('so the App charges none. Other stores do show a fee', 'so the App charges none. No store shows a fee'));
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
    ['apps/plateway/evidence/README.md', text => text.replace(/the [\d,]+ files Core and the Host load/, 'the 1 files Core and the Host load'), ' files, not 1'],
    ['apps/plateway/evidence/gui/README.md', text => text.replace(/over [\d,]+ files/, 'over 1 files'), ' files, not 1'],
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
