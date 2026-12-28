'use strict';
// Review #1: news releases, safety warnings, incident reports and alert subscriptions, and the two events
// psb.news.publish and psb.report.status_change. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { fixture, bare } = require('./harness.cjs');
const NEWS = require('../src/news.cjs');

const T = name => 'product-safety-board.' + name;
const HH = id => bare(require(`../fixtures/households/${id}.json`));
const NOW = '2026-12-28T09:00:00-05:00';
const ev = (f, event_id, operation, payload, at = NOW) => f.event({ event_id, at, operation, payload });
const outbox = (f, kind) => f.data.outbox.filter(n => n.kind === kind);

test('#1 news and warnings: the shipped slot is empty and every read says why, never not_implemented', () => {
  const f = fixture();
  const shipped = require('../dataset/news.json');
  assert.equal(shipped._provenance.status, 'empty');
  assert.deepEqual(shipped.items, []);
  for (const name of ['news.search', 'warnings.list']) {
    const r = f.call(T(name), {});
    assert.equal(r.status, 'ok');
    assert.equal(r.total, 0);
    assert.equal(r.dataset_status, 'empty');
    assert.match(r.note, /refused automated requests/);
  }
  for (const name of ['news.get', 'warnings.get']) {
    const r = f.call(T(name), { item_id: 'psb-news-00000000' });
    assert.equal(r.status, 'not_found');
    assert.match(r.message, /import-news/);
  }
  // psb.news.publish refuses an item that is not in the dataset: nothing is invented.
  const before = f.data;
  const r = ev(f, 'n1', 'psb.news.publish', { item_id: 'psb-news-00000000', kind: 'news' });
  assert.equal(r.status, 'invalid_event');
  assert.match(r.message, /no item is invented/);
  assert.deepEqual(f.data, before);
});

test('#1 import-news: validates its input and writes items the tools then serve, gated by date and by publish events', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-news-'));
  const script = path.join(__dirname, '../scripts/import-news.cjs'), out = path.join(dir, 'news.json');
  // A test input only: the importer's format, with text that says it is a test item. Never shipped.
  const items = [
    { kind: 'news', title: 'Test item A (importer test, not a real release)', date: '2026-12-10', url: 'https://www.cpsc.gov/test/importer-a', body: 'Test body about high chairs.', crawled_at: '2026-12-14', recall_numbers: ['27-112'] },
    { kind: 'warning', title: 'Test item B (importer test, not a real warning)', date: '2026-12-29', url: 'https://www.cpsc.gov/test/importer-b', body: 'Test body about space heaters.', hazard: 'Test hazard.', crawled_at: '2026-12-30' }
  ];
  fs.writeFileSync(path.join(dir, 'in.json'), JSON.stringify(items));
  fs.writeFileSync(path.join(dir, 'bad.json'), JSON.stringify([{ ...items[0], url: 'https://example.com/x' }]));
  assert.throws(() => execFileSync('node', [script, path.join(dir, 'bad.json'), '--out', out], { stdio: 'pipe' }), /cpsc\.gov/);
  execFileSync('node', [script, path.join(dir, 'in.json'), '--out', out], { stdio: 'pipe' });
  const written = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(written.items.length, 2);
  assert.equal(written._provenance.status, 'loaded');
  assert.deepEqual(written.items[0].recall_ids, ['psb-rcl-27112']);
  NEWS.useFile(out);
  try {
    const [a, b] = written.items;
    const f = fixture();
    assert.deepEqual(f.call(T('news.search'), { query: 'high chairs' }).results.map(i => i.item_id), [a.item_id]);
    assert.equal(f.call(T('news.get'), { item_id: a.item_id }).item.source.source_url, 'https://www.cpsc.gov/test/importer-a');
    assert.equal(f.call(T('warnings.get'), { item_id: a.item_id }).status, 'not_found', 'a news release is not a warning');
    assert.equal(f.call(T('warnings.get'), { item_id: b.item_id }).status, 'not_found', 'not public before its date');
    assert.equal(f.call(T('news.search'), { date_from: '2026-12-20', date_to: '2026-12-01' }).status, 'invalid_arguments');
    // A keyword subscription alerts when the warning turns public, with a Mail copy.
    f.call(T('subscriptions.subscribe'), { kind: 'keyword', value: 'space heaters', topics: ['warnings'] });
    f.at('2026-12-30T09:00:00-05:00');
    const due = f.call(T('alerts.list')).alerts.filter(x => x.kind === 'subscription');
    assert.equal(due.length, 1);
    assert.equal(due[0].news_id, b.item_id);
    assert.equal(due[0].recorded, false);
    ev(f, 'e1', 'psb.alerts.evaluate', {}, '2026-12-30T09:00:00-05:00');
    assert.equal(outbox(f, 'news_alert').length, 1);
    // A held-back item is hidden until psb.news.publish, which cannot run before the item's own date.
    const s = HH('hh-01'); s.content.news_held_back = [a.item_id];
    const g = fixture({ seed: s, now: '2026-12-09T09:00:00-05:00' });
    assert.equal(ev(g, 'p0', 'psb.news.publish', { item_id: a.item_id, kind: 'news' }, '2026-12-09T09:00:00-05:00').status, 'invalid_event');
    g.at(NOW);
    assert.equal(g.call(T('news.get'), { item_id: a.item_id }).status, 'not_found');
    assert.equal(ev(g, 'p1', 'psb.news.publish', { item_id: a.item_id, kind: 'warning' }).status, 'invalid_event', 'kind must agree');
    assert.equal(ev(g, 'p2', 'psb.news.publish', { item_id: a.item_id, kind: 'news' }).status, 'committed');
    assert.equal(g.call(T('news.get'), { item_id: a.item_id }).item.visible_from, NOW);
    assert.equal(ev(g, 'p3', 'psb.news.publish', { item_id: a.item_id, kind: 'news' }, '2026-12-28T10:00:00-05:00').status, 'invalid_event', 'only once');
  } finally { NEWS.useFile(null); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('#1 incident reports: submit, add information, review events with Mail copies gated by "report updates", withdraw', () => {
  const f = fixture({ seed: HH('hh-02') });
  const product = f.data.products[1];
  const bad = f.call(T('reports.submit'), { product_id: product.product_id, incident_date: '2026-12-29', description: 'It got hot and melted the casing.', injury: 'none', consent_publish: true, share_contact: false });
  assert.equal(bad.status, 'invalid_arguments', 'an incident date after today is refused');
  assert.equal(f.call(T('reports.submit'), { incident_date: '2026-12-20', description: 'Too short', injury: 'none', consent_publish: true, share_contact: false }).status, 'invalid_arguments');
  assert.equal(f.call(T('reports.submit'), { product_id: product.product_id, incident_date: '2026-12-20', description: 'It got hot and melted the casing near the port.', injury: 'none', victim_person_id: 'person-nobody', consent_publish: true, share_contact: false }).status, 'unknown_person');
  const r = f.call(T('reports.submit'), { product_id: product.product_id, incident_date: '2026-12-20', description: 'It got hot and melted the casing near the port.', injury: 'no_treatment',
    victim_person_id: 'person-hh-02-m2', recall_id: 'psb-rcl-26061', consent_publish: true, share_contact: false });
  assert.equal(r.status, 'committed');
  const id = r.report.report_id;
  assert.equal(r.report.status, 'submitted');
  assert.equal(r.report.product.name, product.name);
  assert.match(r.label, /App-modeled/);
  assert.equal(outbox(f, 'report').length, 1, 'report updates are on: a Mail copy');
  assert.equal(f.call(T('reports.add_info'), { report_id: id, info: 'The charger was plugged into a wall outlet, not a power strip.' }).report.info.length, 1);
  assert.equal(ev(f, 'r0', 'psb.report.status_change', { report_id: id, to: 'published' }).status, 'invalid_event', 'review steps cannot be skipped');
  assert.equal(ev(f, 'r1', 'psb.report.status_change', { report_id: id, to: 'under_review' }).status, 'committed');
  // With report updates off, the alert is still recorded but no Mail copy is queued.
  f.call(T('preferences.update'), { patch: { report_updates: false } });
  assert.equal(ev(f, 'r2', 'psb.report.status_change', { report_id: id, to: 'sent_to_manufacturer' }).status, 'committed');
  assert.equal(outbox(f, 'report').length, 2);
  f.call(T('preferences.update'), { patch: { report_updates: true } });
  assert.equal(ev(f, 'r3', 'psb.report.status_change', { report_id: id, to: 'published', manufacturer_comment: 'We are looking into it.' }).status, 'committed');
  assert.equal(outbox(f, 'report').length, 3);
  const got = f.call(T('reports.get'), { report_id: id }).report;
  assert.equal(got.status, 'published');
  assert.equal(got.manufacturer_comment.text, 'We are looking into it.');
  assert.deepEqual(got.history.map(h => h.to), ['submitted', 'under_review', 'sent_to_manufacturer', 'published']);
  assert.equal(f.data.alerts.filter(a => a.report_id === id).length, 4, 'one alert per status, Mail or not');
  assert.equal(f.call(T('reports.withdraw'), { report_id: id }).status, 'invalid_state');
  assert.equal(f.call(T('reports.add_info'), { report_id: id, info: 'more' }).status, 'invalid_state');
  // A report without consent is never published; a fresh report can be withdrawn.
  const r2 = f.call(T('reports.submit'), { product_name: 'Folding step stool', incident_date: '2026-12-21', description: 'The hinge folded while I was standing on the first step.', injury: 'none', consent_publish: false, share_contact: true });
  const id2 = r2.report.report_id;
  ev(f, 'r4', 'psb.report.status_change', { report_id: id2, to: 'under_review' });
  ev(f, 'r5', 'psb.report.status_change', { report_id: id2, to: 'sent_to_manufacturer' });
  assert.equal(ev(f, 'r6', 'psb.report.status_change', { report_id: id2, to: 'published' }).status, 'invalid_event');
  const r3 = f.call(T('reports.submit'), { product_name: 'Desk lamp', incident_date: '2026-12-22', description: 'The switch sparked when I turned the lamp on.', injury: 'none', consent_publish: true, share_contact: false });
  assert.equal(f.call(T('reports.withdraw'), { report_id: r3.report.report_id, reason: 'Wrong product.' }).report.status, 'withdrawn');
  assert.deepEqual(f.call(T('reports.list')).reports.map(x => x.report_id), [r3.report.report_id, id2, id]);
});

test('#1 subscriptions: category and keyword sign-ups alert for recalls that turn public while active', () => {
  const f = fixture({ now: '2026-12-02T09:00:00-05:00' });
  const cat = f.call(T('recalls.categories')).categories.find(c => c.name === 'Chairs');
  assert.equal(f.call(T('subscriptions.subscribe'), { kind: 'category', value: 'psb-cat-nope' }).status, 'not_found');
  const kw = f.call(T('subscriptions.subscribe'), { kind: 'keyword', value: 'high chair' });
  assert.equal(kw.status, 'committed');
  assert.deepEqual(kw.subscription.topics, ['recalls', 'news', 'warnings']);
  assert.equal(f.call(T('subscriptions.subscribe'), { kind: 'keyword', value: 'High Chair' }).status, 'already_subscribed');
  f.at('2026-12-05T09:00:00-05:00');
  const due = f.call(T('alerts.list')).alerts.filter(a => a.kind === 'subscription');
  assert.ok(due.some(a => a.recall_id === 'psb-rcl-27112'), 'the Harppa high chair recall of Dec 3');
  assert.ok(due.every(a => a.recorded === false));
  ev(f, 'e1', 'psb.alerts.evaluate', {}, '2026-12-05T09:00:00-05:00');
  assert.equal(outbox(f, 'recall_alert').filter(n => n.alert_id.startsWith('al-' + kw.subscription.subscription_id)).length, due.length);
  const end = f.call(T('subscriptions.unsubscribe'), { subscription_id: kw.subscription.subscription_id });
  assert.equal(end.subscription.status, 'ended');
  assert.equal(f.call(T('subscriptions.unsubscribe'), { subscription_id: kw.subscription.subscription_id }).status, 'not_subscribed');
  const n = f.data.alerts.length;
  f.at(NOW);
  ev(f, 'e2', 'psb.alerts.evaluate', {});
  assert.equal(f.data.alerts.filter(a => a.kind === 'subscription').length, f.data.alerts.filter(a => a.kind === 'subscription' && Date.parse(a.at) <= Date.parse('2026-12-05T09:00:00-05:00')).length, 'nothing after it ended');
  assert.ok(f.data.alerts.length >= n);
  if (cat) assert.equal(f.call(T('subscriptions.subscribe'), { kind: 'category', value: cat.category_id, topics: ['recalls'] }).subscription.label, 'Chairs');
});
