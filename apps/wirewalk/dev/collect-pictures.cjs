#!/usr/bin/env node
'use strict';
// Collects Wirewalk's real pictures from Wikimedia Commons into gui/public/img/ and writes gui/public/img/credits.json
// (source page, author, licence and collection date for every file) and index.json (which pictures exist).
// A photograph for every organization's avatar (a/<id>.jpg; a person's avatar is initials drawn by the page, no file), a
// landscape-format banner for every account (b/<id>.jpg) and a picture for every link card (l/<name>.jpg). The link and
// avatar pictures only stand in for what the original platform shows: they are not photographs of the stories or people.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND, GFDL or fair-use files; pictures of logos, people and readable names are screened out by keyword, a face detector and by eye (dev/pictures/rejected.json), but a maker's name or a sign on an object can remain.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/wirewalk-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Usage: node dev/collect-pictures.cjs   (from apps/wirewalk; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {execFileSync} = require('node:child_process');
const C = require('./pictures/subjects.cjs'), Q = require('./pictures/queries.cjs');

const pkg = C.pkg, out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'wirewalk-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'PALE-Wirewalk-picture-collector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- Commons ----------
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
// Titles and descriptions that point at faces, logos, drawings or documents.
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|baby|crowd|face|smil\w+|group|family|couple|bride|wedding|player|team|diagram|drawing|illustration|painting|map of|flag|coat of arms|stamp|poster|scan|cover|book|manuscript|page|poster|screenshot of|template|icon|sketch|cartoon|nude|bikini|actor|actress|singer|politician|president|soldier|police|funeral|protest|rally|sign|signs|signage|plaque|billboard|advert\w*|newspaper|inscription|memorial|license plate|number plate|menu|storefront|brand|label|packaging|jersey|uniform|wearing|mayor|speaker|audience|visitors|staff|workers|crew|passengers|tourists?|riders?|cyclists?|runners?|dancers?|fans|cosplay|parade|festival|ceremony|participants|students|volunteers|firefighters?|nurses?|doctors?|oil|canvas|museum|artwork|print|engraving|lithograph|watercolou?r|etching|gravure|ukiyo\w*|hurricane|forecast|chart|graph|timetable|schedule|statue of|bust|capitol|parliament|congress|senate)\b|\b1[0-8]\d\d\b/i;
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
// Commons gives some licence addresses as http://; credits.json records them as https://.
const https = url => url ? url.replace(/^http:\/\//, 'https://') : null;
// Candidates for a search phrase, best first: [{title, url, w, h, mime, author, license, license_url, source}]
async function candidates(phrase, pages = 2) {
  const file = path.join(cache, 'q', slug(phrase) + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const found = [];
  let offset = 0;
  for (let page = 0; page < pages; page++) {
    const data = await api({action: 'query', generator: 'search', gsrsearch: phrase + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '50', gsroffset: String(offset),
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1000', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName|Categories|Restrictions'});
    const list = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index);
    for (const p of list) {
      const i = p.imageinfo?.[0]; if (!i) continue;
      const m = i.extmetadata || {}, license = text(m.LicenseShortName?.value), label = text(p.title.replace(/^File:/, '').replace(/\.\w+$/, ''));
      if (!/^image\/(jpeg|png)$/.test(i.mime) || i.width < 640 || i.height < 360 || i.thumbwidth < 600) continue;
      if (!ALLOWED.test(license) || FORBIDDEN.test(license)) continue;
      if (m.Restrictions?.value) continue;
      const blob = label + ' ' + text(m.ImageDescription?.value) + ' ' + text(m.Categories?.value).replace(/\|/g, ' ');
      if (SKIP.test(label) || SKIP.test(text(m.ImageDescription?.value).slice(0, 200))) continue;
      if (/\b(portraits?|people|persons?|women|woman|man|men|boys?|girls?|crowds?|paintings?|artworks?|drawings?|illustrations?|engravings?|maps?|signs?|logos?|posters?|diagrams?|flags?)\b/i.test(text(m.Categories?.value).replace(/\|/g, ' '))) continue;
      void blob;
      found.push({title: p.title, url: i.thumburl, w: i.thumbwidth, h: i.thumbheight, mime: i.mime, author: text(m.Artist?.value).slice(0, 160) || 'Unknown',
        license, license_url: https(text(m.LicenseUrl?.value)), source: i.descriptionshorturl || i.descriptionurl});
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
async function pick(key, phrases, wide = false) {
  for (const phrase of phrases) {
    const list = await candidates(phrase, 3);
    const c = list.find(x => !used.has(x.title) && (x.author !== 'Unknown' || /^(cc0|public domain|pd)/i.test(x.license))   // CC BY and CC BY-SA need a named author
      && (!wide || (x.w >= 960 && x.w / x.h >= 1.45)));
    if (c) { used.add(c.title); assigned.set(key, {...c, phrase}); return; }
  }
  throw Error('No picture found for ' + key + ' (' + phrases.join(' | ') + ')');
}
async function main() {
  const jobs = [];
  for (const [id, a] of [...C.accounts].sort((x, y) => C.byId(x[0], y[0]))) {
    if (a.kind === 'organization') jobs.push(['a/' + id + '.jpg', Q.avatarPhrases(id), false]);
    jobs.push(['b/' + id + '.jpg', Q.bannerPhrases(id), true]);
  }
  for (const [url, l] of [...C.links].sort((x, y) => C.byId(x[0], y[0]))) jobs.push(['l/' + C.linkFile(url).replace(/\.jpg$/, '') + '.jpg', Q.linkPhrases(l), false]);
  let n = 0;
  for (const [key, phrases, wide] of jobs) { await pick(key, phrases, wide); if (++n % 50 === 0) console.log(n + '/' + jobs.length + ' assigned'); }

  // ---------- download and resize ----------
  for (const dir of ['a', 'b', 'l']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  const credits = {}, index = {schema: 'wirewalk.pictures.v2', avatars: {}, banners: {}, links: {}, media: {}};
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
    const [w, h] = key[0] === 'b' ? [960, 320] : [256, 256];
    // Scale to cover the target, then crop the centre; JPEG quality 55.
    const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
    const scale = Math.max(w / pw, h / ph), rw = Math.ceil(pw * scale), rh = Math.ceil(ph * scale);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '55', '-z', String(rh), String(rw), '-c', String(h), String(w), raw, '--out', dest], {stdio: 'ignore'});
    credits[key] = {title: c.title.replace(/^File:/, ''), source_url: c.source, author: c.author, license: c.license, license_url: https(c.license_url), collected: today, from: 'Wikimedia Commons'};
    const [kind, file] = key.split('/'), name = file.replace(/\.jpg$/, '');
    if (kind === 'a') index.avatars[name] = key;
    if (kind === 'b') index.banners[name] = key;
    if (++done % 50 === 0) console.log(done + '/' + assigned.size + ' written');
  }
  for (const url of C.links.keys()) index.links[url] = {file: 'l/' + C.linkFile(url)};
  // A post image is the post's own catalogued file in assets/ (not a Commons picture): the dataset's rendered board.
  const media = JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8')).assets;
  for (const a of media) if (C.images.has(a.asset_id)) index.media[a.asset_id] = {src: '/' + a.storage.path.replace(/^assets\//, ''), width: a.media.image.width, height: a.media.image.height};
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'wirewalk.credits.v1', note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence.', pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1) + '\n');
  console.log('wrote ' + assigned.size + ' pictures, credits.json and index.json');
}
main().catch(e => { console.error(e); process.exit(1); });
