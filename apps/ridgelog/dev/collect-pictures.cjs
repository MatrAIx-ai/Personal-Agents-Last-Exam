#!/usr/bin/env node
'use strict';
// Collects Ridgelog's real pictures from Wikimedia Commons into gui/public/img/ and writes gui/public/img/credits.json
// (source page, author, licence and collection date for every file) and index.json (which pictures exist).
//   trail/<trail_id>.jpg  the trail's main picture (a landscape of the kind of place the trail is in)
//   view/<trail_id>.jpg   a second, different picture for the trail's gallery
//   place/<area_id|zone_id>.jpg  a picture for each area (permit pages, Current Conditions) and overnight zone
// The trails, areas and camps of Ridgelog are invented, so each picture stands in for the kind of place (an alpine lake,
// a coastal headland, an oak hill); it is not a photograph of that place. People get initials in the page, no picture.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files; pictures of logos, people and readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json), but a sign, a name or a distant person can remain.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/ridgelog-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/ridgelog; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {execFileSync} = require('node:child_process');
const Q = require('./pictures/queries.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'ridgelog-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'PALE-Ridgelog-picture-collector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);

// ---------- records ----------
const SEEDS = ['data/evaluation/seed.json', 'data/evaluation/arjun/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json'];
const trails = new Map(), areas = new Map(), zones = new Map();
for (const file of SEEDS) {
  const seed = read(file);
  for (const a of seed.areas) if (!areas.has(a.area_id)) areas.set(a.area_id, a);
  for (const t of seed.trails) if (!trails.has(t.trail_id)) trails.set(t.trail_id, t);
  for (const z of seed.zones) if (!zones.has(z.zone_id)) zones.set(z.zone_id, z);
}
const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byId = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const kindOf = areaId => areas.get(areaId).kind;

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|aerial|cemetery|graveyard|engraving|watercolou?r|oil on canvas|climber|climbing|mountaineer|hiker|hikers|walker|visitor|visitors|tourist|tourists|camper|campers|sign|signs|signpost|plaque|memorial|monument|statue|building|house|car|cars|bus|vehicle|truck|boat|ship|aircraft|airplane|train|station|couple|bride|wedding|player|team|diagram|drawing|illustration|painting|map|maps|locator|distribution|church|chapel|school|classroom|cemetery|gravestones?|street|road|village|town|city|houses?|housing|residential|interior|museum|flag|coat of arms|stamp|poster|scan|cover|book|manuscript|page|poster|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|singer|politician|president|soldier|police|funeral|protest|rally)\b/i;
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
      if (/\b(portrait|people|person|woman|man|boy|girl|crowd|persons|automobiles?|cars|vehicles|buildings|houses|churches|cemeteries|schools|streets|roads|villages|towns|interiors|maps|locator maps|diagrams|logos|paintings|artworks|oil paintings)\b/i.test(text(m.Categories?.value).replace(/\|/g, ' '))) continue;
      void blob;
      found.push({title: p.title, url: i.thumburl, w: i.thumbwidth, h: i.thumbheight, mime: i.mime, author: text(m.Artist?.value).slice(0, 160) || 'Unknown',
        license, license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\/creativecommons\.org/, 'https://creativecommons.org') || null, source: i.descriptionshorturl || i.descriptionurl});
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
// Files looked at and rejected (dev/pictures/rejected.json): faces, found by a face detector or by eye, logos or marks, readable names, and other unsuitable pictures. Their titles are never assigned.
const REJECTED = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/rejected.json'), 'utf8')).titles);
const used = new Set(REJECTED), assigned = new Map();
async function pick(key, phrases) {
  for (const phrase of phrases) {
    const list = await candidates(phrase, 3);
    const c = list.find(x => !used.has(x.title) && (x.author !== 'Unknown' || /^(cc0|public domain|pd)/i.test(x.license)));   // CC BY and CC BY-SA need a named author
    if (c) { used.add(c.title); assigned.set(key, {...c, phrase}); return; }
  }
  throw Error('No picture found for ' + key + ' (' + phrases.join(' | ') + ')');
}
async function main() {
  const jobs = [];
  // Places and areas first (narrow subjects), then the trails' main pictures, then their second pictures.
  for (const id of [...areas.keys()].sort(byId)) jobs.push(['place/' + id + '.jpg', Q.placePhrases(id, kindOf(id))]);
  for (const id of [...zones.keys()].sort(byId)) jobs.push(['place/' + id + '.jpg', Q.placePhrases(id, kindOf(zones.get(id).area_id))]);
  for (const id of [...trails.keys()].sort(byId)) jobs.push(['trail/' + id + '.jpg', Q.landscapePhrases(id, kindOf(trails.get(id).area_id))]);
  for (const id of [...trails.keys()].sort(byId)) jobs.push(['view/' + id + '.jpg', Q.viewPhrases(id, kindOf(trails.get(id).area_id))]);
  let n = 0;
  for (const [key, phrases] of jobs) { await pick(key, phrases); if (++n % 25 === 0) console.log(n + '/' + jobs.length + ' assigned'); }

  // ---------- download and resize ----------
  for (const dir of ['trail', 'view', 'place']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  const credits = {}, index = {schema: 'ridgelog.pictures.v1', trails: [], views: [], places: []};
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
    const [w, h] = [800, 400];
    // Scale to cover the target, then crop the centre; JPEG quality 60.
    const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
    const scale = Math.max(w / pw, h / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-z', String(rh), String(rw), '-c', String(h), String(w), raw, '--out', dest], {stdio: 'ignore'});
    credits[key] = {title: c.title.replace(/^File:/, ''), source_url: c.source, author: c.author, license: c.license, license_url: c.license_url, collected: today, from: 'Wikimedia Commons'};
    const [kind, file] = key.split('/'), name = file.replace(/\.jpg$/, '');
    index[kind === 'trail' ? 'trails' : kind === 'view' ? 'views' : 'places'].push(name);
    if (++done % 50 === 0) console.log(done + '/' + assigned.size + ' written');
  }
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'ridgelog.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log('wrote ' + assigned.size + ' pictures, credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
