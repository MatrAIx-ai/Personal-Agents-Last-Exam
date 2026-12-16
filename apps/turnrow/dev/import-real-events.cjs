'use strict';
// Maintainer script (not run by tests or the verifier). Writes the real snapshot in data/real/:
//   venues.json    the Olympiastadion Berlin, the Waldbühne and the Volksoper Wien: name, city, coordinates, address and
//                  capacity from Wikidata (the Waldbühne's address from its own site), and the Commons chart of each
//   sections.json  the sections read off each chart (dev/real-sources.cjs), and the Volksoper's rows
//   events.json    every event of 2025-01-01..2026-12-31 at those venues that the sources list: Hertha BSC home games
//                  (DFL), other Olympiastadion events (the stadium's own pages), Waldbühne concerts (its programme
//                  page) and Volksoper main-house performances (its schedule pages); each record names its source URL,
//                  and for archived pages the capture timestamp
// Facts only. Raw answers are cached in a raw folder outside the repository, given by TURNROW_RAW (required; never
// committed), one file per URL; with --offline nothing is fetched and a missing answer is an error, so a rerun on the same
// cache writes the same bytes. The User-Agent (dev/user-agent.cjs) names the contact (TURNROW_CONTACT) only to the
// Wikimedia sources; the Internet Archive, the DFL's site and the other hosts get a generic one. The Internet Archive is read at most
// once every four seconds, Wikimedia once a second, other hosts once every two seconds.
// Usage, from the package directory: TURNROW_CONTACT=<url> node dev/import-real-events.cjs [--offline]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const {READ_ON, CHARTS, SECTIONS, VOLKSOPER_ROWS, HERTHA_2026_27, CLUB_SLUG, NAME_CASE, PERFORMER_OF_TITLE} = require('./real-sources.cjs');
const {zonedTime, zonedInstant} = require('../src/domain-utils.cjs');
const pkg = path.resolve(__dirname, '..');
// The raw folder: required, so that no default path on any machine is written into the package.
const RAW = process.env.TURNROW_RAW ? path.resolve(process.env.TURNROW_RAW) : null;
if (!RAW && require.main === module) {
  console.error('Set TURNROW_RAW to the raw folder outside the repository that holds (or will hold) the cached answers, e.g.\n'
    + '  TURNROW_RAW=<raw folder> node dev/import-real-events.cjs --offline');
  process.exit(2);
}
const {userAgent} = require('./user-agent.cjs');
const OFFLINE = process.argv.includes('--offline');
const WINDOW = ['2025-01-01', '2026-12-31'], AFTER = ['2027-01-01', '2027-12-31'];
const BERLIN = 'Europe/Berlin', VIENNA = 'Europe/Vienna';

// ---------- cached fetch: RAW/<host>/<sha1(url)>.body with a .meta.json beside it ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lastAt = new Map();
// The Internet Archive limits how fast one address may read it: one request every four seconds, and a long pause when it
// answers 429. Wikimedia once a second, other hosts once every two seconds.
const spacing = host => /archive\.org/.test(host) ? 4000 : /wikimedia|wikidata|wikipedia/.test(host) ? 1050 : 2000;
// A cached answer may be stored compressed (some were cached by an earlier fetcher that kept the gzip bytes): decode it.
const decode = buf => buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
// An optional page that keeps failing (an archived capture the Archive cannot serve) is recorded as failed (.fail) and
// skipped, the same way on every rerun; any other failure stops the import.
// Every archived page the import read (a Wayback capture: its URL and timestamp), for dataset.json.
const CAPTURES = new Map();
const CAPTURE_SOURCE = [[/olympiastadion\.berlin/, 'olympiastadion-berlin'], [/waldbuehne-berlin\.de/, 'waldbuehne-berlin'], [/volksoper\.at/, 'volksoper-wien']];
function noteCapture(url) {
  const m = url.match(/^https:\/\/web\.archive\.org\/web\/(\d{14})id_\/(.+)$/);
  const source = m && CAPTURE_SOURCE.find(([re]) => re.test(m[2]));
  if (source) CAPTURES.set(url, {source_id: source[1], url, captured_at: tsIso(m[1]), original: m[2]});
}
async function get(url, {optional = false} = {}) {
  const body = await fetchCached(url, {optional});
  if (body !== null) noteCapture(url);
  return body;
}
async function fetchCached(url, {optional = false} = {}) {
  const host = new URL(url).hostname, file = path.join(RAW, host, crypto.createHash('sha1').update(url).digest('hex'));
  if (fs.existsSync(file + '.body')) return decode(fs.readFileSync(file + '.body'));
  if (optional && fs.existsSync(file + '.fail')) return null;
  if (OFFLINE) {if (optional) return null; throw Error('Not in the cache (offline): ' + url);}
  fs.mkdirSync(path.dirname(file), {recursive: true});
  let status = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = (lastAt.get(host) ?? 0) + spacing(host) - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt.set(host, Date.now());
    let res;
    try {res = await fetch(url, {headers: {'User-Agent': userAgent(host)}});} catch (e) {await sleep(5000 * (attempt + 1)); continue;}
    status = res.status;
    if (res.status === 429) {const retry = Number(res.headers.get('retry-after')) || 60; await sleep(Math.min(120, retry) * 1000); continue;}
    if (res.status >= 500) {await sleep(10000 * (attempt + 1)); continue;}
    if (!res.ok) break;
    const body = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(file + '.body', body);
    fs.writeFileSync(file + '.meta.json', JSON.stringify({url, status: res.status, fetched_at: new Date().toISOString(), ua: userAgent(host)}));
    return decode(body);
  }
  if (optional) {fs.writeFileSync(file + '.fail', JSON.stringify({url, status, failed_at: new Date().toISOString()})); return null;}
  throw Error('Kept failing (' + status + '): ' + url);
}
const getJson = async url => JSON.parse(await get(url));
const wayback = (ts, url) => 'https://web.archive.org/web/' + ts + 'id_/' + url;
const tsIso = ts => ts.slice(0, 4) + '-' + ts.slice(4, 6) + '-' + ts.slice(6, 8) + 'T' + ts.slice(8, 10) + ':' + ts.slice(10, 12) + ':' + ts.slice(12, 14) + 'Z';
async function captures(url, from, to, extra = '') {
  const body = await get('https://web.archive.org/cdx/search/cdx?url=' + url + '&from=' + from + '&to=' + to + '&output=json&fl=timestamp,original&filter=statuscode:200' + extra);
  return body ? JSON.parse(body).slice(1) : [];
}
const unescape = s => s.replace(/&amp;/g, '&').replace(/&#0?38;/g, '&').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, '\'')
  .replace(/&shy;/g, '').replace(/&nbsp;/g, ' ').replace(/&uuml;/g, 'ü').replace(/&ouml;/g, 'ö').replace(/&auml;/g, 'ä').replace(/&Uuml;/g, 'Ü').replace(/&szlig;/g, 'ß');
const text = s => unescape(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const inWindow = date => date >= WINDOW[0] && date <= WINDOW[1];
// Events already announced for after the window (2027) are kept as well, marked after_window: Explore lists them at the
// clock; the coverage report counts them apart from the window.
const announced = date => date >= AFTER[0] && date <= AFTER[1];
// A local wall time in a zone, written with its offset.
const local = (date, hhmm, tz) => zonedTime(zonedInstant(date, hhmm, tz), tz);
const slug = s => s.toLowerCase().replace(/&amp;/g, '&').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 5).join('-');

// ---------- Hertha BSC home games ----------
async function hertha() {
  const out = [];
  for (const [season, from, to] of [['2024-25', '2025-01-01', '2025-06-30'], ['2025-26', '2025-07-01', '2026-06-30']]) {
    const of = await getJson('https://raw.githubusercontent.com/openfootball/football.json/master/' + season + '/de.2.json');
    const home = of.matches.filter(m => m.team1 === 'Hertha BSC' && m.date >= from && m.date <= to);
    for (const m of home) {
      const md = Number(String(m.round).replace(/\D+/g, '')), dfl = 'https://www.bundesliga.com/de/2bundesliga/spieltag/' + season.slice(0, 4) + '-20' + season.slice(5) + '/' + md;
      const hit = Object.values(dflMatches(await get(dfl))).find(x => x.home === 'Hertha BSC' && x.matchday === md && x.kickoff.slice(0, 10) >= from && x.kickoff.slice(0, 10) <= to);
      if (!hit) throw Error('No DFL match for Hertha BSC, matchday ' + md + ' of ' + season);
      const start = zonedTime(Date.parse(hit.kickoff), BERLIN);
      // openfootball may carry the provisional matchday date; the DFL's exact date wins, within the matchday weekend.
      if (Math.abs(Date.parse(start.slice(0, 10)) - Date.parse(m.date)) > 3 * 86400000) throw Error('openfootball and DFL disagree on matchday ' + md + ' (' + season + '): ' + m.date + ' / ' + start);
      out.push(game(hit, start, dfl, season, m.team2, m.date));
    }
  }
  // 2026-27: the hand-recorded rows, each checked against the cached club page.
  const page = dflMatches(await get(HERTHA_2026_27[0].source_url));
  for (const r of HERTHA_2026_27) {
    const hit = page[r.match_id];
    if (!hit || hit.home !== 'Hertha BSC' || hit.away !== r.away || Date.parse(hit.kickoff) !== Date.parse(r.kickoff_utc) || hit.matchday !== r.matchday) {
      throw Error('The DFL club page no longer matches ' + r.match_id + ' (' + JSON.stringify(hit) + ')');
    }
    out.push(game(hit, zonedTime(Date.parse(hit.kickoff), BERLIN), r.source_url, '2026-27', null));
  }
  // January to May 2027: the rest of the season's home games as the club page lists them; a kick-off the DFL has not yet
  // fixed (matchDateFixed false) is marked provisional.
  for (const hit of Object.values(page).filter(x => x.home === 'Hertha BSC' && announced(zonedTime(Date.parse(x.kickoff), BERLIN).slice(0, 10)))
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))) {
    out.push({...game(hit, zonedTime(Date.parse(hit.kickoff), BERLIN), HERTHA_2026_27[0].source_url, '2026-27', null), time_source: hit.fixed ? 'source' : 'provisional', after_window: true});
  }
  return out;
}
function dflMatches(html) {
  const blobs = [...html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  let raw = blobs.sort((a, b) => b.length - a.length)[0], data;
  try {data = JSON.parse(raw);} catch {data = JSON.parse(raw.replace(/&q;/g, '"').replace(/&a;/g, '&').replace(/&s;/g, '\'').replace(/&l;/g, '<').replace(/&g;/g, '>'));}
  const out = {};
  (function walk(x) {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== 'object') return;
    if (x.plannedKickOff && x.teams && x.matchId) out[x.matchId] = {match_id: x.matchId, kickoff: x.plannedKickOff.replace(/\+0000$/, 'Z'), home: x.teams.home?.nameFull,
      away: x.teams.away?.nameFull, matchday: x.matchday, fixed: x.matchDateFixed !== false};
    Object.values(x).forEach(walk);
  })(data);
  return out;
}
const game = (hit, start, url, season, ofAway, ofDate = null) => ({venue_id: 'venue-olympiastadion-berlin', kind: 'sports', title: 'Hertha BSC v ' + hit.away, performer: 'Hertha BSC',
  slug: 'hertha-' + (CLUB_SLUG[hit.away] ?? slug(hit.away)), starts_at: start, time_source: 'source', source_id: 'dfl', source_url: url, read_on: READ_ON,
  facts: {competition: '2. Bundesliga ' + season, matchday: hit.matchday, home: hit.home, away: hit.away, dfl_match_id: hit.match_id,
    ...(ofAway ? {openfootball_away: ofAway} : {}), ...(ofDate && ofDate !== start.slice(0, 10) ? {openfootball_provisional_date: ofDate} : {})}});

// ---------- Other Olympiastadion events ----------
// Every event page on olympiastadion.berlin carries the stadium's "Termine" slider (date and event page of each coming
// event). The importer reads the latest 2025-2026 capture of each event page the Archive holds, takes the union of their
// sliders for the dates, and the event's own page for its title and start time; an event page reused from year to year
// whose capture names another year gives no time (a typical start is used and marked).
const SKIP_OS = /^(bsc|b2run|s-25-berlin|pyronale|euro-2024|niederlande-oesterreich|polen-oesterreich|spanien-kroatien|dfb-pokalfinale-2024|pyronale-2022)/;
async function olympiastadion() {
  const index = JSON.parse(await get('https://web.archive.org/cdx/search/cdx?url=olympiastadion.berlin/de/termin/&matchType=prefix&from=2024&to=2026&output=json&fl=timestamp,original&filter=statuscode:200&collapse=urlkey')).slice(1);
  const slugs = [...new Set(index.map(r => (/\/de\/termin\/([^/?]+)\/?$/.exec(r[1]) ?? [])[1]).filter(x => x && !SKIP_OS.test(x)))];
  const pages = new Map(), seen = new Map();
  for (const s of slugs) {
    const cdx = await get('https://web.archive.org/cdx/search/cdx?url=olympiastadion.berlin/de/termin/' + s + '/&from=2025&to=2026&output=json&fl=timestamp&filter=statuscode:200');
    const ts = cdx ? JSON.parse(cdx).slice(1).map(r => r[0]) : [];
    if (!ts.length) continue;
    const url = 'https://olympiastadion.berlin/de/termin/' + s + '/', html = await get(wayback(ts.at(-1), url), {optional: true});
    if (!html) continue;
    pages.set(s, {ts: ts.at(-1), url, html});
    for (const m of html.matchAll(/<div class="card-body[^"]*">\s*(\d{2})\.(\d{2})\.(\d{4})\s*<\/div>\s*<a href="https:\/\/olympiastadion\.berlin\/de\/termin\/([^"/]+)\/?"/g)) {
      const date = m[3] + '-' + m[2] + '-' + m[1], e = m[4];
      if (!inWindow(date) || SKIP_OS.test(e)) continue;
      if (!seen.has(date + ' ' + e)) seen.set(date + ' ' + e, {date, slug: e, list_capture: ts.at(-1), list_url: url, first: ts.at(-1)});
      else if (ts.at(-1) < seen.get(date + ' ' + e).first) seen.get(date + ' ' + e).first = ts.at(-1);
    }
  }
  const out = [];
  for (const e of [...seen.values()].sort((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug))) {
    // The event page in the capture nearest before the event (pages are reused from year to year), else the latest.
    const url = 'https://olympiastadion.berlin/de/termin/' + e.slug + '/';
    const cdx = await get('https://web.archive.org/cdx/search/cdx?url=olympiastadion.berlin/de/termin/' + e.slug + '/&from=2024&to=2026&output=json&fl=timestamp&filter=statuscode:200', {optional: true});
    const ts = cdx ? JSON.parse(cdx).slice(1).map(r => r[0]) : [];
    const before = ts.filter(t => t.slice(0, 8) <= e.date.replace(/-/g, ''));
    let pg = null;
    for (const t of [...before.slice(-2).reverse(), ...(before.length ? [] : ts.slice(0, 1))]) {
      const html = await get(wayback(t, url), {optional: true});
      if (html) {pg = {ts: t, url, html}; break;}
    }
    if (!pg && pages.get(e.slug)) pg = pages.get(e.slug);
    const html = pg?.html;
    const title = html ? text((/<title>([\s\S]*?)<\/title>/.exec(html) ?? [, ''])[1]).replace(/\s*-\s*Olympiastadion Berlin\s*$/, '') : '';
    const body = html ? text(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')) : '';
    const year = /\b(20\d\d)\b/.exec(title)?.[1], sameYear = !!html && (!year || year === e.date.slice(0, 4));
    // The page's own date line (a calendar emoji and the date), then a clock emoji with the start time.
    const time = sameYear ? (/[\u{1F550}-\u{1F567}]\s*(?:[A-Za-zäöü.:]+\s*)?(\d{1,2})[:.](\d{2})/u.exec(body)
      ?? /(?:Beginn|Anpfiff|Anstoß|Kick-?off|Konzertbeginn|Showbeginn|Start)\s*:?\s*(\d{1,2})[:.](\d{2})/i.exec(body)) : null;
    const sports = /pokal|laenderspiel|nfl|istaf|frauen/.test(e.slug);
    const base = SLUG_TITLE[e.slug.replace(/-\d{2}-\d{2}-\d{4}$|-\d{4}(-\d)?$/, '')];
    const name = sameYear && title ? title.replace(/\s+\d{2}\.\d{2}\.\d{4}$/, '') : (base ? base + ' ' + e.date.slice(0, 4) : e.slug);
    out.push({venue_id: 'venue-olympiastadion-berlin', kind: sports ? 'sports' : 'concert', title: name, performer: performerOf(name),
      slug: slug(name.replace(/\b20\d\d\b/g, '')), starts_at: local(e.date, time ? time[1].padStart(2, '0') + ':' + time[2] : (sports ? '20:45' : '19:00'), BERLIN),
      time_source: time ? 'source' : 'typical', source_id: 'olympiastadion-berlin', source_url: wayback(e.list_capture, e.list_url), captured_at: tsIso(e.list_capture),
      facts: {event_page: pg ? wayback(pg.ts, pg.url) : url, event_page_captured_at: pg ? tsIso(pg.ts) : null, first_listed: tsIso(e.first)}});
  }
  return out;
}
// Titles for event pages whose capture names another year (the page's slug, as the stadium writes the event).
const SLUG_TITLE = {'dfb-pokalfinale': 'DFB-Pokalfinale', istaf: 'ISTAF Berlin', 'lollapalooza-berlin': 'Lollapalooza Berlin', 'bruce-springsteen': 'Bruce Springsteen & The E Street Band',
  'linkin-park': 'Linkin Park', acdc: 'AC/DC', metallica: 'Metallica', soad: 'System of a Down', 'foo-fighters': 'Foo Fighters', 'die-toten-hosen': 'Die Toten Hosen',
  'helene-fischer': 'Helene Fischer', 'bruno-mars': 'Bruno Mars', 'nfl-berlin-game': 'NFL Berlin Game', 'dfb-laenderspiel-ger-ned': 'Deutschland – Niederlande'};
const performerOf = title => title.replace(/\s+[–-]\s+.*$/, '').replace(/\s+\d{2}\.\d{2}\.\d{4}$/, '').replace(/\s+20\d\d$/, '').trim();

// ---------- Waldbühne concerts ----------
async function waldbuehne() {
  const page = 'https://www.waldbuehne-berlin.de/programm-und-tickets/';
  const seen = new Map(), first = new Map();
  for (const [ts] of await captures('waldbuehne-berlin.de/programm-und-tickets/', '20241201', '20261130')) {
    const html = await get(wayback(ts, page), {optional: true});
    if (!html) continue;
    const re = /<div data-href=(\/event\/[^ >]+) data-month=\d+ data-day=(\d{8})[^>]*class="event-item[^"]*">([\s\S]*?)(?=<div data-href=\/event\/|<div class="month-info|$)/g;
    for (const m of html.matchAll(re)) {
      const date = m[2].slice(0, 4) + '-' + m[2].slice(4, 6) + '-' + m[2].slice(6), body = m[3];
      const title = text((/<h3>([\s\S]*?)<\/h3>/.exec(body) ?? [, ''])[1]), sub = text((/<\/h3><p>([\s\S]*?)(?:<p|<\/div>)/.exec(body) ?? [, ''])[1]);
      const time = /Beginn:\s*(\d{1,2}):(\d{2})/.exec(body) ?? /\|&nbsp;\s*(\d{1,2}):(\d{2}) Uhr/.exec(body);
      if (!(inWindow(date) || announced(date)) || !title) continue;
      const key = date + ' ' + title.toLowerCase();
      if (!first.has(key) || ts < first.get(key)) first.set(key, ts);
      // The latest capture before the concert wins (it carries any change of time).
      if (Date.parse(tsIso(ts)) <= Date.parse(date + 'T23:59:59Z')) seen.set(key, {date, title, sub, href: m[1], time: time ? time[1].padStart(2, '0') + ':' + time[2] : null, ts});
      else if (!seen.has(key)) seen.set(key, {date, title, sub, href: m[1], time: time ? time[1].padStart(2, '0') + ':' + time[2] : null, ts});
    }
  }
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title)).map(e => ({venue_id: 'venue-waldbuehne-berlin', kind: 'concert',
    title: NAME_CASE[e.title] ?? e.title, performer: PERFORMER_OF_TITLE[NAME_CASE[e.title] ?? e.title] ?? NAME_CASE[e.title] ?? e.title, slug: slug(e.title),
    starts_at: local(e.date, e.time ?? '19:30', BERLIN), time_source: e.time ? 'source' : 'typical',
    source_id: 'waldbuehne-berlin', source_url: wayback(e.ts, page), captured_at: tsIso(e.ts),
    facts: {event_path: e.href, first_listed: tsIso(first.get(e.date + ' ' + e.title.toLowerCase()))}, ...(announced(e.date) ? {after_window: true} : {})}));
}

// ---------- Volksoper main-house performances ----------
const VO_PAGES = [
  ['20240803215849', 'https://www.volksoper.at/spielplan/saison-2024-2025.de.html', '2025-01-01', '2025-06-30'],
  ['20250418155924', 'https://www.volksoper.at/spielplan/juni-2025.de.html', '2025-06-01', '2025-06-30'],
  ['20250806203747', 'https://www.volksoper.at/spielplan/saison-2025-2026.de.html', '2025-07-01', '2026-06-30'],
  ['20260914133638', 'https://www.volksoper.at/spielplan/saison-2026-2027.de.html', '2026-09-01', '2026-12-31'],
  ['20260914133636', 'https://www.volksoper.at/spielplan/september-2026.de.html', '2026-09-01', '2026-09-30'],
  ['20260716225413', 'https://www.volksoper.at/spielplan/november-2026.de.html', '2026-11-01', '2026-11-30'],
  ['20260714074446', 'https://www.volksoper.at/spielplan/dezember-2026.de.html', '2026-12-01', '2026-12-31'],
];
// The kind of work, derived from the house's one-line description (the description itself is not kept).
const genreOf = (title, desc) => {
  const d = (desc || '') + ' ' + title;
  return /musical/i.test(d) ? 'musical' : /familien|kinder|jugendchor/i.test(d) ? 'family' : /operette/i.test(d) ? 'operetta' : /ballett/i.test(d) ? 'ballet'
    : /konzert|adventsingen|requiem|gala|singalong/i.test(d) ? 'concert' : /\boper\b|oper von|große oper/i.test(d) ? 'opera' : 'other';
};
// A performance's end is the endDate the page gives ("19:00 - 21:00"), from the most recent capture that gives one (a later
// capture carries any change of the running time); that capture is named on the record. first_listed is the earliest
// capture that lists the performance.
async function volksoper() {
  const out = [], seen = new Map();
  for (const [ts, url, from, to] of VO_PAGES) {
    const html = await get(wayback(ts, url), {optional: true});
    if (!html) {console.warn('skipped (the Archive did not serve it): ' + wayback(ts, url)); continue;}
    for (const art of html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? []) {
      if (!art.includes('schema.org/Event')) continue;
      const loc = (/<span class="event-location">([\s\S]*?)<\/span>/.exec(art) ?? [, ''])[1].trim(), start = (/itemprop="startDate"\s+content="([^"]+)"/.exec(art) ?? [])[1];
      const end = (/itemprop="endDate"\s+content="([^"]+)"/.exec(art) ?? [])[1];
      const title = text((/<h2 class="event-title"[^>]*>([\s\S]*?)<\/h2>/.exec(art) ?? [, ''])[1]), desc = text((/<p class="event-description">([\s\S]*?)<\/p>/.exec(art) ?? [, ''])[1]);
      const prod = (/href="(https:\/\/www\.volksoper\.at\/produktion\/[^"]+)"/.exec(art) ?? [])[1] ?? null;
      // Performances only: not the season presentation, and not a day marked as having no performance.
      if (loc !== 'Volksoper' || !start || !title || /Spielplanpräsentation|Keine Vorstellung/i.test(title) || start.slice(0, 10) < from || start.slice(0, 10) > to) continue;
      // A performance listed on two pages (a season page and a month page) is taken once, from the first; the other pages
      // can still give its end and an earlier first listing.
      const key = Date.parse(start) + ' ' + title;
      if (!seen.has(key)) {
        const genre = genreOf(title, desc);
        const record = {venue_id: 'venue-volksoper-wien', kind: genre === 'concert' ? 'concert' : 'theatre', title, performer: 'Volksoper Wien', slug: slug(title),
          starts_at: zonedTime(Date.parse(start), VIENNA), time_source: 'source', source_id: 'volksoper-wien', source_url: wayback(ts, url), captured_at: tsIso(ts),
          facts: {genre, production_page: prod, location: loc, first_listed: tsIso(ts)}};
        seen.set(key, {record, endTs: null, firstTs: ts});
        out.push(record);
      }
      const hit = seen.get(key);
      if (ts < hit.firstTs) {hit.firstTs = ts; hit.record.facts.first_listed = tsIso(ts);}
      if (end && (!hit.endTs || ts > hit.endTs)) {
        hit.endTs = ts;
        Object.assign(hit.record, {ends_at: zonedTime(Date.parse(end), VIENNA), end_source: 'source', end_source_url: wayback(ts, url), end_captured_at: tsIso(ts)});
      }
    }
  }
  return out;
}

// ---------- Venues ----------
async function venues() {
  const wd = await getJson('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|claims|info&languages=de|en&ids=Q151374|Q644028|Q694747');
  const claim = (q, p) => (wd.entities[q].claims[p] ?? []).map(c => c.mainsnak.datavalue?.value).filter(Boolean);
  const wb = await get(wayback('20260711054848', 'https://www.waldbuehne-berlin.de/programm-und-tickets/'));
  const wbAddress = /"streetAddress":"([^"]+)","addressLocality":"([^"]+)","postalCode":"(\d+)"/.exec(wb);
  const v = (venue_id, q, name, city, tz, address, extra = {}) => ({venue_id, name, city, country: tz === VIENNA ? 'Austria' : 'Germany', time_zone: tz, address,
    coordinates: claim(q, 'P625').map(c => ({lat: c.latitude, lon: c.longitude}))[0], capacity: Number((claim(q, 'P1083')[0]?.amount ?? '').replace('+', '')) || null,
    wikidata: q, wikidata_revision: wd.entities[q].lastrevid, chart: CHARTS[venue_id], ...extra});
  return [
    v('venue-olympiastadion-berlin', 'Q151374', 'Olympiastadion Berlin', 'Berlin', BERLIN, claim('Q151374', 'P6375')[0].text.replace('D-', '')),
    v('venue-waldbuehne-berlin', 'Q644028', 'Waldbühne', 'Berlin', BERLIN, unescape(wbAddress[1]) + ', ' + wbAddress[3] + ' ' + wbAddress[2],
      {address_source: wayback('20260711054848', 'https://www.waldbuehne-berlin.de/programm-und-tickets/') + ' (schema.org PostalAddress)'}),
    v('venue-volksoper-wien', 'Q694747', 'Volksoper Wien', 'Vienna', VIENNA, claim('Q694747', 'P6375')[0].text + ', 1090 Wien',
      {address_source: 'Wikidata P6375; postcode from https://www.volksoper.at/llms.txt (read ' + READ_ON + ')'}),
  ];
}

// ---------- Show IDs: the title's slug and the date; the examples' pinned shows keep a month-day suffix ----------
const PINNED = new Set(['venue-volksoper-wien 2026-12-12 19:00', 'venue-olympiastadion-berlin 2026-12-12 13:00', 'venue-volksoper-wien 2026-12-04 19:00',
  'venue-volksoper-wien 2026-12-18 18:00']);
function assignIds(events) {
  const used = new Map();
  for (const e of events) {
    const date = e.starts_at.slice(0, 10), key = e.venue_id + ' ' + date + ' ' + e.starts_at.slice(11, 16);
    let id = 'show-' + e.slug + '-' + (PINNED.has(key) ? date.slice(5).replace('-', '') : date.slice(2).replace(/-/g, ''));
    if (used.has(id)) id += '-' + e.starts_at.slice(11, 16).replace(':', '');
    used.set(id, true);
    e.event_id = id;
  }
  return events;
}

// ---------- Olympiastadion: concerts already announced for 2027 ----------
// The stadium's own events page (olympiastadion.berlin/de/termine/, read once on READ_ON; its robots.txt disallows
// nothing there) lists the events announced for 2027, each with its date and event page. No capture of the Internet
// Archive holds them yet. The event pages give no start time, so the stadium's typical 19:00 is used and marked; S25
// Berlin (a run, left out in 2026 as well) and the DFB-Pokal final (below) are not taken from it. Facts only: date,
// title and the event page.
const OS_LIVE = 'https://olympiastadion.berlin/de/termine/';
const OS_LIVE_SKIP = /^(s25-berlin|dfb-pokalfinale)/;
const OS_PERFORMER = {'U2': 'U2', 'Backstreet Boys': 'Backstreet Boys', 'Lollapalooza Berlin': 'Lollapalooza Berlin'};
async function olympiastadionAnnounced() {
  const html = await get(OS_LIVE), seen = new Map();
  for (const m of html.matchAll(/<a href="(https:\/\/olympiastadion\.berlin\/events\/([^"/]+)\/)" class="card-link">([\s\S]*?)<\/a>/g)) {
    const d = /<div class="card__date c-date">\s*<span>(\d{2})\.(\d{2})<\/span>\s*<span>(\d{4})<\/span>/.exec(m[3]), h = /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(m[3]);
    if (!d || !h || OS_LIVE_SKIP.test(m[2])) continue;
    const date = d[3] + '-' + d[2] + '-' + d[1];
    if (!announced(date) || seen.has(m[1])) continue;
    // An added date ("Zusatzshow") is the same tour; the presenting sponsor is not part of the title.
    const title = text(h[1]).replace(/\s+ZUSATZSHOW$/i, '').replace(/\s+presented by .*$/i, '').replace(/&#8211;|–/g, '–');
    const performer = Object.keys(OS_PERFORMER).find(k => title.startsWith(k));
    if (!performer) throw Error('No performer for the announced event ' + title);
    seen.set(m[1], {venue_id: 'venue-olympiastadion-berlin', kind: 'concert', title: performer === 'Lollapalooza Berlin' ? title : title.replace(/:\s+/, ' – '), performer: OS_PERFORMER[performer],
      slug: slug(performer), starts_at: local(date, '19:00', BERLIN), time_source: 'typical', source_id: 'olympiastadion-berlin', source_url: m[1], read_on: READ_ON,
      facts: {events_page: OS_LIVE}, after_window: true});
  }
  return [...seen.values()];
}

// The DFB-Pokal final 2027, fixed for 29 May 2027 at the Olympiastadion (de.wikipedia "DFB-Pokal 2026/27", revision
// 273027069, read 2026-12-14); the kick-off is not yet announced, so a provisional 20:00 is used and marked.
const POKAL_2027 = {venue_id: 'venue-olympiastadion-berlin', kind: 'sports', title: 'DFB-Pokalfinale 2027', performer: 'DFB-Pokalfinale', slug: 'dfb-pokalfinale',
  starts_at: '2027-05-29T20:00:00+02:00', time_source: 'provisional', source_id: 'wikipedia-facts',
  source_url: 'https://de.wikipedia.org/w/index.php?title=DFB-Pokal_2026/27&oldid=273027069', read_on: READ_ON, facts: {competition: 'DFB-Pokal 2026-27, final'}, after_window: true};
async function main() {
  const [h, os, wb, vo, vn] = [await hertha(), await olympiastadion(), await waldbuehne(), await volksoper(), await venues()];
  os.push(POKAL_2027, ...await olympiastadionAnnounced());
  const events = assignIds([...h, ...os, ...wb, ...vo].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.venue_id.localeCompare(b.venue_id) || a.title.localeCompare(b.title)))
    .map(({slug: _s, ...e}) => ({event_id: e.event_id, ...e}));
  const dir = path.join(pkg, 'data/real');
  fs.mkdirSync(dir, {recursive: true});
  const write = (file, value) => fs.writeFileSync(path.join(dir, file), JSON.stringify(value, null, 1) + '\n');
  write('venues.json', {read_on: READ_ON, rule: 'The three venues whose seating charts are freely licensed on Wikimedia Commons; facts from Wikidata (CC0) and the venues\' own pages.', venues: vn});
  write('sections.json', {read_on: READ_ON, rule: 'Section names and levels read off each venue\'s Commons chart; the Volksoper\'s rows as the chart numbers them (seat ranges approximate).',
    charts: CHARTS, sections: SECTIONS, rows: {'venue-volksoper-wien': VOLKSOPER_ROWS}});
  write('captures.json', {read_on: READ_ON, note: 'Every Wayback Machine capture the import read, by source: the capture URL (id_ form, the page as archived) and its timestamp.',
    captures: [...CAPTURES.values()].sort((a, b) => a.source_id.localeCompare(b.source_id) || a.captured_at.localeCompare(b.captured_at) || a.url.localeCompare(b.url))});
  write('events.json', {read_on: READ_ON, window: WINDOW, announced_after_window: AFTER, rule: 'Every event in the window at the three venues that the sources list, and those already announced for 2027 (after_window: true); Volksoper performances in the main house only, within the window. Facts only.',
    events});
  const by = {};
  for (const e of events) by[e.venue_id] = (by[e.venue_id] ?? 0) + 1;
  console.log('wrote data/real: ' + events.length + ' events ' + JSON.stringify(by) + ', ' + vn.length + ' venues');
}
main().catch(error => {console.error(error); process.exit(1);});
