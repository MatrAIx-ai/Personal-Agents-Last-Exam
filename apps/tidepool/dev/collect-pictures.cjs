#!/usr/bin/env node
'use strict';
// Collects Tidepool's pictures from Wikimedia Commons: a portrait of every artist of the delivered seeds that has a free
// photograph (gui/public/img/r/<artist id>.jpg, 256x256), a photograph for each of the four real podcasts
// (s/<show id>.jpg, 480x480), gui/public/img/credits.json (Commons page, author, licence, subject and collection date of
// every file, and the person a portrait shows) and gui/public/img/index.json (the file and alt text of every artist, album
// and show that has a picture). An artist's candidates are its Wikidata images (P18, in data/real/music.json), in order. An
// album shows its artist's portrait (album covers are copyrighted and never used); an artist without an accepted portrait,
// and its albums, have no entry, and the GUI shows initials. A real show gets a photograph chosen for its subject (SHOWS
// below), never its cover art: NASA's covers carry the NASA insignia, and Hacker Public Radio's is a logo with no named
// author. The four synthetic shows keep the photographs collected for them on 2026-12-06 (KEPT below; their files stay), and
// the two pages with a photograph of their own (p/: the Family plan page's promo card and the plan chooser's hero, collected
// on 2026-12-24) keep their files, credits and index.json entries ("promos") as they are, with their subject and alt text
// from descriptions.json.
// Allowed licences: CC0, public domain, CC BY, CC BY-SA, with a named author; no NC, ND, GFDL-only or fair-use file, and no
// file Commons marks with a restriction (personality rights, trademark, insignia). No Commons file is used twice. A portrait
// is a photograph of the artist, never a frame of a video or a screenshot: a strict screen refuses a file with any category
// naming YouTube, Vimeo, video, screenshots, screen captures, stills or frames, a credit (source), author or description
// naming YouTube, Vimeo, a screenshot, a screen capture, a video still or "from the video", a title naming a vlog, video,
// screenshot, still or stream, and an author that is a channel or broadcaster account. Nor is it a publicity, promotional,
// press or official photograph, a file credited to a record label, management, an agency or a company, or a logo, drawing,
// poster, album cover, montage or screenshot. A file is refused when its description, credit, author, permission or any
// category (hidden ones too) says PR, press, press kit, management, agency, promo or promotional, publicity, label,
// unidentified, unknown or anonymous, Divulgação or divulgación, Pressefoto, presse, conferenza stampa or "shot for", names
// an agency or company after "photo by" or "Foto:", or calls the picture AI-generated; when it is in a maintenance
// category (a deletion request, a copyright violation, a missing licence, permission, author or source); when its
// authorship is not clear (an "Own work" claimed by an uploader who is not its author, or a source that is neither own
// work, traceable, nor confirmed by a VRT ticket); when the artist uploaded it (the uploader or author is the artist or the artist's
// account, or it is a self-portrait or selfie); when a category or its description shows a mascot; and when Commons does
// not confirm the subject: the title, a category or the description must name the artist (its seed name, or a Wikidata
// label or alias of its item). Every shipped file was looked at on contact sheets: dev/pictures/descriptions.json says
// what each shows (its alt text) and which field confirmed the subject, dev/pictures/rejected.json lists the files refused
// on review, by eye or by a rule, with the reason (another person as the main figure, a second face, one member of a band,
// a private person named, text or a logo in frame), which are never assigned, and dev/pictures/crops.json moves or
// tightens the square crop of a photograph whose subject is off centre, beside a second face or framed by a third party's
// lettering or logo (the act's own name or logo on stage is allowed). A self-published portrait (an own-work upload by its
// author's account, no other photographer named) is used only when the review recorded that it is not a posed studio or
// plain-backdrop portrait, which cannot be told from a publicity shot. A refusal is keyed by Commons title, or by page ID
// when the title names a private person, or by artist when its Wikidata item is someone else. dev/pictures/screened.json
// keeps the Commons metadata every portrait was screened on, so dev/check-pictures.cjs can screen it again with the same
// rules (dev/pictures/screen.cjs).
// Downloads go to a cache folder outside the repository (PICTURE_CACHE, default <tmp>/tidepool-pictures) and are never
// committed; only the resized JPEGs are. A re-run with the cache filled needs no network.
// Only concert, event and candid photographs are kept: each shipped portrait's review records its kind in
// descriptions.json (`kind`), and a posed or studio portrait, a promotional series or a commissioned shot is refused; a
// VRT-permission file is kept only as a concert or event photograph.
// A network run with --live fetches every candidate's categories again before screening (a deletion request may be new)
// and records that date in dev/pictures/screened.json; a run without it reuses the cache and writes the same files.
// It also refuses an organisation's own photograph (a government, a city, a presidency, a conference, a cultural association;
// a US government documentary photograph of a public event is kept) and a picture whose credited author appears in it, and
// never assigns a file kept in screened.json `refused` (refused before, by a rule or on review). Crops are judged by their
// originals in a second step: run dev/pictures/originals.cjs after this script, then dev/check-pictures.cjs.
// Usage: node dev/collect-pictures.cjs [--live]   (from apps/tidepool; macOS `sips` converts, resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const cache = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'tidepool-pictures');
fs.mkdirSync(path.join(cache, 'q'), {recursive: true}); fs.mkdirSync(path.join(cache, 'raw'), {recursive: true});
const UA = 'Tidepool-picture-collector/2.0 (+https://github.com/byshail)';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const COLLECTED = '2026-12-14';
const SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc';
// Output sizes, and the file size a JPEG's quality is stepped down to reach (the check's hard limit is higher).
const PORTRAIT = {size: 256, width: 500, bytes: 20 * 1024}, SHOW = {size: 480, width: 960, bytes: 60 * 1024};

// ---------- records ----------
const SEEDS = ['data/evaluation/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json'];
const artists = new Map(), albums = new Map(), shows = new Map();
for (const file of SEEDS) {
  const seed = read(file);
  for (const a of seed.artists) if (!artists.has(a.artist_id)) artists.set(a.artist_id, a.name);
  for (const a of seed.albums) if (!albums.has(a.album_id)) albums.set(a.album_id, a.artist_id);
  for (const s of seed.shows) if (!shows.has(s.show_id)) shows.set(s.show_id, s.title);
}
// An artist's record in data/real/music.json: the ten part artists by their part, every other by its MusicBrainz ID.
const MUSIC = new Map(read('data/real/music.json').artists.map(a => [a.part ? 'art-' + a.part : 'art-' + a.mbid.slice(0, 8), a]));

// The real shows' photographs, chosen by eye: public domain NASA photographs with no NASA insignia in view, and for Hacker
// Public Radio a microphone with no maker's name.
const SHOWS = {
  'show-fieldnotes': 'File:International Space Station after undocking of STS-132.jpg', // Houston We Have a Podcast
  'show-harborhours': 'File:The Earth seen from Apollo 17.jpg', // NASA's Curious Universe
  'show-lanternledger': 'File:Apollo 11 Launch - GPN-2000-000630.jpg', // Small Steps, Giant Leaps
  'show-staticsignal': 'File:Microphone (Unsplash).jpg', // Hacker Public Radio
};
// The synthetic shows' photographs, collected on 2026-12-06 for the kind of subject each title suggests. Their files in s/
// are kept as they are; their credits are carried over from here.
const KEPT = {
  'show-bedtimebramble': {title: 'Hedgehog among leaves.jpg', source_url: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/143007807', author: 'Matteo.Valerio',
    license: 'CC BY-SA 4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0'},
  'show-kettletheory': {title: 'Wasserkessel01.jpeg', source_url: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/1809744', author: 'Markus Schweiss',
    license: 'CC BY-SA 3.0', license_url: 'https://creativecommons.org/licenses/by-sa/3.0/'},
  'show-loudlibrary': {title: 'Bookshelves in Faculty of Arts Library, Chulalongkorn University.jpg', source_url: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/77183950',
    author: 'Geonuch', license: 'CC BY-SA 4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0'},
  'show-overtimealmanac': {title: 'Stopwatch, 1810201155, ako.jpg', source_url: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/74103864', author: 'Ansgar Koreng',
    license: 'CC BY-SA 4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0'},
};
const KEPT_ON = '2026-12-06';

// ---------- reviewed and refused files ----------
const DESCRIPTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/descriptions.json'), 'utf8')).titles;
const describe = title => DESCRIPTIONS[title]?.description || null;
const REJECTED = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/rejected.json'), 'utf8')).titles;
const CROPS = JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/crops.json'), 'utf8')).titles;

// ---------- polite, cached requests ----------
// At most about one request a second to Commons and its file servers, waiting longer when asked to (429, 5xx).
let requests = 0, last = 0;
async function get(url, init = {}) {
  for (let attempt = 0; ; attempt++) {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now(); requests++;
    let res = null;
    try { res = await fetch(url, {...init, headers: {'User-Agent': UA, ...(init.headers || {})}}); } catch (e) { if (attempt >= 5) throw e; await sleep(5000 * (attempt + 1)); continue; }
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && attempt < 6) { await sleep(Math.max(1000 * Number(res.headers.get('retry-after') || 0), 10000 * (attempt + 1))); continue; }
    throw Error('HTTP ' + res.status + ' from ' + url);
  }
}
async function api(params) {
  const res = await get('https://commons.wikimedia.org/w/api.php', {method: 'POST', headers: {Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({format: 'json', formatversion: '2', ...params})});
  const body = await res.json();
  if (body.error) throw Error('Commons: ' + body.error.info);
  return body;
}
const chunks = (list, n) => Array.from({length: Math.ceil(list.length / n)}, (_, i) => list.slice(i * n, i * n + n));
const ENTITIES = {amp: '&', quot: '"', apos: '\'', lt: '<', gt: '>', nbsp: ' '};
const text = s => (s || '').replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_, e) => (e[0] === '#' ? String.fromCodePoint(parseInt(e.replace(/^#x?/i, ''), /^#x/i.test(e) ? 16 : 10))
  : ENTITIES[e.toLowerCase()] ?? ' ')).replace(/\s+/g, ' ').trim();

// ---------- Commons ----------
// A frame of a video (an interview, a music video, a broadcast) is not a photograph: a file Commons files under a YouTube or
// Vimeo category, or whose credit points to a video, is not used.
const VIDEO_CATEGORIES = ['Category:Still images of YouTube videos', 'Category:Images from YouTube', 'Category:Videos from Vimeo', 'Category:Images from Vimeo',
  'Category:Still images of Vimeo videos'];
// (and a category of frames taken from some channel's videos, such as "Images from Vlogbrothers videos").
const VIDEO_CATEGORY = /\b(images|stills?|frames?|screenshots?) (from|of) [^|]*\bvideos?\b/i;
const VIDEO_TEXT = /youtube\.com|youtu\.be|vimeo\.com|\bYouTube\b|\bVimeo\b|\bfrom the video\b|\bat \d{1,2}:\d{2},|\bv[íi]deo do programa\b|\bcaptura de v[íi]deo\b|\bscreenshot\b|\bscreen ?cap/i;
// File description, licence, author and categories of every title, with a thumbnail `width` pixels wide. Commons is asked
// only for titles not yet in the cache, 50 to a request, and each title's answer is cached on its own.
async function fileInfo(titles, width) {
  const cached = t => path.join(cache, 'q', 'file' + width + '-' + crypto.createHash('sha1').update(t).digest('hex').slice(0, 16) + '.json');
  for (const part of chunks([...new Set(titles)].sort().filter(t => !fs.existsSync(cached(t))), 50)) {
    const j = await api({action: 'query', titles: part.join('|'), redirects: '1', prop: 'imageinfo|categories', clcategories: VIDEO_CATEGORIES.join('|'), cllimit: 'max',
      iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(width), iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Credit|ImageDescription|Restrictions|Categories'});
    if (j.continue) throw Error('Commons answered a batch in part');
    // The page each title is answered by: Commons normalizes a title and follows a renamed file's redirect.
    const norm = new Map((j.query?.normalized || []).map(x => [x.from, x.to])), moved = new Map((j.query?.redirects || []).map(x => [x.from, x.to]));
    const pages = new Map((j.query?.pages || []).map(p => [p.title, p]));
    for (const t of part) { const n = norm.get(t) || t; fs.writeFileSync(cached(t), JSON.stringify(pages.get(moved.get(n) || n) || {title: t, missing: true})); }
  }
  const info = new Map();
  for (const t of new Set(titles)) {
    const p = JSON.parse(fs.readFileSync(cached(t), 'utf8')), i = p.imageinfo?.[0];
    if (!i) continue;
    const m = i.extmetadata || {}, credit = text(m.Credit?.value);
    info.set(t, {title: p.title, pageid: p.pageid, source: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/' + p.pageid, url: i.thumburl, w: i.width, h: i.height,
      mime: i.mime, author: tidy(text(m.Artist?.value)), license: text(m.LicenseShortName?.value),
      license_url: (text(m.LicenseUrl?.value) || '').replace(/^http:\/\//, 'https://') || null, credit, description: text(m.ImageDescription?.value), artist: text(m.Artist?.value),
      // The accounts the author field links to (User: pages), to tell whether the uploader is the author.
      authorAccounts: [...new Set([...(m.Artist?.value || '').matchAll(/User:([^"&?#<|\]]+)/g)].map(x => decodeURIComponent(x[1]).replace(/_/g, ' ').replace(/ \(page does not exist\)$/, '').trim()))],
      categories: text(m.Categories?.value), restricted: text(m.Restrictions?.value),
      video: (p.categories || []).length > 0 || VIDEO_TEXT.test(credit) || VIDEO_TEXT.test(text(m.Artist?.value)) || VIDEO_CATEGORY.test(text(m.Categories?.value))});
  }
  return info;
}
// Every category of every title (hidden ones too), cached per title like fileInfo; a long list comes in parts.
async function allCategories(titles) {
  const cached = t => path.join(cache, 'q', 'cats-' + crypto.createHash('sha1').update(t).digest('hex').slice(0, 16) + '.json');
  for (const part of chunks([...new Set(titles)].sort().filter(t => !fs.existsSync(cached(t))), 50)) {
    const found = new Map(), norm = new Map(), moved = new Map();
    for (let next = {}; next;) {
      const j = await api({action: 'query', titles: part.join('|'), redirects: '1', prop: 'categories', cllimit: 'max', ...next});
      for (const x of j.query?.normalized || []) norm.set(x.from, x.to);
      for (const x of j.query?.redirects || []) moved.set(x.from, x.to);
      for (const pg of j.query?.pages || []) found.set(pg.title, [...(found.get(pg.title) || []), ...(pg.categories || []).map(c => c.title)]);
      next = j.continue || null;
    }
    for (const t of part) { const n = norm.get(t) || t; fs.writeFileSync(cached(t), JSON.stringify(found.get(moved.get(n) || n) || [])); }
  }
  return new Map([...new Set(titles)].map(t => [t, JSON.parse(fs.readFileSync(cached(t), 'utf8'))]));
}
// Pages of titles not yet in the cache, 50 to a request (following continuations, whose parts are merged), each cached
// on its own as `kind`.
const keyed = (kind, key) => path.join(cache, 'q', kind + '-' + crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '.json');
const merge = (a, b) => (a ? {...a, ...b, imageinfo: [...(a.imageinfo || []), ...(b.imageinfo || [])]} : b);
async function pages(kind, titles, params) {
  for (const part of chunks([...new Set(titles)].sort().filter(t => !fs.existsSync(keyed(kind, t))), 50)) {
    const found = new Map(), norm = new Map(), moved = new Map();
    for (let next = {}; next;) {
      const j = await api({action: 'query', titles: part.join('|'), redirects: '1', ...params, ...next});
      for (const x of j.query?.normalized || []) norm.set(x.from, x.to);
      for (const x of j.query?.redirects || []) moved.set(x.from, x.to);
      for (const p of j.query?.pages || []) found.set(p.title, merge(found.get(p.title), p));
      next = j.continue || null;
    }
    for (const t of part) { const n = norm.get(t) || t; fs.writeFileSync(keyed(kind, t), JSON.stringify(found.get(moved.get(n) || n) || {title: t, missing: true})); }
  }
  return new Map([...new Set(titles)].map(t => [t, JSON.parse(fs.readFileSync(keyed(kind, t), 'utf8'))]));
}
// Who first uploaded each file (the oldest entry of its upload history), and its permission statement (a VRT ticket).
const uploaders = async titles => new Map([...await pages('uploads', titles, {prop: 'imageinfo', iiprop: 'user|timestamp', iilimit: 'max'})]
  .map(([t, p]) => [t, (p.imageinfo || []).slice().sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1))[0]?.user || null]));
const permissions = async titles => new Map([...await pages('permission', titles, {prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'Permission'})]
  .map(([t, p]) => [t, text(p.imageinfo?.[0]?.extmetadata?.Permission?.value) || null]));
// Every label and alias of each Wikidata item, in every language, cached per item.
async function wikidataNames(items) {
  for (const part of chunks([...new Set(items)].filter(Boolean).sort().filter(q => !fs.existsSync(keyed('wd', q))), 50)) {
    const j = await (await get('https://www.wikidata.org/w/api.php?' + new URLSearchParams({action: 'wbgetentities', format: 'json', ids: part.join('|'), props: 'labels|aliases'}),
      {headers: {Accept: 'application/json'}})).json();
    if (j.error) throw Error('Wikidata: ' + j.error.info);
    for (const q of part) {
      const e = j.entities?.[q] || Object.values(j.entities || {}).find(x => x.redirects?.from === q) || {};
      fs.writeFileSync(keyed('wd', q), JSON.stringify([...new Set([...Object.values(e.labels || {}).map(x => x.value), ...Object.values(e.aliases || {}).flat().map(x => x.value)])].sort()));
    }
  }
  return new Map([...new Set(items)].filter(Boolean).map(q => [q, JSON.parse(fs.readFileSync(keyed('wd', q), 'utf8'))]));
}
// The screening rules, shared with dev/check-pictures.cjs.
const {frame, words, maintenance, unclearAuthor, kindRefusal, confirmation, own, selfPublished, MASCOT, ALLOWED, FORBIDDEN, unnamed, NOT_PHOTO, PROMO, PRESS_TITLE, AGENCY_CREDIT, LABEL, opening,
  organisation, authorInFrame, madeFor} = require('./pictures/screen.cjs');
// The files refused before (by a rule or on review), with their Commons records; kept when screened.json is written again.
const PREVIOUS = fs.existsSync(path.join(__dirname, 'pictures/screened.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'pictures/screened.json'), 'utf8')) : {};
const REFUSED_BEFORE = PREVIOUS.refused || {};
// An author as Commons gives it, tidied: a transferred file's original uploader, a talk-page link or a web address after
// the name, stray quotes; and a few written out by hand (AUTHORS).
const AUTHORS = {
  'Erika_Rodriguez (Kika, a Major staff(owner, regarding to http://about.me/erikarodriguez ) of Retornoanime.com, see http://retornoanime.com/staff and http://about.me/erikarodriguez )': 'Erika Rodriguez (Kika)',
  'KSR . Jappy-Kontakt zum Urheber: http://www.jappy.de/user/ksc_rob . (Transfered by bynk /Original uploaded by KSR )': 'KSR',
  'Momoka_Ariyasu.jpg : Dj ph from Paris, France derivative work: Crisco 1492': 'Dj ph from Paris, France (derivative work: Crisco 1492)',
  'commons: Lilly M pl.wiki: Lilly M real name: Małgorzata Miłaszewska': 'Małgorzata Miłaszewska (Lilly M)', 'Lilly M real name: Małgorzata Miłaszewska': 'Małgorzata Miłaszewska (Lilly M)',
  '[Tycho] talk , http://shansov.net': 'Tycho', '© David Conger :: davidconger.com': 'David Conger',
  'オリジナル版提供: pienmappy 複製アップロード: Lun Mer Ven': 'pienmappy (uploaded by Lun Mer Ven)',
  'No machine-readable author provided. Wiki05 assumed (based on copyright claims).': 'Wiki05 (presumed)',
  'Danny Choo (far right on original image, site owner of culturejapan.jp) from Tokyo, Japan': 'Danny Choo',
  'Michaeldamienpremiere1990.jpg : Alan Light derivative work: Nesnad ( talk )': 'Alan Light (derivative work: Nesnad)',
  'Марина Туманова/Marina Tumanova instagram.com/marina.tuman0v': 'Марина Туманова (Marina Tumanova)',
  'Flick user Scott Sandars Original uploader was P4k at en.wikipedia .': 'Scott Sandars (uploaded by P4k at en.wikipedia)'};
const tidy = a => AUTHORS[a] || a.replace(/^(?:the )?original uploader was (.+?) at (.+?)\s*\.?$/i, '$1 ($2)').replace(/\s*\(\s*talk\s*\)/gi, '')
  .replace(/[,\s]*\(?\s*https?:\/\/\S*\s*\)?/g, '').replace(/^["\s]+|["\s]+$/g, '').slice(0, 160) || 'Unknown';
// Why a file is not used for an artist with these `names` (none for a show), or null.
function refusal(file, i, used, names = []) {
  if (!i) return 'missing on Commons';
  if (!ALLOWED.test(i.license) || FORBIDDEN.test(i.license) || unnamed(i.author, i.license)) return 'licence or author';
  if (i.restricted) return 'restricted (' + i.restricted + ')';
  if (i.video) return 'frame of a video or a screenshot';
  let why = frame(i);
  if (why) return 'frame of a video or a screenshot (' + why + ')';
  if (names.length && (why = maintenance(i))) return 'in a maintenance category (' + why.replace(/^Category:/, '') + ')';
  if (names.length && (why = words(i))) return 'PR, press, publicity, label, agency, AI or unknown author (' + why + ')';
  if (names.length && (why = unclearAuthor(i))) return 'authorship not clear (' + why + ')';
  if (PROMO.test(i.title) || PRESS_TITLE.test(i.title) || PROMO.test(opening(i)) || PROMO.test(i.credit) || AGENCY_CREDIT.test(i.credit) || LABEL.test(i.author)) return 'publicity, label or agency';
  if (names.length && (why = own(i, names))) return 'the artist\'s own upload or a self-portrait (' + why + ')';
  if (names.length && [i.title, i.description, ...(i.allCategories || [])].some(x => MASCOT.test(x))) return 'a mascot or logo character';
  if (names.length && (why = organisation(i, i.license))) return 'an organisation\'s own photograph (' + why + ')';
  if (names.length && (why = authorInFrame(i))) return 'its credited author is in the picture (' + why + ')';
  if (names.length && (why = madeFor(i))) return 'made for a client or an outlet (' + why + ')';
  if (names.length && REFUSED_BEFORE[i.title]) return 'refused before (screened.json refused)';
  if (NOT_PHOTO.test(i.title.replace(/^File:/, '')) || NOT_PHOTO.test(opening(i))) return 'not a photograph';
  if (!/^image\/(jpeg|png|tiff)$/.test(i.mime) || !i.url || Math.min(i.w, i.h) < 200) return 'not a usable image';
  if (names.length && !confirmation(i, names)) return 'Commons does not name the artist';
  if (names.length && (why = selfPublished(i)) && DESCRIPTIONS[i.title]?.studio_portrait !== false) return 'a self-published studio portrait (' + why + ')';
  if (DESCRIPTIONS[i.title]?.third_party_text && typeof CROPS[i.title] !== 'object') return 'third-party text in frame, not cropped out';
  if (names.length && (why = kindRefusal(i, DESCRIPTIONS[i.title]?.kind))) return why;
  if (REJECTED[file] || REJECTED[i.title] || REJECTED['pageid:' + i.pageid]) return 'refused on review';
  if (used.has(i.title)) return 'used for another artist';
  return null;
}

// ---------- download, resize ----------
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const rawFile = (title, url) => path.join(cache, 'raw', slug(title).slice(0, 80) + '-' + crypto.createHash('sha256').update(title + ' ' + url.replace(/\?.*$/, '')).digest('hex').slice(0, 12)
  + (/\.png(\?|$)/i.test(url) ? '.png' : '.jpg'));
async function fetchRaw(i) {
  const raw = rawFile(i.title, i.url);
  if (!fs.existsSync(raw)) fs.writeFileSync(raw, Buffer.from(await (await get(i.url)).arrayBuffer()));
  return raw;
}
// Converts to sRGB, scales to cover a square and crops it. `anchor` places the crop along the longer side (0 top or left,
// 1 bottom or right); by default a tall photograph keeps its top (the face) and a wide one its centre. The JPEG quality
// steps down from 60 until the file is no larger than `bytes`.
const dimensions = file => { const probe = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString(); return [+/pixelWidth: (\d+)/.exec(probe)[1], +/pixelHeight: (\d+)/.exec(probe)[1]]; };
// A crop given as {left, top, size} first cuts that square region (fractions of the width, the height and the shorter
// side) out of the photograph, to frame a face away from lettering.
function square(raw, dest, {size, bytes}, place, portrait) {
  let anchor = place;
  if (place && typeof place === 'object') {
    const [w, h] = dimensions(raw), side = Math.round(place.size * Math.min(w, h)), region = path.join(cache, 'region.png');
    const top = Math.min(h - side - 1, Math.max(1, Math.round(place.top * h))), left = Math.min(w - side, Math.max(1, Math.round(place.left * w)));
    execFileSync('sips', ['-m', SRGB, '-s', 'format', 'png', '--cropOffset', String(top), String(left), '-c', String(side), String(side), raw, '--out', region], {stdio: 'ignore'});
    if (dimensions(region).join('x') !== side + 'x' + side) throw Error('sips did not cut a ' + side + 'px square out of ' + raw);
    raw = region; anchor = undefined;
  }
  const [pw, ph] = dimensions(raw), scale = Math.max(size / pw, size / ph);
  let rw = Math.max(size, Math.round(pw * scale)), rh = Math.max(size, Math.round(ph * scale));
  // A photograph within a pixel of square is scaled to the square outright.
  if (Math.max(rw, rh) - size < 2) rw = rh = size;
  const work = path.join(cache, 'work.png');
  execFileSync('sips', ['-m', SRGB, '-s', 'format', 'png', '-z', String(rh), String(rw), raw, '--out', work], {stdio: 'ignore'});
  const spare = Math.max(rw, rh) - size;
  // sips reads an offset of 0,0 as "centre" and leaves a crop that touches the bottom edge uncropped, so the offset stays
  // at least one pixel from either end.
  const at = Math.min(spare - 1, Math.max(1, anchor === undefined ? (rh > rw && portrait ? Math.round(0.075 * size) : Math.round(spare / 2)) : Math.round(spare * anchor)));
  const crop = spare > 0 ? ['--cropOffset', ...(rh > rw ? [String(at), '0'] : ['0', String(at)]), '-c', String(size), String(size)] : [];
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  for (let q = 60; ; q -= 5) {
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(q), ...crop, work, '--out', dest], {stdio: 'ignore'});
    if (fs.statSync(dest).size <= bytes || q <= 35) break;
  }
  fs.rmSync(work);
  if (dimensions(dest).join('x') !== size + 'x' + size) throw Error('sips did not make ' + dest + ' ' + size + 'x' + size);
}

async function main() {
  // Artists: their Wikidata images, best first; a wide photograph is fetched wider so its square crop is not enlarged.
  const plan = new Map([...artists.keys()].sort().map(id => [id, (MUSIC.get(id)?.images || []).map(f => 'File:' + f)]));
  const info = await fileInfo([...plan.values()].flat(), PORTRAIT.width);
  const wide = [...plan.values()].flat().filter(f => info.has(f) && info.get(f).w / info.get(f).h > PORTRAIT.width / PORTRAIT.size);
  const wider = await fileInfo(wide, SHOW.width);
  for (const f of wide) if (wider.has(f)) info.set(f, wider.get(f));
  const showInfo = await fileInfo(Object.values(SHOWS), SHOW.width);
  const known = [...plan.values()].flat().filter(f => info.has(f));
  // A network run with --live first fetches every candidate's categories again, so a deletion request or another
  // maintenance category added since the last run is seen; the date of that check goes into the screening record.
  const checked = path.join(cache, 'q', 'categories-checked.json');
  if (process.argv.includes('--live')) {
    for (const f of known.concat(Object.values(SHOWS))) fs.rmSync(keyed('cats', f), {force: true});
    fs.writeFileSync(checked, JSON.stringify({date: new Date().toISOString().slice(0, 10)}));
  }
  const categoriesChecked = fs.existsSync(checked) ? JSON.parse(fs.readFileSync(checked, 'utf8')).date : null;
  const categories = await allCategories(known.concat(Object.values(SHOWS)).filter(f => info.has(f) || showInfo.has(f)));
  for (const [f, list] of categories) (info.get(f) || showInfo.get(f)).allCategories = list;
  for (const [f, who] of await uploaders(known)) info.get(f).uploader = who;
  for (const [f, text] of await permissions(known)) info.get(f).permission = text;
  const items = await wikidataNames([...artists.keys()].map(id => MUSIC.get(id)?.wikidata));
  const namesOf = id => [...new Set([artists.get(id), MUSIC.get(id)?.name, ...(items.get(MUSIC.get(id)?.wikidata) || [])].filter(Boolean))];
  // Assign in artist order: the first acceptable image of each artist that no other artist has, and whose bytes differ.
  const used = new Set(), bytes = new Map(), portraits = new Map(), outcome = {}, without = {};
  for (const [id, files] of plan) {
    const tried = [];
    // An artist refused on review (its Wikidata item is someone else) has no portrait at all.
    if (REJECTED['artist:' + id]) { outcome[id] = {name: artists.get(id), tried: files.map(f => [f, 'refused on review'])}; without['refused on review'] = (without['refused on review'] || 0) + 1; continue; }
    for (const file of files) {
      const i = info.get(file);
      let why = refusal(file, i, used, namesOf(id));
      if (!why) {
        const h = sha(fs.readFileSync(await fetchRaw(i)));
        if (bytes.has(h)) why = 'same picture as ' + bytes.get(h); else { bytes.set(h, id); used.add(i.title); portraits.set(id, {...i, file}); }
      }
      tried.push([file, why]);
      if (!why) break;
    }
    outcome[id] = {name: artists.get(id), tried};
    if (!portraits.has(id)) { const why = files.length ? tried[0][1].replace(/^same picture as .*/, 'same picture as another artist').replace(/ \(.*$/, '') : 'no Wikidata image'; without[why] = (without[why] || 0) + 1; }
  }
  for (const [id, file] of Object.entries(SHOWS)) {
    const why = refusal(file, showInfo.get(file), used);
    if (why) throw Error('The photograph for ' + id + ' (' + file + ') is not usable: ' + why);
    used.add(showInfo.get(file).title);
  }
  for (const id of Object.keys(KEPT)) if (!fs.existsSync(path.join(out, 's', id + '.jpg'))) throw Error('Kept picture s/' + id + '.jpg is missing; restore it from git');
  const before = {credits: JSON.parse(fs.readFileSync(path.join(out, 'credits.json'), 'utf8')).pictures, promos: JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).promos || {}};
  for (const [file] of Object.values(before.promos)) if (!fs.existsSync(path.join(out, file)) || !before.credits[file]) throw Error('Kept picture ' + file + ' or its credit is missing; restore it from git');

  // Write: r/ is rebuilt, s/ keeps the synthetic shows' files, p/ the pages' photographs, and nothing else stays in the folder.
  for (const x of fs.readdirSync(out)) if (!['s', 'p', 'index.json', 'credits.json'].includes(x)) fs.rmSync(path.join(out, x), {recursive: true, force: true});
  for (const x of fs.readdirSync(path.join(out, 's'))) if (!KEPT[x.replace(/\.jpg$/, '')]) fs.rmSync(path.join(out, 's', x));
  const credits = {}, index = {schema: 'tidepool.pictures.v2', albums: {}, artists: {}, shows: {}, promos: {}}, screened = {};
  // The screening record keeps the Commons text as screened, with e-mail addresses written out of it.
  const redact = t => (t || '').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[e-mail address]');
  const credit = (i, extra) => ({title: i.title.replace(/^File:/, ''), source_url: i.source, author: i.author, license: i.license, license_url: i.license_url, collected: COLLECTED,
    from: 'Wikimedia Commons', subject: describe(i.title), ...extra});
  for (const [id, i] of portraits) {
    const key = 'r/' + id + '.jpg';
    square(await fetchRaw(i), path.join(out, key), PORTRAIT, CROPS[i.title], true);
    credits[key] = credit(i, {person: artists.get(id)});
    screened[key] = {title: i.title, artist_id: id, person: artists.get(id), names: namesOf(id), author: i.author, author_field: redact(i.artist), author_accounts: i.authorAccounts, uploader: i.uploader || null,
      credit: redact(i.credit), permission: redact(i.permission) || null, description: redact(i.description), categories: i.allCategories || [],
      scan: {forbidden_words: words(i), uploader_is_subject: own(i, namesOf(id)), video_frame: frame(i)}, subject_confirmed_by: confirmation(i, namesOf(id))};
    index.artists[id] = [key, (describe(i.title) || 'Not yet described') + ' (photograph)'];
  }
  for (const [id, a] of [...albums].sort(([x], [y]) => (x < y ? -1 : 1))) if (index.artists[a]) index.albums[id] = index.artists[a];
  for (const id of [...shows.keys()].sort()) {
    const key = 's/' + id + '.jpg';
    if (KEPT[id]) credits[key] = {...KEPT[id], collected: KEPT_ON, from: 'Wikimedia Commons', subject: describe('File:' + KEPT[id].title)};
    else if (SHOWS[id]) { const i = showInfo.get(SHOWS[id]); square(await fetchRaw(i), path.join(out, key), SHOW, CROPS[i.title], false); credits[key] = credit(i, {}); }
    else throw Error('No picture for show ' + id);
    index.shows[id] = [key, (credits[key].subject || 'Not yet described') + ' (photograph)'];
  }
  for (const [place, [file]] of Object.entries(before.promos)) {
    credits[file] = {...before.credits[file], subject: describe('File:' + before.credits[file].title)};
    index.promos[place] = [file, (credits[file].subject || 'Not yet described') + ' (photograph)'];
  }
  const sorted = Object.fromEntries(Object.entries(credits).sort(([x], [y]) => (x < y ? -1 : 1)));
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'tidepool.credits.v2',
    note: 'Every picture is a resized copy of a file on Wikimedia Commons, used under its licence: a portrait of a real artist (its Wikidata image), which its albums and songs show too, a photograph for a show (for the real podcasts, of their subject: the space station, the Earth, a launch, a microphone), or a photograph chosen for the Family plan or Change plan page. No album or podcast cover art is used.',
    pictures: sorted, texts: require('./text-credits.cjs').textCredits()}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  fs.writeFileSync(path.join(__dirname, 'pictures/screened.json'), JSON.stringify({schema: 'tidepool.picture-screening.v1',
    note: 'The Commons metadata each shipped portrait was screened on (author, author field, first uploader, credit, permission, description, every category), the names of its artist (seed name, Wikidata labels and aliases), the result of each screen (null when it passed) and the field that confirmed the subject. Written by dev/collect-pictures.cjs; dev/check-pictures.cjs screens it again with the rules of dev/pictures/screen.cjs. `refused` keeps the same record for every portrait refused on review or by a rule, so the rules can be run again on the files they refused.',
    categories_checked: categoriesChecked, pictures: screened, refused: REFUSED_BEFORE}, null, 1) + '\n');
  fs.writeFileSync(path.join(cache, 'outcome.json'), JSON.stringify(outcome, null, 1));
  console.log('wrote ' + portraits.size + ' artist portraits for ' + artists.size + ' artists (without: ' + JSON.stringify(without) + '), ' + Object.keys(index.albums).length + ' of '
    + albums.size + ' albums, ' + Object.keys(SHOWS).length + ' show photographs and ' + Object.keys(KEPT).length + ' kept, ' + Object.keys(index.promos).length + ' page photographs kept, credits.json and index.json; network requests: ' + requests);
}
main().catch(e => { console.error(e); process.exit(1); });
