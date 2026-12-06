#!/usr/bin/env node
'use strict';
// Collects Turnrow's real pictures from Wikimedia Commons into gui/public/img/ (served by the Web Host from the page's
// public folder): a picture for every show title (show/<title>.jpg, the event thumbnail and the large picture at
// checkout), for every venue (venue/<venue>.jpg) and the view pictures of each level of a venue (view/<venue>-<level>-<n>.jpg, how many each level has is in dev/pictures/queries.cjs; a level's sections take its pictures in turn), with
// credits.json (source page, author, licence, collection date and reviewed description of every file) and index.json
// (which picture each show, venue and section shows, with its description).
// Turnrow's shows, venues and teams are invented, so a photograph only stands in for the kind of subject a record names
// (a drum kit for a concert, a pitch for a game, the stands of a stadium); the page says so in each picture's alt text
// and on the Picture credits page. No picture shows a recognisable person; small distant figures may remain.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files. Pictures of logos, people and
// readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json); screening by eye
// can miss small figures and lettering. Each shipped file's description is in dev/pictures/descriptions.json.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/turnrow-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/turnrow; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const Q = require('./pictures/queries.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'turnrow-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'picture-collector/1.0 (open-licence image research)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const W = 640, H = 384;

// ---------- records ----------
// Every seed the App ships: the evaluation dataset, the smoke fixtures and Owen's account.
const SEEDS = ['data/evaluation/seed.json', 'fixtures/sell-pair.json', 'fixtures/two-seats.json', 'fixtures/never-arrived.json', 'examples/task-data/seed.json'];
const titles = new Map(), venues = new Map();
for (const file of SEEDS) {
  const seed = read(file);
  for (const s of seed.shows) if (!titles.has(s.title)) titles.set(s.title, s.kind);
  // A venue's sections are the union over the seeds (the smoke fixtures hold a few of the evaluation dataset's).
  for (const v of seed.venues) { const had = venues.get(v.venue_id); if (!had) venues.set(v.venue_id, {...v, sections: [...v.sections]}); else for (const s of v.sections) if (!had.sections.some(x => x.section_id === s.section_id)) had.sections.push(s); }
}
const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byId = (a, b) => a < b ? -1 : a > b ? 1 : 0;

// A download's name in the cache. The slug alone drops letters of other scripts and case, so two titles could share one
// file and a picture could be shown under another file's credit: the title's hash keeps them apart.
const rawFile = (title, mime) => path.join(cache, 'raw', slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title).digest('hex').slice(0, 12) + (mime === 'image/png' ? '.png' : '.jpg'));
const cached = title => [rawFile(title, 'image/jpeg'), rawFile(title, 'image/png')].find(f => fs.existsSync(f));

// ---------- Commons ----------
// A licence without a URL in the Commons metadata (public domain) links to Commons' own licence explanation.
const licenceLink = license => /^cc0|^cc[- ]zero/i.test(license) ? 'https://creativecommons.org/publicdomain/zero/1.0/' : /^(public domain|pd\b|pd-)/i.test(license) ? 'https://commons.wikimedia.org/wiki/Commons:Licensing#Public_domain' : null;
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|couple|bride|wedding|player|players|team|diagram|drawing|illustration|painting|map of|flag|flags|coat of arms|stamp stamp|poster|scan|cover|manuscript|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|singer|politician|president|governor|senator|mayor|soldier|police|funeral|protest|rally|parade|audience|fans|spectators|supporters|candidate|speaker|speech|ceremony|meeting|conference|interview|pitcher|batter|catcher|umpire|coach|athlete|runner|swimmer|skater)\b/i;
// Titles that name text, graphics or brands (a chart, a signature, a scoreboard, a sign, a stamp, a map, a logo, a drink or fuel maker)
// are never assigned, whatever search found them; they are checked when a picture is picked and when one is kept.
const EXTRA = /\b(signature|autograph|postcard|chart|graph|temperature|warming|stripes|calculator|scoreboard|sign|signs|signage|banner|billboard|advertisement|sponsor|poster|timetable|departures|arrivals|stamp|stamps|map|maps|atlas|logo|brand|coca[- ]cola|pepsi|bp|shell|esso|texaco|wrigley|cubs|fenway|yankee|dodgers|c1000|departure|flight|airport information|world|continent|countries|dodger|nohitter|no-hitter|fifa|uefa|nfl|nba|mlb|nhl|olympic|olympics|fc|afc|club|clubs|band|orchestra|choir|dancer|dancers|performer|performers|performing|performance|musician|musicians|conductor|guitarist|drummer|pianist|violinist|cheerleaders|referee|goalkeeper|spectator|tickets?|jersey|ultras|supporters|gig|tour|live|match|game|games|vs|final|cup|league|tournament|championship|concert|festival|opening|hockey|rink|tennis|basketball|baseball|ballpark|rugby|cricket|bowl|capacity|sold|anfield|aviva|allianz|olympiastadion|stanford|chidambaram|ibrox|emirates|ashburton|wembley|millennium|bernabeu|camp nou|old trafford|san siro|maracan\w*|twickenham|croke|huntington|petrovskiy|highbury|parish|hall exterior|lansdowne|mohegan|multi-?purpose|sydneyfootballstadium)\b/i;
// For a CC BY or CC BY-SA file the author line must name someone: a bare address or an unknown author is not taken.
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (author === 'Unknown' || UNCLEAR.test(author));
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', ...params});
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const res = await fetch(url, {headers: {'User-Agent': UA}});
      if (res.status === 429 || res.status >= 500) { await sleep((+res.headers.get('retry-after') || 5) * 1000 + 1000 * attempt); continue; }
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
        license, license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\//, 'https://') || licenceLink(license), source: i.descriptionshorturl || i.descriptionurl});
    }
    if (!data.continue?.gsroffset) break;
    offset = data.continue.gsroffset;
    await sleep(500);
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
async function fetchRaw(c) {
  const raw = rawFile(c.title, c.mime);
  if (!fs.existsSync(raw)) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const res = await fetch(c.url, {headers: {'User-Agent': UA}}).catch(() => null);
      if (res?.ok) { fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer())); break; }
      if (attempt === 39) throw Error('Download failed ' + res?.status + ' ' + c.url);
      await sleep((+res?.headers.get('retry-after') || 3) * 1000 + 1000 * Math.min(attempt, 10));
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
    if (!REJECTED.includes(title) && !EXTRA.test(title) && !unnamed(c.author, c.license) && raw) kept[key] = {title, source: c.source_url, author: c.author, license: c.license, license_url: c.license_url || licenceLink(c.license), mime: raw.endsWith('.png') ? 'image/png' : 'image/jpeg', collected: c.collected, phrase: '(kept)'};
  }
  return kept;
}
async function main() {
  const jobs = [];
  const kept = previous();
  for (const [title, kind] of [...titles].sort((a, b) => byId(a[0], b[0]))) jobs.push(['show/' + slug(title) + '.jpg', Q.showPhrases(title, kind)]);
  for (const v of [...venues.values()].sort((a, b) => byId(a.venue_id, b.venue_id))) {
    jobs.push(['venue/' + v.venue_id + '.jpg', Q.venuePhrases(v.venue_id)]);
    const levels = new Map();
    for (const s of v.sections) levels.set(s.level, true);
    for (const level of levels.keys()) for (let n = 1; n <= Q.viewCount(v.venue_id, level); n++) jobs.push([Q.viewFile(v.venue_id, level, n), Q.viewPhrases(v.venue_id, level, n - 1)]);
  }
  for (const job of jobs) job[1] = [...Q.preferred(job[0]), ...job[1]];
  // Narrow subjects first: venues and views before the shows' wide pools.
  jobs.sort((a, b) => (a[0].startsWith('show/')) - (b[0].startsWith('show/')));
  // PREFETCH=<k> fills the search cache first, with up to 8 searches at once, for each file's first k phrases.
  if (process.env.PREFETCH) {
    const todo = [...new Set(jobs.flatMap(([, ph]) => ph.slice(0, +process.env.PREFETCH)))];
    let next = 0;
    await Promise.all(Array.from({length: 1}, async () => { while (next < todo.length) { const phrase = todo[next++]; await candidates(phrase, 3); } }));
    console.log('prefetched ' + todo.length + ' searches'); return;
  }
  for (const [key] of jobs) if (kept[key]) { used.add(kept[key].title); rawHashes.add(crypto.createHash('sha256').update(fs.readFileSync(cached(kept[key].title))).digest('hex')); assigned.set(key, kept[key]); }
  const todo = jobs.filter(([key]) => !kept[key]);
  let n = 0;
  for (const [key, phrases] of todo) { await pick(key, phrases); if (++n % 20 === 0) console.log(n + '/' + todo.length + ' assigned'); }

  // ---------- download and resize ----------
  for (const dir of ['show', 'venue', 'view']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  for (const c of assigned.values()) if (c.license_url) c.license_url = c.license_url.replace(/^http:\/\//, 'https://');
  const credits = {}, index = {schema: 'turnrow.pictures.v1', shows: {}, venues: {}, views: {}};
  for (const [key, c] of [...assigned].sort((a, b) => byId(a[0], b[0]))) {
    const raw = await fetchRaw(c);
    resize(raw, path.join(out, key));
    credits[key] = creditOf(c);
    const alt = credits[key].subject, [kind, file] = key.split('/'), name = file.replace(/\.jpg$/, '');
    if (kind === 'show') index.shows[name] = [key, alt];
    if (kind === 'venue') index.venues[name] = [key, alt];
  }
  // Every section shows one of its level's pictures (dev/pictures/queries.cjs viewFor), the same on every show of the venue.
  for (const v of venues.values()) for (const s of v.sections) { const file = Q.viewFor(v, s); index.views[v.venue_id + '-' + s.section_id] = [file, credits[file].subject]; }
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'turnrow.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log('wrote ' + assigned.size + ' pictures, credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
