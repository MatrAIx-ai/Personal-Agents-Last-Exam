'use strict';
require('./no-network.cjs'); // refuses any connection that is not to this machine (see the file)
// The real-news refresh (dev/refresh-real-news.cjs), run offline against hand-written payloads in each feed's format
// (tests/fixtures/real-news/). A fake fetch serves them; nothing here reaches a network.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const {refresh, repair, rssItems, portalItems, stripHtml, stripWiki, cleanUrl, photograph, textProblem, cleanTeaser, itemRule, fetchPinned, originalLink, pageTime, CONFIG} = require('../dev/refresh-real-news.cjs');
const {compile} = require('./schema-validator.cjs');
const {validateSeed} = require('../src/model.cjs');

const F = path.join(__dirname, 'fixtures/real-news'), read = name => fs.readFileSync(path.join(F, name));
const commons = JSON.parse(read('commons.json'));
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const NOW = '2026-12-03T12:00:00Z', LATER = '2026-12-03T18:00:00Z';
const DAY_PAGE = 'https://en.wikipedia.org/wiki/Portal:Current_events/2026_December_3';

function fakeFetch({portal = 'portal-2026-12-03.wikitext', fail = [], pinned = false, gv = 'global-voices.rss'} = {}) {
  const requests = [];
  const respond = (status, body) => {
    const b = Buffer.isBuffer(body) ? body : Buffer.from(body);
    return {ok: status >= 200 && status < 300, status, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)};
  };
  const images = {'https://upload.wikimedia.test/volcano.png': 'volcano.png', 'https://images.nasa.test/flyby.png': 'flyby.png',
    'https://images.nasa.test/cluster.svg': 'cluster.svg', 'https://images.nasa.test/rover.jpg': 'rover.jpg', 'https://images.nasa.test/crew.png': 'flyby.png'};
  const feeds = {nasa: 'nasa.rss', usgs: 'usgs.rss', federalreserve: 'federal-reserve.rss', bls: 'bls.rss', cdc: 'cdc.rss', globalvoices: gv};
  // Global Voices item pages: two are served; every other item's page answers 404, so its feed fields are used.
  const pages = {'https://globalvoices.org/2026/12/02/example-observatory/': 'gv-page-observatory.html', 'https://globalvoices.org/2026/12/02/example-guest-note/': 'gv-page-guest-note.html',
    'https://globalvoices.org/2026/12/02/example-midnight-page/': 'gv-page-midnight.html'};
  async function fetch(url, options = {}) {
    requests.push({url, agent: options.headers?.['User-Agent']});
    const u = new URL(url), host = u.hostname.replace(/\./g, '');
    if (fail.some(f => url.includes(f))) return respond(503, 'unavailable');
    if (u.hostname === 'en.wikipedia.org' && u.searchParams.get('action') === 'parse') {
      const page = u.searchParams.get('page');
      if (page !== 'Portal:Current events/2026 December 3') return respond(200, JSON.stringify({error: {code: 'missingtitle'}}));
      return respond(200, JSON.stringify({parse: {title: page, pageid: 1, revid: portal.includes('later') ? 1002 : 1001, wikitext: read(portal).toString()}}));
    }
    if (u.hostname === 'en.wikipedia.org' && u.searchParams.get('prop') === 'pageimages') {
      const title = u.searchParams.get('titles'), file = commons.pageimages[title];
      return respond(200, JSON.stringify({query: {pages: [{title, ...(file ? {pageimage: file} : {})}]}}));
    }
    if (u.hostname === 'commons.wikimedia.org') {
      const name = u.searchParams.get('titles').replace(/^File:/, ''), c = commons.imageinfo[name];
      if (!c) return respond(200, JSON.stringify({query: {pages: [{title: 'File:' + name, missing: true}]}}));
      const extmetadata = Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'thumb' && k !== 'mime').map(([k, value]) => [k, {value}]));
      return respond(200, JSON.stringify({query: {pages: [{title: 'File:' + name, imageinfo: [{thumburl: c.thumb, url: c.thumb,
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(name.replace(/ /g, '_')), mime: c.mime || 'image/png', extmetadata}]}]}}));
    }
    // NASA's WordPress API, for the pinned items of dev/real-news-sources.json (only when a test asks for it).
    if (pinned && u.hostname === 'www.nasa.gov' && u.pathname === '/wp-json/wp/v2/press-release') {
      const answers = JSON.parse(read('nasa-pinned.json')), slug = u.searchParams.get('slug');
      return respond(200, JSON.stringify(/crew-9/.test(slug) ? answers.crew : /roman/.test(slug) ? answers.roman : []));
    }
    if (images[url]) return respond(200, read(images[url]));
    if (pages[url]) return respond(200, read(pages[url]));
    for (const [key, file] of Object.entries(feeds)) if (host.includes(key) && /feed|rss|xml/.test(u.pathname)) return respond(200, read(file));
    return respond(404, 'not found');
  }
  return {fetch, requests};
}
const made = [], tmp = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dayline-refresh-')); made.push(dir); return dir; };
test.after(() => { for (const dir of made) fs.rmSync(dir, {recursive: true, force: true}); });
const outIn = dir => ({data: path.join(dir, 'data'), pictures: path.join(dir, 'real')});
async function run({now = NOW, portal, fail, previous = null, out = null, dryRun = false} = {}) {
  const f = fakeFetch({portal, fail});
  const r = await refresh({fetch: f.fetch, now, days: 1, previous, out, dryRun, interval: 0, contact: 'https://example.org/contact'});
  return {...r, requests: f.requests};
}
const files = dir => Object.fromEntries(fs.readdirSync(dir).sort().map(n => [n, sha(fs.readFileSync(path.join(dir, n)))]));
const byHeadline = (seed, start) => seed.editions.find(e => e.headline.startsWith(start));

test('normalises each source: fields, authors, citations, dates, and what it drops', async () => {
  const {seed, report, requests} = await run();
  const binding = require('../data/evaluation/binding.json');
  assert.equal(seed.account_id, binding.accounts[0].account_id);
  assert.ok(requests.every(r => r.agent === 'Dayline-refresh/1.0 (+https://example.org/contact)'));
  const summit = byHeadline(seed, 'Delegates from two example states');
  assert.equal(summit.headline, 'Delegates from two example states meet at the Example Summit to discuss a ceasefire.');
  assert.equal(summit.text, 'Delegates from two example states meet at the Example Summit to discuss a ceasefire. Talks continue on Friday.');
  assert.deepEqual(summit.source.cited, [{publisher: 'Example News', url: 'https://news.example.org/summit-talks'}, {publisher: 'Example Wire', url: 'https://wire.example.com/summit'}]);
  assert.equal(summit.source.material, 'encyclopedia_summary');
  assert.equal(summit.source.date_precision, 'day');
  assert.equal(summit.published_at, '2026-12-03T00:00:00Z');
  assert.equal(summit.source.url, DAY_PAGE);
  assert.equal(summit.byline, 'Wikipedia contributors');
  assert.equal(summit.section, 'world');
  assert.equal(summit.story_id, 'wp-example-summit');
  assert.match(summit.source.attribution, /revision 1001.*CC BY-SA 4\.0.*Changes:/);
  // An italic topic bullet without a citation is a topic, not an item; "U.S." does not end the first sentence.
  const bill = byHeadline(seed, 'The U.S. Senate');
  assert.equal(bill.headline, 'The U.S. Senate passes the example bill by a vote of 60 to 40.');
  assert.equal(bill.story_id, 'wp-example-bill-2026');
  assert.equal(seed.editions.some(e => e.headline === 'Example Bill, 2026'), false);
  // An http citation is left out; the https one is kept.
  assert.deepEqual(byHeadline(seed, 'Researchers report').source.cited.map(c => c.url), ['https://science.example.org/ocean']);
  const flyby = byHeadline(seed, 'Example probe completes');
  assert.equal(flyby.text, 'The example probe passed 1,200 kilometers above an example moon on Tuesday & sent its first pictures.');
  assert.equal(flyby.byline, 'Example Press Officer');
  assert.equal(flyby.published_at, '2026-12-02T16:00:00Z');
  assert.equal(flyby.source.date_precision, 'minute');
  assert.equal(flyby.source.material, 'press_release');
  assert.equal(byHeadline(seed, 'Example city residents').byline, 'Ana Example');
  assert.equal(byHeadline(seed, 'Example season vaccination').source.notice, 'Reference to CDC material does not imply endorsement by CDC or the U.S. government.');
  const reasons = report.dropped.map(d => d.reason);
  for (const r of ['heading not mapped: culture', 'no author (required for the credit)', 'no valid https link']) assert.ok(reasons.includes(r), r);
  // A source marked unavailable in dev/real-news-sources.json is not fetched, and the report says why.
  assert.ok(report.dropped.some(d => d.source === 'bls' && /^not fetched: .*Access Denied/.test(d.reason)));
  assert.equal(requests.some(r => r.url.includes('bls.gov')), false);
  assert.deepEqual(seed.front_pages.map(p => p.front_page_id), ['world', 'politics', 'business', 'science', 'health', 'sports']);
  assert.equal(seed.reading_history.length, 3);
  assert.equal(seed.reading_list.length, 2);
  assert.ok(seed.outlets.every(o => o.source.refreshed_at === NOW));
});

test('rejects non-free pictures, labels every picture it keeps and draws nothing', async () => {
  const {seed, report, files: out} = await run();
  const reasons = report.images.rejected.map(r => r.reason);
  for (const r of ['licence not allowed: Fair use', 'no licence URL', 'non-free', 'restricted: personality', 'credited to Getty Images, not NASA',
    'not a JPEG, PNG or WebP file', 'over 1280 px', 'already shown with another edition']) assert.ok(reasons.includes(r), r);
  assert.ok(reasons.some(r => r.startsWith('author or rights unclear: No machine-readable author')));
  assert.equal(byHeadline(seed, 'Ash from the example volcano').source.image, null, 'a refused picture leaves the edition without one; nothing is drawn');
  assert.deepEqual(report.images.accepted.map(a => a.source_url).sort(), ['https://commons.wikimedia.org/wiki/File:Example_volcano.png', 'https://images.nasa.test/flyby.png']);
  const volcano = byHeadline(seed, 'An eruption').source.image, flyby = byHeadline(seed, 'Example probe').source.image;
  assert.equal(volcano.kind, 'illustration');
  assert.equal(volcano.label, 'Illustration: Jane Example / Wikimedia Commons, CC BY-SA 4.0');
  assert.equal(flyby.kind, 'photo');
  assert.equal(flyby.label, 'Photo: NASA');
  for (const start of ['Delegates', 'Voters in', 'Two countries', 'Example Athlete', 'Example crew', 'Example telescope', 'Example rover']) {
    assert.equal(byHeadline(seed, start).source.image, null, start + ': no picture until dev/collect-pictures.cjs adds a stock photograph');
  }
  assert.ok(report.images.unpictured.length >= 7, 'the report lists the editions left without a picture');
  // Only the two accepted pictures were downloaded into the snapshot; nothing else (no drawing) is written.
  const names = [...out.pictures.keys()].filter(n => !n.endsWith('.json'));
  assert.deepEqual(names.sort(), [byHeadline(seed, 'An eruption').edition_id + '.png', byHeadline(seed, 'Example probe').edition_id + '.png'].sort());
  for (const n of names) assert.ok(out.pictures.has(n.replace(/\.[a-z]+$/, '.json')), 'sidecar for ' + n);
});

test('a blocked Commons file is never taken, and a carried one is dropped', async () => {
  const blocked = 'Example volcano.png';
  CONFIG.blocked_commons_files.push({file: blocked, reason: 'declined in review (test)'});
  try {
    const dir = tmp(), out = outIn(dir);
    // A fresh pick is refused, with the reason in the report.
    const fresh = await run({out: outIn(tmp())});
    assert.ok(fresh.report.images.rejected.some(r => r.reason === 'blocked: declined in review (test)'));
    assert.equal(byHeadline(fresh.seed, 'An eruption').source.image, null);
    // A snapshot that still shows the file drops it at the next refresh.
    CONFIG.blocked_commons_files.pop();
    const first = await run({out});
    assert.match(byHeadline(first.seed, 'An eruption').source.image.label, /^Illustration: Jane Example/);
    CONFIG.blocked_commons_files.push({file: blocked, reason: 'declined in review (test)'});
    const second = await run({now: LATER, previous: first.seed, out});
    assert.equal(byHeadline(second.seed, 'An eruption').source.image, null);
    assert.ok(second.report.images.rejected.some(r => /Example_volcano\.png$/.test(r.source_url) && r.reason === 'blocked: declined in review (test)'));
    fs.rmSync(dir, {recursive: true, force: true});
  } finally { CONFIG.blocked_commons_files = CONFIG.blocked_commons_files.filter(b => b.file !== blocked); }
});

test('drops sources that are not on the allowlist', async () => {
  const dir = tmp(), out = outIn(dir);
  const first = await run({out});
  const previous = structuredClone(first.seed);
  previous.outlets.push({...structuredClone(previous.outlets[0]), outlet_id: 'example-blog', name: 'Example blog'});
  previous.editions.push({...structuredClone(previous.editions[0]), edition_id: 'example-blog-1', outlet_id: 'example-blog', source: {...structuredClone(previous.editions[0].source), update_of: null}});
  const {seed} = await run({now: LATER, previous, out});
  assert.equal(seed.editions.some(e => e.outlet_id === 'example-blog'), false);
  assert.equal(seed.outlets.some(o => o.outlet_id === 'example-blog'), false);
  assert.ok(seed.editions.every(e => CONFIG.sources.find(s => s.id === e.outlet_id).licence === e.source.licence));
  fs.rmSync(dir, {recursive: true, force: true});
});

test('marks a revision: changed text becomes a new edition that names the earlier one, which stays unchanged', async () => {
  const dir = tmp(), out = outIn(dir);
  const first = await run({out});
  const second = await run({now: LATER, portal: 'portal-2026-12-03-later.wikitext', previous: first.seed, out});
  const old = byHeadline(first.seed, 'An eruption'), revised = second.seed.editions.find(e => e.source.update_of === old.edition_id);
  assert.ok(revised, 'a revision exists');
  assert.equal(revised.edition_id, old.edition_id + '-r2');
  assert.match(revised.text, /four villages/);
  assert.equal(revised.story_id, old.story_id);
  assert.equal(revised.added_at, LATER);
  assert.deepEqual(second.seed.editions.find(e => e.edition_id === old.edition_id), old);
  // Only the latest version is on the front page; an unchanged item keeps its edition and added_at, with the new refresh time.
  assert.ok(second.seed.front_pages.find(p => p.front_page_id === 'world').entries.includes(revised.edition_id));
  assert.equal(second.seed.front_pages.flatMap(p => p.entries).includes(old.edition_id), false);
  const summit = byHeadline(second.seed, 'Delegates');
  assert.deepEqual([summit.added_at, summit.source.refreshed_at], [NOW, LATER]);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out.data, 'refresh-report.json'))).runs.length, 2);
  fs.rmSync(dir, {recursive: true, force: true});
});

test('keeps a failed source\'s items with their earlier refresh time', async () => {
  const dir = tmp(), out = outIn(dir);
  const first = await run({out});
  const second = await run({now: LATER, fail: ['www.nasa.gov'], previous: first.seed, out});
  const nasa = second.seed.editions.filter(e => e.outlet_id === 'nasa');
  assert.equal(nasa.length, first.seed.editions.filter(e => e.outlet_id === 'nasa').length);
  assert.ok(nasa.every(e => e.source.refreshed_at === NOW));
  assert.equal(second.seed.outlets.find(o => o.outlet_id === 'nasa').source.refreshed_at, NOW);
  assert.equal(second.seed.outlets.find(o => o.outlet_id === 'usgs').source.refreshed_at, LATER);
  assert.ok(second.report.dropped.some(d => d.source === 'nasa' && /^source failed: HTTP 503/.test(d.reason)));
  // The kept photo travelled with its edition.
  assert.ok(fs.existsSync(path.join(out.pictures, byHeadline(second.seed, 'Example probe').source.image.file.replace(/^real\//, ''))));
  fs.rmSync(dir, {recursive: true, force: true});
});

test('writes nothing when the snapshot fails validation', async () => {
  const dir = tmp(), out = outIn(dir);
  const first = await run({out});
  const before = {data: files(out.data), pictures: files(out.pictures)};
  const previous = structuredClone(first.seed);
  previous.editions.find(e => e.outlet_id === 'usgs').source.update_of = 'usgs-missing';
  await assert.rejects(run({now: LATER, previous, out, fail: ['www.usgs.gov']}), /snapshot not valid[\s\S]*update_of/);
  assert.deepEqual({data: files(out.data), pictures: files(out.pictures)}, before);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['data', 'real']);
  fs.rmSync(dir, {recursive: true, force: true});
});

test('is deterministic: the same payloads and time give the same bytes', async () => {
  const a = tmp(), b = tmp();
  await run({out: outIn(a)}); await run({out: outIn(b)});
  for (const sub of ['data', 'real']) assert.deepEqual(files(path.join(a, sub)), files(path.join(b, sub)), sub);
  for (const d of [a, b]) fs.rmSync(d, {recursive: true, force: true});
});

test('INV-RN-01: every headline and text is the source\'s own words, with markup removed', async () => {
  const {seed} = await run();
  const own = [...portalItems(read('portal-2026-12-03.wikitext').toString(), CONFIG.sources[0].headings).map(i => i.text),
    ...['nasa', 'usgs', 'federal-reserve', 'bls', 'cdc', 'global-voices'].flatMap(f => rssItems(read(f + '.rss').toString()).flatMap(i => [stripHtml(i.title || ''), stripHtml(i.description || '')]))];
  for (const e of seed.editions) {
    assert.ok(own.some(t => t.includes(e.headline)), e.edition_id + ' headline');
    assert.ok(own.some(t => t.includes(e.text)), e.edition_id + ' text');
  }
});

test('share-alike notice: ATTRIBUTION.md names the licence, its link, each day page and the changes', async () => {
  const {files: out} = await run();
  const text = out.data['ATTRIBUTION.md'];
  for (const s of ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', DAY_PAGE + ' (revision 1001)', 'Changes: wiki markup and citation links removed',
    'the MIT licence does not apply to them', 'Reference to CDC material does not imply endorsement']) assert.ok(text.includes(s), s);
});

test('the snapshot validates: seed schema, the App\'s own checks, dataset counts and hash, and every picture present', async () => {
  const {seed, dataset, files: out} = await run();
  assert.ok(compile(require('../schemas/seed.schema.json'), path.join(__dirname, '../schemas'))(seed));
  validateSeed({app_id: 'dayline', binding: require('../data/evaluation/binding.json')}, seed);
  assert.equal(dataset.expected_counts.records, seed.editions.length);
  assert.ok(seed.editions.length <= CONFIG.limits.editions);
  const generated = dataset.sources.find(s => s.source_id === 'reader-state').generation.parameters.outputs['seed.json'];
  assert.equal(generated.sha256, sha(out.data['seed.json']));
  assert.deepEqual(dataset.sources.filter(s => s.kind === 'collected').map(s => s.license).sort(),
    ['CC-BY-3.0', 'CC-BY-SA-4.0', 'LicenseRef-US-Gov-PD', 'LicenseRef-US-Gov-PD', 'LicenseRef-US-Gov-PD', 'LicenseRef-US-Gov-PD']);
  for (const e of seed.editions) assert.ok(e.source.image === null || out.pictures.has(e.source.image.file.replace(/^real\//, '')), e.edition_id);
  assert.ok(JSON.parse(out.data['clock.json']).initial_time > NOW);
});

test('cleans a feed link of the markup its CMS left in it, and leaves every other link as it is', async () => {
  const usgs = 'https://www.usgs.gov/__%3C%21--%20THEME%20DEBUG%20--%3E_%3C%21--%20BEGIN%20OUTPUT%20from%20%27example.twig%27%20--%3E_/news/x?utm_source=comms&amp%3Butm_medium=rss_%3C%21--%20END%20OUTPUT%20from%20%27example.twig%27%20--%3E__';
  assert.equal(cleanUrl(usgs), 'https://www.usgs.gov/news/x?utm_source=comms&utm_medium=rss');
  for (const clean of ['https://www.reuters.com/world/a-b-2026-12-02/', 'https://example.org/a%20b?q=1&r=%2F', DAY_PAGE]) assert.equal(cleanUrl(clean), clean);
  const {seed} = await run();
  // The Original link also loses its tracking parameters (utm_*).
  assert.equal(byHeadline(seed, 'Example landslide').source.url, 'https://www.usgs.gov/news/example-landslide');
  assert.match(byHeadline(seed, 'Example landslide').edition_id, /^usgs-[0-9a-f]{10}$/);
  const {httpsLink} = require('../src/model.cjs');
  for (const e of seed.editions) assert.ok(httpsLink(e.source.url) && e.source.cited.every(c => httpsLink(c.url)), e.edition_id);
});

test('decodes every entity before removing tags, and drops an item whose text keeps markup', async () => {
  assert.equal(stripHtml('<![CDATA[ExamplePay&reg; &copy; &trade; &eacute;t&eacute;&nbsp;&mdash; &lt;b&gt;bold&lt;/b&gt; &#8217;s &#x2019;]]>'), 'ExamplePay® © ™ été — bold ’s ’');
  assert.equal(stripHtml('a &lt; 5 km and b &gt; 3'), 'a < 5 km and b > 3');
  const {seed, report} = await run();
  const pay = byHeadline(seed, 'Example board updates');
  assert.equal(pay.text, 'The example board updates the ExamplePay® Service — effective in 2027.');
  assert.equal(seed.editions.some(e => /committee/.test(e.headline)), false);
  assert.ok(report.dropped.some(d => d.reason === 'markup left in the text after cleaning' && /example-committee/.test(d.item)));
  for (const e of seed.editions) for (const t of [e.headline, e.text, e.byline]) assert.doesNotMatch(t, /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);|</i, e.edition_id);
});

test('Global Voices: credits the authors an item names, and leaves out partner content', async () => {
  const {seed, report} = await run();
  const gv = new Map(seed.editions.filter(e => e.outlet_id === 'global-voices').map(e => [e.headline, e]));
  assert.equal(gv.get('An example guest post').byline, 'Cara Example');
  assert.equal(gv.get('An example guest post').source.attribution, 'By Cara Example for Global Voices, under CC BY 3.0. Changes: HTML removed.');
  assert.equal(gv.get('An example guest post with a note').byline, 'Finn Example');
  assert.equal(gv.get('An example observatory story').byline, 'Civic Media Observatory and Eve Example');
  assert.equal(gv.get('An example Spotlight post').byline, 'Dan Example');   // "in partnership with", said of a series, is not a republication
  assert.equal(gv.get('An example licensed fact check').byline, 'Example Fact Center');   // an outside organisation, but the item states CC BY
  assert.equal(gv.has('An example partner story'), false);
  assert.equal(gv.has('An example fact check'), false);
  const why = item => report.dropped.find(d => d.item.endsWith(item))?.reason;
  assert.match(why('?p=2004'), /^republished under a partner agreement/);
  assert.match(why('?p=2005'), /^its byline names an outside organisation \(Example Media Center\)/);
  const from = Object.fromEntries(report.bylines.filter(b => b.byline).map(b => [b.byline, b.from]));
  assert.deepEqual([from['Cara Example'], from['Finn Example'], from['Civic Media Observatory and Eve Example']],
    ['the post\'s text ("This post by …")', 'the author note at the end of the post', 'the page\'s post header ("Written by")']);
  assert.ok(report.bylines.some(b => b.note && /page not read/.test(b.note)), 'a page that is not served falls back to the feed');
});

test('takes no Commons photograph: beside a news item it would read as a picture of the event', async () => {
  assert.equal(photograph('image/jpeg', ''), true);
  assert.equal(photograph('image/png', 'Taken with Example Camera|Harbors'), true);
  assert.equal(photograph('image/svg+xml', 'Maps of example states'), false);
  const info = commons.imageinfo['Example volcano.png'];
  info.mime = 'image/jpeg';
  try {
    const {seed, report} = await run();
    assert.ok(report.images.rejected.some(r => r.reason === 'a photograph; beside a news item it would be read as a picture of the reported event'));
    assert.equal(byHeadline(seed, 'An eruption').source.image, null);
  } finally { delete info.mime; }
});

test('a repair applies the rules offline and records a review; the next refresh keeps it and sees no revision', async () => {
  const dir = tmp(), out = outIn(dir);
  await run({out});
  // A snapshot written by an older version: a link with its feed's markup, an entity left in a text, and a guest byline.
  const seed = JSON.parse(fs.readFileSync(path.join(out.data, 'seed.json'), 'utf8'));
  const landslide = byHeadline(seed, 'Example landslide'), pay = byHeadline(seed, 'Example board updates'), guest = byHeadline(seed, 'An example guest post with a note');
  landslide.source.url = 'https://www.usgs.gov/__%3C%21--%20X%20--%3E_/news/example-landslide?utm_source=comms&amp%3Butm_medium=rss';
  pay.text = pay.text.replace('®', '&reg;');
  guest.byline = 'Guest Contributor'; guest.source.attribution = 'By Guest Contributor for Global Voices, under CC BY 3.0. Changes: HTML removed.';
  fs.writeFileSync(path.join(out.data, 'seed.json'), JSON.stringify(seed, null, 1) + '\n');
  const pages = new Map([[guest.source.url, read('gv-page-guest-note.html').toString()]]);
  const fixed = await repair({previous: seed, out, pages, review: {reviewed_at: '2026-12-03T14:00:00Z', checked_at: '2026-12-03T14:00:00Z', title: 'a test review', by: 'the test', summary: ['A test summary line'], licence_checks: [{what: 'a test file', result: 'as the file page states'}]}});
  const after = new Map(fixed.seed.editions.map(e => [e.edition_id, e]));
  assert.equal(after.get(landslide.edition_id).source.url, 'https://www.usgs.gov/news/example-landslide');
  assert.equal(after.get(pay.edition_id).text, 'The example board updates the ExamplePay® Service — effective in 2027.');
  assert.equal(after.get(guest.edition_id).byline, 'Finn Example');
  const reportFile = JSON.parse(fs.readFileSync(path.join(out.data, 'refresh-report.json'), 'utf8'));
  assert.equal(reportFile.runs.length, 1, 'a repair adds a review, not a run');
  assert.equal(reportFile.reviews.length, 1);
  assert.ok(reportFile.reviews[0].summary.includes('1 original link cleaned of markup or tracking parameters (utm_*) their feed left in them'));
  assert.match(fs.readFileSync(path.join(out.data, 'ATTRIBUTION.md'), 'utf8'), /## Reviews[\s\S]*a test review[\s\S]*a test file: as the file page states/);
  // The next refresh, from the repaired snapshot, sees the same texts: no revision, and the review is kept.
  const next = await run({now: LATER, previous: fixed.seed, out});
  assert.equal(next.report.revisions, 0);
  for (const id of [landslide.edition_id, pay.edition_id, guest.edition_id]) assert.ok(next.seed.editions.some(e => e.edition_id === id), id);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out.data, 'refresh-report.json'), 'utf8')).reviews.length, 1);
});

test('the refresh script draws nothing and no drawn-picture generator is loaded', () => {
  const script = fs.readFileSync(path.join(__dirname, '../dev/refresh-real-news.cjs'), 'utf8');
  assert.doesNotMatch(script, /build-pictures|<svg|REAL_MOTIFS/);
  assert.equal(fs.existsSync(path.join(__dirname, '../dev/build-pictures.cjs')), false);
});

test('the maintainer script refuses to run without a contact for the User-Agent', () => {
  const {spawnSync} = require('node:child_process');
  const env = {...process.env}; delete env.DAYLINE_REFRESH_CONTACT;
  const r = spawnSync(process.execPath, [path.join(__dirname, '../dev/refresh-real-news.cjs'), '--dry-run'], {env, encoding: 'utf8'});
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Set DAYLINE_REFRESH_CONTACT/);
});

// ---------- the archive (--history): a few items from every earlier month, kept by later refreshes ----------
// A fake Wikipedia that serves a generated day page for every day asked for, in the portal's format: three sections, three
// cited items each, every item and citation different. Nothing is fetched from a network.
function archiveFetch() {
  const base = fakeFetch(), asked = [];
  const dayPage = (title) => {
    const m = /(\d{4}) (\w+) (\d+)$/.exec(title), tag = m[1] + '-' + m[2] + '-' + m[3];
    const section = (name, k) => "'''" + name + "'''\n" + [1, 2, 3].map(i => '* Item ' + i + ' of ' + name.toLowerCase() + ' on ' + tag + '. ([https://news.example.org/' + k + '-' + tag + '-' + i + ' Example News])').join('\n');
    return '{{Current events|content=\n' + section('Sports', 's') + '\n' + section('Business and economy', 'b') + '\n' + section('Health and environment', 'h') + '\n}}';
  };
  async function fetch(url, options) {
    const u = new URL(url);
    if (u.hostname === 'en.wikipedia.org' && u.searchParams.get('action') === 'parse' && u.searchParams.get('page') !== 'Portal:Current events/2026 December 3') {
      const page = u.searchParams.get('page'); asked.push(page);
      const b = Buffer.from(JSON.stringify({parse: {title: page, pageid: 1, revid: 7, wikitext: dayPage(page)}}));
      return {ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)};
    }
    return base.fetch(url, options);
  }
  return {fetch, asked};
}
const monthsOf = seed => { const m = {}; for (const e of seed.editions.filter(x => x.outlet_id === 'wikipedia-current-events')) { const k = e.published_at.slice(0, 7); m[k] = (m[k] || 0) + 1; } return m; };

test('the archive keeps a fixed number of items from every month back to the window start, from fixed days, and nothing is limited by the recent window', async () => {
  const f = archiveFetch(), out = outIn(tmp());
  const {seed, report} = await refresh({fetch: f.fetch, now: NOW, days: 1, history: true, previous: null, out, interval: 0, contact: null});
  const H = CONFIG.sources.find(s => s.id === 'wikipedia-current-events').history;
  // Every month from the window start to the one before the recent window has per_month editions, dated in that month.
  const months = []; for (let y = 2025, m = 1; y < 2026 || m <= 11; m++) { if (m > 12) { y++; m = 1; } months.push(y + '-' + String(m).padStart(2, '0')); if (y === 2026 && m === 11) break; }
  const counts = monthsOf(seed);
  for (const k of months) assert.equal(counts[k], H.per_month, k + ' has ' + H.per_month + ' archive editions');
  assert.equal(months.length, 23);
  assert.ok(report.history && report.history.per_month === H.per_month && Object.keys(report.history.months).length === 24 && report.history.months['2026-12'].chosen === 0 && report.history.months['2026-11'].chosen === H.per_month, 'the report summarises the archive by month (December has no archive day before the recent window)');
  // Only the fixed days were asked for (plus the recent window's day), and the day pages story_links names (dev/real-news-sources.json).
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dateOf = title => { const m = /(\d{4}) (\w+) (\d+)$/.exec(title); return m[1] + '-' + String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0') + '-' + m[3].padStart(2, '0'); };
  const linkedDays = new Set(CONFIG.story_links.flatMap(l => l.day_pages || [])), archiveAsked = f.asked.filter(p => !linkedDays.has(dateOf(p)));
  const days = new Set(archiveAsked.map(p => Number(/(\d+)$/.exec(p)[1]))); for (const d of days) assert.ok(H.days.includes(d), 'day ' + d + ' is a fixed archive day');
  assert.equal(archiveAsked.length, 23 * H.days.length, 'one request per fixed day of every month');
  assert.deepEqual(new Set(f.asked.filter(p => linkedDays.has(dateOf(p))).map(dateOf)), linkedDays, 'each linked day page is asked for once');
  // The front pages hold sports, business and health items; each month's items are spread over the three, one after another.
  for (const k of months) { const sections = new Set(seed.editions.filter(e => e.outlet_id === 'wikipedia-current-events' && e.published_at.startsWith(k)).map(e => e.section)); assert.equal(sections.size, 3, k + ' draws on all three sections'); }
  // A story group is its topic within its month (here every item has no topic: its own edition); no group spans months.
  const spans = new Map(); for (const e of seed.editions) { const s = spans.get(e.story_id) || new Set(); s.add(e.published_at.slice(0, 7)); spans.set(e.story_id, s); }
  assert.ok([...spans.values()].every(s => s.size === 1));
  // The choice is made by a hash and never by content: the same pages give the same editions.
  const again = await refresh({fetch: archiveFetch().fetch, now: NOW, days: 1, history: true, previous: null, out: outIn(tmp()), interval: 0, contact: null});
  assert.deepEqual(again.seed.editions.map(e => e.edition_id), seed.editions.map(e => e.edition_id));
  // An ordinary refresh afterwards (no --history) keeps the archive: it is not older than the window start.
  const ordinary = await refresh({fetch: fakeFetch().fetch, now: LATER, days: 1, history: false, previous: seed, out, interval: 0, contact: null});
  const kept = monthsOf(ordinary.seed);
  for (const k of months) assert.equal(kept[k], H.per_month, k + ' kept by the next ordinary refresh');
  // The archive and the recent window fit the snapshot's limits and validate.
  assert.ok(ordinary.seed.editions.length <= CONFIG.limits.editions);
});

test('takes only a source\'s news items, dated as their address says, and drops or cleans what a reader must not see', async () => {
  const {seed, report} = await run();
  // NASA's news-release feed also carries teaching pages and pictures of the day: neither is a news release.
  const notNews = report.dropped.filter(d => /^not a NASA news release/.test(d.reason)).map(d => d.item);
  assert.deepEqual(notNews.sort(), ['nasa|https://www.nasa.gov/?p=1006', 'nasa|https://www.nasa.gov/?p=1007']);
  assert.equal(seed.editions.some(e => /\/bga\/|image-article/.test(e.source.url)), false);
  // A post whose address names another day than its feed date is not taken.
  assert.ok(report.dropped.some(d => /example-misdated|p=2011/.test(d.item) && /does not match its publication date/.test(d.reason)));
  // A teaser the feed cut off ends at its last full sentence; WordPress's "The post … appeared first on …" line is cut off.
  assert.equal(byHeadline(seed, 'Example rover').text, 'The example rover drilled its tenth rock sample.');
  assert.equal(byHeadline(seed, 'Example city residents').text, 'Residents of an example city built a shared map of flooded streets.');
  assert.ok(report.cleaned.length >= 2);
  assert.equal(cleanTeaser('An example object falls and its motion is described by an example law of […]'), null, 'no full sentence: the title stands as the text');
  assert.equal(cleanTeaser('One sentence. Another one that the feed cut off mid-word and…'), 'One sentence.');
  // What a reader must not see, and what reads as ordinary text.
  const bad = {'BEGINNER’S GUIDE TO AERONAUTICS Example Free Fall An example object falls.': /navigation label/, 'The weight is \\[\\LARGE W=m\\cdot g\\ \\] here.': /TeX/,
    'An example law of […]': /truncation/, 'An example post. Read more': /read-more/, 'An example {{Example template|x}} item.': /wiki markup/, 'An example &frac72; item.': /markup left/};
  for (const [text, why] of Object.entries(bad)) assert.match(textProblem(text) || '', why, text);
  for (const text of ['RESTON, Va. – The U.S. Geological Survey released data.', '“What is taken […] is not merely a facility,” she said.', 'NASA releases the first example images.', 'In tennis, an example player wins 6–3, 2–6, 7–5.'])
    assert.equal(textProblem(text), null, text);
  // Templates: the words a template prints are kept; one that prints nothing a reader needs is removed; an unknown one is
  // left as written, so the item is dropped rather than shown with a hole.
  assert.equal(stripWiki('reaching {{cvt|2230|mm|in|abbr=on}} in 2026'), 'reaching 2,230 mm in 2026');
  assert.equal(stripWiki('a {{convert|5|-|7|km|mi}} queue'), 'a 5–7 km queue');
  assert.equal(stripWiki('nearly $2 billion ({{Euro}}1.84 billion){{cite web|url=https://x.example}}'), 'nearly $2 billion (€1.84 billion)');
  assert.equal(stripWiki('the {{lang|es|Casa Rosada}} said {{citation needed}}'), 'the Casa Rosada said');
  assert.match(textProblem(stripWiki('an {{Example unknown|9}} item')), /wiki markup/);
  // itemRule: a source's news pages only, and the date in the address within a day of the feed date.
  const gv = CONFIG.sources.find(s => s.id === 'global-voices'), fed = CONFIG.sources.find(s => s.id === 'federal-reserve');
  assert.equal(itemRule(gv, 'https://globalvoices.org/2026/12/02/x/', Date.parse('2026-12-02T23:30:00Z')), null);
  assert.equal(itemRule(gv, 'https://globalvoices.org/2026/12/02/x/', Date.parse('2026-12-03T01:00:00Z')), null, 'a day apart: another time zone');
  assert.match(itemRule(fed, 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm', Date.parse('2026-12-01T19:00:00Z')), /2026-12-09/);
  assert.match(itemRule(gv, 'https://globalvoices.org/about/', Date.now()), /not a dated Global Voices post/);
});

test('a repair reads each Wikipedia item again from its day-page revision, with the current wiki rules', async () => {
  const out = outIn(tmp());
  const {seed} = await run({out});
  const summit = byHeadline(seed, 'Delegates from two example states');
  // The revision as the maintainer's --repair reads it, here with a measurement in a template that older rules removed.
  const wikitext = new Map([[1001, read('portal-2026-12-03.wikitext').toString().replace('to discuss a ceasefire.', 'to discuss a {{cvt|25|km}} ceasefire zone.')]]);
  const fixed = await repair({previous: seed, out, wikitext, review: {reviewed_at: '2026-12-03T14:00:00Z', checked_at: '2026-12-03T14:00:00Z', title: 'a test review', by: 'the test', summary: [], licence_checks: []}});
  const after = fixed.seed.editions.find(e => e.edition_id === summit.edition_id);
  assert.equal(after.headline, 'Delegates from two example states meet at the Example Summit to discuss a 25 km ceasefire zone.');
  const review = JSON.parse(fs.readFileSync(path.join(out.data, 'refresh-report.json'), 'utf8')).reviews.at(-1);
  assert.deepEqual(review.changed.map(c => c.edition_id), [summit.edition_id]);
  assert.ok(review.summary.some(l => l.includes(summit.edition_id) && /read again from the day-page revision/.test(l)));
});

test('a pinned item is read by its address and taken only as a dated news release of its source, kept whatever its age', async () => {
  const f = fakeFetch({pinned: true}), out = outIn(tmp());
  const {seed, report} = await refresh({fetch: f.fetch, now: NOW, days: 1, previous: null, out, interval: 0, contact: 'https://example.org/contact'});
  const pinned = CONFIG.story_links.flatMap(l => (l.pinned || []).map(p => ({...p, link: l})));
  const crewUrl = pinned.find(p => /crew-9/.test(p.url)).url, romanUrl = pinned.find(p => /roman/.test(p.url)).url;
  const crew = seed.editions.find(e => e.source.url === crewUrl);
  // Its ID is the one its feed would give it (from the guid), and the one its story link names.
  assert.ok(crew && pinned.find(p => p.url === crewUrl).link.editions.includes(crew.edition_id), 'the pinned edition is the one its link names');
  assert.equal(crew.outlet_id, 'nasa');
  assert.equal(crew.published_at, '2025-03-18T23:03:23Z', 'published as its source dates it, long before the retention window, and kept');
  // The teaser cut off at "5:57 p.m. […]" ends at the sentence before: a time is not the end of a sentence.
  assert.equal(crew.text, 'The example crew splashed down safely off an example coast on Tuesday evening.');
  assert.match(crew.source.attribution, /read by its address\. Changes: HTML removed; the teaser, cut off by its source, ends at its last full sentence\.$/);
  assert.equal(crew.source.material, 'press_release');
  // An answer of another content type (a picture article) is not taken.
  assert.equal(seed.editions.some(e => e.source.url === romanUrl), false);
  assert.ok(report.dropped.some(d => d.item === romanUrl && /content type is image-article, not press-release/.test(d.reason)));
  // Only the source's own API is asked, and a source without one cannot pin.
  assert.ok(f.requests.filter(r => r.url.includes('/wp-json/')).every(r => r.url.startsWith('https://www.nasa.gov/wp-json/wp/v2/press-release?slug=')));
  await assert.rejects(fetchPinned({source: 'federal-reserve', url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20250917a.htm'}, async () => '[]', Date.parse(NOW)), /no way to read one item/);
  // A future date or another address is refused too.
  const answer = over => async () => JSON.stringify([{...JSON.parse(read('nasa-pinned.json')).crew[0], ...over}]);
  assert.match((await fetchPinned({source: 'nasa', url: crewUrl}, answer({date_gmt: '2027-01-01T00:00:00'}), Date.parse(NOW))).why, /no usable publication date/);
  assert.match((await fetchPinned({source: 'nasa', url: crewUrl}, answer({link: 'https://www.nasa.gov/news-release/another/'}), Date.parse(NOW))).why, /another address/);
});

test('tidies a stray full stop and spaces inside brackets, drops tracking parameters from an Original link, and never shows a feed\'s midnight placeholder as a time', async () => {
  assert.equal(stripHtml('Now it has to pay for the damage. ."'), 'Now it has to pay for the damage."');
  assert.equal(stripHtml('when [Caribbean ] people are denied [ beach] access'), 'when [Caribbean] people are denied [beach] access');
  for (const plain of ['One sentence. Another one.', 'U.S. officials met at 5 p.m. on Tuesday.', 'a < 5 km and b > 3']) assert.equal(stripHtml(plain), plain);
  assert.equal(originalLink('https://www.usgs.gov/news/x?utm_source=comms&utm_medium=rss&utm_campaign=news'), 'https://www.usgs.gov/news/x');
  assert.equal(originalLink('https://example.org/a?id=3&utm_campaign=x'), 'https://example.org/a?id=3');
  assert.equal(originalLink(DAY_PAGE), DAY_PAGE);
  // A page's time counts only on the feed's day.
  assert.equal(pageTime('<meta property="article:published_time" content="2026-12-02T08:42:39+00:00" />', Date.parse('2026-12-02T00:00:00Z')), Date.parse('2026-12-02T08:42:39Z'));
  assert.equal(pageTime('<meta property="article:published_time" content="2026-12-01T23:59:00+00:00" />', Date.parse('2026-12-02T00:00:00Z')), null);
  // The refresh: a midnight feed time takes the time the page states, or the item is dated by its day only.
  const f = fakeFetch({gv: 'global-voices-midnight.rss'});
  const {seed, report} = await refresh({fetch: f.fetch, now: NOW, days: 1, previous: null, out: null, interval: 0, contact: 'https://example.org/contact'});
  const stated = byHeadline(seed, 'An example post whose page states its time'), dayOnly = byHeadline(seed, 'An example post whose page cannot be read');
  assert.deepEqual([stated.published_at, stated.source.date_precision], ['2026-12-02T08:42:39Z', 'minute']);
  assert.deepEqual([dayOnly.published_at, dayOnly.source.date_precision], ['2026-12-02T00:00:00Z', 'day']);
  assert.equal(stated.text, '"Let them pay for the damage." An example post on the [example] coast.');
  // CC BY: the attribution says the text was tidied; an untouched text's does not.
  assert.equal(stated.source.attribution, 'By Dee Example for Global Voices, under CC BY 3.0. Changes: HTML removed; a stray full stop or spaces inside square brackets removed.');
  assert.equal(dayOnly.source.attribution, 'By Eli Example for Global Voices, under CC BY 3.0. Changes: HTML removed.');
  assert.ok(report.cleaned.some(c => /midnight placeholder replaced by the time its page states/.test(c.note)) && report.cleaned.some(c => /midnight placeholder: dated by its day only/.test(c.note)));
  // A repair does the same to a committed edition, from the page the maintainer's --repair read.
  const out = outIn(tmp());
  const base = await run({out});
  const gvEd = base.seed.editions.find(e => e.outlet_id === 'global-voices');
  gvEd.published_at = '2026-12-02T00:00:00Z'; gvEd.source.date_precision = 'minute';
  fs.writeFileSync(path.join(out.data, 'seed.json'), JSON.stringify(base.seed, null, 1) + '\n');
  const timePages = new Map([[gvEd.source.url, '<meta property="article:published_time" content="2026-12-02T09:15:00Z">']]);
  const fixed = await repair({previous: base.seed, out, timePages, review: {reviewed_at: '2026-12-03T14:00:00Z', checked_at: '2026-12-03T14:00:00Z', title: 'a test review', by: 'the test', summary: [], licence_checks: []}});
  assert.equal(fixed.seed.editions.find(e => e.edition_id === gvEd.edition_id).published_at, '2026-12-02T09:15:00Z');
  const review = JSON.parse(fs.readFileSync(path.join(out.data, 'refresh-report.json'), 'utf8')).reviews.at(-1);
  assert.ok(review.summary.some(l => l.includes(gvEd.edition_id) && /midnight placeholder/.test(l)));
});

// ---------- dev/import-real-news.cjs: article pages read earlier, from hand-written pages in each site's markup ----------
const GV_PAGE = ({by = 'Ada Example', credit = 'Written by', body = '', licence = true}) => "<html><head><meta property='article:published_time' content='2025-03-04T09:10:11+0000' /></head><body>"
  + "<h2 class='screen-title post-title'>An example headline</h2><span class='credit-label'>" + credit + "</span><a href='https://globalvoices.org/author/ada/' class='user-link'>" + by + "</a><div class='post-date'></div>"
  + "<div class='post post-1 type-post category-english category-politics'><div class='entry-container'><div class='entry'>" + body + '</div></div></div>'
  + (licence ? "<a href='https://creativecommons.org/licenses/by/3.0/'>CC</a>" : '') + '</body></html>';
const PARA = 'This is the first paragraph of a hand-written example article, long enough to stand as an opening of its own.';
test('an imported article gives its opening paragraphs word for word, without captions, notes or a press office line, and says it is an excerpt', () => {
  const {readPage, attribution} = require('../dev/import-real-news.cjs'), url = 'https://globalvoices.org/2025/03/04/an-example/';
  const read = html => readPage(url, {html, time: '2026-12-29T00:00:00Z', sha256: 'x', bytes: 1});
  const caption = '<div class="wp-caption"><p class="wp-caption-text">A caption. Fair use.</p></div>';
  const p = read(GV_PAGE({body: '<p>' + caption + PARA.replace('example article', '<a href="https://example.org/">example</a> article') + '</p><p>Personal archive. Used with permission.</p><p>A second paragraph.</p><blockquote>A quotation.</blockquote><p>A third.</p>'}));
  assert.equal(p.why, null);
  assert.equal(p.text, PARA + ' A second paragraph.');
  assert.equal(p.more, true);
  assert.deepEqual([p.byline, p.section, new Date(p.published).toISOString()], ['Ada Example', 'politics', '2025-03-04T09:10:11.000Z']);
  assert.match(attribution(p.src, p), /^By Ada Example for Global Voices, under CC BY 3\.0\. Changes: HTML removed; excerpt: the opening of the article only\.$/);
  const whole = read(GV_PAGE({body: '<p>' + PARA + '</p>'}));
  assert.equal(whole.more, false);
  assert.doesNotMatch(attribution(whole.src, whole), /excerpt/);
  // Refused: partner text, an outside outlet or no name in the byline, no licence on the page, a translation without its translator.
  for (const [page, why] of [[{body: '<p>' + PARA + '</p><p>This article was republished under a partnership agreement.</p>'}, /partner/], [{by: 'Vlast.kz', body: '<p>' + PARA + '</p>'}, /outside organisation|not a named person/],
    [{by: 'Guest Contributor', body: '<p>' + PARA + '</p>'}, /no author to credit/], [{licence: false, body: '<p>' + PARA + '</p>'}, /does not state CC BY/], [{credit: 'Written (Español) by', body: '<p>' + PARA + '</p>'}, /names no translator/]])
    assert.match(read(GV_PAGE(page)).why, why);
  // The "By …" line above the text names the author, whoever posted the article; support it names stays in the credit.
  const line = read(GV_PAGE({by: 'Global Voices Central & Eastern Europe', body: '<p>By <a href="https://example.org/">Bea Example</a></p><p>' + PARA + '</p>'}));
  assert.deepEqual([line.why, line.byline, line.text], [null, 'Bea Example', PARA]);
  const guest = read(GV_PAGE({by: 'Guest Contributor', body: '<p>Editor’s note: ' + PARA.repeat(3) + '</p><p>By Bea Example with support from the Example Fund.</p><p>' + PARA + '</p>'}));
  assert.deepEqual([guest.why, guest.byline, guest.text], [null, 'Bea Example', PARA]);
  assert.match(attribution(guest.src, guest), /^By Bea Example, with support from the Example Fund, for Global Voices, under CC BY 3\.0\./);
  assert.equal(read(GV_PAGE({body: '<p>By Monday the roads had reopened.</p><p>' + PARA + '</p>'})).byline, 'Ada Example');
  // Partner content, however the page words it; the same words about something else in the article are only text.
  for (const says of ['This series is produced in collaboration with the Example Association/Example.art.', 'This story is published in partnership with an example group.', 'This article was produced with an example group.', 'This essay was co-published with Example Weekly.'])
    assert.match(read(GV_PAGE({body: '<p>' + says + '</p><p>' + PARA + '</p>'})).why, /names another publisher/, says);
  assert.equal(read(GV_PAGE({body: '<p>' + PARA + '</p><p>The council repaired the bridge in collaboration with its neighbours.</p>'})).why, null);
  const fed = 'https://www.federalreserve.gov/newsevents/pressreleases/orders20250304a.htm', page = '<div id="article"><p class="article__time">March 4, 2025</p><h3 class="title">Example approval</h3><p class="releaseTime">For release at 4:00 p.m. EST</p>'
    + '<div class="col-xs-12 col-sm-8 col-md-8"><p>' + PARA + '</p><p>For media inquiries, please email a@example.org.</p></div></div>';
  const f = readPage(fed, {html: page, time: '2026-12-29T00:00:00Z', sha256: 'x', bytes: 1});
  assert.deepEqual([f.why, f.text, new Date(f.published).toISOString()], [null, PARA, '2025-03-04T21:00:00.000Z']);
});
test('a Wikinews article written from other outlets\' work is a news_summary that links what it cites; one filed as original reporting stays reporting', () => {
  const {readPage, attribution} = require('../dev/import-real-news.cjs'), url = 'https://en.wikinews.org/wiki/An_example';
  const cite = (u, pub) => '<li><span class="sourceTemplate"><a href="' + u + '">Title</a> <i>' + pub + '</i></span></li>';
  const page = ({cats = [], body = '<p>' + PARA + '</p>', cites = 2} = {}) => '<h1 id="firstHeading">An example</h1><div class="mw-parser-output"><p><span id="publishDate" title="2025-03-04"></span></p>' + body
    + '<h2 id="Sources">Sources</h2><ul>' + Array.from({length: cites}, (_, i) => cite('https://paper' + i + '.example/a', 'Paper ' + i)).join('') + '</ul></div>'
    + '<div id="catlinks">' + ['Published', ...cats].map(c => '<a title="Category:' + c + '">x</a>').join('') + '</div><a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0</a>';
  const read = o => readPage(url, {html: page(o), time: '2026-12-29T00:00:00Z', sha256: 'x', bytes: 1});
  const p = read();
  assert.deepEqual([p.why, p.text, p.original, p.src.material], [null, PARA, false, 'news_summary']);
  assert.deepEqual(p.cited, [{publisher: 'Paper 0', url: 'https://paper0.example/a'}, {publisher: 'Paper 1', url: 'https://paper1.example/a'}]);
  assert.equal(attribution(p.src, p), 'By Wikinews contributors, under CC BY 4.0. Changes: wiki markup removed.');
  assert.equal(read({cats: ['Original reporting']}).original, true);
  const many = read({cites: 7});
  assert.match(attribution(many.src, many), / The article lists 7 sources; 5 are linked here\.$/);
  // A correction notice is named in the credit; one that says the article breaks a policy, copied its source or lost a claim refuses it.
  const notice = (text, cats = ['Corrected articles']) => read({cats, body: '<div style="border: none">' + text + '</div><p>' + PARA + '</p>'});
  const fixed = notice('<b>Correction</b> — May 1, 2025<br>The headline gave the wrong number.');
  assert.deepEqual([fixed.why, fixed.text], [null, PARA]);
  assert.equal(attribution(fixed.src, fixed), 'By Wikinews contributors, under CC BY 4.0. Changes: wiki markup removed. The source carries a correction notice (May 1, 2025).');
  for (const text of ['Correction — May 1, 2025 The article does not comply with our sourcing policy.', 'Correction — May 1, 2025 It included copyrighted material copied from a source.', 'Correction — May 1, 2025 It included statements not supported by the cited sources.',
    'Correction — May 1, 2025 These statements have been removed.', 'N.B.: Some sources were paywalled, contrary to Wikinews sourcing policy.'])
    assert.match(notice(text).why, /its own notice says/, text);
  assert.match(notice('Correction — May 1, 2025 The article says "hand-written example." It was typed.').why, /still shows what its correction notice names/);
  assert.match(read({cats: ['Corrected articles']}).why, /notice was not found/);
  // The hidden name of a missing picture is removed; a broken link left in the text refuses the article.
  assert.equal(read({body: '<p><span style="display:none"><span>File:Example.jpg</span></span>' + PARA + '</p>'}).text, PARA);
  assert.match(read({body: '<p>' + PARA + ' An Example notice|Example Notice.</p>'}).why, /wiki markup/);
});
test('a later refresh keeps an imported article unchanged, whatever its age, and asks its source nothing about it', async () => {
  const dir = tmp(), out = outIn(dir), first = await run({out});
  const real = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/real-news/seed.json'), 'utf8')), {IMPORTS, importId} = require('../dev/refresh-real-news.cjs');
  const ids = new Set(IMPORTS.items.map(importId)), found = real.editions.find(e => ids.has(e.edition_id) && e.outlet_id === 'global-voices' && e.story_id === e.edition_id);
  const kept = {...found, added_at: NOW, source: {...found.source, refreshed_at: NOW}};   // as if read at this test's clock
  assert.ok(Date.parse(kept.published_at) < Date.parse(NOW) - 30 * 86400000, 'older than the recent window');
  const previous = {...first.seed, stories: [...first.seed.stories, real.stories.find(s => s.story_id === kept.story_id)], editions: [...first.seed.editions, kept]};
  const second = await run({now: LATER, previous, out});
  assert.deepEqual(second.seed.editions.find(e => e.edition_id === kept.edition_id), kept);
  assert.equal(second.requests.some(r => r.url === kept.source.url), false);
  fs.rmSync(dir, {recursive: true, force: true});
});
test('the snapshot limit never drops an imported or linked article: with the whole snapshot and a full day of new items, only other old items go', async () => {
  const real = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/real-news/seed.json'), 'utf8')), {IMPORTS, importId} = require('../dev/refresh-real-news.cjs');
  const kept = new Set([...IMPORTS.items.map(importId), ...CONFIG.story_links.flatMap(l => l.editions)]);
  assert.ok(IMPORTS.items.length > 100 && [...kept].every(id => real.editions.some(e => e.edition_id === id)));
  const base = fakeFetch(), items = Array.from({length: 30}, (_, i) => '* New item ' + i + ' of a full day. ([https://news.example.org/full-' + i + ' Example News])').join('\n');
  const fetch = async (url, options) => {
    const u = new URL(url), page = u.searchParams.get('page');
    if (u.hostname !== 'en.wikipedia.org' || u.searchParams.get('action') !== 'parse' || !/2027 January 5$/.test(page)) return base.fetch(url, options);
    const b = Buffer.from(JSON.stringify({parse: {title: page, pageid: 1, revid: 9, wikitext: "{{Current events|content=\n'''Sports'''\n" + items + '\n}}'}}));
    return {ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)};
  };
  const later = () => refresh({fetch, now: '2027-01-05T12:00:00Z', days: 1, previous: real, out: {data: path.resolve(__dirname, '../data/real-news'), pictures: path.resolve(__dirname, '../gui/public/real')}, dryRun: true, interval: 0, contact: 'https://example.org/contact'});
  const limit = CONFIG.limits.editions;
  try {
    CONFIG.limits.editions = real.editions.length;   // no room for the new items: something has to go
    const r = await later(), ids = new Set(r.seed.editions.map(e => e.edition_id));
    assert.equal(r.seed.editions.filter(e => e.headline.startsWith('New item')).length, 30, 'the new items came in');
    assert.ok(r.report.dropped.some(d => d.reason === 'over the snapshot limits'), 'the limit was reached');
    assert.deepEqual([...kept].filter(id => !ids.has(id)), [], 'every imported or linked article is still there');
    assert.ok(r.seed.editions.length <= CONFIG.limits.editions);
    CONFIG.limits.editions = kept.size - 1;
    await assert.rejects(later(), /imported and linked articles alone need \d+ editions, over the limit of \d+/);
  } finally { CONFIG.limits.editions = limit; }
});
test('the import reads only pages in the raw folder whose bytes still match their logged hash', () => {
  const {rawPages} = require('../dev/import-real-news.cjs'), dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'dayline-raw-')), url = 'https://globalvoices.org/2025/03/04/an-example/';
  try {
    fs.writeFileSync(path.join(dir, 'a.bin'), 'page');
    fs.writeFileSync(path.join(dir, 'log.jsonl'), JSON.stringify({url, status: 200, time: '2026-12-29T00:00:00Z', bytes: 4, file: 'a.bin', sha256: require('node:crypto').createHash('sha256').update('page').digest('hex')}) + '\n');
    const page = rawPages(dir);
    assert.equal(page(url).html, 'page');
    assert.throws(() => page(url + 'other/'), /not in the raw folder/);
    fs.writeFileSync(path.join(dir, 'a.bin'), 'changed');
    assert.throws(() => page(url), /changed since it was read/);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
