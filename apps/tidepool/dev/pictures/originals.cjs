#!/usr/bin/env node
'use strict';
// Maintainer script (network; not run by tests or the verifier). For every shipped portrait in dev/pictures/screened.json it
// reads the Commons file page and its upload history, finds the Commons file the portrait was cropped or derived from, and
// records that original in the portrait's screening record as `original`:
//   - how the original is named: an {{Extracted from}}, {{Derived from}} or {{RetouchedPicture|orig=}} template, a
//     [[:File:...]] link in the source or description, or a CropTool upload comment ("[[:File:X]] cropped ..."); a file
//     whose title marks it as a crop ("(cropped)") and names nothing is looked up under the title without the mark;
//   - the original's author, credit, description, every category (hidden ones too) and first uploader, as Commons gives
//     them, or, for an original Commons has deleted, the deletion's date and reason from the deletion log.
// A portrait that is not a crop of a Commons file gets `original: null` (and `original_external` when its source is an
// outside page, such as a Flickr photo it was cropped from). dev/check-pictures.cjs screens the original with the rules of
// dev/pictures/screen.cjs (deleted or in a maintenance category, another author, "shot for" a client, the credited author
// appearing in the frame) and refuses a crop with no record. The originals are also saved (1000 px) to the cache, to be
// looked at: whether another person is a main figure there is decided by eye and recorded in dev/pictures/rejected.json.
// For the portrait's uploader and author accounts, and its original's uploader, it also records any mass deletion request of
// their files ("Commons:Deletion requests/Files uploaded by <user>") and how it was closed (`uploader_deletions`), so a
// portrait from an account whose uploads were deleted as copyright violations is refused.
// It also reads every version of each portrait and of each original (time, user, size, upload comment) into `history`. A
// file cropped in place (CropTool, or a re-upload over the same page) keeps its uncropped picture as an earlier version: an
// earlier, larger version that is at least 10 % larger in area, comes before a version whose comment says it was cropped or
// trimmed, or has another shape (inPlaceCrop in screen.cjs) is recorded as `in_place` (and as the portrait's `original` when
// no other file is named), and its image is saved to be looked at. For a crop of an outside photo (`original_external`), the
// Flickr licence review Commons shows is recorded (`original_external_review`). Every answer is cached, so a rerun from the
// cache writes the same bytes; the check date is the date of the network run.
// Run it after dev/collect-pictures.cjs, which writes screened.json without these records.
// Usage: node dev/pictures/originals.cjs   (from apps/tidepool; PICTURE_CACHE as for collect-pictures.cjs)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '../..');
const cache = path.join(process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'tidepool-pictures'), 'originals');
fs.mkdirSync(path.join(cache, 'img'), {recursive: true});
const UA = 'Tidepool-picture-collector/2.0 (+https://github.com/byshail)';
const SCREENED = path.join(__dirname, 'screened.json');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = 0, requests = 0;
const {inPlaceCrop} = require('./screen.cjs');
async function get(url, init = {}) {
  for (let attempt = 0; ; attempt++) {
    const wait = last + 1100 - Date.now(); if (wait > 0) await sleep(wait);
    last = Date.now(); requests++;
    const res = await fetch(url, {...init, headers: {'User-Agent': UA, ...(init.headers || {})}}).catch(() => null);
    if (res && res.ok) return res;
    if (attempt < 5 && (!res || res.status === 429 || res.status >= 500)) { await sleep(5000 * (attempt + 1)); continue; }
    throw Error('HTTP ' + (res ? res.status : 'error') + ' from ' + url);
  }
}
const key = (kind, s) => path.join(cache, kind + '-' + crypto.createHash('sha1').update(s).digest('hex').slice(0, 16) + '.json');
// One API query, cached by its parameters; continuations are followed and their pages merged.
async function query(kind, params) {
  const file = key(kind, JSON.stringify(params));
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const pages = {}, norm = {}, redirects = {}, logs = [];
  for (let next = {}; next;) {
    const res = await get('https://commons.wikimedia.org/w/api.php', {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json'},
      body: new URLSearchParams({format: 'json', formatversion: '2', ...params, ...next})});
    const j = await res.json(); if (j.error) throw Error('Commons: ' + j.error.info);
    for (const x of j.query?.normalized || []) norm[x.from] = x.to;
    for (const x of j.query?.redirects || []) redirects[x.from] = x.to;
    for (const p of j.query?.pages || []) {
      const o = pages[p.title] || (pages[p.title] = {...p, imageinfo: [], categories: []});
      o.imageinfo.push(...(p.imageinfo || []).filter(i => !o.imageinfo.some(k => k.timestamp === i.timestamp && k.user === i.user)));
      o.categories.push(...(p.categories || []).map(c => c.title).filter(c => !o.categories.includes(c)));
      if (p.revisions) o.revisions = p.revisions;
    }
    logs.push(...(j.query?.logevents || []));
    next = j.continue || null;
  }
  const out = {pages, norm, redirects, logs};
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}
const chunks = (list, n) => Array.from({length: Math.ceil(list.length / n)}, (_, i) => list.slice(i * n, i * n + n));
const resolve = (r, t) => { let x = r.norm[t] || t; const seen = new Set(); while (r.redirects[x] && !seen.has(x)) { seen.add(x); x = r.redirects[x]; } return r.pages[x]; };
const ENTITIES = {amp: '&', quot: '"', apos: '\'', lt: '<', gt: '>', nbsp: ' '};
const text = s => (s || '').replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_, e) => (e[0] === '#' ? String.fromCodePoint(parseInt(e.replace(/^#x?/i, ''), /^#x/i.test(e) ? 16 : 10))
  : ENTITIES[e.toLowerCase()] ?? ' ')).replace(/\s+/g, ' ').trim();
const redact = t => (t || '').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[e-mail address]');
const fileTitle = t => 'File:' + decodeURIComponent(t.trim().replace(/^(File|Image):/i, '')).replace(/_/g, ' ').trim();
// The original a file page names, and how it names it.
function named(title, page) {
  const wikitext = page?.revisions?.[0]?.slots?.main?.content || page?.revisions?.[0]?.content || '';
  const self = t => t.toLowerCase() === title.toLowerCase();
  const pick = (how, list) => { const t = list.map(fileTitle).find(t => !self(t)); return t ? {title: t, how} : null; };
  const template = [...wikitext.matchAll(/\{\{\s*(?:extracted from|derived from|derivative from)\s*\|\s*(?:1\s*=\s*)?([^|}]+)/gi)].map(m => m[1]);
  const retouched = [...wikitext.matchAll(/\{\{\s*retouched ?picture[^}]*?\|\s*orig\s*=\s*([^|}]+)/gi)].map(m => m[1]);
  const source = (wikitext.match(/\|\s*source\s*=([\s\S]*?)(?=\n\s*\|\s*[a-z_ ]+\s*=|\n\}\})/i) || [])[1] || '';
  const links = s => [...s.matchAll(/\[\[\s*:\s*(?:File|Image)\s*:\s*([^\]|]+)/gi)].map(m => m[1]);
  const cropComment = (page?.imageinfo || []).flatMap(i => [...(i.comment || '').matchAll(/\[\[\s*:\s*(?:File|Image)\s*:\s*([^\]|]+)\]\][^\n]{0,40}\b(?:cropped|extracted|crop)\b/gi)].map(m => m[1]));
  const derivedText = [...wikitext.matchAll(/(?:cropped (?:version|from)|crop of|derivative (?:work )?of|extracted from|cropped from)\s*(?:the )?(?:image |file )?\[\[\s*:\s*(?:File|Image)\s*:\s*([^\]|]+)/gi)].map(m => m[1]);
  return pick('template {{Extracted from}}', template) || pick('template {{RetouchedPicture}}', retouched) || pick('source link', links(source)) || pick('crop comment', cropComment)
    || pick('description', derivedText) || null;
}
// The outside sources a file cites: the web addresses in its Source field, the {{Flickr}} template's flickr_url, any Flickr
// photo address on its page, and its named original's source, other than Wikimedia's own sites. A portrait that cites one is judged by the widest frame
// reachable from it too (dev/pictures/sources.json).
const WIKI_HOST = /(^|\.)(wikimedia|wikipedia|wikidata|wikimediafoundation|wiktionary|wikisource|mediawiki)\.org$/i;
const urlsIn = t => [...(t || '').matchAll(/https?:\/\/[^\s\]|<>"{}]+/g)].map(m => m[0].replace(/[.,;:)]+$/, ''));
const outsideUrls = t => urlsIn(t).filter(u => { try { return !WIKI_HOST.test(new URL(u).hostname); } catch { return false; } });
function citedSources(page) {
  const w = page?.revisions?.[0]?.slots?.main?.content || '';
  const field = (/\|\s*(?:source|Quelle|source_url)\s*=([\s\S]*?)(?=\n\s*\|\s*[A-Za-z_ ]+\s*=|\n\}\})/i.exec(w) || [])[1] || '';
  const flickr = (/\|\s*flickr_url\s*=\s*(\S+)/i.exec(w) || [])[1] || '';
  // A Flickr photo cited in another field (an author field reading "pic from … at [https://www.flickr.com/photos/… Flickr]").
  const photos = (w.match(/https?:\/\/(?:www\.)?flickr\.com\/photos\/[^/\s\]|]+\/\d+[^\s\]|]*/gi) || []).join(' ');
  return outsideUrls(field + ' ' + flickr + ' ' + photos);
}
// The passed licence review Commons shows for a file from Flickr: a {{flickrreview|reviewer|date}} or a FlickreviewR pass.
function flickrReview(page, categories = []) {
  const w = page?.revisions?.[0]?.slots?.main?.content || '';
  const human = /\{\{\s*flickrreview\s*\|\s*([^|}]+?)\s*\|\s*([^|}]+?)\s*\}\}/i.exec(w);
  if (human) return 'Flickr licence review passed: ' + human[1] + ', ' + human[2];
  const bot = /\{\{\s*User:FlickreviewR\/reviewed-pass\s*\|([^}]*)\}\}/i.exec(w);
  if (bot) return 'Flickr licence review passed: FlickreviewR (' + bot[1].split('|').slice(2, 4).join(', ') + ')';
  const cat = categories.find(c => /Flickr images reviewed by/i.test(c));
  return cat ? 'Flickr licence review passed: ' + cat.replace(/^Category:/, '') : null;
}
// Every version of a file, newest first, as recorded: time, user, size and upload comment; and the thumbnail of each.
const versions = p => (p?.imageinfo || []).filter(i => i.width).slice().sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
  .map(i => ({at: i.timestamp, user: i.user || null, width: i.width, height: i.height, comment: redact(text(i.comment || '')).slice(0, 200),
    url: i.url ? i.url.split('?')[0] : null, thumb: i.thumburl ? i.thumburl.split('?')[0] : null}));
const compact = list => list.map(({thumb, url, ...v}) => v);
const versionRecord = v => ({at: v.at, user: v.user, width: v.width, height: v.height, url: v.url, thumb: v.thumb});
// An outside source the file says it was cropped from (a Flickr photo), when it names no Commons file.
function external(page) {
  const wikitext = page?.revisions?.[0]?.slots?.main?.content || '';
  const source = (wikitext.match(/\|\s*source\s*=([^\n]*)/i) || [])[1] || '';
  return /crop|extract|derivative/i.test(source) && /https?:\/\//.test(source) ? (source.match(/https?:\/\/[^\s\]|]+/) || [])[0] : null;
}
const CROP_MARK = /\s*(?:\(\s*(?:cropped|crop|facecrop|headshot crop)\s*\)|,?\s+cropped|-crop|\s+crop)(?=\.\w+$)/i;
async function main() {
  const file = JSON.parse(fs.readFileSync(SCREENED, 'utf8'));
  // The shipped portraits and the refused ones (whose records are kept so the rules can be run on them again).
  const entries = [...Object.entries(file.pictures), ...Object.entries(file.refused || {})];
  const titles = entries.map(([, s]) => s.title);
  // 1. Every portrait's page: wikitext and upload history.
  const own = {};
  for (const part of chunks([...titles].sort(), 50)) {
    const r = await query('own', {action: 'query', titles: part.join('|'), redirects: '1', prop: 'revisions|imageinfo', rvprop: 'content', rvslots: 'main', iiprop: 'user|comment|timestamp', iilimit: 'max'});
    for (const t of part) own[t] = resolve(r, t);
  }
  // 1b. Every version of every portrait (size, user, comment, a 500 px thumbnail of each).
  const hist = {};
  for (const part of chunks([...titles].sort(), 50)) {
    const r = await query('hist', {action: 'query', titles: part.join('|'), redirects: '1', prop: 'imageinfo', iiprop: 'timestamp|user|size|comment|url', iilimit: 'max', iiurlwidth: '500'});
    for (const t of part) hist[t] = versions(resolve(r, t));
  }
  // 2. The original each names, or the title without its crop mark.
  const found = {};
  for (const t of titles) {
    const n = named(t, own[t]);
    if (n) found[t] = n;
    else if (CROP_MARK.test(t)) found[t] = {title: t.replace(CROP_MARK, ''), how: 'title without its crop mark', guessed: true};
  }
  const originals = [...new Set(Object.values(found).map(f => f.title))].sort();
  // 3. Each original: its record, every category, its first uploader; for a missing one, the deletion log.
  const info = {};
  for (const part of chunks(originals, 50)) {
    const r = await query('orig', {action: 'query', titles: part.join('|'), redirects: '1', prop: 'imageinfo|categories', cllimit: 'max',
      iiprop: 'url|extmetadata', iiurlwidth: '1000', iiextmetadatafilter: 'Artist|Credit|ImageDescription|LicenseShortName'});
    const u = await query('origup', {action: 'query', titles: part.join('|'), redirects: '1', prop: 'imageinfo', iiprop: 'user|timestamp', iilimit: 'max'});
    for (const t of part) {
      const p = resolve(r, t), q = resolve(u, t);
      info[t] = {page: p, first: (q?.imageinfo || []).slice().sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1))[0]?.user || null};
    }
    const h = await query('orighist', {action: 'query', titles: part.join('|'), redirects: '1', prop: 'imageinfo', iiprop: 'timestamp|user|size|comment|url', iilimit: 'max', iiurlwidth: '500'});
    for (const t of part) info[t].history = versions(resolve(h, t));
  }
  for (const t of originals) {
    const p = info[t].page;
    if (p && !p.missing && p.imageinfo?.length) continue;
    const r = await query('dellog', {action: 'query', list: 'logevents', letype: 'delete', letitle: t, lelimit: '20'});
    const d = r.logs.filter(l => l.action === 'delete').sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))[0];
    info[t].deleted = d ? {at: d.timestamp, reason: text(d.comment)} : null;
  }
  // 4. The originals' images, to be looked at.
  for (const t of originals) {
    const i = info[t].page?.imageinfo?.[0];
    if (!i?.thumburl) continue;
    const img = path.join(cache, 'img', crypto.createHash('sha1').update(t).digest('hex').slice(0, 16) + '.jpg');
    if (!fs.existsSync(img)) fs.writeFileSync(img, Buffer.from(await (await get(i.thumburl)).arrayBuffer()));
    info[t].image = img;
  }
  // 4a. The earlier version of each file cropped in place, portrait or original, to be looked at.
  const saveVersion = async (title, v) => {
    if (!v?.thumb) return null;
    const img = path.join(cache, 'img', crypto.createHash('sha1').update(title + ' ' + v.at).digest('hex').slice(0, 16) + '-v.jpg');
    if (!fs.existsSync(img)) fs.writeFileSync(img, Buffer.from(await (await get(v.thumb)).arrayBuffer()));
    return img;
  };
  const versionImages = {};
  for (const t of [...titles, ...originals]) {
    const v = inPlaceCrop(t in hist ? hist[t] : info[t]?.history);
    if (v) versionImages[t] = await saveVersion(t, v);
  }
  // 4b. Mass deletion requests of each account's uploads, and how each was closed.
  const accounts = [...new Set(entries.flatMap(([, s]) => [s.uploader, ...(s.author_accounts || []), found[s.title] && info[found[s.title].title]?.first])
    .filter(Boolean).map(u => u.replace(/^User:/i, '').trim()))].sort();
  const deletions = {};
  for (const part of chunks(accounts, 50)) {
    const r = await query('dr', {action: 'query', titles: part.map(u => 'Commons:Deletion requests/Files uploaded by ' + u).join('|'), prop: 'revisions', rvprop: 'content', rvslots: 'main'});
    for (const u of part) {
      const p = resolve(r, 'Commons:Deletion requests/Files uploaded by ' + u);
      if (!p || p.missing) continue;
      const w = p.revisions?.[0]?.slots?.main?.content || '';
      const closed = /\{\{\s*delh\s*\}\}/i.test(w);
      const outcome = !closed ? 'open' : /'''\s*deleted|\bdeleted\s*:|\{\{\s*vd\s*\}\}|\{\{\s*deleted\s*\}\}/i.test(w) ? 'deleted' : /'''\s*kept|\bkept\s*:|\{\{\s*vk\s*\}\}/i.test(w) ? 'kept' : 'closed';
      const reason = text((w.match(/=+[^\n]*=+\s*\n([\s\S]*?)(?:\n\*|\n\n|$)/) || [])[1] || '').slice(0, 200);
      deletions[u] = {page: p.title, outcome, reason: redact(reason)};
    }
  }
  // Each account with its role: the author (it claims the picture as its own: the author field links it or names it), or
  // only the uploader of someone else's picture.
  const plainName = x => (x || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const isAuthor = (u, author, links = []) => links.some(a => plainName(a) === plainName(u)) || (!!plainName(author) && (plainName(author) === plainName(u) || plainName(author).startsWith(plainName(u)) && plainName(u).length >= 4));
  const accountDeletions = (list, author, links) => list.filter(Boolean).map(u => u.replace(/^User:/i, '').trim()).filter((u, k, a) => deletions[u] && a.indexOf(u) === k)
    .map(u => ({account: u, role: isAuthor(u, author, links) ? 'author' : 'uploader', ...deletions[u]}));
  // 5. The records.
  const sheet = [];
  for (const [f, s] of entries) {
    const dels = accountDeletions([s.uploader, ...(s.author_accounts || [])], s.author, s.author_accounts || []);
    if (dels.length) s.uploader_deletions = dels; else delete s.uploader_deletions;
    const n = found[s.title], ext = external(own[s.title]);
    s.history = compact(hist[s.title] || []);
    const cited = [...citedSources(own[s.title]), ...(n && info[n.title]?.page?.imageinfo?.[0] ? outsideUrls((info[n.title].page.imageinfo[0].extmetadata?.Credit?.value || '').replace(/&amp;/g, '&')) : [])];
    s.source_urls = [...new Set(cited)];
    const earlier = inPlaceCrop(hist[s.title]);
    if (earlier) s.in_place = versionRecord(earlier); else delete s.in_place;
    if (earlier) sheet.push({file: f, person: s.person, original: s.title + ' (version of ' + earlier.at + ')', image: versionImages[s.title] || null, in_place: true});
    // A crop made in place, with no other file named: its earlier version, on the same page, is its original.
    const inPlace = () => { s.original = {title: s.title, how: 'an earlier version of the same file (cropped in place)', exists: true, version: versionRecord(earlier), author: s.author, credit: s.credit, description: s.description, categories: s.categories, uploader: earlier.user};
      delete s.original_external; delete s.original_external_review; delete s.original_none; };
    const outside = () => { s.original = null; if (ext) { s.original_external = ext; s.original_external_review = flickrReview(own[s.title], s.categories); } else { delete s.original_external; delete s.original_external_review; }
      if (!ext && n && n.guessed) s.original_none = 'no Commons original named, and none under the title without its crop mark'; else delete s.original_none; };
    if (!n) { if (earlier && !ext) inPlace(); else outside(); continue; }
    const o = info[n.title], p = o.page, i = p?.imageinfo?.[0], m = i?.extmetadata || {};
    const exists = !!(p && !p.missing && i);
    if (!exists && n.guessed && !o.deleted) { if (earlier && !ext) inPlace(); else outside(); continue; }
    s.original = {title: p?.title || n.title, how: n.how, exists, ...(exists ? {} : {deleted: o.deleted || null}),
      ...(exists ? {author: text(m.Artist?.value), credit: redact(text(m.Credit?.value)), description: redact(text(m.ImageDescription?.value)), license: text(m.LicenseShortName?.value),
        categories: p.categories || [], uploader: o.first, ...(accountDeletions([o.first], text(m.Artist?.value)).length ? {uploader_deletions: accountDeletions([o.first], text(m.Artist?.value))} : {}),
        history: compact(o.history || []), ...(inPlaceCrop(o.history) ? {in_place: versionRecord(inPlaceCrop(o.history))} : {})} : {})};
    delete s.original_external; delete s.original_external_review; delete s.original_none;
    if (exists && inPlaceCrop(o.history)) sheet.push({file: f, person: s.person, original: n.title + ' (version of ' + inPlaceCrop(o.history).at + ')', image: versionImages[n.title] || null, in_place: true});
    sheet.push({file: f, person: s.person, original: s.original.title, image: o.image || null, in_place: false});
  }
  // The check date is the calendar date (the maintainer's) of the run that read the network; a rerun from the cache keeps it.
  const stamp = path.join(cache, 'checked.json');
  if (requests || !fs.existsSync(stamp)) fs.writeFileSync(stamp, JSON.stringify({date: new Date().toLocaleDateString('en-CA')}));
  file.originals_checked = JSON.parse(fs.readFileSync(stamp, 'utf8')).date;
  fs.writeFileSync(SCREENED, JSON.stringify(file, null, 1) + '\n');
  fs.writeFileSync(path.join(cache, 'sheet.json'), JSON.stringify(sheet, null, 1));
  const recs = entries.map(([, s]) => s), area = v => v.width * v.height;
  const byName = recs.filter(s => s.original && !s.original.version), byHistory = recs.filter(s => s.in_place), material = byHistory.filter(s => area(s.in_place) >= 1.1 * area(s.history[0]));
  console.log('portraits ' + entries.length + ' (shipped and refused); crops of another Commons file, found by its named source: ' + byName.length + ' (' + byName.filter(s => !s.original.exists).length + ' deleted); '
    + 'crops found by the upload history (an earlier, larger version of the same file): ' + byHistory.length + ' (' + material.length + ' at least 10 % larger, ' + byHistory.filter(s => s.original && !s.original.version).length + ' also with a named source); '
    + 'originals cropped in place: ' + recs.filter(s => s.original?.in_place).length + ' of ' + new Set(byName.filter(s => s.original.exists).map(s => s.original.title)).size + '; outside sources ' + recs.filter(s => s.original_external).length
    + '; accounts checked for mass deletion requests ' + accounts.length + ' (' + Object.keys(deletions).length + ' with one); images to view ' + sheet.length + '; network requests ' + requests);
}
main().catch(e => { console.error(e); process.exit(1); });
