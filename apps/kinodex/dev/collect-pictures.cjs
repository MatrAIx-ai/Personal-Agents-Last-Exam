#!/usr/bin/env node
'use strict';
// Collects Kinodex's real pictures from Wikimedia Commons: one portrait photograph for every title of the delivered seeds
// (gui/public/img/t/<title id>.jpg, 360x540), with gui/public/img/credits.json (Commons page, author, licence and
// collection date of every file) and gui/public/img/index.json (the file and the alt text of every title).
// The catalog is invented, and the package has no posters: real posters are copyrighted. A photograph only stands in for
// the kind of subject a title names (a lighthouse, a hill farm, a pit-head), and the page says so. People (cast, crew,
// reviewers) and services have no picture files: the page shows initials, so no face, logo or mark is used.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files. Pictures of logos, people and
// readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json); screening by eye
// can miss small figures and lettering. Each shipped file's description is in dev/pictures/descriptions.json.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/kinodex-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/kinodex; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const SUBJECTS = require('./pictures/subjects.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'kinodex-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'PALE-Kinodex-picture-collector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const W = 360, H = 540;

// ---------- records: the titles of every delivered seed (they are the same 184) ----------
const titles = new Map();
for (const file of ['data/evaluation/seed.json', 'examples/task-data/seed.json', 'fixtures/minimal.json']) for (const t of read(file).titles) if (!titles.has(t.title_id)) titles.set(t.title_id, t);
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const rawFile = (title, mime) => path.join(cache, 'raw', slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title).digest('hex').slice(0, 12) + (mime === 'image/png' ? '.png' : '.jpg'));
const cached = title => [rawFile(title, 'image/jpeg'), rawFile(title, 'image/png')].find(f => fs.existsSync(f));

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(statue|statues|sculpture|logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|couple|bride|wedding|player|players|team|diagram|drawing|illustration|painting|map of|flag|flags|coat of arms|stamp stamp|poster|scan|cover|manuscript|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|singer|politician|president|governor|senator|mayor|soldier|police|funeral|protest|rally|parade|audience|fans|spectators|supporters|candidate|speaker|speech|ceremony|meeting|conference|interview|pitcher|batter|catcher|umpire|coach|athlete|runner|swimmer|skater)\b/i;
// Titles that name text, graphics or brands (a chart, a signature, a scoreboard, a sign, a stamp, a map, a logo, a drink or fuel maker)
// are never assigned, whatever search found them; they are checked when a picture is picked and when one is kept.
const EXTRA = /\b(signature|autograph|postcard|chart|graph|temperature|warming|stripes|calculator|scoreboard|sign|signs|signage|banner|billboard|advertisement|sponsor|poster|timetable|departures|arrivals|stamp|stamps|map|maps|atlas|logo|brand|coca[- ]cola|pepsi|bp|shell|esso|texaco|wrigley|cubs|fenway|yankee|dodgers|c1000|departure|flight|airport information|world|continent|countries|dodger|nohitter|no-hitter|newspaper|lithograph|engraving|etching|watercolou?r|oil on canvas|catalogue|catalog|notice|document|letter|plat|plan|advert|brochure|leaflet|flyer|label|silhouette|canvas|artwork|silkscreen|painting|print|woodcut|pinup|pin-up)\b/i;
// For a CC BY or CC BY-SA file the author line must name someone: a bare address or an unknown author is not taken.
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (author === 'Unknown' || UNCLEAR.test(author));
// Commons "author" metadata is free text: some files carry a sentence, a derivative-work note, a place or a date. The credits page
// shows the creator's name or Commons username, so these exact strings are replaced by what the Commons file page names.
const AUTHORS = {
  'Ad Meskens You are free to use this picture for any purpose as long as you credit its author, Ad Meskens . Example: © Ad Meskens / Wikimedia Commons If you use ': 'Ad Meskens',
  'This Photo was taken by Timothy A. Gonsalves . Feel free to use my photos, but please mention me as the author. I would much appreciate if you send me an email ': 'Timothy A. Gonsalves',
  'The original uploader was Ellmist at English Wikipedia . Later versions were uploaded by Minesweeper at en.wikipedia .': 'Ellmist (English Wikipedia)',
  'Visible_Pinball_III.jpg : Kevin Tiell for the Pacific Pinball Museum derivative work: Sven Manguard': 'Kevin Tiell for the Pacific Pinball Museum; derivative work by Sven Manguard',
  'Unknown author Unknown author': 'Unknown author', 'Unknown artist Unknown artist': 'Unknown author', 'Unknown': 'Unknown author',
  'Surrey County Council, Margaret Broomfield, 2010-01-04 19:34:31': 'Margaret Broomfield (Surrey County Council)',
  'Podknox , User:AlanM1': 'Podknox; AlanM1', 'User:Piotrus': 'Piotrus', 'User:S Sepp': 'S Sepp',
  'Gascoyne, Joel, 1650-1705 [cartographer]': 'Joel Gascoyne', 'inkknife_2000 (7.5 million views +)': 'inkknife_2000',
  'Thomas Ullrich Jubinus at de.wikipedia': 'Thomas Ullrich Jubinus',
  'Kecko from Rural area, Eastern Switzerland': 'Kecko', 'Afghanistan Matters from Brunssum, Netherlands': 'Afghanistan Matters',
  'NASA Goddard Space Flight Center from Greenbelt, MD, USA': 'NASA Goddard Space Flight Center', 'cometstarmoon from Madison, Wis., United States of Disregard': 'cometstarmoon',
  'whatsthatpicture from Hanwell, London, UK': 'whatsthatpicture', 'Anita Ritenour from Santa Maria, CA, USA': 'Anita Ritenour', 'Artem Svetlov from Moscow, Russia': 'Artem Svetlov',
  'F. D. Richards from Clinton, MI': 'F. D. Richards', 'Gareth Talbot from Glasgow, Scotland': 'Gareth Talbot', 'James Petts from London, England': 'James Petts',
  'Ken Lund from Reno, Nevada, USA': 'Ken Lund', 'Michael Gaylard from Horsham, UK': 'Michael Gaylard', 'Paul van de Velde from Netherlands': 'Paul van de Velde',
  'Rachel C from Scotland': 'Rachel C', 'Richard Peat from Arborfield, UK': 'Richard Peat', 'Sarah from UK': 'Sarah', 'david fraser from waikanae, new zealand': 'david fraser',
};
const cleanAuthor = a => AUTHORS[a] || a, cleanLicense = l => l.replace(/\b(us)$/, 'US');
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
      if (!/^image\/(jpeg|png)$/.test(i.mime) || i.width < 500 || i.height < 500 || i.thumbheight / i.thumbwidth < 0.75) continue;
      if (!ALLOWED.test(license) || FORBIDDEN.test(license)) continue;
      if (m.Restrictions?.value) continue;
      if (SKIP.test(label) || SKIP.test(text(m.ImageDescription?.value).slice(0, 200))) continue;
      if (/\b(portrait|portraits|people|person|woman|women|man|men|boy|girl|children|crowd|players|politicians|paintings?|engravings?|prints?|drawings?|illustrations?|maps?|documents?|newspapers?|books?|manuscripts?|caricatures?|cartoons?|lithographs?|posters?|logos?|signs?|advertisements?|football|baseball|sportspeople|athletes|musicians|actors|soldiers|military|scans?|archives?|letters?)\b/i.test(text(m.Categories?.value).replace(/\|/g, ' '))) continue;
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
// Each title gets the best unused candidate of its phrases, in order, taking a portrait-shaped picture first (a 2:3 crop keeps
// its subject); no two titles share a Commons picture or the same bytes. Files looked at and rejected
// (dev/pictures/rejected.json): people (found by a face detector or by eye), logos or marks, readable names, near-duplicates and
// other unsuitable pictures. Their titles are never assigned.
const REJECTED = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/rejected.json'), 'utf8')).titles);
// What each reviewed picture shows (dev/pictures/descriptions.json), written by looking at the file. A picture picked without an
// entry has no description: dev/check-pictures.cjs then fails until someone has looked at it and written one.
const DESCRIPTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/descriptions.json'), 'utf8')).titles;
const used = new Set(REJECTED), assigned = new Map(), rawHashes = new Set();
for (const t of REJECTED) {
  const raw = cached(t);
  if (raw) rawHashes.add(crypto.createHash('sha256').update(fs.readFileSync(raw)).digest('hex'));
}
const portrait = c => c.h / c.w >= 0.95;
async function pick(key, phrases) {
  for (const strict of [true, false]) for (const phrase of phrases) {
    const list = await candidates(phrase, 3);
    for (const c of list) {
      if (used.has(c.title) || EXTRA.test(c.title) || unnamed(c.author, c.license) || (strict && !portrait(c))) continue;
      const h = crypto.createHash('sha256').update(fs.readFileSync(await fetchRaw(c))).digest('hex');
      used.add(c.title);
      if (rawHashes.has(h)) continue;
      rawHashes.add(h); assigned.set(key, {...c, phrase}); return;
    }
  }
  throw Error('No picture found for ' + key + ' (' + phrases.join(' | ') + ')');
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
  // Scale to cover the target, then crop the centre; JPEG quality 60.
  const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
  const scale = Math.max(W / pw, H / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-z', String(rh), String(rw), '-c', String(H), String(W), raw, '--out', dest], {stdio: 'ignore'});
}
const creditOf = c => ({title: c.title.replace(/^File:/, ''), source_url: c.source, author: cleanAuthor(c.author), license: cleanLicense(c.license), license_url: c.license_url, collected: c.collected || today, from: 'Wikimedia Commons', subject: DESCRIPTIONS[c.title]});
// The alt text is the reviewed description of the picture, never the search phrase and never the Commons title.
const altOf = c => (DESCRIPTIONS[c.title] || 'Not yet described') + ' (photograph)';

// A re-run keeps every picture assigned before (credits.json) unless its title has since been rejected, so rejecting a picture
// replaces that one file only and does not shift the assignments of the others.
function previous() {
  const file = path.join(out, 'credits.json');
  if (!fs.existsSync(file)) return {};
  const kept = {};
  for (const [key, c] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).pictures)) {
    const title = 'File:' + c.title, raw = cached(title);
    if (!REJECTED.includes(title) && !EXTRA.test(title) && !unnamed(c.author, c.license) && raw && titles.has(key.slice(2, -4)))
      kept[key] = {title, source: c.source_url, author: c.author, license: c.license, license_url: c.license_url, mime: raw.endsWith('.png') ? 'image/png' : 'image/jpeg', collected: c.collected};
  }
  return kept;
}
async function main() {
  const jobs = [...titles.keys()].sort().map(id => ['t/' + id + '.jpg', SUBJECTS[id]]);
  for (const [key, ph] of jobs) if (!ph) throw Error('No subject phrases for ' + key);
  const kept = previous();
  // PREFETCH=<k> fills the search cache first, with up to 8 searches at once, for each title's first k phrases.
  if (process.env.PREFETCH) {
    const todo = [...new Set(jobs.flatMap(([, ph]) => ph.slice(0, +process.env.PREFETCH)))];
    let next = 0;
    await Promise.all(Array.from({length: 8}, async () => { while (next < todo.length) { const phrase = todo[next++]; await candidates(phrase, 3); } }));
    console.log('prefetched ' + todo.length + ' searches'); return;
  }
  for (const [key] of jobs) if (kept[key]) { used.add(kept[key].title); rawHashes.add(crypto.createHash('sha256').update(fs.readFileSync(cached(kept[key].title))).digest('hex')); assigned.set(key, kept[key]); }
  const todo = jobs.filter(([key]) => !kept[key]);
  let n = 0;
  for (const [key, phrases] of todo) { await pick(key, phrases); if (++n % 40 === 0) console.log(n + '/' + todo.length + ' assigned'); }

  // ---------- download and resize ----------
  fs.rmSync(path.join(out, 't'), {recursive: true, force: true});
  for (const c of assigned.values()) if (c.license_url) c.license_url = c.license_url.replace(/^http:\/\//, 'https://');
  const credits = {}, index = {schema: 'kinodex.pictures.v1', titles: {}};
  for (const [key, c] of [...assigned].sort(([a], [b]) => a < b ? -1 : 1)) {
    resize(await fetchRaw(c), path.join(out, key));
    credits[key] = creditOf(c);
    index.titles[key.slice(2, -4)] = [key, altOf(c)];
  }
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'kinodex.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log('wrote ' + assigned.size + ' pictures, credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
