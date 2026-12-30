#!/usr/bin/env node
'use strict';
// Collects Dayline's real pictures from Wikimedia Commons: a photograph for every edition of the evaluation dataset
// (gui/public/img/e/<edition>.jpg), with gui/public/img/credits.json (source page, author, licence and collection date of
// every file) and gui/public/img/index.json (which picture each edition and story shows, with its alt text); and a
// photograph for every real-news snapshot edition that has no picture of its own (gui/public/real/<edition>.jpg with its
// sidecar .json, recorded in data/real-news/seed.json and its hash in data/real-news/dataset.json).
// The evaluation dataset is invented, so a photograph only stands in for the kind of subject a headline names (a
// ballpark, a harbour, a town hall) and the page labels it "Stock photo"; a real-news photograph is labelled the
// same, since it shows an object of the section and never the reported event or a recognisable place. Outlets have no picture files: the page
// shows an initial for each, so no logo or mark is used.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files. Pictures of logos, people and
// readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json); screening by eye
// can miss small figures and lettering. Each shipped file's description is in dev/pictures/descriptions.json.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/dayline-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/dayline; macOS `sips` resizes and crops)
//        ONLY=new [PICK='<edition_id>=File:<title>'] node dev/collect-pictures.cjs   (only real-news editions without a picture)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const Q = require('./pictures/queries.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img'), realDir = path.join(pkg, 'gui/public/real');
// ONLY=new: assign photographs to the real-news editions that have none and touch nothing else: every picture already
// shipped (evaluation and real-news) stays as it is, its Commons title counts as used, and no download cache is needed for it.
const ONLY_NEW = process.env.ONLY === 'new';
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'dayline-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'PALE-Dayline-picture-collector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const W = 640, H = 384;

// ---------- records ----------
const seed = read('data/evaluation/seed.json'), realSeed = read('data/real-news/seed.json');
const editions = [...seed.editions].sort((a, b) => a.edition_id < b.edition_id ? -1 : 1);
// A real edition needs a stock photograph when it has no picture or a drawn one (or one this collector took earlier).
const needsStock = e => ONLY_NEW ? !e.source.image : !e.source.image || e.source.image.credit === 'Dayline' || e.source.image.kind === 'stock';
const realEditions = realSeed.editions.filter(needsStock).sort((a, b) => a.edition_id < b.edition_id ? -1 : 1);
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// A download's name in the cache. The slug alone drops letters of other scripts and case, so two titles could share one
// file and a picture could be shown under another file's credit: the title's hash keeps them apart.
const rawFile = (title, mime) => path.join(cache, 'raw', slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title).digest('hex').slice(0, 12) + (mime === 'image/png' ? '.png' : '.jpg'));
const cached = title => [rawFile(title, 'image/jpeg'), rawFile(title, 'image/png')].find(f => fs.existsSync(f));

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|couple|bride|wedding|player|players|team|diagram|drawing|illustration|painting|map of|flag|flags|coat of arms|stamp stamp|poster|scan|cover|manuscript|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|singer|politician|president|governor|senator|mayor|soldier|police|funeral|protest|rally|parade|audience|fans|spectators|supporters|candidate|speaker|speech|ceremony|meeting|conference|interview|pitcher|batter|catcher|umpire|coach|athlete|runner|swimmer|skater)\b/i;
// Titles that name text, graphics or brands (a chart, a signature, a scoreboard, a sign, a stamp, a map, a logo, a drink or fuel maker)
// are never assigned, whatever search found them; they are checked when a picture is picked and when one is kept.
const EXTRA = /\b(signature|autograph|postcard|chart|graph|temperature|warming|stripes|calculator|scoreboard|sign|signs|signage|banner|billboard|advertisement|sponsor|poster|timetable|departures|arrivals|stamp|stamps|map|maps|atlas|logo|brand|coca[- ]cola|pepsi|bp|shell|esso|texaco|wrigley|cubs|fenway|yankee|dodgers|c1000|departure|flight|airport information|world|continent|countries|dodger|nohitter|no-hitter)\b/i;
// For a CC BY or CC BY-SA file the author line must name someone: a bare address or an unknown author is not taken.
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (author === 'Unknown' || UNCLEAR.test(author));
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', ...params});
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url, {headers: {'User-Agent': UA}});
      if (res.status === 429 || res.status >= 500) { await sleep(2000 * (attempt + 1)); continue; }
      return await res.json();
    } catch (e) { await sleep(1500 * (attempt + 1)); }
  }
  throw Error('Commons API failed: ' + url);
}
// Candidates for a search phrase, best first: [{title, url, w, h, mime, author, license, license_url, source}]
async function candidates(phrase, pages = 2) {
  const file = path.join(cache, 'q', slug(phrase) + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const found = [];
  let offset = 0;
  for (let page = 0; page < pages; page++) {
    const data = await api({action: 'query', generator: 'search', gsrsearch: phrase + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '50', gsroffset: String(offset),
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '640', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName|Categories|Restrictions'});
    const list = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index);
    for (const p of list) {
      const i = p.imageinfo?.[0]; if (!i) continue;
      const m = i.extmetadata || {}, license = text(m.LicenseShortName?.value), label = text(p.title.replace(/^File:/, '').replace(/\.\w+$/, ''));
      if (!/^image\/(jpeg|png)$/.test(i.mime) || i.width < 640 || i.height < 360 || i.thumbwidth / i.thumbheight < 1.25) continue;
      if (!ALLOWED.test(license) || FORBIDDEN.test(license)) continue;
      if (m.Restrictions?.value) continue;
      if (SKIP.test(label) || SKIP.test(text(m.ImageDescription?.value).slice(0, 200))) continue;
      if (/\b(portrait|people|person|woman|man|boy|girl|crowd|players|politicians)\b/i.test(text(m.Categories?.value).replace(/\|/g, ' '))) continue;
      found.push({title: p.title, url: i.thumburl, w: i.thumbwidth, h: i.thumbheight, mime: i.mime, author: text(m.Artist?.value).slice(0, 160) || 'Unknown',
        license, license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\//, 'https://') || null, source: i.descriptionshorturl || i.descriptionurl});
    }
    if (!data.continue?.gsroffset) break;
    offset = data.continue.gsroffset;
    await sleep(250);
  }
  fs.writeFileSync(file, JSON.stringify(found));
  return found;
}

// ---------- assignment ----------
// Each file gets the best unused candidate of its phrases, in order; no two files share a Commons picture.
// Files looked at and rejected (dev/pictures/rejected.json): people (found by a face detector or by eye), logos or marks,
// readable names, and other unsuitable pictures. Their titles are never assigned.
const REJECTED = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/rejected.json'), 'utf8')).titles);
// What each reviewed picture shows (dev/pictures/descriptions.json), written by looking at the file. A picture picked
// without an entry has no description: dev/check-pictures.cjs then fails until someone has looked at it and written one.
const DESCRIPTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/descriptions.json'), 'utf8')).titles;
const used = new Set(REJECTED), assigned = new Map(), rawHashes = new Set();
// The bytes of every rejected picture that was downloaded are remembered too, so a rejected picture re-uploaded under another title is not assigned.
for (const t of REJECTED) {
  const raw = cached(t);
  if (raw) rawHashes.add(crypto.createHash('sha256').update(fs.readFileSync(raw)).digest('hex'));
}
// A candidate whose downloaded bytes equal those of a picture already assigned (the same file uploaded under another title) is skipped.
async function pick(key, phrases) {
  for (const phrase of phrases) {
    const list = await candidates(phrase, 3);
    for (const c of list) {
      if (used.has(c.title) || EXTRA.test(c.title) || unnamed(c.author, c.license)) continue;
      const h = crypto.createHash('sha256').update(fs.readFileSync(await fetchRaw(c))).digest('hex');
      used.add(c.title);
      if (rawHashes.has(h)) continue;
      rawHashes.add(h); assigned.set(key, {...c, phrase}); return;
    }
  }
  throw Error('No picture found for ' + key + ' (' + phrases.slice(0, 6).join(' | ') + ' ...)');
}
// PICK='<edition_id>=File:<title>[;…]' gives a real-news edition a file that an earlier search found (the cache's q/), picked
// by hand, as a review does when the section's phrases find nothing suitable for that edition. The file passes the same
// checks as a picked one: an allowed licence, a named author, not rejected, not used, not the same bytes as another.
const HAND = new Map((process.env.PICK || '').split(';').filter(Boolean).map(x => { const i = x.indexOf('='); return ['real/' + x.slice(0, i) + '.jpg', x.slice(i + 1)]; }));
async function pickByHand(key, title) {
  const c = fs.readdirSync(path.join(cache, 'q')).flatMap(f => JSON.parse(fs.readFileSync(path.join(cache, 'q', f), 'utf8'))).find(x => x.title === title);
  if (!c) throw Error('PICK: ' + title + ' is in no earlier search');
  if (used.has(c.title) || EXTRA.test(c.title) || unnamed(c.author, c.license) || !ALLOWED.test(c.license) || FORBIDDEN.test(c.license)) throw Error('PICK: ' + title + ' is rejected, used or not allowed');
  const h = crypto.createHash('sha256').update(fs.readFileSync(await fetchRaw(c))).digest('hex');
  if (rawHashes.has(h)) throw Error('PICK: ' + title + ' is the same picture as one already used');
  used.add(c.title); rawHashes.add(h); assigned.set(key, {...c, phrase: '(picked by hand)'});
}
async function fetchRaw(c) {
  const raw = rawFile(c.title, c.mime);
  if (!fs.existsSync(raw)) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch(c.url, {headers: {'User-Agent': UA}});
      if (res.ok) { fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer())); break; }
      if (attempt === 5) throw Error('Download failed ' + res.status + ' ' + c.url);
      await sleep(2500 * (attempt + 1));
    }
    await sleep(120);
  }
  return raw;
}
function resize(raw, dest) {
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  // Scale to cover the target, then crop the centre; JPEG quality 50.
  const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
  const scale = Math.max(W / pw, H / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '50', '-z', String(rh), String(rw), '-c', String(H), String(W), raw, '--out', dest], {stdio: 'ignore'});
}
const creditOf = c => ({title: c.title.replace(/^File:/, ''), source_url: c.source, author: c.author, license: c.license, license_url: c.license_url, collected: c.collected || today, from: 'Wikimedia Commons', subject: DESCRIPTIONS[c.title]});
// The alt text is the reviewed description of the picture, never the search phrase that found it and never the Commons
// title: a title can name real people and places, which do not belong in the fictional world. The Picture credits page
// shows the title, where attribution needs it.
const altOf = c => (DESCRIPTIONS[c.title] || 'Not yet described') + ' (photograph)';

// A re-run keeps every picture assigned before (credits.json) unless its title has since been rejected, so rejecting a
// picture replaces that one file only and does not shift the assignments of the others.
function previous() {
  const file = path.join(out, 'credits.json');
  if (!fs.existsSync(file)) return {};
  const kept = {};
  for (const [key, c] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).pictures)) {
    const title = 'File:' + c.title;
    const raw = cached(title);
    if (!REJECTED.includes(title) && !EXTRA.test(title) && !unnamed(c.author, c.license) && raw && (key.startsWith('e/') || (key.startsWith('real/') && c.collected))) kept[key] = {title, source: c.source_url, author: c.author, license: c.license, license_url: c.license_url, mime: raw.endsWith('.png') ? 'image/png' : 'image/jpeg', collected: c.collected, phrase: '(kept)'};
  }
  return kept;
}
async function main() {
  const jobs = [];
  const kept = ONLY_NEW ? {} : previous();
  const shipped = ONLY_NEW ? JSON.parse(fs.readFileSync(path.join(out, 'credits.json'), 'utf8')).pictures : null;
  if (shipped) for (const c of Object.values(shipped)) used.add('File:' + c.title);
  if (!ONLY_NEW) for (const e of editions) jobs.push(['e/' + e.edition_id + '.jpg', Q.editionPhrases(e)]);
  for (const e of realEditions) jobs.push(['real/' + e.edition_id + '.jpg', Q.realPhrases(e)]);
  // Real-news items first: their section settings are narrow.
  jobs.sort((a, b) => (a[0][0] === 'e') - (b[0][0] === 'e'));
  // PREFETCH=<k> fills the search cache first, with up to 8 searches at once, for each file's first k phrases.
  if (process.env.PREFETCH) {
    const todo = [...new Set(jobs.flatMap(([, ph]) => ph.slice(0, +process.env.PREFETCH)))];
    let next = 0;
    await Promise.all(Array.from({length: 8}, async () => { while (next < todo.length) { const phrase = todo[next++]; await candidates(phrase, 3); } }));
    console.log('prefetched ' + todo.length + ' searches'); return;
  }
  for (const [key] of jobs) if (kept[key]) { used.add(kept[key].title); rawHashes.add(crypto.createHash('sha256').update(fs.readFileSync(cached(kept[key].title))).digest('hex')); assigned.set(key, kept[key]); }
  const todo = jobs.filter(([key]) => !kept[key]);
  let n = 0;
  for (const [key, phrases] of todo) { await (HAND.has(key) ? pickByHand(key, HAND.get(key)) : pick(key, phrases)); if (++n % 50 === 0) console.log(n + '/' + todo.length + ' assigned'); }

  // ---------- download and resize ----------
  if (!ONLY_NEW) fs.rmSync(path.join(out, 'e'), {recursive: true, force: true});
  // Commons gives some licence addresses as http; every link the page and the snapshot show is https.
  for (const c of assigned.values()) if (c.license_url) c.license_url = c.license_url.replace(/^http:\/\//, 'https://');
  const credits = ONLY_NEW ? shipped : {}, index = {schema: 'dayline.pictures.v2', editions: {}, stories: {}}, alts = {};
  let done = 0;
  const realNew = new Map();
  for (const [key, c] of assigned) {
    const raw = await fetchRaw(c);
    const dest = key.startsWith('real/') ? path.join(realDir, key.slice(5)) : path.join(out, key);
    resize(raw, dest);
    credits[key] = creditOf(c); alts[key] = altOf(c);
    if (key.startsWith('real/')) realNew.set(key.slice(5, -4), {c, dest});
    if (++done % 100 === 0) console.log(done + '/' + assigned.size + ' written');
  }
  const first = new Map();
  for (const e of [...seed.editions].sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at) || (a.edition_id < b.edition_id ? -1 : 1))) if (!first.has(e.story_id)) first.set(e.story_id, e.edition_id);
  for (const e of editions) index.editions[e.edition_id] = ['e/' + e.edition_id + '.jpg', alts['e/' + e.edition_id + '.jpg']];
  for (const [story, id] of [...first].sort(([a], [b]) => a < b ? -1 : 1)) index.stories[story] = 'e/' + id + '.jpg';

  // ---------- the real-news snapshot ----------
  const sha = b => crypto.createHash('sha256').update(b).digest('hex');
  for (const e of realSeed.editions) if (realNew.has(e.edition_id)) {
    const {c, dest} = realNew.get(e.edition_id), bytes = fs.readFileSync(dest), name = e.edition_id;
    const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', dest]).toString();
    const meta = {file: 'real/' + name + '.jpg', kind: 'stock', label: 'Stock photo: ' + c.author + ' / Wikimedia Commons, ' + c.license, credit: c.author, licence: c.license,
      licence_url: /^(cc0|public domain|pd)/i.test(c.license) ? (c.license_url || null) : c.license_url, source_url: c.source};
    if (e.source.image && e.source.image.file !== meta.file) fs.rmSync(path.join(realDir, e.source.image.file.replace(/^real\//, '')), {force: true}), fs.rmSync(path.join(realDir, e.source.image.file.replace(/^real\//, '').replace(/\.[a-z]+$/, '.json')), {force: true});
    fs.writeFileSync(path.join(realDir, name + '.json'), JSON.stringify({...meta, edition_id: name, sha256: sha(bytes), bytes: bytes.length, width: +/pixelWidth: (\d+)/.exec(probe)[1], height: +/pixelHeight: (\d+)/.exec(probe)[1], mime: 'image/jpeg'}, null, 1) + '\n');
    e.source.image = meta;
  }
  // Every file in gui/public/real/ belongs to an edition (or is fronts.json): old drawings and sidecars are removed.
  const named = new Set(['fronts.json', ...realSeed.editions.filter(e => e.source.image).flatMap(e => [e.source.image.file.replace(/^real\//, ''), e.source.image.file.replace(/^real\//, '').replace(/\.[a-z]+$/, '.json')])]);
  for (const f of fs.readdirSync(realDir)) if (!named.has(f)) fs.rmSync(path.join(realDir, f));
  const realText = JSON.stringify(realSeed, null, 1) + '\n';
  fs.writeFileSync(path.join(pkg, 'data/real-news/seed.json'), realText);
  const ds = read('data/real-news/dataset.json'), outputs = ds.sources.find(s => s.source_id === 'reader-state').generation.parameters.outputs;
  outputs['seed.json'] = {bytes: Buffer.byteLength(realText), sha256: sha(Buffer.from(realText))};
  fs.writeFileSync(path.join(pkg, 'data/real-news/dataset.json'), JSON.stringify(ds, null, 2) + '\n');
  // Commons files of the real-news snapshot are credited in credits.json too (stock photographs and Commons graphics).
  for (const e of realSeed.editions) {
    const i = e.source.image;
    if (i && /^https:\/\/commons\.wikimedia\.org\//.test(i.source_url || '')) credits['real/' + i.file.replace(/^real\//, '')] = realNew.has(e.edition_id) ? credits['real/' + e.edition_id + '.jpg']
      : (ONLY_NEW && credits['real/' + i.file.replace(/^real\//, '')]) || {title: decodeURIComponent(i.source_url.split('/File:')[1] || '').replace(/_/g, ' '), source_url: i.source_url, author: i.credit, license: i.licence, license_url: i.licence_url, collected: null, from: 'Wikimedia Commons'};
  }
  // A credit of a picture no edition names any more (its edition left the snapshot) goes with it.
  if (ONLY_NEW) { const live = new Set(realSeed.editions.filter(e => e.source.image).map(e => e.source.image.file)); for (const k of Object.keys(credits)) if (k.startsWith('real/') && !live.has(k)) delete credits[k]; }
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'dayline.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  if (!ONLY_NEW) fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log('wrote ' + assigned.size + ' pictures (' + editions.length + ' evaluation, ' + realNew.size + ' real-news), credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
