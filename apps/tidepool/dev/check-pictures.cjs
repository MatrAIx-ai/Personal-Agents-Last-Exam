#!/usr/bin/env node
'use strict';
// Checks Tidepool's pictures against the records, their credits and the rules they were screened by, and exits 1 with the
// list of problems. Every show of the delivered seeds has a JPEG in gui/public/img/s/, and each of the two pages with a photograph
// of its own (the Family plan page's promo card and the plan chooser's hero) has its JPEG in p/; every artist either has a portrait in
// r/ with its index.json entry or no entry at all (the GUI then shows initials), never a broken one; an album has an entry
// exactly when its artist has a portrait, and that entry is its artist's. Every file has a credit with a Commons source page,
// a named author (never unknown or anonymous), an allowed licence and a collection date, and a portrait's credit names the
// artist (`person`) and no other credit names a person; no Commons file is used twice and no two files are the same bytes;
// only index.json, credits.json, r/, s/ and p/ are in the folder; a portrait is 256x256 and at most 60 KB, a show picture
// 480x480 and at most 120 KB, a page photograph the size and at most the bytes PAGE_PHOTOS gives it, and its credit says how
// it was cut from its Commons original (`changes`) and pins the stored file's `bytes` and `sha256`; every picture has
// a reviewed description (dev/pictures/descriptions.json) that is its credit's subject and, with " (photograph)", its alt
// text, at most 70 characters, with digits only inside the artist's name, naming the artist, never "a member of" a band and
// never one member of a group; no file refused on review (dev/pictures/rejected.json) is shipped; no SVG file exists anywhere
// under gui/public/.
// Every portrait is screened again from the Commons metadata kept in dev/pictures/screened.json, with the rules of
// dev/pictures/screen.cjs: no frame of a video or screenshot; no description, credit, author, permission or category that
// says PR, press, management, agency, promo, publicity, label, unidentified, unknown or anonymous (and no credit author in
// credits.json that does); no publicity, label or agency file; not the artist's own upload or a self-portrait; no mascot; a
// photograph, not artwork; and the field recorded as confirming the subject (descriptions.json `subject_confirmed_by`, the
// same as the screening record's) does name the artist; no maintenance category (a deletion request, a copyright violation,
// a missing licence, permission, author or source); no publicity word in any language the screen knows, no "photo by" an
// agency or company, nothing AI-generated; no unclear authorship; and its reviewed kind (descriptions.json `kind`) is a
// concert, event or candid photograph (a VRT-permission file only a concert or event one). screened.json must carry the date
// of the last live category check (collect-pictures.cjs --live). The record must match credits.json (title, author, person). A
// self-published portrait (an own-work upload by its author's account, no other photographer named) is shipped only when the
// review recorded it as not a studio portrait (`studio_portrait: false`); a portrait recorded with third-party text in frame
// (`third_party_text`) must have a crop in dev/pictures/crops.json that removes it; no file refused by title or Commons page
// ID, and no artist refused as a whole (its Wikidata item is someone else), is shipped.
// Who made the picture and what it was cut from (rules of 2026-12-15): an organisation publishing its own photographs (a
// government, a city, a presidency, a conference, a cultural association; a US government documentary photograph of a
// public event is kept) is refused; so is a picture whose credited author appears in it. A crop or derivative must have its
// Commons original recorded (dev/pictures/originals.cjs) and is refused when the original was deleted, is in a maintenance
// category, has another author than the crop credits, says "shot for" a client or is a publicity file, or shows the
// credited author. An account that claims a portrait as its own work and has a mass deletion request of its uploads must be
// reviewed in dev/pictures/accounts.json, and is refused when its own-work claims are doubted there. Every refused file
// keeps its Commons record in screened.json `refused`, and each must still be refused when screened again: by a rule, or
// by its review entry in dev/pictures/rejected.json.
// Rules added later on 2026-12-15: a picture made for a client or an outlet ("shot for …", "photography by … for …") is
// refused, on the file and on its original; so is a file that says it has no copyright while it carries a licence, and a crop
// of a photo outside Commons with no passed licence review. Every portrait and every original carries its upload history (each
// version: time, user, size, comment). An earlier, larger version that is at least 10 % larger in area, comes before a version
// whose comment says it was cropped or trimmed, or has another shape (inPlaceCrop in screen.cjs) makes the file a crop made in
// place; it must be recorded as `in_place` and viewed: dev/pictures/versions.json has a verdict for each, and a shipped
// portrait's must be "kept".
// The floor: a portrait is judged by the widest frame reachable from its Commons page (the named original, the upload
// history and the cited source). A shipped portrait that cites a source outside Commons (`source_urls`) must have a row in
// dev/pictures/sources.json for that file and source, with a verdict and reason (and, for a Flickr photo gone or private, its
// passed licence review); a "refuse" row fails while the portrait is shipped.
// Usage: node dev/check-pictures.cjs   (from apps/tidepool)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {frame, words, maintenance, unclearAuthor, kindRefusal, named, own, selfPublished, MASCOT, ALLOWED, FORBIDDEN, UNCLEAR, WORDS, PR, NOT_PHOTO, PROMO, PRESS_TITLE, AGENCY_CREDIT, LABEL, opening,
  organisation, authorInFrame, originalRefusal, accountRefusal, madeFor, externalRefusal, inPlaceCrop, sourceRow} = require('./pictures/screen.cjs');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const LIMITS = {r: {width: 256, height: 256, bytes: 60 * 1024}, s: {width: 480, height: 480, bytes: 120 * 1024}, p: {}};
// The pages' own photographs (index.json "promos", by place): the Family plan page's promo card and the plan chooser's hero.
const PAGE_PHOTOS = {family: {file: 'p/promo-family.jpg', width: 640, height: 480, bytes: 120 * 1024}, plan: {file: 'p/hero-plan.jpg', width: 1600, height: 640, bytes: 320 * 1024}};
const problems = [];
const index = read('gui/public/img/index.json'), creditsFile = read('gui/public/img/credits.json'), credits = creditsFile.pictures;
const described = read('dev/pictures/descriptions.json').titles, rejected = new Set(Object.keys(read('dev/pictures/rejected.json').titles));
const crops = read('dev/pictures/crops.json').titles;
const screenedFile = read('dev/pictures/screened.json'), screened = screenedFile.pictures, refusedRecords = screenedFile.refused || {};
const accounts = read('dev/pictures/accounts.json').accounts;
const rejectedTitles = read('dev/pictures/rejected.json').titles;
const versionsFile = read('dev/pictures/versions.json'), viewed = versionsFile.viewed || {};
const sourcesFile = read('dev/pictures/sources.json'), sourceRows = sourcesFile.portraits || {};
if (sourcesFile.schema !== 'tidepool.picture-sources.v1' || !sourcesFile.note) problems.push('sources.json: schema is not tidepool.picture-sources.v1, or it has no note');
const usedSources = new Set(), sourced = {keep: 0, unreachable: 0, refuse: 0};
if (versionsFile.schema !== 'tidepool.picture-versions.v1' || !versionsFile.note) problems.push('versions.json: schema is not tidepool.picture-versions.v1, or it has no note');
if (!/^\d{4}-\d{2}-\d{2}$/.test(screenedFile.categories_checked || '')) problems.push('screened.json: no date of the last live category check');
if (!/^\d{4}-\d{2}-\d{2}$/.test(screenedFile.originals_checked || '')) problems.push('screened.json: no date of the last originals check (dev/pictures/originals.cjs)');
// A crop by its title or categories ("(cropped)", "Extracted images", derivativeFX).
const CROP = /\bcrop(ped)?\b|facecrop|-crop\b/i, CROP_CATEGORY = /^Category:(Extracted images\b|Uploaded with derivativeFX|Derivative versions)/;
// Every screen of a portrait's Commons record, with what each says (null when it passes).
const asInput = s => ({title: s.title, description: s.description || '', credit: s.credit || '', artist: s.author_field || '', author: s.author || '', uploader: s.uploader, permission: s.permission || '',
  allCategories: s.categories || [], authorAccounts: s.author_accounts || []});
function screens(s, license, names) {
  const i = asInput(s), acc = accountRefusal(s, accounts);
  return [['a frame of a video or a screenshot', frame(i)], ['in a maintenance category', maintenance(i)], ['PR, press, publicity, label, agency, AI or unknown author', words(i)],
    ['of unclear authorship', unclearAuthor(i)], ['the artist\'s own upload or a self-portrait', own(i, names)], ['an organisation\'s own photograph', organisation(i, license)],
    ['a picture its credited author appears in', authorInFrame(i)], ['judged by its original', originalRefusal(s)],
    ['from an account whose own work is doubted', acc && !acc.unreviewed ? acc : null], ['made for a client or an outlet', madeFor(i)],
    ['a crop of a photo outside Commons', externalRefusal(s)]];
}
// The upload history of a file (the portrait or its original): an earlier version that makes it a crop made in place must be
// recorded and viewed. Returns the verdict key, or null.
const versionKey = (title, v) => title + ' @ ' + v.at;
const usedVerdicts = new Set();
function historyProblems(label, title, rec, shipped) {
  if (!Array.isArray(rec.history) || !rec.history.length) return [label + ': no upload history recorded (run dev/pictures/originals.cjs)'];
  const out = [], v = inPlaceCrop(rec.history);
  if (!v) { if (rec.in_place) out.push(label + ': records a crop made in place that its upload history does not show'); return out; }
  if (!rec.in_place || rec.in_place.at !== v.at || rec.in_place.width !== v.width || rec.in_place.height !== v.height)
    return [label + ': its upload history has an earlier version (' + v.at + ', ' + v.width + 'x' + v.height + ') that makes it a crop made in place, and it is not recorded as its original'];
  if (!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/archive\//.test(rec.in_place.url || '')) out.push(label + ': the earlier version has no Commons archive URL');
  const key = versionKey(title, v), verdict = viewed[key];
  usedVerdicts.add(key);
  if (!verdict || !['kept', 'refused'].includes(verdict.outcome) || !verdict.reason) out.push(label + ': the earlier version ' + key + ' has no verdict in dev/pictures/versions.json');
  else if (shipped && verdict.outcome !== 'kept') out.push(label + ': the earlier version ' + key + ' was refused on viewing, and the portrait is still shipped');
  return out;
}
const artists = new Map(), albums = new Map(), shows = new Map();
for (const file of ['data/evaluation/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json']) {
  const seed = read(file);
  for (const a of seed.artists) if (!artists.has(a.artist_id)) artists.set(a.artist_id, a.name);
  for (const a of seed.albums) if (!albums.has(a.album_id)) albums.set(a.album_id, a.artist_id);
  for (const s of seed.shows) if (!shows.has(s.show_id)) shows.set(s.show_id, s.title);
}
const groups = new Set(read('data/real/music.json').artists.filter(a => a.group).map(a => (a.part ? 'art-' + a.part : 'art-' + a.mbid.slice(0, 8))));
if (index.schema !== 'tidepool.pictures.v2') problems.push('index.json: schema is not tidepool.pictures.v2');
if (creditsFile.schema !== 'tidepool.credits.v2' || !creditsFile.note) problems.push('credits.json: schema is not tidepool.credits.v2, or it has no note');
for (const k of ['albums', 'artists', 'shows', 'promos']) if (!index[k] || typeof index[k] !== 'object') problems.push('index.json: no ' + k + ' map');

// What should be on disk: a show picture for every show, and a portrait for every artist index.json lists.
const wanted = new Map();
for (const id of shows.keys()) wanted.set('s/' + id + '.jpg', ['s', id]);
for (const [place, p] of Object.entries(PAGE_PHOTOS)) wanted.set(p.file, ['p', place]);
for (const place of Object.keys(index.promos || {})) if (!PAGE_PHOTOS[place]) problems.push('index.json: a page photograph for a place the page does not have: ' + place);
for (const id of Object.keys(index.artists || {})) {
  if (!artists.has(id)) problems.push('index.json: portrait for an artist no seed has: ' + id);
  wanted.set('r/' + id + '.jpg', ['r', id]);
}
for (const id of Object.keys(index.shows || {})) if (!shows.has(id)) problems.push('index.json: picture for a show no seed has: ' + id);
for (const [album, artist] of albums) {
  const a = index.artists?.[artist], e = index.albums?.[album];
  if (a && !(Array.isArray(e) && e.length === 2 && e[0] === a[0] && e[1] === a[1])) problems.push('index.json: album ' + album + ' does not show its artist\'s portrait');
  if (!a && e) problems.push('index.json: album ' + album + ' has a picture but its artist ' + artist + ' has none');
}
for (const id of Object.keys(index.albums || {})) if (!albums.has(id)) problems.push('index.json: picture for an album no seed has: ' + id);

const onDisk = new Set();
for (const x of fs.readdirSync(img, {withFileTypes: true})) {
  if (x.isDirectory()) { if (!LIMITS[x.name]) problems.push('Unexpected folder ' + x.name); else for (const f of fs.readdirSync(path.join(img, x.name))) onDisk.add(x.name + '/' + f); }
  else if (!['index.json', 'credits.json'].includes(x.name)) problems.push('Unexpected file ' + x.name);
}
for (const f of wanted.keys()) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
const hashes = new Map(), pages = new Map(), titles = new Map();
// A text that names a word the screen refuses (unknown, anonymous, PR, press, agency, ...).
const refusedWord = value => PR.exec(value || '') || WORDS.exec(value || '');
for (const f of [...onDisk].sort()) {
  if (!wanted.has(f)) { problems.push('Picture with no index.json entry: ' + f); continue; }
  const [kind, id] = wanted.get(f), limit = kind === 'p' ? PAGE_PHOTOS[id] : LIMITS[kind], buf = fs.readFileSync(path.join(img, f));
  if (!/\.jpg$/.test(f) || buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > limit.bytes) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  // The JPEG's size, from its start-of-frame marker.
  let w = 0, h = 0;
  for (let i = 2; i + 9 < buf.length;) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; } i += 2 + buf.readUInt16BE(i + 2); }
  if (w !== limit.width || h !== limit.height) problems.push('Not ' + limit.width + 'x' + limit.height + ' (' + w + 'x' + h + '): ' + f);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  if (hashes.has(hash)) problems.push(f + ' and ' + hashes.get(hash) + ' are the same picture'); hashes.set(hash, f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (kind === 'p' && (!c.changes || c.bytes !== buf.length || c.sha256 !== hash)) problems.push('The credit of ' + f + ' does not say how it was cut from its Commons original, or does not pin its bytes and sha256');
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '') || c.from !== 'Wikimedia Commons') problems.push('Credit without a Commons source page: ' + f);
  const bad = refusedWord(c.author);
  if (!c.author || c.author === 'Unknown' || UNCLEAR.test(c.author) || bad) problems.push('Credit without a named author' + (bad ? ' (it says "' + bad[0] + '")' : '') + ': ' + f + ' (' + c.author + ')');
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (c.license_url && !/^https:\/\//.test(c.license_url)) problems.push('Licence link is not https: ' + f);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.collected || '')) problems.push('Credit without a collection date: ' + f);
  if (pages.has(c.source_url)) problems.push(f + ' and ' + pages.get(c.source_url) + ' are the same Commons page'); pages.set(c.source_url, f);
  if (titles.has(c.title)) problems.push(f + ' and ' + titles.get(c.title) + ' are the same Commons file'); titles.set(c.title, f);
  const person = kind === 'r' ? artists.get(id) : null;
  if (kind === 'r' && c.person !== person) problems.push('The credit of ' + f + ' does not name its artist, ' + person);
  if (kind !== 'r' && 'person' in c) problems.push((kind === 's' ? 'A show picture' : 'A page photograph') + ' names a person: ' + f);
  const d = described['File:' + c.title]?.description;
  if (!d) problems.push('No reviewed description: ' + f);
  else {
    if (c.subject !== d) problems.push('Credit and reviewed description differ: ' + f);
    if (d.length > 70 || /\d/.test(person ? d.split(person).join('') : d)) problems.push('Description not plain (long, or with digits outside the artist\'s name): ' + f);
    if (person && !d.includes(person)) problems.push('The description of ' + f + ' does not name its artist, ' + person);
    // A band is shown as a band: never one member of it.
    if (/^A member of\b/i.test(d) || groups.has(id) && /\b(singer|guitarist|drummer|bassist|keyboardist|frontman|frontwoman|member)\b/i.test(d)) problems.push('The description of ' + f + ' shows one member of a band: ' + d);
  }
  if (rejected.has('File:' + c.title) || rejected.has('pageid:' + (/\/page\/(\d+)$/.exec(c.source_url || '') || [])[1])) problems.push('Rejected picture still shipped: ' + f);
  const entry = (kind === 'r' ? index.artists : kind === 's' ? index.shows : index.promos)?.[id];
  if (!entry || entry[0] !== f || entry[1] !== d + ' (photograph)') problems.push('index.json: wrong entry for ' + f);
  if (kind !== 'r') continue;

  // The portrait screened again from its Commons metadata.
  const s = screened[f];
  if (!s) { problems.push('No screening record for ' + f); continue; }
  if (s.title !== 'File:' + c.title || s.artist_id !== id || s.person !== person || s.author !== c.author) problems.push('The screening record of ' + f + ' does not match its credit (title, artist or author)');
  if (!Array.isArray(s.names) || !s.names.includes(person)) problems.push('The screening record of ' + f + ' does not list the artist\'s seed name');
  const i = {title: s.title, description: s.description || '', credit: s.credit || '', artist: s.author_field || '', author: s.author || '', uploader: s.uploader, permission: s.permission || '',
    allCategories: s.categories || [], authorAccounts: s.author_accounts || []};
  const names = s.names || [];
  const scans = [...screens(s, c.license, names), ['kept by review only as a concert, event or candid photograph', kindRefusal(i, described[s.title]?.kind)]];
  for (const [what, why] of scans) if (why) problems.push(f + ' is ' + what + ': ' + why);
  const acc = accountRefusal(s, accounts);
  if (acc && acc.unreviewed) problems.push(f + ': its author account ' + acc.unreviewed + ' has a mass deletion request and no review in dev/pictures/accounts.json');
  problems.push(...historyProblems(f, s.title, s, true));
  if (!Array.isArray(s.source_urls)) problems.push(f + ': no cited sources recorded (run dev/pictures/originals.cjs)');
  const src = sourceRow(s, sourceRows);
  if (src.problem) problems.push(f + ' ' + src.problem);
  if (src.refused) problems.push(f + ' is refused on its widest frame: ' + src.refused);
  if (src.row) { usedSources.add(s.artist_id); sourced[src.row.verdict]++; }
  if (s.original && s.original.exists && !s.original.version) problems.push(...historyProblems(f + ' (its original ' + s.original.title + ')', s.original.title, s.original, true));
  if (!('original' in s)) problems.push(f + ': no originals record (run dev/pictures/originals.cjs)');
  else if (!s.original && !s.original_external && !s.original_none && (CROP.test(s.title.replace(/^File:/, '')) || (s.categories || []).some(x => CROP_CATEGORY.test(x))))
    problems.push(f + ' is a crop whose original is not recorded');
  if (Object.values(s.scan || {}).some(Boolean) || !s.scan) problems.push('The screening record of ' + f + ' does not show every screen passed');
  if (PROMO.test(i.title) || PRESS_TITLE.test(i.title) || PROMO.test(opening(i)) || PROMO.test(i.credit) || AGENCY_CREDIT.test(i.credit) || LABEL.test(i.author)) problems.push(f + ' is a publicity, label or agency file');
  if ([i.title, i.description, ...i.allCategories].some(x => MASCOT.test(x))) problems.push(f + ' shows a mascot or logo character');
  if (NOT_PHOTO.test(i.title.replace(/^File:/, '')) || NOT_PHOTO.test(opening(i))) problems.push(f + ' is not a photograph');
  // A self-published portrait stays only when the review recorded that it is not a studio portrait; third-party text
  // recorded in frame must be cropped out.
  const own_ = selfPublished(i);
  if (own_ && described[s.title]?.studio_portrait !== false) problems.push(f + ' is ' + own_ + ', and no review recorded it as not a studio portrait');
  if (described[s.title]?.third_party_text && typeof crops[s.title] !== 'object') problems.push(f + ' has third-party text in frame and no crop that removes it');
  // The subject: the recorded field must name the artist.
  const by = described[s.title]?.subject_confirmed_by;
  if (!by || by !== s.subject_confirmed_by) problems.push('No subject confirmation for ' + f + ' in descriptions.json, or it differs from the screening record');
  else {
    const [field, ...rest] = by.split(': '), value = rest.join(': ');
    const holds = field === 'title' ? names.includes(value) && named(i.title.replace(/^File:/, '').replace(/\.\w+$/, ''), [value])
      : field === 'category' ? i.allCategories.includes('Category:' + value) && named(value, names)
        : field === 'description' ? names.includes(value) && named(i.description, [value]) : false;
    if (!holds) problems.push('The subject confirmation of ' + f + ' does not hold: ' + by);
  }
}
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
// An artist refused on review (its Wikidata item is someone else) has no portrait.
for (const k of rejected) if (k.startsWith('artist:') && index.artists?.[k.slice(7)]) problems.push('Artist refused on review has a portrait: ' + k.slice(7));
for (const f of Object.keys(screened)) if (!credits[f] || !f.startsWith('r/')) problems.push('Screening record for a picture not shipped: ' + f);
// The refused files, screened again: each must still be refused, by a rule or by its review entry in rejected.json, and none
// may be shipped.
const shippedTitles = new Set(Object.values(credits).map(c => 'File:' + c.title)), refusedBy = {rule: 0, review: 0};
for (const [title, s] of Object.entries(refusedRecords)) {
  if (shippedTitles.has(title)) problems.push('A refused file is shipped: ' + title);
  problems.push(...historyProblems('Refused ' + title, title, s, false));
  const src = sourceRow(s, sourceRows);
  if (src.row) { usedSources.add(s.artist_id); if (src.row.verdict === 'refuse') sourced.refuse++; }
  const byRule = screens(s, '', s.names || []).filter(([, why]) => why);
  if (byRule.length) refusedBy.rule++;
  else if (rejectedTitles[title] || rejectedTitles['artist:' + s.artist_id]) refusedBy.review++;
  else problems.push('A refused file is refused by no rule and has no review entry in rejected.json: ' + title);
}
for (const k of Object.keys(viewed)) if (!usedVerdicts.has(k)) problems.push('versions.json: a verdict for a version no record has: ' + k);
for (const k of Object.keys(sourceRows)) if (!usedSources.has(k)) problems.push('sources.json: a row for a portrait no record cites it for: ' + k);
(function walk(d) {
  for (const x of fs.readdirSync(d, {withFileTypes: true})) {
    const full = path.join(d, x.name);
    if (x.isDirectory()) walk(full); else if (/\.svg$/i.test(x.name)) problems.push('Drawn (SVG) file: ' + path.relative(pkg, full));
  }
})(path.join(pkg, 'gui/public'));

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
const sum = kind => [...onDisk].filter(f => f[0] === kind).reduce((s, f) => s + fs.statSync(path.join(img, f)).size, 0);
console.log('ok: ' + Object.keys(index.artists).length + ' of ' + artists.size + ' artists have a portrait (' + sum('r') + ' bytes' + (Object.keys(index.artists).length < artists.size ? '; the rest show initials' : '') + '), ' + Object.keys(index.albums).length + ' of '
  + albums.size + ' albums show their artist\'s, all ' + shows.size + ' shows have a photograph (' + sum('s') + ' bytes), and both pages with their own photograph have it (' + sum('p') + ' bytes); every portrait screened again from its Commons record (no video frame, no PR, press, label, agency, promotion or unknown author, not its own upload, no mascot, no self-published studio portrait, third-party text cropped out, no maintenance category, clear authorship, not an organisation\'s own photograph, its credited author not in the picture, a crop judged by its original, no account whose own work is doubted, reviewed as a concert, event or candid photograph; categories checked live on ' + screenedFile.categories_checked + ', originals on ' + screenedFile.originals_checked + ') with its subject confirmed by Commons; each with an allowed licence, a named author, its own Commons page and a reviewed description; no drawn pictures; '
  + Object.keys(refusedRecords).length + ' refused files screened again, ' + refusedBy.rule + ' refused by a rule and ' + refusedBy.review + ' by review; '
  + 'upload histories read for every portrait and original, ' + usedVerdicts.size + ' crops made in place viewed (' + Object.values(viewed).filter(v => v.outcome === 'kept').length + ' kept, '
  + Object.values(viewed).filter(v => v.outcome === 'refused').length + ' refused); ' + (sourced.keep + sourced.unreachable) + ' shipped portraits that cite an outside source judged by its widest frame ('
  + sourced.keep + ' kept, ' + sourced.unreachable + ' kept as unreachable), ' + sourced.refuse + ' refused');
