'use strict';
// Tests for the Zocdoc capture parsers (tools/zocdoc-*.cjs). Run with `npm run test:zocdoc`.
//
// The first group runs anywhere, on small invented inputs built here (no text is cut from the saved pages). The second
// group runs the parser on the contributor's local captures in <raw>/zocdoc (default ../raw next to the repository,
// or $VISITWISE_RAW). In a public checkout those files are absent, and the group is skipped with a message saying
// so. Its assertions check structure and counts only, so no real record is written into this file.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {parseMhtml, decodeQuotedPrintable} = require('../tools/zocdoc-mhtml.cjs');
const H = require('../tools/zocdoc-html.cjs');
const X = require('../tools/zocdoc-extract.cjs');
const {main} = require('../tools/zocdoc-parse.cjs');

const APP_DIR = path.resolve(__dirname, '..');
const RAW = path.resolve(process.env.VISITWISE_RAW || path.join(APP_DIR, '..', '..', '..', 'raw'));
const CAPTURES = path.join(RAW, 'zocdoc');
const FIVE = ['home', 'specialties', 'specialty-city', 'results', 'provider'].map(n => n + '.mhtml');
const HAVE_RAW = FIVE.every(f => fs.existsSync(path.join(CAPTURES, f)));
const SKIP = HAVE_RAW ? false : `local captures not found in ${CAPTURES} (public checkout): Zocdoc parser checks on the saved pages skipped`;

// --- Anywhere -----------------------------------------------------------------------------------------------------

test('quoted-printable: soft breaks and escaped bytes, UTF-8 intact', () => {
  const qp = Buffer.from('caf=C3=A9 =3D ok=\r\n joined\r\nline=\nend', 'latin1');
  assert.equal(decodeQuotedPrintable(qp).toString('utf8'), 'café = ok joined\r\nlineend');
});

test('MHTML: parts, encodings and content locations (invented archive)', () => {
  const png = Buffer.alloc(33); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png); png.writeUInt32BE(13, 8);
  png.write('IHDR', 12, 'latin1'); png.writeUInt32BE(140, 16); png.writeUInt32BE(120, 20);
  const b = '----MultipartBoundary--test----';
  const archive = Buffer.from([
    'From: <Saved by Blink>', 'Snapshot-Content-Location: https://example.test/doctor/ana-example-md-1',
    'Date: Fri, 18 Dec 2026 09:24:15 GMT', 'MIME-Version: 1.0', `Content-Type: multipart/related;\r\n\ttype="text/html";\r\n\tboundary="${b}"`, '', '',
    '--' + b, 'Content-Type: text/html', 'Content-Transfer-Encoding: quoted-printable', 'Content-Location: https://example.test/doctor/ana-example-md-1', '',
    '<p data-test=3D"x">Ana =C3=89xample</p>', '--' + b, 'Content-Type: image/png', 'Content-Transfer-Encoding: base64',
    'Content-Location: https://img.example.test/photos/a.png', '', png.toString('base64').replace(/(.{20})/g, '$1\r\n'), '--' + b + '--', ''].join('\r\n'), 'latin1');
  const {top, parts, closed} = parseMhtml(archive);
  assert.equal(closed, true);
  assert.equal(top['snapshot-content-location'], 'https://example.test/doctor/ana-example-md-1');
  assert.equal(parts.length, 2);
  assert.equal(parts[0].body().toString('utf8'), '<p data-test="x">Ana Éxample</p>');
  assert.deepEqual(X.imageSize(parts[1].body()), {width: 140, height: 120, format: 'png'});
});

test('HTML: tree, entities, raw text and data-test queries', () => {
  const doc = H.parse('<div data-test="card"><a href="/doctor/ana-example-md-1?x=1&amp;y=2">Dr. Ana&nbsp;Example</a><script>if (a<b) {}</script><br><span>1&#8211;2</span></div>');
  const card = H.firstTest(doc, 'card');
  assert.ok(card);
  assert.equal(H.first(card, n => n.tag === 'a').attrs.href, '/doctor/ana-example-md-1?x=1&y=2');
  assert.equal(H.text(card), 'Dr. Ana Example 1\u20132');   // whitespace, including no-break spaces, collapses to one space
});

test('names, credentials and street lines are split as displayed', () => {
  const n = X.nameFromDisplay('Dr. Ana B. Example Jr., MD, FAAP');
  assert.deepEqual([n.prefix, n.first, n.middle, n.last, n.suffix, n.credentials], ['Dr.', 'Ana', 'B.', 'Example', 'Jr.', ['MD', 'FAAP']]);
  assert.equal(X.nameFromDisplay('Example Urgent Care - Westside').person, false);
  assert.deepEqual(X.splitStreet('100 Example Blvd, Ste 2B,'), {street: '100 Example Blvd', suite: 'Ste 2B'});
  assert.deepEqual(X.splitStreet('100 Example Blvd, #917'), {street: '100 Example Blvd', suite: '#917'});
  assert.deepEqual(X.splitStreet('100 Example Blvd'), {street: '100 Example Blvd', suite: null});
  assert.equal(X.isoFromLabel('Mon, Jan 11', '2026-12-18T09:00:00Z'), '2027-01-11');
  assert.equal(X.isoFromLabel('December 6, 2016'), '2016-12-06');
});

// A made-up profile page carrying the plans-list markup seen in the 12-21 Chrome pilot: one
// data-test="insurance-carrier-<key>" group per carrier, a data-test="header-section" heading, and, once the group
// was opened, a <ul data-test="insurance-list-items"> of plans. Every name here is invented.
function fakeProfile(groupsHtml, viewAll = true) {
  const html = '<html><body><div data-test="profile-page"><h1><span data-test="provider-name">Dr. Ana Example, MD</span>' +
    '<span data-test="provider-specialty">Example Medicine</span></h1><section data-test="InNetworkInsurance-section">' +
    '<p>12 more in-network plans</p>' + (viewAll ? '<button data-test="popular-in-network-insurances-view-all-plans">View All</button>' : '') +
    '</section><div role="dialog">' + groupsHtml + '</div></div></body></html>';
  const m = {snapshotLocation: 'https://example.test/doctor/ana-example-md-1', date: 'Mon, 21 Dec 2026 10:00:00 GMT', html: () => html,
    byLocation: () => null, byCid: () => null};
  return X.extractProfile(m, H.parse(html));
}
const group = (key, name, rows, after = '') => `<div data-test="insurance-carrier-${key}"><button data-test="header-section">${name}<svg><path d="M0 0"/></svg>${after}</button>` +
  (rows === null ? '' : '<ul data-test="insurance-list-items">' + rows.map(r => `<li>${r}</li>`).join('') + '</ul>') + '</div>';

test('plans: every carrier group open gives the full list and expanded = true (invented page)', () => {
  const p = fakeProfile(group('example-health', 'Example Health', ['Example Health PPO', 'Example Health HMO']) + group('sample-care', 'Sample Care', ['Sample Care Gold'], '<span>1 plan</span>'));
  assert.equal(p.plans.expanded, true);
  assert.equal(p.plans.carrier_groups, 2);
  assert.equal(p.plans.carrier_groups_open, 2);
  assert.deepEqual(p.plans.groups_missing_rows, []);
  assert.deepEqual(p.plans.list.map(x => [x.carrier, x.plan, x.carrier_key]),
    [['Example Health', 'Example Health PPO', 'example-health'], ['Example Health', 'Example Health HMO', 'example-health'], ['Sample Care', 'Sample Care Gold', 'sample-care']]);
  assert.equal(p.plans.more_count, 12);
  assert.ok(!p.warnings.some(w => /plan/.test(w)));
  // The carrier name is the heading text before its icon, as the pilot checker reads it.
  assert.deepEqual(p.plans.groups.map(g => g.carrier), ['Example Health', 'Sample Care']);
});

test('plans: a group left closed or empty keeps expanded = false and names the groups missing rows (invented page)', () => {
  const p = fakeProfile(group('example-health', 'Example Health', ['Example Health PPO', 'Example Health HMO']) + group('sample-care', 'Sample Care', null) +
    group('demo-plan', 'Demo Plan', []));
  assert.equal(p.plans.expanded, false);
  assert.equal(p.plans.carrier_groups, 3);
  assert.equal(p.plans.carrier_groups_open, 1);
  assert.deepEqual(p.plans.groups_missing_rows.map(g => [g.carrier, g.opened, g.rows]), [['Sample Care', false, 0], ['Demo Plan', true, 0]]);
  assert.equal(p.plans.list.length, 2, 'the rows of the open group are still kept');
  assert.ok(p.warnings.some(w => /2 of 3 carrier groups have no plan rows/.test(w)));
  const closed = fakeProfile('');
  assert.equal(closed.plans.expanded, false);
  assert.equal(closed.plans.carrier_groups, 0);
  assert.ok(closed.warnings.some(w => /plans list not opened/.test(w)));
});

// --- On the local captures ----------------------------------------------------------------------------------------

const readJsonl = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
function runParser() {
  const out = path.join(RAW, 'visitwise-work', 'zocdoc-test-' + process.pid);
  fs.rmSync(out, {recursive: true, force: true});
  const code = main(['--raw', RAW, '--in', CAPTURES, '--out', out, '--quiet']);
  return {out, code};
}

test('the five 12-18 captures parse into listings, a profile, specialties and photos', {skip: SKIP}, t => {
  const {out, code} = runParser();
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  assert.equal(code, 0, 'every SHA-256 matches notes.md');
  const pages = readJsonl(path.join(out, 'pages.jsonl'));
  assert.equal(pages.length, 5);
  for (const p of pages) { assert.equal(p.notes_match, true, p.file); assert.equal(p.mime_closed, true, p.file); assert.match(p.saved_at, /^2026-12-18T/); }
  const kind = Object.fromEntries(pages.map(p => [path.basename(p.file), p.kind]));
  assert.deepEqual(kind, {'home.mhtml': 'other', 'specialties.mhtml': 'specialties', 'specialty-city.mhtml': 'directory', 'results.mhtml': 'search', 'provider.mhtml': 'profile'});

  // Specialties: Zocdoc's directory of 72, each a slug and a label.
  const spec = readJsonl(path.join(out, 'specialties.jsonl'));
  assert.equal(spec.length, 72);
  assert.equal(new Set(spec.map(s => s.slug)).size, 72);
  for (const s of spec) { assert.match(s.slug, /^[a-z-]+$/); assert.ok(s.label); }

  // Listings: 40 directory rows (one static-map point per in-person row) and the search page's rows.
  const L = readJsonl(path.join(out, 'listings.jsonl'));
  const dir = L.filter(l => l.source.kind === 'directory'), srch = L.filter(l => l.source.kind === 'search');
  assert.equal(dir.length, 40);
  assert.ok(srch.length >= 15, 'search rows: ' + srch.length);
  assert.ok(srch.some(l => l.sponsored) && srch.some(l => !l.sponsored));
  const q = dir[0].query;
  assert.equal(q.specialty_slug, spec.find(s => s.slug === q.specialty_slug).slug);
  assert.match(q.city_key, /-\d+pm$/);
  assert.ok(q.total > 40 && q.pages_visible.includes(2));
  const inPerson = dir.filter(l => l.address && l.address.street);
  assert.ok(inPerson.length > 0 && inPerson.every(l => l.coords && Number.isFinite(l.coords.lat) && Number.isFinite(l.coords.lng)));
  assert.equal(q.map_markers, inPerson.length);
  for (const l of L) {
    assert.match(l.slug, /^[a-z0-9-]+-\d+$/);
    assert.equal(l.source.sha256.length, 64);
    assert.ok(l.photo.file && fs.existsSync(path.join(out, l.photo.file)), 'photo for ' + l.position);
    assert.ok(l.photo.width > 0 && l.photo.height > 0);
    if (l.rating !== null) assert.ok(l.rating >= 1 && l.rating <= 5);
  }
  assert.ok(dir.filter(l => l.insurance.accepts.length).every(l => l.insurance.more_count === null || l.insurance.more_count > 0));
  assert.ok(dir.some(l => l.insurance.more_count > 0), '"+ N more" counts recorded');
  assert.ok(srch.filter(l => !l.sponsored).every(l => l.location_id), 'search rows carry the location id');
  assert.ok(dir.some(l => l.in_la_county) && dir.some(l => l.address && !l.in_la_county), 'county filter by ZIP');

  // Profile: identity, three ratings, reviews as shown, offices with microdata, plans not yet expanded on 12-18.
  const [p] = readJsonl(path.join(out, 'profiles.jsonl'));
  assert.match(p.npi, /^\d{10}$/);
  assert.ok(p.gender && p.languages.length >= 1 && p.specialty_label);
  for (const k of ['overall', 'wait_time', 'bedside_manner']) assert.ok(p.rating[k].shown >= 1 && p.rating[k].shown <= 5 && Math.abs(p.rating[k].value - p.rating[k].shown) < 0.006, k);
  assert.ok(p.review_count >= p.reviews.length && p.reviews.length >= 10);
  for (const r of p.reviews) { assert.ok(r.author_label && r.date_label && r.text); assert.ok(r.rating >= 1 && r.rating <= 5); if (r.date_kind === 'date') assert.match(r.date_published, /^\d{4}-\d{2}-\d{2}$/); }
  assert.ok(p.reviews.some(r => r.verified) && p.reviews.some(r => r.date_kind === 'range'));
  assert.ok(p.locations.length >= 1);
  for (const l of p.locations) { assert.ok(Number.isFinite(l.lat) && Number.isFinite(l.lng)); assert.match(l.phone, /^\(\d{3}\) \d{3}-\d{4}$/); assert.match(l.zip, /^\d{5}$/); assert.ok(l.street && l.city && l.name); }
  assert.equal(p.plans.expanded, false);
  assert.ok(p.plans.more_count > 0 && p.plans.header_carriers.length > 0);
  assert.ok(p.visit_reasons.length >= 10 && p.visit_reasons.every(v => /^\d+$/.test(v.id)));
  assert.ok(p.practice_names.length >= 1 && p.board_certifications.length >= 1 && p.education.length >= 1);
  assert.equal(p.photo.format, 'jpeg');
  assert.ok(fs.existsSync(path.join(out, p.photo.file)));

  // Round 2: LA County providers with an office, one line each, no profile already saved with its plans expanded.
  const lines = fs.readFileSync(path.join(out, 'round2-urls.txt'), 'utf8').split('\r\n').filter(Boolean);
  const prov = new Map(readJsonl(path.join(out, 'providers.jsonl')).map(r => [r.slug, r]));
  assert.ok(lines.length > 0);
  lines.forEach((line, k) => {
    const m = /^r2-(\d{4})-([a-z0-9-]+)\.mhtml https:\/\/www\.zocdoc\.com\/doctor\/([a-z0-9-]+)$/.exec(line);
    assert.ok(m, line.slice(0, 12));
    assert.equal(Number(m[1]), k + 1);
    assert.equal(m[2], m[3]);
    const r = prov.get(m[2]);
    assert.ok(r.in_la_county && !r.virtual_only && !r.profile_done);
  });
  assert.equal(new Set(lines.map(l => l.split(' ')[1])).size, lines.length);
});

test('the parser is deterministic and refuses to write inside the repository', {skip: SKIP}, t => {
  const a = runParser();
  const digest = d => crypto.createHash('sha256').update(['pages', 'listings', 'profiles', 'providers', 'specialties'].map(n => fs.readFileSync(path.join(d, n + '.jsonl'))).join('')
    + fs.readFileSync(path.join(d, 'round2-urls.txt'))).digest('hex');
  const first = digest(a.out);
  const b = runParser();
  t.after(() => fs.rmSync(b.out, {recursive: true, force: true}));
  assert.equal(digest(b.out), first);
  assert.throws(() => main(['--raw', RAW, '--in', CAPTURES, '--out', path.join(APP_DIR, 'tmp-zocdoc'), '--quiet']), /inside the repository/);
  assert.equal(fs.existsSync(path.join(APP_DIR, 'tmp-zocdoc')), false);
});
