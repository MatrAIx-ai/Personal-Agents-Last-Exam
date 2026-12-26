#!/usr/bin/env node
'use strict';
// Collects Turnrow's pictures from Wikimedia Commons into gui/public/img/ (served by the Web Host from the page's public
// folder): the files dev/pictures/choices.cjs names, chosen by looking at the candidates. For every show of the delivered
// seeds a picture of its performer or event (show/<performer>.jpg; a Volksoper production: the house, by genre), for every
// venue a photograph (venue/<venue>.jpg), views of each level (view/<venue>-<level>-<n>.jpg) and the venue's seating plan
// (chart/<venue>.jpg), with credits.json (Commons page, author, licence, collection date, reviewed description and the
// sha256 of every file) and index.json (which file each show title, venue, section and chart uses, with its description; a chart also
// carries its width and height). The account picture (person/silhouette.png, choices.cjs PERSON) is not collected here:
// it is Commons' own PNG rendering of an SVG file, copied unchanged, so its file, credit and index entry are kept as they are.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA, with a named author unless CC0 or public domain. No NC, ND, GFDL,
// FAL or fair-use files, no file Commons marks as restricted, no frame of a video (a file in Commons' YouTube or Vimeo
// categories, or whose credit points to a video) and no studio or label publicity photograph. Each file's description is
// in dev/pictures/descriptions.json, written by looking at it; dev/pictures/rejected.json lists the files looked at and
// refused, with the reason, and the collector stops if a choice is one of them.
// Every request goes to Wikimedia one at a time, at most one a second, with the User-Agent of dev/user-agent.cjs
// ("Turnrow-import/1.0 (+<TURNROW_CONTACT>)" for the Wikimedia hosts, a generic one for any other), and is cached in a folder outside the repository, given by PICTURE_CACHE
// (required; never committed); only the resized JPEGs are. With --offline nothing is fetched. Usage, from apps/turnrow: node dev/collect-pictures.cjs [--offline]   (macOS `sips` resizes and crops)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
// The cache folder: required, so that no default path on any machine is written into the package.
const CACHE = process.env.PICTURE_CACHE ? path.resolve(process.env.PICTURE_CACHE) : null;
if (!CACHE && require.main === module) {
  console.error('Set PICTURE_CACHE to the folder outside the repository that holds (or will hold) the downloaded pictures, e.g.\n'
    + '  PICTURE_CACHE=<cache folder> node dev/collect-pictures.cjs --offline');
  process.exit(2);
}
const {userAgent} = require('./user-agent.cjs');
const OFFLINE = process.argv.includes('--offline');
const COLLECTED = '2026-12-14';
const W = 640, H = 384, CHART_WIDTH = 1100;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- cached fetch: CACHE/<host>/<sha1(url)>.body with a .meta.json beside it ----------
let last = 0;
async function get(url, {json = true} = {}) {
  if (!CACHE) throw Error('PICTURE_CACHE is not set');
  const host = new URL(url).hostname, file = path.join(CACHE, host, crypto.createHash('sha1').update(url).digest('hex'));
  if (fs.existsSync(file + '.body')) { const buf = fs.readFileSync(file + '.body'); return json ? JSON.parse(buf.toString('utf8')) : buf; }
  if (OFFLINE) throw Error('Not in the cache (offline): ' + url);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let res;
    try { res = await fetch(url, {headers: {'User-Agent': userAgent(host), ...(json ? {Accept: 'application/json'} : {})}}); } catch { last = Date.now(); await sleep(5000 * (attempt + 1)); continue; }
    if (res.status === 429 || res.status >= 500) { last = Date.now(); await sleep(Math.min(120, (Number(res.headers.get('retry-after')) || 10) * (attempt + 1)) * 1000); continue; }
    if (!res.ok) throw Error(url + ' answered ' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    last = Date.now();
    fs.writeFileSync(file + '.body', buf);
    fs.writeFileSync(file + '.meta.json', JSON.stringify({url, status: res.status, type: res.headers.get('content-type'), fetched_at: new Date().toISOString(), ua: userAgent(host)}));
    return json ? JSON.parse(buf.toString('utf8')) : buf;
  }
  throw Error('Failed after retries: ' + url);
}
const commons = params => get('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', ...params}));

// ---------- records: the shows, venues and sections of every delivered seed ----------
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const SEEDS = ['data/evaluation/seed.json', 'fixtures/sell-pair.json', 'fixtures/two-seats.json', 'fixtures/never-arrived.json', 'examples/task-data/seed.json'];
const C = require('./pictures/choices.cjs');
function records() {
  const genre = new Map(read('data/real/events.json').events.map(e => [e.event_id, e.facts?.genre]));
  const shows = new Map(), venues = new Map();
  for (const file of SEEDS) {
    const seed = read(file);
    for (const s of seed.shows) if (!shows.has(s.title)) shows.set(s.title, {...s, genre: genre.get(s.show_id)});
    // A venue's sections are the union over the seeds (the smoke fixtures hold a few of the evaluation dataset's).
    for (const v of seed.venues) { const had = venues.get(v.venue_id); if (!had) venues.set(v.venue_id, {...v, sections: [...v.sections]}); else for (const s of v.sections) if (!had.sections.some(x => x.section_id === s.section_id)) had.sections.push(s); }
  }
  return {shows, venues};
}

// ---------- what each file is, and the checks a choice must pass ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fal|fair use|non-?commercial|no derivatives)\b/i;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (!author || author === 'Unknown' || UNCLEAR.test(author));
const VIDEO_CATEGORY = /^Category:(Still images of (YouTube|Vimeo) videos|Images from (YouTube|Vimeo)|Videos from Vimeo)$/i;
const VIDEO_TEXT = /youtube\.com|youtu\.be|vimeo\.com|\bYouTube\b|\bVimeo\b|\bfrom the video\b|\bat \d{1,2}:\d{2},/i;
const PUBLICITY = /press photo|publicity|promo(tional)? photo|rights holder|records\b|\bmanagement\b/i;
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const chunks = (l, n) => Array.from({length: Math.ceil(l.length / n)}, (_, i) => l.slice(i * n, i * n + n));
async function fileInfo(titles, width) {
  const info = new Map();
  for (const part of chunks([...new Set(titles)].sort(), 50)) {
    const j = await commons({action: 'query', titles: part.map(t => 'File:' + t).join('|'), prop: 'imageinfo|categories', cllimit: 'max', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(width),
      iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Restrictions|Credit'});
    const norm = new Map((j.query?.normalized || []).map(x => [x.to, x.from]));
    for (const p of Object.values(j.query?.pages || {})) {
      const i = p.imageinfo?.[0], key = (norm.get(p.title) || p.title).replace(/^File:/, '');
      if (!i) throw Error('Not on Commons: ' + key);
      const m = i.extmetadata || {};
      info.set(key, {title: p.title.replace(/^File:/, ''), url: i.thumburl || i.url, w: i.width, h: i.height, mime: i.mime, license: text(m.LicenseShortName?.value),
        license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\//, 'https://') || null, author: text(m.Artist?.value).slice(0, 200), credit: text(m.Credit?.value),
        restricted: !!text(m.Restrictions?.value), video: (p.categories || []).some(c => VIDEO_CATEGORY.test(c.title)), source: i.descriptionshorturl || i.descriptionurl});
    }
  }
  return info;
}
// A licence without a URL in the Commons metadata (public domain) links to Commons' own licensing page.
const licenceLink = license => /^cc0|^cc[- ]zero/i.test(license) ? 'https://creativecommons.org/publicdomain/zero/1.0/' : /^(public domain|pd\b|pd-)/i.test(license) ? 'https://commons.wikimedia.org/wiki/Commons:Licensing#Public_domain' : null;

const rawFile = (title, mime) => path.join(CACHE, 'raw', slugFile(title) + (mime === 'image/png' ? '.png' : '.jpg'));
const slugFile = title => C.slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title).digest('hex').slice(0, 12);
async function fetchRaw(c) {
  const raw = rawFile(c.title, c.mime);
  if (!fs.existsSync(raw)) { fs.mkdirSync(path.dirname(raw), {recursive: true}); fs.writeFileSync(raw, await get(c.url, {json: false})); }
  return raw;
}
const size = file => { const p = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString(); return [+/pixelWidth: (\d+)/.exec(p)[1], +/pixelHeight: (\d+)/.exec(p)[1]]; };
// A photograph: scaled to cover 640x384 and cropped; an upright picture (a portrait) keeps its upper part, where the face
// is, anything else its centre. JPEG quality 60.
function photo(raw, dest, title) {
  const [pw, ph] = size(raw), scale = Math.max(W / pw, H / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale), tmp = dest + '.tmp.jpg';
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-z', String(rh), String(rw), raw, '--out', tmp], {stdio: 'ignore'});
  const upright = ph > pw * 1.05, y = upright ? Math.round(title in C.CROP ? (rh - H) * C.CROP[title] : Math.min(rh - H, rh * 0.06)) : Math.round((rh - H) / 2), x = Math.round((rw - W) / 2);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '--cropOffset', String(y), String(x), '-c', String(H), String(W), tmp, '--out', dest], {stdio: 'ignore'});
  fs.rmSync(tmp);
}
// A seating plan keeps its whole picture: scaled to 1,100 px wide (never enlarged). JPEG quality 72.
function chart(raw, dest) {
  const [pw, ph] = size(raw), w = Math.min(pw, CHART_WIDTH), h = Math.round(ph * w / pw);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '72', '-z', String(h), String(w), raw, '--out', dest], {stdio: 'ignore'});
  return size(dest);
}

async function main() {
  const {shows, venues} = records();
  const REJECTED = read('dev/pictures/rejected.json').titles, DESCRIPTIONS = read('dev/pictures/descriptions.json').titles;
  // key (file under img/) -> Commons title, and what kind of picture it is
  const jobs = new Map(), titleOf = new Map();
  const add = (key, title, kind) => { if (!title) throw Error('No picture chosen for ' + key); if (jobs.has(key) && jobs.get(key).title !== title) throw Error('Two choices for ' + key); jobs.set(key, {title, kind}); };
  for (const s of shows.values()) { const key = C.showFile(s, s.genre); add(key, C.showChoice(s, s.genre), 'show'); titleOf.set(s.title, key); }
  for (const v of [...venues.values()].sort((a, b) => a.venue_id.localeCompare(b.venue_id))) {
    add('venue/' + v.venue_id + '.jpg', C.VENUE[v.venue_id], 'venue');
    add(C.chartFile(v.venue_id), C.chartChoice(v.venue_id), 'chart');
    for (const level of C.levelsOf(v)) C.VIEW[v.venue_id][level].forEach((t, i) => add(C.viewFile(v.venue_id, level, i + 1), t, 'view'));
  }
  const byTitle = new Map();
  for (const [key, j] of jobs) { if (byTitle.has(j.title)) throw Error(key + ' and ' + byTitle.get(j.title) + ' would show the same Commons file'); byTitle.set(j.title, key); }
  const charts = [...jobs.values()].filter(j => j.kind === 'chart').map(j => j.title);
  const info = new Map([...await fileInfo([...byTitle.keys()].filter(t => !charts.includes(t)), 1280), ...await fileInfo(charts, 2400)]);
  const problems = [];
  for (const [key, j] of jobs) {
    const i = info.get(j.title), author = C.AUTHORS[j.title] || i.author;
    if (REJECTED['File:' + j.title]) problems.push(key + ': ' + j.title + ' was refused (' + REJECTED['File:' + j.title].reason + ')');
    if (!/^image\/(jpeg|png)$/.test(i.mime)) problems.push(key + ': not a JPEG or PNG');
    if (!ALLOWED.test(i.license) || FORBIDDEN.test(i.license)) problems.push(key + ': licence ' + i.license);
    if (unnamed(author, i.license)) problems.push(key + ': no named author');
    if (/@|https?:/.test(author)) problems.push(key + ': the author line holds an address: ' + author);
    if (i.restricted) problems.push(key + ': restricted');
    if (i.video || VIDEO_TEXT.test(i.credit)) problems.push(key + ': a frame of a video');
    if (PUBLICITY.test(author) || PUBLICITY.test(j.title)) problems.push(key + ': a publicity photograph');
    if (!DESCRIPTIONS['File:' + j.title]) problems.push(key + ': no reviewed description for ' + j.title);
  }
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

  // ---------- download, resize and write ----------
  const kept = JSON.parse(fs.readFileSync(path.join(out, 'credits.json'), 'utf8')).pictures[C.PERSON.file], keptIndex = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).person;
  if (!kept || !keptIndex) throw Error('The account picture ' + C.PERSON.file + ' has no credit or index entry to keep');
  for (const dir of ['show', 'venue', 'view', 'chart']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  const credits = {}, index = {schema: 'turnrow.pictures.v2', shows: {}, venues: {}, views: {}, charts: {}};
  const dims = new Map();
  for (const [key, j] of [...jobs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const i = info.get(j.title), raw = await fetchRaw(i), dest = path.join(out, key);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    if (j.kind === 'chart') dims.set(key, chart(raw, dest)); else photo(raw, dest, j.title);
    const subject = DESCRIPTIONS['File:' + j.title];
    credits[key] = {title: i.title, source_url: i.source, author: C.AUTHORS[j.title] || i.author, license: i.license, license_url: i.license_url || licenceLink(i.license), collected: C.COLLECTED_ON[j.title] ?? COLLECTED,
      from: 'Wikimedia Commons', kind: j.kind, subject, sha256: crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex')};
  }
  // The Olympiastadion's plan is a photograph of the plan displayed at the stadium (freedom of panorama, § 59 UrhG).
  const {CHARTS} = require('./real-sources.cjs');
  for (const [venueId, c] of Object.entries(CHARTS)) if (credits[C.chartFile(venueId)]) credits[C.chartFile(venueId)].note = c.note;
  for (const [title, key] of [...titleOf].sort(([a], [b]) => (a < b ? -1 : 1))) index.shows[C.slug(title)] = [key, credits[key].subject];
  for (const v of [...venues.values()].sort((a, b) => a.venue_id.localeCompare(b.venue_id))) {
    index.venues[v.venue_id] = ['venue/' + v.venue_id + '.jpg', credits['venue/' + v.venue_id + '.jpg'].subject];
    const ck = C.chartFile(v.venue_id); index.charts[v.venue_id] = [ck, credits[ck].subject, ...dims.get(ck)];
    for (const s of v.sections) { const f = C.viewFor(v, s); index.views[v.venue_id + '-' + s.section_id] = [f, credits[f].subject]; }
  }
  credits[C.PERSON.file] = kept; index.person = keptIndex;
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'turnrow.credits.v2',
    note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence: a photograph of the performer, the event or its venue (a Volksoper production: the house), the venue, views from its levels, and its seating plan; and the account picture, a silhouette that shows no one.',
    pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  const kinds = [...jobs.values()].reduce((m, j) => ({...m, [j.kind]: (m[j.kind] || 0) + 1}), {});
  console.log('wrote ' + jobs.size + ' pictures (' + JSON.stringify(kinds) + ') for ' + shows.size + ' show titles, credits.json and index.json');
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = {get, commons, fileInfo, CACHE, userAgent};
