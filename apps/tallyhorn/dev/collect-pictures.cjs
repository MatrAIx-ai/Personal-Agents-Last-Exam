#!/usr/bin/env node
'use strict';
// Collects Tallyhorn's club pictures: for each of the NBA's 30 teams, one photograph of its home arena from Wikimedia
// Commons, written to gui/public/img/clubs/<team_id>.jpg, with gui/public/img/CREDITS.json naming each file's Commons
// page, author, licence and collection date. The photograph is the arena's own Wikidata image (data/real/venues.json,
// commons_file) when its licence is allowed; otherwise the first allowed Commons search result for the arena's name. No
// club logos: a team's mark is not used. Players and the account holders have no photographs: the page shows one default
// picture for all of them (people/silhouette.png), and each fantasy team its own picture (fantasy/<fantasy_team_id>.png);
// both are kept as they are, with their credits, when the club pictures are collected again (dev/check-pictures.cjs).
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND or GFDL files.
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/tallyhorn-pictures) and are never committed.
// Usage: node dev/collect-pictures.cjs   (from apps/tallyhorn; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {execFileSync} = require('node:child_process');
const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'tallyhorn-pictures');
fs.mkdirSync(cache, {recursive: true});
const UA = 'PALE-Tallyhorn-picture-collector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const SIZE = 256;
const PUBLIC_DOMAIN_PAGE = 'https://commons.wikimedia.org/wiki/Commons:Public_domain';
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const SKIP = /\b(logo|portrait|selfie|crowd|face|drawing|illustration|painting|map|flag|diagram|icon|sketch|cartoon|plan|seating|interior|court|game|concert)\b/i;
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', ...params});
  for (let attempt = 0; attempt < 6; attempt++) {
    try { const res = await fetch(url, {headers: {'User-Agent': UA}}); if (res.status === 429 || res.status >= 500) { await sleep(2000 * (attempt + 1)); continue; } return await res.json(); }
    catch { await sleep(1500 * (attempt + 1)); }
  }
  throw Error('Commons API failed: ' + url);
}
const INFO = {prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '800', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|Restrictions'};
function usable(p, phrase) {
  const i = p.imageinfo?.[0]; if (!i) return null;
  const m = i.extmetadata || {}, license = text(m.LicenseShortName?.value);
  if (!/^image\/jpeg$/.test(i.mime) || i.width < 800 || i.height < 500 || !ALLOWED.test(license) || FORBIDDEN.test(license) || m.Restrictions?.value) return null;
  return {title: p.title, url: i.thumburl, author: text(m.Artist?.value).slice(0, 160) || 'Unknown', license, license_url: text(m.LicenseUrl?.value) || null,
    source: i.descriptionshorturl || i.descriptionurl, phrase};
}
async function ownImage(file, arena) {
  const data = await api({action: 'query', titles: 'File:' + file, ...INFO});
  const page = Object.values(data.query?.pages || {})[0];
  return page ? usable(page, arena) : null;
}
// Commons search for an arena: its name with "exterior", its name alone, then the words of its Wikidata image's title
// (the arena under an earlier name).
async function search(arena, file) {
  const queries = ['"' + arena + '" exterior', '"' + arena + '"', ...(file ? [file.replace(/\.\w+$/, '').replace(/[^A-Za-z0-9& ]+/g, ' ')] : [])];
  for (const q of queries) {
    const data = await api({action: 'query', generator: 'search', gsrsearch: q + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '30', ...INFO});
    const found = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => !SKIP.test(p.title)).map(p => usable(p, arena)).filter(Boolean);
    if (found.length) return found;
    await sleep(300);
  }
  return [];
}
// Photographs chosen by eye (2026-12-12) where the arena's Wikidata image is an indoor or crowd shot, or shows a much older
// name than another free photograph does.
const CHOSEN = {
  ORL: "Amway Center, Downtown Orlando 02.jpg",
  LAC: "Intuit Dome Eastern Exterior.jpg",
  OKC: "Paycom Center.jpg",
  MIA: "Kaseya Center Downtown Miami FL, 5 April 2024.jpg",
  PHI: "Wells Fargo Center.jpg",
  IND: "Bankers Life Fieldhouse, Indian\u00e1polis, Estados Unidos, 2012-10-22, DD 02.jpg",
  WAS: "Capital One Arena - Washington, D.C.jpg",
  TOR: "Scotiabank Arena - 2018 (cropped).jpg"};
async function main() {
  const venues = JSON.parse(fs.readFileSync(path.join(pkg, 'data/real/venues.json'), 'utf8')).venues;
  const used = new Set(), credits = {};
  fs.rmSync(path.join(out, 'clubs'), {recursive: true, force: true}); fs.mkdirSync(path.join(out, 'clubs'), {recursive: true});
  for (const v of [...venues].sort((a, b) => a.abbreviation.localeCompare(b.abbreviation))) {
    const id = 'tm-' + v.abbreviation.toLowerCase();
    const file = CHOSEN[v.abbreviation] || v.commons_file;
    let pick = file ? await ownImage(file, v.name) : null;
    if (!pick || used.has(pick.title)) pick = (await search(v.name, v.commons_file)).find(c => !used.has(c.title)) || null;
    if (!pick) throw Error('No picture for ' + id + ' (' + v.name + ')');
    used.add(pick.title);
    const raw = path.join(cache, id + '.jpg');
    const res = await fetch(pick.url, {headers: {'User-Agent': UA}}); if (!res.ok) throw Error('Download failed ' + res.status + ' ' + pick.url);
    fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
    const scale = SIZE / Math.min(pw, ph);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '78', '-z', String(Math.ceil(ph * scale)), String(Math.ceil(pw * scale)), '-c', String(SIZE), String(SIZE), raw,
      '--out', path.join(out, 'clubs', id + '.jpg')], {stdio: 'ignore'});
    // The credit pins the stored file (bytes and sha256, which dev/check-pictures.cjs checks) and gives an https licence page:
    // Commons gives some as http, and none for public domain, which links Commons' own page on it.
    const stored = fs.readFileSync(path.join(out, 'clubs', id + '.jpg'));
    const licenseUrl = pick.license_url ? pick.license_url.replace(/^http:\/\//, 'https://') : /^(public domain|pd\b|pd-)/i.test(pick.license) ? PUBLIC_DOMAIN_PAGE : null;
    credits['clubs/' + id + '.jpg'] = {team_id: id, subject: v.name + ' (home arena)', title: pick.title.replace(/^File:/, ''), source_url: pick.source, author: pick.author,
      license: pick.license, license_url: licenseUrl, collected: today, from: 'Wikimedia Commons', bytes: stored.length,
      sha256: require('node:crypto').createHash('sha256').update(stored).digest('hex')};
    console.log(id, '←', pick.title, '(' + pick.license + ')');
    await sleep(400);
  }
  // The other folders' credits (fantasy team pictures, the default person picture) and the note are kept.
  const before = JSON.parse(fs.readFileSync(path.join(out, 'CREDITS.json'), 'utf8'));
  const kept = Object.fromEntries(Object.entries(before.pictures).filter(([f]) => !f.startsWith('clubs/')));
  fs.writeFileSync(path.join(out, 'CREDITS.json'), JSON.stringify({schema: 'tallyhorn.credits.v1', note: before.note, pictures: {...credits, ...kept}}, null, 2) + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
