#!/usr/bin/env node
'use strict';
// Maintainer script: rebuilds Dayline's real-news snapshot (data/real-news/ and its pictures, gui/public/real/) from
// public sources whose terms permit reuse. It is the only file in the package that opens a network connection, and
// nothing that tests, verifies or runs Dayline loads it (tests/business.test.cjs checks that).
//
//   DAYLINE_REFRESH_CONTACT='<contact URL>' node dev/refresh-real-news.cjs [--days 3] [--now ISO] [--raw DIR] [--dry-run]
//
// Run from the package directory, with network. Review `git diff --stat` and data/real-news/refresh-report.json before
// committing: that review is the reviewed refresh mode. The contact goes into the User-Agent, as Wikimedia requires; it
// is read from the environment only and never written to a file.
//
// The sources, limits and licence rules are in dev/real-news-sources.json. Every headline, byline and text is the
// source's own words with HTML or wiki markup removed; nothing is summarised or rewritten (INV-RN-01). An item whose
// fields cannot fit Dayline's limits without rewriting is dropped and reported. Pictures are taken only when their
// licence is free and stated (Wikimedia Commons) or the agency credits itself; every other edition gets a Dayline
// illustration, labelled as such. Validation runs on a temporary copy; on any failure nothing is replaced.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const CONFIG = require('./real-news-sources.json');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const short = value => sha256(value).slice(0, 10);
const iso = ms => new Date(ms).toISOString().replace(/\.000Z$/, 'Z');
const https = url => typeof url === 'string' && /^https:\/\/\S+$/.test(url);

// ---------- text: markup removed, never rewritten ----------
const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“'};
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? m);
const space = s => s.replace(/\s+/g, ' ').trim();
const stripHtml = s => space(decode(String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<br\s*\/?>|<\/p>/gi, ' ').replace(/<[^>]+>/g, ' ')));
function stripWiki(s) {
  let t = String(s).replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '');
  for (let i = 0; i < 5 && /\{\{[^{}]*\}\}/.test(t); i++) t = t.replace(/\{\{[^{}]*\}\}/g, '');
  t = t.replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '').replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '');
  return stripHtml(t).replace(/\s*\(\s*\)/g, '').replace(/\s+([.,;:])/g, '$1').trim();
}
// The first sentence, verbatim: it ends at '.', '!' or '?' before a capital, a digit or the end, but not after an
// initial ("J."), an initialism ("U.S.") or a common abbreviation ("Dr.", "Gen.").
const ABBREVIATION = /(?:\b[A-Z]\.){1,3}$|\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Inc|Ltd|Co|Corp|No|Gen|Sen|Rep|Gov|Lt|Col|Sgt|Capt|Prof|Rev|vs|Mt|Ft|Jan|Feb|Mar|Apr|Aug|Sept|Sep|Oct|Nov|Dec)\.$/;
function firstSentence(s) {
  for (const m of s.matchAll(/[.!?](?=\s+[A-Z0-9"“‘(]|$)/g)) {
    const head = s.slice(0, m.index + 1);
    if (m.index + 1 === s.length || !ABBREVIATION.test(head)) return head;
  }
  return s;
}
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

// ---------- feeds ----------
function rssItems(xml) {
  const tag = (block, name) => { const m = block.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i')); return m ? m[1] : null; };
  const attr = (el, name) => (el.match(new RegExp('\\s' + name + '="([^"]*)"', 'i')) || [])[1] ?? null;
  return [...String(xml).matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(([, b]) => {
    const media = b.match(/<media:content\b[^>]*?(?:\/>|>[\s\S]*?<\/media:content>)/i)?.[0] || null;
    const enclosure = b.match(/<enclosure\b[^>]*\/?>/i)?.[0] || null;
    const image = media && /medium="image"|type="image\//i.test(media) ? {url: decode(attr(media, 'url') || ''), credit: media.includes('<media:credit') ? stripHtml(tag(media, 'media:credit') || '') : null}
      : enclosure && /type="image\//i.test(enclosure) ? {url: decode(attr(enclosure, 'url') || ''), credit: null} : null;
    const raw = name => tag(b, name);
    return {title: raw('title'), link: raw('link') && stripHtml(raw('link')), guid: raw('guid') && stripHtml(raw('guid')),
      pubDate: raw('pubDate') && stripHtml(raw('pubDate')), updated: raw('atom:updated') && stripHtml(raw('atom:updated')),
      description: raw('description'), creator: raw('dc:creator') ?? raw('author'), image};
  });
}

// A Wikipedia Current events day page: bold headings, then bullets; a bullet that is only a link names the topic of the
// bullets under it, and an item cites its news reports as external links.
function portalItems(wikitext, headings) {
  const items = [], topics = [];
  let heading = null;
  for (const line of String(wikitext).replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const h = line.trim().match(/^'''([^']+)'''$/) || line.trim().match(/^;\s*(.+)$/);
    if (h) { heading = h[1].trim().toLowerCase(); topics.length = 0; continue; }
    const b = line.match(/^(\*+)\s*(.*)$/);
    if (!b) continue;
    const depth = b[1].length, body = b[2];
    const cited = [...body.matchAll(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g)].map(([, url, label]) => ({publisher: stripWiki(label).replace(/^[("']+|[)"']+$/g, ''), url}));
    const words = stripWiki(body.replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g, ''));
    const link = (body.match(/\[\[([^\]|#]+)/) || [])[1];
    // Every portal item cites at least one report; a bullet without a citation names the topic of the bullets under it.
    if (!cited.length) { topics[depth] = link ? link.trim() : words || null; topics.length = depth + 1; continue; }
    if (!words) continue;
    const topic = topics.slice(0, depth).reverse().find(Boolean) || (link ? link.trim() : null);
    items.push({heading, front: headings[heading] || null, topic, cited, text: words});
  }
  return items;
}

// ---------- pictures ----------
function sniff(bytes) {
  const b = Buffer.from(bytes), u16 = o => b.readUInt16BE(o), u32 = o => b.readUInt32BE(o);
  if (b.length > 24 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return {mime: 'image/png', ext: 'png', width: u32(16), height: u32(20)};
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let o = 2; o + 9 < b.length;) {
      if (b[o] !== 0xff) return null;
      const marker = b[o + 1], len = u16(o + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return {mime: 'image/jpeg', ext: 'jpg', width: u16(o + 7), height: u16(o + 5)};
      o += 2 + len;
    }
    return null;
  }
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return {mime: 'image/webp', ext: 'webp', width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3)};
    if (kind === 'VP8 ') return {mime: 'image/webp', ext: 'webp', width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff};
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return {mime: 'image/webp', ext: 'webp', width: 1 + (v & 0x3fff), height: 1 + ((v >> 14) & 0x3fff)}; }
  }
  return null;
}
// A Commons author line as plain text: user-page and talk links removed. A line that does not name an author plainly, or
// that mentions copyright, is "unclear" and the file is not taken.
const UNCLEAR = /copyright|no machine-readable author|unknown author|author unknown|assumed|see file history|see below/i;
const credit = html => space(stripHtml(String(html).replace(/<a[^>]*\/wiki\/User_talk:[^>]*>[\s\S]*?<\/a>/gi, '')).replace(/\(\s*(talk|discussion|contribs)?\s*\)/gi, '')
  .replace(/\(\s*\)/g, '')).replace(/^(.+?) \( ?\1 ?\)$/, '$1').replace(/\s+,/g, ',');
// Scenes for sections the evaluation pictures do not have, and neutral ones for real sports summaries: the evaluation
// sports scenes show the fictional Harbor City Gulls, and a real summary may be about any sport. No scene here draws words.
const REAL_MOTIFS = {science: ['forestRiver', 'snowSurvey'], health: ['townHall', 'picnicPark'], sports: ['festival', 'picnicPark']};

// ---------- the refresh ----------
async function refresh({fetch: get, now: nowArg, days, previous, out, raw = null, dryRun = false, contact = null, interval = CONFIG.limits.request_interval_ms, log = () => {}}) {
  // Whole seconds: every time the snapshot writes has the form 2026-12-03T20:52:18Z.
  const L = CONFIG.limits, nowMs = Math.floor(Date.parse(nowArg) / 1000) * 1000, now = iso(nowMs);
  if (!Number.isFinite(nowMs)) throw Error('--now must be a date-time');
  const report = {refreshed_at: now, requests: [], kept: {}, dropped: [], images: {accepted: [], rejected: []}};
  // Commons files a reviewer declined (dev/real-news-sources.json, blocked_commons_files): never taken again.
  const BLOCKED = new Map((CONFIG.blocked_commons_files || []).map(b => [b.file, b.reason]));
  let last = 0;
  async function fetchOnce(url, binary) {
    for (let attempt = 0; ; attempt++) {
      const wait = last + interval - Date.now();
      if (wait > 0) await new Promise(done => setTimeout(done, wait));
      last = Date.now();
      try {
        const res = await get(url, {headers: {'User-Agent': 'Dayline-refresh/1.0' + (contact ? ' (+' + contact + ')' : ''), Accept: binary ? 'image/*' : '*/*'},
          signal: AbortSignal.timeout ? AbortSignal.timeout(L.timeout_ms) : undefined});
        const body = Buffer.from(await res.arrayBuffer());
        report.requests.push({url, status: res.status, bytes: body.length, sha256: sha256(body)});
        if (raw) fs.writeFileSync(path.join(raw, short(url) + (binary ? '.bin' : '.txt')), body);
        if (!res.ok) throw Object.assign(Error('HTTP ' + res.status), {status: res.status});
        return binary ? body : body.toString('utf8');
      } catch (e) {
        if (!e.status) report.requests.push({url, status: null, error: e.message});   // no answer: timeout or connection error
        if (attempt >= L.retries || (e.status && e.status < 500 && e.status !== 429)) throw e;
      }
    }
  }
  const prev = previous || {outlets: [], stories: [], editions: [], front_pages: [], reading_history: [], reading_list: []};
  const prevEditions = new Map(prev.editions.map(e => [e.edition_id, e]));
  const prevPictures = out && out.pictures && fs.existsSync(out.pictures) ? out.pictures : null;

  // 1. Fetch and normalise each source; a source that fails keeps its previous items.
  const fresh = [], payload = new Map(), failed = new Set(), dayPages = [];
  for (const src of CONFIG.sources) {
    if (src.unavailable) { report.dropped.push({source: src.id, item: '*', reason: 'not fetched: ' + src.unavailable}); continue; }
    try {
      if (src.kind === 'mediawiki-portal') {
        const pages = [];
        for (let d = 0; d < (days ?? src.days); d++) {
          const t = new Date(nowMs - d * 86400000), y = t.getUTCFullYear(), m = MONTHS[t.getUTCMonth()], day = t.getUTCDate();
          const title = src.day_page.replace('{year}', y).replace('{month}', m).replace('{day}', day);
          const url = src.feed_url + '?action=parse&format=json&formatversion=2&prop=wikitext%7Crevid&page=' + encodeURIComponent(title);
          const data = JSON.parse(await fetchOnce(url));
          if (!data.parse) { report.dropped.push({source: src.id, item: title, reason: 'no such day page'}); continue; }
          const revid = data.parse.revid, date = t.toISOString().slice(0, 10);
          report.requests.at(-1).revid = revid;
          const pageUrl = 'https://en.wikipedia.org/wiki/' + encodeURI(title.replace(/ /g, '_'));
          dayPages.push({title, url: pageUrl, revid, date});
          pages.push({title, url: pageUrl, revid, date, label: day + ' ' + m + ' ' + y, items: portalItems(data.parse.wikitext, src.headings)});
        }
        for (const p of pages) for (const it of p.items) {
          const key = p.title + '|' + (it.cited.length ? it.cited.map(c => c.url).sort().join(' ') : it.text);
          if (!it.front) { report.dropped.push({source: src.id, item: key, reason: 'heading not mapped: ' + it.heading}); continue; }
          const headline = firstSentence(it.text), cited = it.cited.filter(c => https(c.url) && c.publisher).slice(0, 5);
          fresh.push({src, key, headline, text: it.text, byline: src.byline, published_at: p.date + 'T00:00:00Z', date_precision: 'day', updated_at: null,
            url: p.url, cited, section: it.front, front: it.front, topic: it.topic,
            attribution: "From Wikipedia's Current events portal, " + p.label + ' (revision ' + p.revid + '), by Wikipedia contributors, under CC BY-SA 4.0. Changes: wiki markup and citation links removed; the first sentence is used as the headline.'});
          payload.set(key, [it.text]);
        }
      } else {
        const xml = await fetchOnce(src.feed_url);
        for (const item of rssItems(xml)) {
          const key = src.id + '|' + (item.guid || item.link || '');
          const title = stripHtml(item.title || ''), text = stripHtml(item.description || '') || title, author = item.creator ? stripHtml(item.creator) : null;
          const byline = src.byline_from && author ? author : src.byline;
          if (!byline) { report.dropped.push({source: src.id, item: key, reason: 'no author (required for the credit)'}); continue; }
          if (!https(item.link)) { report.dropped.push({source: src.id, item: key, reason: 'no https link'}); continue; }
          const published = Date.parse(item.pubDate || '');
          if (!Number.isFinite(published) || published > nowMs) { report.dropped.push({source: src.id, item: key, reason: 'no usable publication date'}); continue; }
          const updated = item.updated && Date.parse(item.updated) >= published ? iso(Date.parse(item.updated)) : null;
          fresh.push({src, key, headline: title, text, byline, published_at: iso(published), date_precision: 'minute', updated_at: updated,
            url: item.link, cited: [], section: src.section, front: src.front, topic: null, image: item.image,
            attribution: src.id === 'global-voices' ? 'By ' + byline + ' for Global Voices, under CC BY 3.0. Changes: HTML removed.'
              : 'Text by ' + src.name + ', a work of the U.S. government (public domain), from its news feed. Changes: HTML removed.'});
          payload.set(key, [title, stripHtml(item.description || '')]);
        }
      }
    } catch (e) {
      failed.add(src.id);
      report.dropped.push({source: src.id, item: '*', reason: 'source failed: ' + e.message + '; its previous items are kept'});
    }
  }

  // 2. Limits that cannot be met without rewriting drop the item (INV-RN-01), and so does age: the retention window is
  // applied before the per-source limits, so old items never take a newer item's place.
  const cutoff = nowMs - L.retention_days * 86400000;
  const usable = fresh.filter(x => {
    const reason = !x.headline || x.headline.length > 300 ? 'headline over 300 characters' : x.text.length > 20000 ? 'text over 20000 characters'
      : x.byline.length > 200 ? 'byline over 200 characters'
      : Date.parse(x.published_at) < cutoff ? 'older than ' + L.retention_days + ' days' : null;
    if (reason) report.dropped.push({source: x.src.id, item: x.key, reason});
    return !reason;
  });

  // 3. Merge with the previous snapshot: same text keeps the edition; changed text is a revision of it.
  const base = x => x.src.id + '-' + short(x.key);
  const chainOf = id => { const b = id.replace(/-r\d+$/, ''); return [...prevEditions.values()].filter(e => e.edition_id === b || e.edition_id.startsWith(b + '-r'))
    .sort((a, c) => Date.parse(a.added_at) - Date.parse(c.added_at) || a.edition_id.localeCompare(c.edition_id)); };
  const chains = new Map();   // base id -> editions, oldest first
  const seen = new Set();
  const bySource = new Map();
  for (const x of usable.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) || a.key.localeCompare(b.key))) {
    const n = bySource.get(x.src.id) || 0;
    if (n >= (x.src.limit ?? Infinity)) { report.dropped.push({source: x.src.id, item: x.key, reason: 'over the source limit'}); continue; }
    const id = base(x);
    if (seen.has(id)) continue;
    seen.add(id); bySource.set(x.src.id, n + 1);
    const chain = chainOf(id).map(e => structuredClone(e)), latest = chain.at(-1);
    const story = x.topic ? 'wp-' + (slug(x.topic) || short(x.topic)) : id;
    // A story group's title is Dayline's own label (at most 200 characters): the topic or the headline, or for a longer
    // headline the publisher and the date. The edition's headline itself is never shortened.
    const day = new Date(Date.parse(x.published_at));
    const storyTitle = (x.topic || x.headline).length <= 200 ? x.topic || x.headline
      : x.src.name + ', ' + MONTHS[day.getUTCMonth()] + ' ' + day.getUTCDate() + ', ' + day.getUTCFullYear();
    const source = {material: x.src.material, url: x.url, cited: x.cited, date_precision: x.date_precision, updated_at: x.updated_at, refreshed_at: now,
      update_of: null, licence: x.src.licence, licence_url: x.src.licence_url, attribution: x.attribution, notice: x.src.notice, image: null};
    const edition = {edition_id: id, story_id: story, outlet_id: x.src.id, section: x.section, geography: x.src.geography, language: 'en',
      headline: x.headline, byline: x.byline, text: x.text, credits: [], published_at: x.published_at, added_at: now, source};
    if (latest && latest.headline === x.headline && latest.text === x.text) { latest.source.refreshed_at = now; latest._payload = payload.get(x.key); chains.set(id, chain); continue; }
    if (latest) {
      edition.edition_id = id + '-r' + (chain.length + 1); edition.story_id = latest.story_id; source.update_of = latest.edition_id;
    }
    edition._payload = payload.get(x.key); edition._fresh = x; edition._storyTitle = storyTitle;
    chains.set(id, [...chain, edition]);
  }
  // Items of a failed source, and items not seen again, stay until they are older than the retention window.
  for (const e of prevEditions.values()) {
    const b = e.edition_id.replace(/-r\d+$/, '');
    if (chains.has(b)) continue;
    // A source no longer listed in dev/real-news-sources.json takes its items with it.
    if (CONFIG.sources.some(s => s.id === e.outlet_id)) chains.set(b, chainOf(b).map(x => structuredClone(x)));
  }
  for (const [b, chain] of chains) if (Date.parse(chain.at(-1).published_at) < cutoff) {
    chains.delete(b); report.dropped.push({source: chain.at(-1).outlet_id, item: b, reason: 'older than ' + L.retention_days + ' days'});
  }
  // Per-source limits again over everything kept, then the snapshot's edition limit, newest first.
  const ordered = [...chains.entries()].sort(([, a], [, c]) => Date.parse(c.at(-1).published_at) - Date.parse(a.at(-1).published_at) || a.at(-1).edition_id.localeCompare(c.at(-1).edition_id));
  const counts = new Map(); let total = 0;
  for (const [b, chain] of ordered) {
    const src = CONFIG.sources.find(s => s.id === chain.at(-1).outlet_id), n = counts.get(src.id) || 0;
    if (n >= src.limit || total + chain.length > L.editions) { chains.delete(b); report.dropped.push({source: src.id, item: b, reason: 'over the snapshot limits'}); continue; }
    counts.set(src.id, n + 1); total += chain.length;
  }
  const editions = [...chains.values()].flat();

  // 4. Pictures: a free, stated licence or the agency's own credit; otherwise a Dayline illustration.
  const pictures = new Map();   // file -> {bytes, sidecar}
  let imageBytes = 0, imageCount = 0;
  const reject = (url, reason) => report.images.rejected.push({source_url: url, reason});
  async function download(url) {
    const bytes = await fetchOnce(url, true), kind = sniff(bytes);
    if (!kind) return [null, 'not a JPEG, PNG or WebP file'];
    if (bytes.length > L.image_bytes) return [null, 'over ' + L.image_bytes + ' bytes'];
    if (Math.max(kind.width, kind.height) > L.image_side) return [null, 'over ' + L.image_side + ' px'];
    if (imageCount + 1 > L.images || imageBytes + bytes.length > L.images_bytes_total) return [null, 'over the snapshot picture limits'];
    return [{bytes, ...kind}, null];
  }
  const { draw, candidates } = require('./build-pictures.cjs');
  // A Commons file is shown with one edition only; later editions of the same topic get a Dayline illustration.
  const usedFiles = new Set(editions.map(e => e.source.image?.source_url).filter(Boolean).map(u => decodeURIComponent(u.split('/File:')[1] || '').replace(/_/g, ' ')));
  const drawnHashes = new Set();
  for (const e of editions) {
    // A carried picture whose Commons file has since been blocked is dropped, and the edition gets a drawing instead.
    const blockedAs = img => img && img.source_url && BLOCKED.get(decodeURIComponent(img.source_url.split('/File:')[1] || '').replace(/_/g, ' '));
    if (e.source.image && blockedAs(e.source.image)) { reject(e.source.image.source_url, 'blocked: ' + blockedAs(e.source.image)); e.source.image = null; }
    if (e.source.image) {   // carried over from the previous snapshot
      if (!prevPictures) throw Error('the previous snapshot names a picture but its folder is missing');
      for (const f of [e.source.image.file, e.source.image.file.replace(/\.[a-z]+$/, '.json')]) {
        const name = f.replace(/^real\//, ''), p = path.join(prevPictures, name);
        if (fs.existsSync(p)) pictures.set(name, {bytes: fs.readFileSync(p)});
      }
      if (e.source.image.kind === 'photo' || e.source.image.credit !== 'Dayline') { imageCount++; imageBytes += pictures.get(e.source.image.file.replace(/^real\//, ''))?.bytes.length || 0; }
      continue;
    }
    const x = e._fresh, name = e.edition_id;
    let image = null;
    try {
      if (x && x.src.images === 'agency' && x.image && x.image.url) {
        if (!https(x.image.url)) reject(x.image.url, 'not https');
        else if (!x.image.credit || !x.image.credit.includes(x.src.image_credit)) reject(x.image.url, 'credited to ' + (x.image.credit || 'no one') + ', not ' + x.src.image_credit);
        else {
          const [got, why] = await download(x.image.url);
          if (!got) reject(x.image.url, why);
          else image = {got, meta: {file: 'real/' + name + '.' + got.ext, kind: 'photo', label: 'Photo: ' + x.src.image_credit, credit: x.image.credit,
            licence: 'Public domain (17 U.S.C. §105)', licence_url: null, source_url: x.image.url}};
        }
      } else if (x && x.src.images === 'commons' && x.topic) {
        const api = x.src.feed_url, pi = JSON.parse(await fetchOnce(api + '?action=query&format=json&formatversion=2&prop=pageimages&piprop=name&titles=' + encodeURIComponent(x.topic)));
        const file = pi.query?.pages?.[0]?.pageimage;
        if (file) {
          const info = JSON.parse(await fetchOnce('https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=640&titles=' + encodeURIComponent('File:' + file)));
          const ii = info.query?.pages?.[0]?.imageinfo?.[0], md = ii?.extmetadata || {}, v = k => (md[k]?.value ?? '').toString();
          const licence = stripHtml(v('LicenseShortName')), url = ii?.thumburl || ii?.url, artist = credit(v('Artist'));
          const pd = /^(CC0|Public domain)$/i.test(licence);
          const why = !ii ? 'not on Wikimedia Commons' : !CONFIG.commons_licences.some(l => l.toLowerCase() === licence.toLowerCase()) ? 'licence not allowed: ' + (licence || 'none')
            : !pd && !https(v('LicenseUrl')) ? 'no licence URL' : !artist ? 'no author' : /true/i.test(v('NonFree')) ? 'non-free'
            : stripHtml(v('Restrictions')) ? 'restricted: ' + stripHtml(v('Restrictions')) : !https(url) ? 'not https'
            : UNCLEAR.test(artist) ? 'author or rights unclear: ' + artist.slice(0, 80) : usedFiles.has(file) ? 'already shown with another edition'
            : BLOCKED.has(file) ? 'blocked: ' + BLOCKED.get(file) : null;
          if (why) reject(url || file, why);
          else {
            const [got, why2] = await download(url);
            if (!got) reject(url, why2);
            else usedFiles.add(file), image = {got, meta: {file: 'real/' + name + '.' + got.ext, kind: 'illustration', label: 'Illustration: ' + artist + ' / Wikimedia Commons, ' + licence,
              credit: artist, licence, licence_url: pd ? (https(v('LicenseUrl')) ? v('LicenseUrl') : null) : v('LicenseUrl'), source_url: https(ii.descriptionurl) ? ii.descriptionurl : url}};
          }
        }
      }
    } catch (err) { reject(x?.image?.url || x?.topic || name, 'fetch failed: ' + err.message); }
    if (image) {
      imageCount++; imageBytes += image.got.bytes.length;
      const fileName = image.meta.file.replace(/^real\//, '');
      pictures.set(fileName, {bytes: image.got.bytes});
      pictures.set(name + '.json', {bytes: Buffer.from(JSON.stringify({...image.meta, edition_id: e.edition_id, sha256: sha256(image.got.bytes), bytes: image.got.bytes.length,
        width: image.got.width, height: image.got.height, mime: image.got.mime}, null, 1) + '\n')});
      report.images.accepted.push({file: image.meta.file, source_url: image.meta.source_url, licence: image.meta.licence, bytes: image.got.bytes.length});
      e.source.image = image.meta;
      continue;
    }
    // A Dayline illustration, drawn as the evaluation pictures are, labelled as an illustration.
    const like = {edition_id: e.edition_id, outlet_id: e.outlet_id, published_at: e.published_at, headline: e.headline, section: e.section};
    const list = REAL_MOTIFS[e.section] || candidates(like).list;
    let svg = null, motif = null;
    for (let i = 0; i < list.length; i++) {
      motif = list[(parseInt(short(e.edition_id), 16) + i) % list.length];
      svg = draw(like, motif).svg;
      if (!drawnHashes.has(sha256(svg))) break;
    }
    drawnHashes.add(sha256(svg));
    const file = 'real/illus-' + e.edition_id + '.svg';
    pictures.set('illus-' + e.edition_id + '.svg', {bytes: Buffer.from(svg)});
    pictures.set('illus-' + e.edition_id + '.json', {bytes: Buffer.from(JSON.stringify({file, kind: 'illustration', label: 'Illustration (Dayline)', credit: 'Dayline',
      licence: 'MIT', licence_url: null, source_url: null, edition_id: e.edition_id, drawn_by: 'dev/build-pictures.cjs', motif, sha256: sha256(svg)}, null, 1) + '\n')});
    e.source.image = {file, kind: 'illustration', label: 'Illustration (Dayline)', credit: 'Dayline', licence: 'MIT', licence_url: null, source_url: null};
  }

  // 5. Stories, outlets and front pages.
  const stories = new Map();
  for (const e of editions) {
    const prevStory = prev.stories.find(s => s.story_id === e.story_id);
    const title = e._storyTitle || prevStory?.title || e.headline;
    const s = stories.get(e.story_id) || {story_id: e.story_id, title, created_at: e.added_at};
    if (Date.parse(e.added_at) < Date.parse(s.created_at)) s.created_at = e.added_at;
    stories.set(e.story_id, s);
  }
  const used = new Set(editions.map(e => e.outlet_id));
  const outlets = CONFIG.sources.filter(s => used.has(s.id)).map(s => {
    const old = prev.outlets.find(o => o.outlet_id === s.id);
    return {outlet_id: s.id, name: s.name, kind: s.outlet_kind, language: 'en', geography: s.geography, description: s.description,
      source: {homepage_url: s.homepage_url, feed_url: s.kind === 'mediawiki-portal' ? s.homepage_url : s.feed_url, material: s.material, licence: s.licence,
        licence_url: s.licence_url, attribution: s.id === 'wikipedia-current-events' ? 'Summaries by Wikipedia contributors, under CC BY-SA 4.0; each item links its day page and the reports it cites.'
          : s.id === 'global-voices' ? 'Reporting by Global Voices authors, credited by name, under CC BY 3.0.' : 'Works of ' + s.name + ', a U.S. government agency (public domain), credited to ' + s.name + '.',
        notice: s.notice, refreshed_at: failed.has(s.id) && old ? old.source.refreshed_at : now}};
  });
  const latest = editions.filter(e => !editions.some(x => x.source.update_of === e.edition_id));
  const newest = (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) || a.edition_id.localeCompare(b.edition_id);
  const front_pages = CONFIG.fronts.map(f => ({front_page_id: f.front_page_id, title: f.title, kind: 'section',
    entries: latest.filter(e => e.section === f.front_page_id).sort(newest).slice(0, 200).map(e => e.edition_id)})).filter(f => f.entries.length);

  // 6. The reader's synthetic state: 3 reads and 2 saves, picked with a fixed seed from the snapshot date.
  const pick = [...latest].sort((a, b) => short(now.slice(0, 10) + a.edition_id).localeCompare(short(now.slice(0, 10) + b.edition_id)));
  const at = minutes => iso(nowMs + minutes * 60000);
  const reading_history = pick.slice(0, 3).map((e, i) => ({edition_id: e.edition_id, read_at: at(5 + 5 * i)}));
  const reading_list = pick.slice(3, 5).map((e, i) => ({edition_id: e.edition_id, saved_at: at(20 + 5 * i)}));

  // The sections' names as a static file the page reads when Dayline cannot answer (gui/src/app.js, knownFronts).
  pictures.set('fronts.json', {bytes: Buffer.from(JSON.stringify({schema: 'dayline.fronts.v1', note: 'The real-news snapshot\'s front pages, written by dev/refresh-real-news.cjs.',
    fronts: front_pages.map(p => ({front_page_id: p.front_page_id, title: p.title}))}, null, 1) + '\n')});
  for (const e of editions) { delete e._fresh; delete e._storyTitle; }
  const payloads = new Map(editions.map(e => [e.edition_id, e._payload]));
  for (const e of editions) delete e._payload;
  const binding = require('../data/evaluation/binding.json');
  const seed = {account_id: binding.accounts[0].account_id, owner_person_id: binding.people[0].person_id,
    outlets, stories: [...stories.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.story_id.localeCompare(b.story_id)),
    editions: editions.sort((a, b) => Date.parse(a.added_at) - Date.parse(b.added_at) || a.edition_id.localeCompare(b.edition_id)),
    front_pages, reading_history, reading_list};
  const seedText = JSON.stringify(seed, null, 1) + '\n';

  // 7. Provenance: dataset.json, ATTRIBUTION.md and the report.
  const clock = {initial_time: iso(nowMs + L.clock_after_refresh_minutes * 60000)};
  const spdx = s => s.licence.startsWith('CC BY-SA 4.0') ? 'CC-BY-SA-4.0' : s.licence.startsWith('CC BY 3.0') ? 'CC-BY-3.0' : 'LicenseRef-US-Gov-PD';
  const live = CONFIG.sources.filter(s => used.has(s.id));
  const dataset = {schema_version: 'pale.dataset.v1', dataset_id: 'dayline-real-news', version: '1.0.0',
    description: 'A dated snapshot of real, recent news from public sources whose terms permit reuse (Wikipedia\'s Current events portal, U.S. federal agencies, Global Voices), collected ' + now + ' by dev/refresh-real-news.cjs. Loaded only by examples/web.cjs --data real-news; never part of an evaluation dataset. The reader\'s reads and saves are synthetic.',
    record_source_ids: [...live.map(s => s.id), 'reader-state'],
    sources: [...live.map(s => ({source_id: s.id, kind: 'collected', description: s.description, uri: s.feed_url, license: spdx(s), usage: 'permitted',
      collection: {method: s.kind === 'mediawiki-portal' ? 'MediaWiki API (action=parse), day pages of the last ' + (days ?? s.days) + ' days' : 'RSS feed', collected_at: now}, generation: null})),
      {source_id: 'reader-state', kind: 'synthetic', description: 'Three reads and two saves for reader Ana Torres, picked with a fixed seed from the snapshot date and timed between the refresh and the run clock.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'template', tool: 'dev/refresh-real-news.cjs', tool_version: '1.0.0', seed: now.slice(0, 10), parameters: {clock: clock.initial_time,
          outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: sha256(seedText)}}}}}],
    transformations: ['HTML and wiki markup removed from every text; nothing summarised, translated or rewritten.',
      "Wikipedia items: the item's first sentence is used as the headline; citation links are kept as the item's cited reports.",
      'A changed item becomes a new edition that names the earlier one in source.update_of; the earlier edition is kept unchanged.',
      'Pictures: agency photos credited to the agency, and Wikimedia Commons files under a free licence, each with a licence sidecar in gui/public/real/; every other edition has a labelled Dayline illustration.'],
    expected_counts: {records: seed.editions.length, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'The maintainer reads data/real-news/refresh-report.json and every picture sidecar before committing a refresh.'}};
  const attribution = ['# Real-news snapshot: sources, licences and credits', '',
    'Collected ' + now + ' by `dev/refresh-real-news.cjs`. Loaded only by `node examples/web.cjs --data real-news`. Dayline\'s code is under the MIT licence; **the records below keep their own licences, and the MIT licence does not apply to them.**', '',
    ...live.flatMap(s => ['## ' + s.name, '', '- Source: ' + s.homepage_url + (s.kind === 'rss' ? ' (feed: ' + s.feed_url + ')' : ''),
      '- Licence: ' + s.licence + (s.licence_url ? ' (' + s.licence_url + ')' : ''), '- Credit: ' + outlets.find(o => o.outlet_id === s.id).source.attribution,
      ...(s.notice ? ['- Notice: ' + s.notice] : []), '']),
    ...(used.has('wikipedia-current-events') ? ['## Share-alike', '',
      'The records from Wikipedia\'s Current events portal (outlet `wikipedia-current-events` in `seed.json`) are adapted from Wikipedia and are available under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), by Wikipedia contributors. Changes: wiki markup and citation links removed; the first sentence is used as the headline. Any adaptation of these records must keep CC BY-SA 4.0. They appear only in `data/real-news/seed.json` and in evidence that shows them.', '',
      'Day pages used:', '', ...dayPages.map(p => '- ' + p.url + ' (revision ' + p.revid + ')'), ''] : []),
    '## Pictures', '', 'Every picture in `gui/public/real/` has a sidecar `.json` with its kind, credit, licence and source. Agency photos are credited to the agency; Wikimedia Commons files are shown as illustrations under the licence named on their file page; Dayline illustrations are original artwork under the MIT licence.', ''].join('\n');
  report.kept = Object.fromEntries([...counts.entries()].sort());
  report.editions = seed.editions.length;
  report.revisions = seed.editions.filter(e => e.source.update_of).length;
  const previousReport = out && out.data && fs.existsSync(path.join(out.data, 'refresh-report.json')) ? JSON.parse(fs.readFileSync(path.join(out.data, 'refresh-report.json'), 'utf8')) : {runs: []};
  const reportFile = {schema: 'dayline.real-news-report.v1', note: 'What each refresh requested, kept and dropped. Raw payloads are not committed.', runs: [...previousReport.runs.slice(-4), report]};

  // 8. Validate the whole snapshot before anything is replaced.
  validate({seed, dataset, pictures, payloads, binding});
  const files = {data: {'seed.json': seedText, 'dataset.json': JSON.stringify(dataset, null, 2) + '\n', 'clock.json': JSON.stringify(clock, null, 2) + '\n',
    'binding.json': fs.readFileSync(path.join(PKG, 'data/evaluation/binding.json')), 'policies.json': fs.readFileSync(path.join(PKG, 'data/evaluation/policies.json')),
    'ATTRIBUTION.md': attribution, 'refresh-report.json': JSON.stringify(reportFile, null, 1) + '\n'}, pictures};
  log({kept: report.kept, editions: report.editions, revisions: report.revisions, dropped: report.dropped.length, images: {accepted: report.images.accepted.length, rejected: report.images.rejected.length}});
  if (!dryRun && out) replace(out, files);
  return {seed, dataset, report, files};
}

function validate({seed, dataset, pictures, payloads, binding}) {
  const {compile} = require('../tests/schema-validator.cjs');
  const valid = compile(require('../schemas/seed.schema.json'), path.join(PKG, 'schemas'));
  const problems = [];
  if (!valid(seed)) problems.push('seed does not match schemas/seed.schema.json');
  try { require('../src/model.cjs').validateSeed({app_id: 'dayline', binding}, seed); } catch (e) { problems.push('validateSeed: ' + e.message); }
  const allowed = new Map(CONFIG.sources.map(s => [s.id, s.licence]));
  for (const e of seed.editions) {
    const p = payloads.get(e.edition_id);
    if (p && (!p.some(t => t.includes(e.headline)) || !p.some(t => t.includes(e.text)))) problems.push(e.edition_id + ': a field is not the source\'s own text (INV-RN-01)');
    if (allowed.get(e.outlet_id) !== e.source.licence) problems.push(e.edition_id + ': licence not on the allowlist');
    const img = e.source.image;
    if (!img || !pictures.has(img.file.replace(/^real\//, ''))) problems.push(e.edition_id + ': picture missing');
    if (img && img.kind === 'illustration' && !/^Illustration/.test(img.label)) problems.push(e.edition_id + ': an illustration must say so');
  }
  if (seed.editions.length > CONFIG.limits.editions) problems.push('more than ' + CONFIG.limits.editions + ' editions');
  if (dataset.expected_counts.records !== seed.editions.length) problems.push('dataset.json counts');
  const downloaded = [...pictures.entries()].filter(([n]) => !n.endsWith('.json') && !n.startsWith('illus-'));
  if (downloaded.length > CONFIG.limits.images || downloaded.reduce((n, [, f]) => n + f.bytes.length, 0) > CONFIG.limits.images_bytes_total) problems.push('picture limits');
  if (problems.length) throw Object.assign(Error('snapshot not valid:\n- ' + problems.join('\n- ')), {problems});
}

// Writes into temporary folders, then swaps them in by rename; the previous folders are removed last.
function replace(out, files) {
  const stamp = '.tmp-' + process.pid, staged = [];
  try {
    for (const [dir, entries] of [[out.data, files.data], [out.pictures, files.pictures]]) {
      const tmp = dir + stamp;
      fs.rmSync(tmp, {recursive: true, force: true}); fs.mkdirSync(tmp, {recursive: true});
      for (const [name, v] of entries instanceof Map ? entries : Object.entries(entries)) fs.writeFileSync(path.join(tmp, name), v.bytes ?? v);
      staged.push([dir, tmp]);
    }
  } catch (e) { for (const [, tmp] of staged) fs.rmSync(tmp, {recursive: true, force: true}); throw e; }
  for (const [dir, tmp] of staged) {
    const old = dir + '.old' + stamp;
    if (fs.existsSync(dir)) fs.renameSync(dir, old);
    fs.renameSync(tmp, dir);
    fs.rmSync(old, {recursive: true, force: true});
  }
}

module.exports = {refresh, rssItems, portalItems, stripWiki, stripHtml, sniff, firstSentence, credit, CONFIG};

if (require.main === module) {
  const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const contact = process.env.DAYLINE_REFRESH_CONTACT;
  if (!contact) { console.error('Set DAYLINE_REFRESH_CONTACT to a contact URL or e-mail: Wikimedia asks every client to identify itself.'); process.exit(2); }
  const raw = opt('--raw') ? path.resolve(opt('--raw')) : null, repo = path.resolve(PKG, '../..');
  if (raw && (raw + path.sep).startsWith(repo + path.sep)) { console.error('--raw must point outside the repository: raw payloads are never committed.'); process.exit(2); }
  if (raw) fs.mkdirSync(raw, {recursive: true});
  const out = {data: path.join(PKG, 'data/real-news'), pictures: path.join(PKG, 'gui/public/real')};
  const previous = fs.existsSync(path.join(out.data, 'seed.json')) ? JSON.parse(fs.readFileSync(path.join(out.data, 'seed.json'), 'utf8')) : null;
  refresh({fetch, now: opt('--now') || new Date().toISOString(), days: opt('--days') ? Number(opt('--days')) : undefined, previous, out, raw,
    dryRun: args.includes('--dry-run'), contact, log: summary => console.log(JSON.stringify(summary, null, 1))})
    .then(r => { console.log((args.includes('--dry-run') ? 'dry run: nothing replaced; ' : 'wrote data/real-news/ and gui/public/real/; ') + r.seed.editions.length + ' editions'); })
    .catch(e => { console.error(e.message); process.exit(1); });
}
