#!/usr/bin/env node
'use strict';
// Collects Kinodex's real pictures from Wikimedia Commons: one photograph for every title of the delivered seeds
// (gui/public/img/t/<title id>.jpg, 360x540), with gui/public/img/credits.json (Commons page, author, licence, subject and
// collection date of every file) and gui/public/img/index.json (each title's file and alt text, and the person each
// portrait shows). The catalog is real, so the picture is real too, and the package still has no posters (they are
// copyrighted): a title gets its own Wikidata image (P18) when that is a photograph, otherwise a portrait (Wikidata P18)
// of its first-billed cast member who has one among the first four, otherwise of its director. A series is found in
// Wikidata by its TVmaze ID (P8600), and its cast is matched to TVmaze's billing by name. No Commons file is used twice.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA, with a named author. No NC, ND, GFDL or fair-use files. Every
// shipped file was looked at; a frame of a video (Commons' YouTube and Vimeo categories, or a credit naming a video) is
// never used; dev/pictures/descriptions.json says what each shows, and dev/pictures/rejected.json lists
// files looked at and refused (with the reason), which are never assigned.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/kinodex-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/kinodex; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'kinodex-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'PALE-Kinodex-picture-collector/2.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const COLLECTED = '2026-12-12';
const W = 360, H = 540;

// ---------- records: the titles of every delivered seed, and their real sources ----------
const titles = new Map();
for (const file of ['data/evaluation/seed.json', 'examples/task-data/seed.json', 'fixtures/minimal.json']) for (const t of read(file).titles) if (!titles.has(t.title_id)) titles.set(t.title_id, t);
const FILMS = read('data/real/films.json').films, SERIES = read('data/real/series.json').series;
const realOf = t => (t.kind === 'film' ? FILMS.find(f => f.name === t.name && f.year === t.year) : SERIES.find(s => s.name === t.name));
const peopleOf = new Map(); // title_id -> [{person_id, name, character, role}] from the delivered seed, in billing order
{
  const seed = read('data/evaluation/seed.json'), names = new Map(seed.people.map(p => [p.person_id, p.name]));
  for (const c of [...seed.credits].sort((a, b) => a.billing_order - b.billing_order))
    (peopleOf.get(c.title_id) || peopleOf.set(c.title_id, []).get(c.title_id)).push({person_id: c.person_id, name: names.get(c.person_id), character: c.character, role: c.role});
}
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[ʻ‘’'`.]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// ---------- cached requests ----------
async function cachedJson(kind, key, url, init = {}) {
  const file = path.join(cache, 'q', kind + '-' + crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url, {...init, headers: {'User-Agent': UA, Accept: 'application/json', ...(init.headers || {})}});
      if (res.status === 429 || res.status >= 500) { await sleep(2500 * (attempt + 1)); continue; }
      if (!res.ok) throw Error(kind + ' answered ' + res.status);
      const body = await res.json(); fs.writeFileSync(file, JSON.stringify(body)); await sleep(300); return body;
    } catch (e) { if (attempt === 5) throw e; await sleep(1500 * (attempt + 1)); }
  }
}
const chunks = (list, n) => Array.from({length: Math.ceil(list.length / n)}, (_, i) => list.slice(i * n, i * n + n));
const entities = async ids => {
  const out = new Map();
  for (const part of chunks([...new Set(ids)].sort(), 50)) {
    const j = await cachedJson('wd', part.join('|'), 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|labels&languages=en|mul&ids=' + part.join('|'));
    for (const [id, e] of Object.entries(j.entities || {})) out.set(id, e);
  }
  return out;
};
const images = e => (e?.claims?.P18 || []).filter(st => st.rank !== 'deprecated' && st.mainsnak.datavalue).map(st => 'File:' + st.mainsnak.datavalue.value);
const items = (e, p) => (e?.claims?.[p] || []).filter(st => st.rank !== 'deprecated' && st.mainsnak.datavalue).map(st => st.mainsnak.datavalue.value.id);
const labelOf = e => e?.labels?.en?.value || e?.labels?.mul?.value || null;

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (author === 'Unknown' || UNCLEAR.test(author));
// A title's own image is used only when it is a photograph, not a logo, poster, card, map, drawing or screenshot.
const NOT_PHOTO = /\b(logo|wordmark|poster|title card|titlecard|screenshot|screen shot|map|drawing|illustration|diagram|signature|sign|text|card|cover|banner|svg)\b/i;
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
// Authors as the Commons file credits them, where the field also carries an upload note.
const AUTHORS = {'Blue_Bloods_cast_TCA_2010.jpg : Thomas Atilla Lewis at https://www.flickr.com/people/51761894@N00 derivative work: Electroguv ( talk )': 'Thomas Atilla Lewis (derivative work: Electroguv)',
  'Alan_Taylor_2013.jpg : Benjamin Ellis derivative work: TriiipleThreat': 'Benjamin Ellis (derivative work: TriiipleThreat)',
  'By Riccardo Ghilardi - Crop of File:Actress Carrie Fisher © Riccardo Ghilardi photographer.jpg, CC BY-SA 3.0, https://commons.wikimedia.org/w/index.php?curid=55': 'Riccardo Ghilardi (crop)'};
const cleanAuthor = a => AUTHORS[a] || a, cleanLicense = l => l.replace(/\b(us)$/, 'US');
async function fileInfo(fileTitles) {
  const out = new Map();
  for (const part of chunks([...new Set(fileTitles)].sort(), 50)) {
    const j = await cachedJson('commons', part.join('|'), 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', action: 'query', titles: part.join('|'),
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '720', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|Restrictions'}));
    const norm = new Map((j.query?.normalized || []).map(x => [x.to, x.from]));
    for (const p of Object.values(j.query?.pages || {})) {
      const i = p.imageinfo?.[0]; if (!i) continue;
      const m = i.extmetadata || {};
      out.set(norm.get(p.title) || p.title, {title: p.title, url: i.thumburl, w: i.thumbwidth, h: i.thumbheight, mime: i.mime, author: text(m.Artist?.value).slice(0, 160) || 'Unknown',
        license: text(m.LicenseShortName?.value), license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\//, 'https://') || null, source: i.descriptionshorturl || i.descriptionurl,
        restricted: !!m.Restrictions?.value, description: text(m.ImageDescription?.value).slice(0, 300)});
    }
  }
  return out;
}
// A portrait must be a photograph of the person, not a frame or publicity still of a film or series: no file named as a still,
// screenshot, trailer or publicity shot, and none authored by a studio or streaming service.
const STILL = /publicity|film still|\bstill\b|screenshot|screen ?cap|trailer|promo|\bscene\b|\bepisode\b/i;
const STUDIO = /\b(HBO|Netflix|Paramount|Disney|Warner|Universal|Amazon|Apple TV|Hulu|Peacock|Lionsgate|Columbia Pictures|20th Century)\b/i;
// A frame of a video (an interview, a press junket, an advert, a programme) is not a photograph either: a file Commons
// files under a YouTube or Vimeo category, or whose credit points to a video, is not used. (Descriptions are not read: a
// photographer's description may link a channel without the file being a frame of a video.)
const VIDEO_CATEGORIES = ['Category:Still images of YouTube videos', 'Category:Images from YouTube', 'Category:Videos from Vimeo', 'Category:Images from Vimeo',
  'Category:Still images of Vimeo videos'];
const VIDEO_TEXT = /youtube\.com|youtu\.be|vimeo\.com|\bYouTube\b|\bVimeo\b|\bfrom the video\b|\bat \d{1,2}:\d{2},/i;
async function videoFrames(fileTitles) {
  const out = new Set();
  for (const part of chunks([...new Set(fileTitles)].sort(), 50)) {
    const j = await cachedJson('commons-video', part.join('|'), 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', action: 'query', titles: part.join('|'),
      prop: 'categories|imageinfo', clcategories: VIDEO_CATEGORIES.join('|'), cllimit: 'max', iiprop: 'extmetadata', iiextmetadatafilter: 'Credit'}));
    const norm = new Map((j.query?.normalized || []).map(x => [x.to, x.from]));
    for (const p of Object.values(j.query?.pages || {})) {
      const m = p.imageinfo?.[0]?.extmetadata || {};
      if ((p.categories || []).length || VIDEO_TEXT.test(text(m.Credit?.value))) out.add(norm.get(p.title) || p.title).add(p.title);
    }
  }
  return out;
}
const usable = c => c && /^image\/(jpeg|png)$/.test(c.mime) && c.w >= 300 && ALLOWED.test(c.license) && !FORBIDDEN.test(c.license) && !unnamed(c.author, c.license);

// ---------- reviewed and refused files ----------
const REJECTED = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/rejected.json'), 'utf8')).titles;
const DESCRIPTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/descriptions.json'), 'utf8')).titles;

const rawFile = (title, mime) => path.join(cache, 'raw', slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title).digest('hex').slice(0, 12) + (mime === 'image/png' ? '.png' : '.jpg'));
async function fetchRaw(c) {
  const raw = rawFile(c.title, c.mime);
  if (!fs.existsSync(raw)) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch(c.url, {headers: {'User-Agent': UA}});
      if (res.ok) { fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer())); break; }
      if (attempt === 5) throw Error('Download failed ' + res.status + ' ' + c.url);
      await sleep(3000 * (attempt + 1));
    }
    await sleep(400);
  }
  return raw;
}
// Scale to cover the target, then crop; a portrait keeps its top part (the face), anything else its centre. JPEG quality 60.
function resize(raw, dest, portrait) {
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
  const scale = Math.max(W / pw, H / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
  const tmp = dest + '.tmp.jpg';
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-z', String(rh), String(rw), raw, '--out', tmp], {stdio: 'ignore'});
  // sips crops around the centre; a tall portrait is first cut to its upper part so the crop keeps the face.
  if (portrait && rh > H * 1.15) execFileSync('sips', ['--cropOffset', '0', '0', '-c', String(Math.round(H * 1.15)), String(rw), tmp, '--out', tmp], {stdio: 'ignore'});
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-c', String(H), String(W), tmp, '--out', dest], {stdio: 'ignore'});
  fs.rmSync(tmp);
}

async function main() {
  // Wikidata: each film's own image and its billed people's portraits; each series' item by TVmaze ID, its image and cast.
  const tvm = SERIES.map(s => s.tvmaze);
  const q = `SELECT ?item ?tvm WHERE { VALUES ?tvm { ${tvm.map(x => '"' + x + '"').join(' ')} } ?item wdt:P8600 ?tvm. }`;
  const rows = (await cachedJson('sparql', q, 'https://query.wikidata.org/sparql', {method: 'POST', headers: {Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded'},
    body: 'query=' + encodeURIComponent(q)})).results.bindings;
  const seriesItem = new Map();
  for (const r of rows) if (!seriesItem.has(r.tvm.value)) seriesItem.set(r.tvm.value, r.item.value.replace(/^.*\//, ''));
  // A series whose Wikidata item has no TVmaze ID: the television series (or miniseries) with its English label that started
  // in its premiere year.
  for (const r of SERIES.filter(x => !seriesItem.has(String(x.tvmaze)))) {
    const q2 = `SELECT ?item WHERE { ?item rdfs:label "${r.name.replace(/"/g, '\\"')}"@en; wdt:P31/wdt:P279* wd:Q5398426; wdt:P580 ?start. FILTER(YEAR(?start) = ${r.premiered.slice(0, 4)}) } LIMIT 2`;
    const hits = (await cachedJson('sparql', q2, 'https://query.wikidata.org/sparql', {method: 'POST', headers: {Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded'},
      body: 'query=' + encodeURIComponent(q2)})).results.bindings;
    if (hits.length === 1) seriesItem.set(String(r.tvmaze), hits[0].item.value.replace(/^.*\//, ''));
  }
  const titleItems = [...FILMS.map(f => f.wikidata), ...seriesItem.values()];
  const ent = await entities(titleItems);
  // People: a film's billed cast and directors by their Wikidata items; a series' cast items from Wikidata, matched by name.
  const peopleIds = [];
  for (const f of FILMS) { peopleIds.push(...f.cast.slice(0, 8).map(c => c.wikidata), ...f.crew.filter(c => c.role === 'director').map(c => c.wikidata)); }
  for (const id of seriesItem.values()) peopleIds.push(...items(ent.get(id), 'P161'), ...items(ent.get(id), 'P57'), ...items(ent.get(id), 'P170'));
  const pe = await entities(peopleIds);
  // Candidates per title, best first: [{file, kind: 'title'|'cast'|'director', person_id, name, character}]
  const plan = new Map();
  for (const [id, t] of titles) {
    const r = realOf(t), list = [], billed = (peopleOf.get(id) || []);
    const own = t.kind === 'film' ? ent.get(r.wikidata) : ent.get(seriesItem.get(String(r.tvmaze)));
    for (const file of images(own)) list.push({file, kind: 'title'});
    if (t.kind === 'film') {
      for (const c of r.cast.slice(0, 8)) { const p = billed.find(x => x.role === 'actor' && x.name === c.name); for (const file of images(pe.get(c.wikidata))) list.push({file, kind: 'cast', person_id: p?.person_id, name: c.name, character: c.character}); }
      for (const c of r.crew.filter(x => x.role === 'director')) { const p = billed.find(x => x.role === 'director' && x.name === c.name); for (const file of images(pe.get(c.wikidata))) list.push({file, kind: 'director', person_id: p?.person_id, name: c.name}); }
    } else if (own) {
      const cast = items(own, 'P161').map(x => ({id: x, name: labelOf(pe.get(x))})).filter(x => x.name);
      for (const c of r.cast) {
        const hit = cast.find(x => norm(x.name) === norm(c.name)), p = billed.find(x => x.role === 'actor' && x.name === c.name);
        if (hit) for (const file of images(pe.get(hit.id))) list.push({file, kind: 'cast', person_id: p?.person_id, name: c.name, character: c.character});
      }
      // Then anyone else Wikidata lists in the series' cast, its creators and its directors.
      for (const x of cast.filter(x => !r.cast.some(c => norm(c.name) === norm(x.name)))) for (const file of images(pe.get(x.id))) list.push({file, kind: 'cast', name: x.name, character: null});
      for (const d of items(own, 'P170')) for (const file of images(pe.get(d))) list.push({file, kind: 'creator', name: labelOf(pe.get(d))});
      for (const d of items(own, 'P57')) for (const file of images(pe.get(d))) list.push({file, kind: 'director', name: labelOf(pe.get(d))});
    }
    // A series whose Wikidata item lists no cast: its TVmaze-billed actors, each identified in Wikidata by English name and an
    // acting occupation, when exactly one person matches.
    if (t.kind === 'series') {
      for (const c of [...r.cast.slice(0, 6), ...r.crew.filter(x => ['writer', 'producer', 'director'].includes(x.role)).map(x => ({...x, crew: true}))]) {
        const jobs = c.crew ? 'wd:Q28389 wd:Q3282637 wd:Q578109 wd:Q2526255 wd:Q15981151 wd:Q69423232' : 'wd:Q33999 wd:Q10800557 wd:Q10798782 wd:Q2405480 wd:Q2259451 wd:Q245068';
        const q3 = `SELECT ?p ?img WHERE { ?p rdfs:label "${c.name.replace(/"/g, '\\"')}"@en; wdt:P31 wd:Q5; wdt:P106 ?job; wdt:P18 ?img. VALUES ?job { ${jobs} } }`;
        const hits = (await cachedJson('sparql', q3, 'https://query.wikidata.org/sparql', {method: 'POST', headers: {Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded'},
          body: 'query=' + encodeURIComponent(q3)})).results.bindings;
        const persons = [...new Set(hits.map(h => h.p.value))];
        if (persons.length !== 1) continue;
        const p = billed.find(x => x.role === (c.crew ? c.role : 'actor') && x.name === c.name);
        for (const h of hits) list.push({file: 'File:' + decodeURIComponent(h.img.value.replace(/^.*Special:FilePath\//, '')), kind: c.crew ? (c.role === 'producer' ? 'producer' : c.role) : 'cast',
          person_id: p?.person_id, name: c.name, character: c.crew ? null : c.character});
      }
    }
    plan.set(id, list);
  }
  const info = await fileInfo([...plan.values()].flatMap(l => l.map(c => c.file))), video = await videoFrames([...plan.values()].flatMap(l => l.map(c => c.file)));
  // Assign in title order; a file used once is not used again, and a title's own image must look like a photograph.
  const used = new Set(), assigned = new Map(), missing = [];
  for (const id of [...titles.keys()].sort()) {
    const pick = plan.get(id).find(c => {
      const i = info.get(c.file);
      return usable(i) && !used.has(i.title) && !REJECTED[i.title] && !i.restricted && !video.has(c.file) && !video.has(i.title) && !(c.kind === 'title' && (NOT_PHOTO.test(i.title) || NOT_PHOTO.test(i.description.slice(0, 120))))
        && !(c.kind !== 'title' && (STILL.test(i.title) || STUDIO.test(i.author)));
    });
    if (!pick) { missing.push(id); continue; }
    const i = info.get(pick.file); used.add(i.title); assigned.set(id, {...pick, ...i});
  }
  if (missing.length) console.log('No picture for ' + missing.length + ' titles: ' + missing.join(', '));
  // Download, resize and write.
  fs.rmSync(path.join(out, 't'), {recursive: true, force: true});
  const credits = {}, index = {schema: 'kinodex.pictures.v2', titles: {}, people: {}};
  for (const [id, c] of [...assigned].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const key = 't/' + id + '.jpg', t = titles.get(id), raw = await fetchRaw(c);
    resize(raw, path.join(out, key), c.kind !== 'title');
    // The written file's sha256 and size are pinned in its credit; dev/check-pictures.cjs checks the bytes against them.
    const bytes = fs.readFileSync(path.join(out, key));
    const subject = DESCRIPTIONS[c.title] || (c.kind === 'title' ? null : c.name);
    // A portrait's caption says it is a portrait, so it is not read as a still from the title.
    const alt = c.kind === 'title' ? (subject || 'Not yet described') : 'Portrait of ' + c.name + (c.kind === 'cast' ? (c.character ? ', who plays ' + c.character + ' in ' : ', in the cast of ') + t.name
      : ', ' + c.kind + ' of ' + t.name);
    credits[key] = {title: c.title.replace(/^File:/, ''), source_url: c.source, author: cleanAuthor(c.author), license: cleanLicense(c.license), license_url: c.license_url,
      collected: COLLECTED, from: 'Wikimedia Commons', kind: c.kind, subject, person_id: c.person_id || null,
      sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length};
    // The file, its alt text, and what it shows (the credit's subject), which the page's Photos captions name.
    index.titles[id] = [key, alt + ' (photograph)', subject];
    if (c.person_id && !index.people[c.person_id]) index.people[c.person_id] = [key, c.name + ' (photograph)'];
  }
  // The service logos are chosen by hand, not collected here (README, Pictures): their files in s/ and their entries are kept.
  for (const [key, c] of Object.entries(read('gui/public/img/credits.json').pictures)) if (c.kind === 'service') credits[key] = c;
  const logos = read('gui/public/img/index.json').services;
  if (logos) index.services = logos;
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'kinodex.credits.v2',
    note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence: a title\'s own Wikidata image, or a portrait of a credited actor (the highest-billed of the first eight with a free photograph not used for another title) or of its director; never a film still or publicity shot. A service logo (kind service) is a free picture chosen for one of Kinodex\'s own services, used as the PNG Commons renders, unchanged.',
    pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  const kinds = [...assigned.values()].reduce((m, c) => ({...m, [c.kind]: (m[c.kind] || 0) + 1}), {});
  console.log('wrote ' + assigned.size + ' pictures (' + JSON.stringify(kinds) + '), credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
