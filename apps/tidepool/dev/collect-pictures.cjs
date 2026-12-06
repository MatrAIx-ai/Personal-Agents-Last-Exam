#!/usr/bin/env node
'use strict';
// Collects Tidepool's real pictures from Wikimedia Commons: a square photograph for every album (gui/public/img/a/<album>.jpg),
// artist (r/<artist>.jpg) and show (s/<show>.jpg), with gui/public/img/credits.json (source page, author, licence and
// collection date of every file) and gui/public/img/index.json (which picture each record shows, with its alt text).
// Tidepool's catalog is invented, so a photograph shows a kind of subject that the title suggests (a harbour at night, a
// piano), never the album, artist or show itself; an artist's picture is an instrument or a place, never a person. Tracks and
// episodes use their album's and show's picture; a playlist shows a mosaic of its tracks' album pictures; members are initials.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files. Pictures of logos, people and
// readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json); screening by eye can
// miss small figures and lettering. Each shipped file's description is in dev/pictures/descriptions.json.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/tidepool-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network, and keeps every picture
// assigned before unless its title has since been rejected.
// Usage: node dev/collect-pictures.cjs   (from apps/tidepool; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const Q = require('./pictures/queries.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'tidepool-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'picture-collector/1.0 (Wikimedia Commons API client)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const SIZE = 480;

// ---------- records ----------
const SEEDS = ['data/evaluation/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json'];
const records = new Map();
for (const file of SEEDS) {
  const seed = read(file);
  for (const a of seed.albums) records.set('a/' + a.album_id + '.jpg', ['a', a.album_id]);
  for (const a of seed.artists) records.set('r/' + a.artist_id + '.jpg', ['r', a.artist_id]);
  for (const s of seed.shows) records.set('s/' + s.show_id + '.jpg', ['s', s.show_id]);
}
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const rawFile = (title, mime) => path.join(cache, 'raw', slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title).digest('hex').slice(0, 12) + (mime === 'image/png' ? '.png' : '.jpg'));
const cached = title => [rawFile(title, 'image/jpeg'), rawFile(title, 'image/png')].find(f => fs.existsSync(f));

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|couple|bride|wedding|player|players|team|band|musician|musicians|singer|guitarist|drummer|dj|diagram|drawing|illustration|painting|map of|flag|flags|coat of arms|poster|scan|cover|manuscript|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|politician|president|soldier|police|funeral|protest|rally|parade|audience|fans|spectators|concert|festival|ceremony|meeting|conference|interview|athlete|runner|swimmer|skater|album|record label)\b/i;
// Titles that name text, graphics or brands are never assigned, whatever search found them.
const DATED = /\d{4}[- ]\d{2}[- ]\d{2}|\d{8}/;   // a title that starts with a date prints a raw date on the credits page
const EXTRA = /\b(signature|autograph|postcard|chart|graph|scoreboard|sign|signs|signage|banner|billboard|advertisement|sponsor|timetable|stamp|stamps|map|maps|atlas|logo|brand|coca[- ]cola|pepsi|bp|shell|esso|texaco|fender|gibson|yamaha|steinway|roland|korg|moog|technics|pioneer|shure|sennheiser|ludwig|pearl|tama|mapex|apple|samsung|sony|nokia|volvo|scania|mercedes|setra|man|ikarus|satellite|nasa|modis|inn|pub|hotel|mazda|whirlpool|sonata|sheet|score|manuscript|branding|goddard|aqua|terra|lathing|playing|icon|ikona|linia|garage|depot|cafe|restaurant|menu)\b/i;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (author === 'Unknown' || UNCLEAR.test(author));
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', ...params});
  await sleep(2500 + Math.random() * 1500);
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const res = await fetch(url, {headers: {'User-Agent': UA}});
      if (res.status === 429 || res.status >= 500) { await sleep(Math.max(1000 * Number(res.headers.get('retry-after') || 0), 20000) + 5000 * attempt); continue; }
      return await res.json();
    } catch (e) { await sleep(1500 * (attempt + 1)); }
  }
  throw Error('Commons API failed: ' + url);
}
// Candidates for a search phrase, best first: [{title, url, w, h, mime, author, license, license_url, source}]
// Commons rate-limits searches, so a phrase is first looked up in the search results already cached by earlier runs of this
// collector or of the other Apps' collectors (SEARCH_CACHES, a list of cache folders separated by ':'): a title that contains
// every word of the phrase. Only a phrase with fewer than 4 such titles is searched on Commons, slowly.
let pool = null;
function localCandidates(phrase) {
  if (!pool) {
    pool = new Map();
    for (const dir of (process.env.SEARCH_CACHES || '').split(':').filter(Boolean)) {
      const q = path.join(dir, 'q');
      if (fs.existsSync(q)) for (const f of fs.readdirSync(q)) { try { for (const c of JSON.parse(fs.readFileSync(path.join(q, f), 'utf8'))) if (!pool.has(c.title) && c.w >= 640 && c.h >= 480) pool.set(c.title, c); } catch { /* unreadable cache file */ } }
    }
  }
  const words = phrase.toLowerCase().split(/\s+/).filter(Boolean).map(w => new RegExp('\\b' + w.replace(/[^a-z0-9]/g, '') + 's?\\b', 'i'));
  return [...pool.values()].filter(c => words.every(w => w.test(c.title.replace(/^File:/, '')))
    && c.mime === 'image/jpeg' && c.w / c.h >= 0.7 && c.w / c.h <= 1.8 && ALLOWED.test(c.license) && !FORBIDDEN.test(c.license) && !SKIP.test(c.title.replace(/^File:/, '')));
}
async function candidates(phrase, pages = 2) {
  const file = path.join(cache, 'q', slug(phrase) + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const local = localCandidates(phrase);
  if (local.length >= 4) return local;
  const found = [];
  let offset = 0;
  for (let page = 0; page < pages; page++) {
    const data = await api({action: 'query', generator: 'search', gsrsearch: phrase + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '50', gsroffset: String(offset),
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '800', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName|Categories|Restrictions'});
    const list = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index);
    for (const p of list) {
      const i = p.imageinfo?.[0]; if (!i) continue;
      const m = i.extmetadata || {}, license = text(m.LicenseShortName?.value), label = text(p.title.replace(/^File:/, '').replace(/\.\w+$/, ''));
      const ratio = i.thumbwidth / i.thumbheight;
      if (!/^image\/(jpeg|png)$/.test(i.mime) || i.thumbwidth < 640 || i.thumbheight < 480 || ratio < 0.7 || ratio > 1.8) continue;
      if (!ALLOWED.test(license) || FORBIDDEN.test(license)) continue;
      if (m.Restrictions?.value) continue;
      if (SKIP.test(label) || SKIP.test(text(m.ImageDescription?.value).slice(0, 200))) continue;
      if (/\b(portrait|people|person|woman|man|boy|girl|crowd|players|politicians|musicians)\b/i.test(text(m.Categories?.value).replace(/\|/g, ' '))) continue;
      found.push({title: p.title, url: i.thumburl, w: i.thumbwidth, h: i.thumbheight, mime: i.mime, author: text(m.Artist?.value).slice(0, 160) || 'Unknown',
        license, license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\//, 'https://') || null, source: i.descriptionshorturl || i.descriptionurl});
    }
    if (!data.continue?.gsroffset) break;
    offset = data.continue.gsroffset;
    await sleep(1500);
  }
  fs.writeFileSync(file, JSON.stringify(found));
  return found;
}

// ---------- assignment ----------
// Each file gets the best unused candidate of its phrases, in order; no two files share a Commons picture or its bytes.
const REJECTED = Object.keys(read('dev/pictures/rejected.json').titles);
const DESCRIPTIONS = read('dev/pictures/descriptions.json').titles;
const used = new Set(REJECTED), assigned = new Map(), rawHashes = new Set();
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
for (const t of REJECTED) { const raw = cached(t); if (raw) rawHashes.add(sha(fs.readFileSync(raw))); }
async function fetchRaw(c) {
  const raw = rawFile(c.title, c.mime);
  if (!fs.existsSync(raw)) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const res = await fetch(c.url, {headers: {'User-Agent': UA}});
      if (res.ok) { fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer())); break; }
      if (attempt === 11) throw Error('Download failed ' + res.status + ' ' + c.url);
      await sleep(Math.max(1000 * Number(res.headers.get('retry-after') || 0), 10000 * (attempt + 1)));
    }
    await sleep(120);
  }
  return raw;
}
async function pick(key, phrases) {
  for (const phrase of phrases) {
    for (const c of await candidates(phrase, 3)) {
      if (used.has(c.title) || EXTRA.test(c.title) || DATED.test(c.title) || unnamed(c.author, c.license)) continue;
      const h = sha(fs.readFileSync(await fetchRaw(c)));
      used.add(c.title);
      if (rawHashes.has(h)) continue;
      rawHashes.add(h); assigned.set(key, {...c, phrase}); return;
    }
  }
  throw Error('No picture found for ' + key + ' (' + phrases.join(' | ') + ')');
}
function resize(raw, dest) {
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  // Scale to cover a square, then crop the centre; JPEG quality 55.
  const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
  const scale = Math.max(SIZE / pw, SIZE / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '55', '-z', String(rh), String(rw), '-c', String(SIZE), String(SIZE), raw, '--out', dest], {stdio: 'ignore'});
}
const creditOf = c => ({title: c.title.replace(/^File:/, ''), source_url: c.source, author: c.author, license: c.license, license_url: c.license_url, collected: c.collected || today, from: 'Wikimedia Commons', subject: DESCRIPTIONS[c.title]});
// The alt text is the reviewed description of the picture, never the search phrase and never the Commons title.
const altOf = c => (DESCRIPTIONS[c.title] || 'Not yet described') + ' (photograph)';
function previous() {
  const file = path.join(out, 'credits.json');
  if (!fs.existsSync(file)) return {};
  const kept = {};
  for (const [key, c] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).pictures)) {
    const title = 'File:' + c.title, raw = cached(title);
    if (records.has(key) && !REJECTED.includes(title) && !EXTRA.test(title) && !unnamed(c.author, c.license) && raw)
      kept[key] = {title, source: c.source_url, author: c.author, license: c.license, license_url: c.license_url, mime: raw.endsWith('.png') ? 'image/png' : 'image/jpeg', collected: c.collected, phrase: '(kept)'};
  }
  return kept;
}
async function main() {
  const kept = previous(), keys = [...records.keys()].sort();
  for (const key of keys) if (kept[key]) { used.add(kept[key].title); rawHashes.add(sha(fs.readFileSync(cached(kept[key].title)))); assigned.set(key, kept[key]); }
  for (const key of keys.filter(k => !kept[k])) { const [kind, id] = records.get(key); await pick(key, Q.phrases(kind, id)); }
  for (const dir of ['a', 'r', 's']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  const credits = {}, index = {schema: 'tidepool.pictures.v1', albums: {}, artists: {}, shows: {}}, names = {a: 'albums', r: 'artists', s: 'shows'};
  for (const key of keys) {
    const c = assigned.get(key);
    resize(await fetchRaw(c), path.join(out, key));
    credits[key] = creditOf(c);
    const [kind, id] = records.get(key);
    index[names[kind]][id] = [key, altOf(c)];
  }
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'tidepool.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log('wrote ' + keys.length + ' pictures, credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
