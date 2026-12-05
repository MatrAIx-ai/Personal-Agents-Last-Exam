#!/usr/bin/env node
'use strict';
// Collects Kitewatch's real pictures from Wikimedia Commons into gui/public/img/ and writes gui/public/img/credits.json
// (source page, author, licence and collection date for every file) and index.json (which pictures exist).
// A thumbnail for every video (v/<video>.jpg), a picture for every channel (c/<channel>.jpg) and for every commenter
// (p/<name>.jpg: a pet, landscape or object, never an identifiable face). A chapter frame is the video's own photo,
// cropped by a CSS class in the page, so there are no chapter files.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files; pictures of logos, people and readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json), but a maker's name on an object can remain.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/kitewatch-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/kitewatch; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {execFileSync} = require('node:child_process');
const C = require('./pictures/subjects.cjs'), Q = require('./pictures/queries.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'kitewatch-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'PALE-Kitewatch-picture-collector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);

// ---------- records ----------
const SEEDS = ['data/evaluation/seed.json', 'data/evaluation/joss/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json'];
const BINDINGS = ['data/evaluation/binding.json', 'data/evaluation/joss/binding.json', 'fixtures/binding.json', 'examples/task-data/binding.json'];
const videos = new Map(), channels = new Map(), people = new Set();
for (const file of SEEDS) {
  const seed = read(file);
  for (const ch of seed.channels) if (!channels.has(ch.channel_id)) channels.set(ch.channel_id, ch);
  for (const v of seed.videos) if (!videos.has(v.video_id)) videos.set(v.video_id, v);
  for (const cm of seed.comments || []) if (!cm.author_is_creator && cm.author_name) people.add(cm.author_name);
}
for (const file of BINDINGS) for (const p of read(file).people) people.add(p.name);
const events = (x => x.events || x)(read('examples/events.json'));
for (const e of events) {
  const p = e.payload || {};
  if (p.video_id && p.channel_id && p.title && !videos.has(p.video_id)) videos.set(p.video_id, {chapters: [], ...p});
  if (p.patch?.chapters && videos.has(p.video_id)) {
    const v = videos.get(p.video_id), more = p.patch.chapters.slice(v.chapters?.length || 0);
    if (more.length) videos.set(p.video_id, {...v, chapters: [...(v.chapters || []), ...more]});
  }
  if (p.reply && !p.reply.author_is_creator && p.reply.author_name) people.add(p.reply.author_name);
}
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byId = (a, b) => a < b ? -1 : a > b ? 1 : 0;

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|couple|bride|wedding|player|team|diagram|drawing|illustration|painting|map of|flag|coat of arms|stamp|poster|scan|cover|book|manuscript|page|poster|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|singer|politician|president|soldier|police|funeral|protest|rally)\b/i;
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
      if (!/^image\/(jpeg|png)$/.test(i.mime) || i.width < 640 || i.height < 360) continue;
      if (!ALLOWED.test(license) || FORBIDDEN.test(license)) continue;
      if (m.Restrictions?.value) continue;
      const blob = label + ' ' + text(m.ImageDescription?.value) + ' ' + text(m.Categories?.value).replace(/\|/g, ' ');
      if (SKIP.test(label) || SKIP.test(text(m.ImageDescription?.value).slice(0, 200))) continue;
      if (/\b(portrait|people|person|woman|man|boy|girl|crowd)\b/i.test(text(m.Categories?.value).replace(/\|/g, ' '))) continue;
      void blob;
      found.push({title: p.title, url: i.thumburl, w: i.thumbwidth, h: i.thumbheight, mime: i.mime, author: text(m.Artist?.value).slice(0, 160) || 'Unknown',
        license, license_url: text(m.LicenseUrl?.value) || null, source: i.descriptionshorturl || i.descriptionurl});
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
// Files looked at and rejected (dev/pictures/rejected.json): faces, found by a face detector or by eye, logos or marks, and other unsuitable pictures. Their titles are never assigned.
const REJECTED = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/rejected.json'), 'utf8')).titles);
const used = new Set(REJECTED), assigned = new Map();
async function pick(key, phrases, minLevel = 0) {
  for (const phrase of phrases) {
    const list = await candidates(phrase, 3);
    const c = list.find(x => !used.has(x.title) && (x.author !== 'Unknown' || /^(cc0|public domain|pd)/i.test(x.license)));   // CC BY and CC BY-SA need a named author
    if (c) { used.add(c.title); assigned.set(key, {...c, phrase}); return; }
  }
  throw Error('No picture found for ' + key + ' (' + phrases.join(' | ') + ')');
}
async function main() {
  const jobs = [];
  for (const id of [...videos.keys()].sort(byId)) {
    const v = videos.get(id), ch = channels.get(v.channel_id);
    if (!ch) throw Error('Video ' + id + ' names an unknown channel ' + v.channel_id);
    const domain = C.domainOf(ch.topics), found = C.topic(v.title, domain, C.rng('thumb/' + id));
    jobs.push(['v/' + id + '.jpg', Q.videoPhrases(domain, found.motif, v.title)]);
  }
  for (const id of [...channels.keys()].sort(byId)) jobs.push(['c/' + id + '.jpg', Q.channelPhrases(id, C.domainOf(channels.get(id).topics))]);
  for (const name of [...people].sort(byId)) jobs.push(['p/' + slug(name) + '.jpg', Q.personPhrases(name)]);
  // Channels and people first, so their narrow subjects are not used up by the thumbnails.
  jobs.sort((a, b) => (a[0][0] === 'v') - (b[0][0] === 'v'));
  let n = 0;
  for (const [key, phrases] of jobs) { await pick(key, phrases); if (++n % 50 === 0) console.log(n + '/' + jobs.length + ' assigned'); }

  // ---------- download and resize ----------
  for (const dir of ['v', 'k', 'c', 'p']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  const credits = {}, index = {schema: 'kitewatch.pictures.v2', videos: [], chapters: {}, channels: [], people: {}};
  let done = 0;
  for (const [key, c] of assigned) {
    const raw = path.join(cache, 'raw', slug(c.title) + (c.mime === 'image/png' ? '.png' : '.jpg'));
    if (!fs.existsSync(raw)) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const res = await fetch(c.url, {headers: {'User-Agent': UA}});
        if (res.ok) { fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer())); break; }
        if (attempt === 5) throw Error('Download failed ' + res.status + ' ' + c.url);
        await sleep(2500 * (attempt + 1));
      }
      await sleep(120);
    }
    const dest = path.join(out, key); fs.mkdirSync(path.dirname(dest), {recursive: true});
    const [w, h] = key[0] === 'v' ? [640, 360] : [256, 256];
    // Scale to cover the target, then crop the centre; JPEG quality 55.
    const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
    const scale = Math.max(w / pw, h / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '55', '-z', String(rh), String(rw), '-c', String(h), String(w), raw, '--out', dest], {stdio: 'ignore'});
    credits[key] = {title: c.title.replace(/^File:/, ''), source_url: c.source, author: c.author, license: c.license, license_url: c.license_url, collected: today, from: 'Wikimedia Commons'};
    const [kind, file] = key.split('/'), name = file.replace(/\.jpg$/, '');
    if (kind === 'v') { index.videos.push(name); const v = videos.get(name); if (v.chapters?.length) index.chapters[name] = v.chapters.length; }
    if (kind === 'c') index.channels.push(name);
    if (kind === 'p') for (const person of people) if (slug(person) === name) index.people[person] = name;
    if (++done % 100 === 0) console.log(done + '/' + assigned.size + ' written');
  }
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'kitewatch.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log('wrote ' + assigned.size + ' pictures, credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
