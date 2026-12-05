#!/usr/bin/env node
'use strict';
// Collects Tallyhorn's club pictures: for each of the 12 invented clubs, one photograph of what the club is named after
// (a heron, a kestrel, a lantern ...) from Wikimedia Commons, written to gui/public/img/clubs/<team_id>.jpg, with
// gui/public/img/CREDITS.json naming each file's Commons page, author, licence and collection date. Players and the
// account holders have no photographs: the page shows their initials, and a jersey number for players.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA. No NC, ND or GFDL files, no logos, no faces.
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

// The club's namesake, in search phrases, best first.
const NAMESAKE = {
  'tm-herons': ['grey heron', 'great blue heron'], 'tm-lanterns': ['paper lantern', 'lantern night'], 'tm-kestrels': ['common kestrel', 'kestrel hovering'],
  'tm-sawbills': ['common merganser', 'red-breasted merganser'], 'tm-grebes': ['great crested grebe', 'grebe'], 'tm-wrens': ['Eurasian wren', 'wren bird'],
  'tm-plovers': ['golden plover', 'ringed plover'], 'tm-martens': ['pine marten', 'marten'], 'tm-shrikes': ['red-backed shrike', 'great grey shrike'],
  'tm-bitterns': ['Eurasian bittern', 'bittern bird'], 'tm-ibex': ['alpine ibex', 'ibex'], 'tm-cranes': ['common crane', 'crane bird'],
};
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const SKIP = /\b(logo|portrait|selfie|people|person|woman|women|man|men|boy|girl|child|children|crowd|face|group|drawing|illustration|painting|map|flag|coat of arms|stamp|poster|scan|cover|book|diagram|icon|sketch|cartoon|skull|skeleton|taxidermy|museum|specimen|egg|eggs|nest|dead|roadkill|statue|sculpture|tattoo|plate|print)\b/i;
const text = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({format: 'json', ...params});
  for (let attempt = 0; attempt < 6; attempt++) {
    try { const res = await fetch(url, {headers: {'User-Agent': UA}}); if (res.status === 429 || res.status >= 500) { await sleep(2000 * (attempt + 1)); continue; } return await res.json(); }
    catch { await sleep(1500 * (attempt + 1)); }
  }
  throw Error('Commons API failed: ' + url);
}
async function candidates(phrase) {
  const found = [];
  for (const extra of [' incategory:"Quality images"', '']) {
    const data = await api({action: 'query', generator: 'search', gsrsearch: phrase + ' filetype:bitmap' + extra, gsrnamespace: '6', gsrlimit: '40', prop: 'imageinfo',
      iiprop: 'url|size|mime|extmetadata', iiurlwidth: '800', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|Categories|Restrictions'});
    for (const p of Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index)) {
      const i = p.imageinfo?.[0]; if (!i) continue;
      const m = i.extmetadata || {}, license = text(m.LicenseShortName?.value), label = text(p.title.replace(/^File:/, '').replace(/\.\w+$/, ''));
      if (!/^image\/jpeg$/.test(i.mime) || i.width < 800 || i.height < 600 || !ALLOWED.test(license) || FORBIDDEN.test(license) || m.Restrictions?.value) continue;
      if (SKIP.test(label) || SKIP.test(text(m.ImageDescription?.value).slice(0, 200))) continue;
      found.push({title: p.title, url: i.thumburl, author: text(m.Artist?.value).slice(0, 160) || 'Unknown', license, license_url: text(m.LicenseUrl?.value) || null, source: i.descriptionshorturl || i.descriptionurl, phrase});
    }
    if (found.length >= 3) break;
  }
  return found;
}
async function main() {
  const seed = JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/seed.json'), 'utf8'));
  const teams = seed.teams.map(t => t.team_id).sort();
  const used = new Set(), credits = {};
  fs.rmSync(path.join(out, 'clubs'), {recursive: true, force: true}); fs.mkdirSync(path.join(out, 'clubs'), {recursive: true});
  for (const id of teams) {
    const phrases = NAMESAKE[id]; if (!phrases) throw Error('No namesake for ' + id);
    let pick = null;
    for (const phrase of phrases) { pick = (await candidates(phrase)).find(c => !used.has(c.title)); if (pick) break; await sleep(300); }
    if (!pick) throw Error('No picture for ' + id);
    used.add(pick.title);
    const raw = path.join(cache, id + '.jpg');
    const res = await fetch(pick.url, {headers: {'User-Agent': UA}}); if (!res.ok) throw Error('Download failed ' + res.status + ' ' + pick.url);
    fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', raw]).toString(), pw = +/pixelWidth: (\d+)/.exec(probe)[1], ph = +/pixelHeight: (\d+)/.exec(probe)[1];
    const scale = SIZE / Math.min(pw, ph);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '78', '-z', String(Math.ceil(ph * scale)), String(Math.ceil(pw * scale)), '-c', String(SIZE), String(SIZE), raw, '--out', path.join(out, 'clubs', id + '.jpg')], {stdio: 'ignore'});
    credits['clubs/' + id + '.jpg'] = {team_id: id, subject: pick.phrase, title: pick.title.replace(/^File:/, ''), source_url: pick.source, author: pick.author, license: pick.license, license_url: pick.license_url, collected: today, from: 'Wikimedia Commons'};
    console.log(id, '←', pick.title, '(' + pick.license + ')');
    await sleep(400);
  }
  fs.writeFileSync(path.join(out, 'CREDITS.json'), JSON.stringify({schema: 'tallyhorn.credits.v1', note: 'Each club picture is a resized copy of a photograph on Wikimedia Commons of what the club is named after, used under its licence; a CC BY-SA file stays CC BY-SA.', pictures: credits}, null, 1) + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
