'use strict';
// Fetches the real sources once and stores only facts with provenance (URL, terms, retrieval date, SHA-256 of what was fetched)
// under data/anchors/. Nothing fetched is written to the repository except these facts.
//   iana-tz.json        2025-2026 transitions of the five dataset zones from the latest IANA tz release's rules, and the same
//                       transitions computed by Node's ICU, one entry per Node version (process.versions.tz)
//   opm-holidays.json   US federal holidays 2025 and 2026 (OPM), used for cancelled occurrences
//   ami-corpus.json     aggregate statistics of the AMI Meeting Corpus manual annotations (CC BY 4.0): meeting length, speakers,
//                       segment and turn length, speaking rate, pauses and overlap, for cue timing; no IDs, names, words or audio
//   node scripts/fetch-anchors.cjs          fetch the sources (network; light) and write the three anchors
//   node scripts/fetch-anchors.cjs --icu    add this Node's ICU transitions to data/anchors/iana-tz.json (no network)
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const {root, readJson, writeJson, has, sha256} = require('./lib.cjs');
const z = require('../src/zones.cjs');
const OUT = path.join(root, 'data/anchors');
const ZONES = ['America/Chicago', 'America/Toronto', 'Europe/Lisbon', 'Asia/Singapore', 'America/Los_Angeles'];
const FROM = Date.UTC(2025, 0, 1), TO = Date.UTC(2027, 0, 1), HOUR = 3600000, MINUTE = 60000;
const today = () => new Date().toISOString().slice(0, 10);
const UA = {'user-agent':'quorumble-anchor-fetch/1.0'};

async function get(url) {
  const res = await fetch(url, {headers:UA});
  if (!res.ok) throw new Error(url + ' answered ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}
const source = (source_id, url, buf, terms, media_type, extra = {}) => ({source_id, url, terms, retrieved_on:today(), sha256:sha256(buf), bytes:buf.length, media_type, ...extra});
const text = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// ---- IANA tz ---------------------------------------------------------------------------------------------------
function untar(buf) {
  const files = new Map();
  for (let at = 0; at + 512 <= buf.length;) {
    const name = buf.toString('latin1', at, at + 100).replace(/\0.*$/s, '');
    if (!name) break;
    const size = parseInt(buf.toString('latin1', at + 124, at + 136).replace(/\0.*$/s, '').trim() || '0', 8);
    files.set(name, buf.subarray(at + 512, at + 512 + size).toString('utf8'));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}
const hms = s => {const neg = s.startsWith('-'), [h, m = '0', x = '0'] = s.replace('-', '').split(':'); return (neg ? -1 : 1) * ((+h * 60 + +m) * 60 + +x) * 1000;};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function ruleDay(year, month, on) {
  const m = MONTHS.indexOf(month), last = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
  if (/^\d+$/.test(on)) return +on;
  if (on.startsWith('last')) {const wd = DAYS.indexOf(on.slice(4)); for (let d = last; ; d--) if (new Date(Date.UTC(year, m, d)).getUTCDay() === wd) return d;}
  const [, wdName, day] = on.match(/^(\w{3})>=(\d+)$/), wd = DAYS.indexOf(wdName);
  for (let d = +day; ; d++) if (new Date(Date.UTC(year, m, d)).getUTCDay() === wd) return d;
}
const offsetText = msOff => (msOff < 0 ? '-' : '+') + String(Math.floor(Math.abs(msOff) / HOUR)).padStart(2, '0') + ':' + String(Math.abs(msOff) % HOUR / MINUTE).padStart(2, '0');
// The zone's current line (its last continuation, no UNTIL) and the transitions its rules give in 2025 and 2026.
function zoneFacts(files, zone) {
  const lines = [...files.values()].join('\n').split('\n'), i = lines.findIndex(l => new RegExp('^Zone\\s+' + zone.replace('/', '\\/') + '\\s').test(l));
  if (i < 0) throw new Error('Zone ' + zone + ' not found in tzdata.');
  const block = [lines[i].replace(/^Zone\s+\S+/, '')];
  for (let k = i + 1; k < lines.length && /^\s+[-\d]/.test(lines[k]); k++) block.push(lines[k]);
  const current = block[block.length - 1].replace(/#.*/, '').trim(), [stdoff, ruleName, format] = current.split(/\s+/);
  const std = hms(stdoff), ruleLines = [], transitions = [];
  if (ruleName !== '-') {
    for (const l of lines) {
      const f = l.replace(/#.*/, '').trim().split(/\s+/);
      if (f[0] !== 'Rule' || f[1] !== ruleName) continue;
      const fromY = +f[2], toY = f[3] === 'max' ? 9999 : f[3] === 'only' ? fromY : +f[3];
      if (toY < 2025 || fromY > 2026) continue;
      ruleLines.push(l.replace(/\s+#.*$/, '').trim());
      for (const year of [2025, 2026]) {
        if (year < fromY || year > toY) continue;
        const day = ruleDay(year, f[5], f[6]), at = f[7], save = hms(f[8].replace(/[sd]$/, ''));
        transitions.push({year, day, at, save, letter:f[9], month:f[5]});
      }
    }
    transitions.sort((a, b) => a.year - b.year || MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month));
  }
  let save = transitions.length ? transitions[transitions.length - 1].save : 0;
  const out = transitions.map(t => {
    const local = Date.UTC(t.year, MONTHS.indexOf(t.month), t.day) + hms(t.at.replace(/[wsugz]$/, ''));
    const utc = /[ugz]$/.test(t.at) ? local : /s$/.test(t.at) ? local - std : local - std - save;
    const row = {utc:new Date(utc).toISOString().replace('.000Z', 'Z'), offset_before:offsetText(std + save), offset_after:offsetText(std + t.save),
      abbreviation:format.includes('%s') ? format.replace('%s', t.letter === '-' ? '' : t.letter) : format.split('/')[t.save ? 1 : 0] || format};
    save = t.save;
    return row;
  });
  return {zone, current_line:current, std_offset:offsetText(std), rules:ruleName, format, rule_lines:ruleLines, transitions:out};
}
// Transitions as Node's ICU computes them: hourly offsets 2025-01-01..2027-01-01 (src/zones.cjs offsetAt), each change refined to the minute.
function icuTransitions(zone) {
  const out = [], off = t => z.offsetAt(t, zone);
  for (let t = FROM; t < TO; t += HOUR) {
    if (off(t) === off(t + HOUR)) continue;
    let lo = t, hi = t + HOUR;
    while (hi - lo > MINUTE) {const mid = lo + Math.floor((hi - lo) / 2 / MINUTE) * MINUTE || lo + MINUTE; if (off(mid) === off(lo)) lo = mid; else hi = mid;}
    out.push({utc:new Date(hi).toISOString().replace('.000Z', 'Z'), offset_before:offsetText(off(lo) * MINUTE), offset_after:offsetText(off(hi) * MINUTE)});
  }
  return out;
}
function icuCheck(anchor) {
  const zones = {}, differences = [];
  for (const zone of ZONES) {
    const icu = icuTransitions(zone), facts = anchor.zones.find(x => x.zone === zone).transitions;
    zones[zone] = icu;
    const key = r => r.utc + ' ' + r.offset_before + ' ' + r.offset_after, a = icu.map(key), b = facts.map(key);
    if (a.join('|') !== b.join('|')) differences.push({zone, icu:a, iana:b});
  }
  return {node:process.version, tz:process.versions.tz, icu:process.versions.icu, checked_on:today(), agrees_with:anchor.release.version, agrees:differences.length === 0, differences, transitions:zones};
}
async function iana() {
  const pageUrl = 'https://www.iana.org/time-zones', page = await get(pageUrl), t = text(page.toString('utf8'));
  const m = t.match(/Latest version\s+(\d{4}[a-z])\s+Released\s+(\d{4}-\d{2}-\d{2})/);
  if (!m) throw new Error('IANA page: latest version not found.');
  const url = 'https://data.iana.org/time-zones/releases/tzdata' + m[1] + '.tar.gz', tar = await get(url), files = untar(zlib.gunzipSync(tar));
  const used = new Map(['northamerica', 'europe', 'asia'].map(n => [n, files.get(n)]));
  const terms = 'The tz database is in the public domain (IANA time zone database; https://www.iana.org/time-zones). Facts (rule lines, offsets, transitions) only.';
  const anchor = {anchor:'iana-tz', release:{version:m[1], released:m[2]},
    sources:[source('iana-tz-page', pageUrl, page, terms, 'text/html'), source('iana-tzdata-' + m[1], url, tar, terms, 'application/gzip', {files_used:[...used.keys()]})],
    note:'Transitions are computed from the release\'s Rule and Zone lines for each zone\'s current line; times are UTC instants with the offsets before and after.',
    zones:ZONES.map(zone => zoneFacts(used, zone))};
  return anchor;
}

// ---- OPM federal holidays ----------------------------------------------------------------------------------------
async function opm() {
  const url = 'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/', page = await get(url), html = page.toString('utf8'), years = {};
  for (const year of [2025, 2026]) {
    const at = html.indexOf('<caption>' + year + ' Holiday Schedule</caption>'), end = html.indexOf('</table>', at);
    if (at < 0 || end < 0) throw new Error('OPM page: ' + year + ' table not found.');
    const rows = [...html.slice(at, end).matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)];
    years[year] = rows.map(([, d, name]) => {
      const footnote = (d.match(/Footnote">(\*+)</) || [])[1] || null, [, weekday, month, day] = text(d).trim().match(/^(\w+), (\w+) (\d{2})/);
      const date = year + '-' + String(MONTHS.indexOf(month.slice(0, 3)) + 1).padStart(2, '0') + '-' + day;
      return {date, weekday, holiday:text(name).trim().replace(/’/g, '\''), footnote};
    });
  }
  return {anchor:'opm-federal-holidays', sources:[source('opm-federal-holidays', url, page,
    'U.S. Office of Personnel Management page, a work of the U.S. government; facts only (dates and holiday names), no reuse statement on the page; the page is not redistributed.', 'text/html')],
    note:'Inauguration Day (2025-01-20) applies to Federal employees in the Washington, DC, area only (footnote *); the generator uses every listed date in America/Chicago.', holidays:years};
}

// ---- AMI Meeting Corpus ------------------------------------------------------------------------------------------
function unzip(buf, want) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10), out = new Map();
  for (let i = 0, at = buf.readUInt32LE(eocd + 16); i < count; i++) {
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), n = buf.readUInt16LE(at + 28), x = buf.readUInt16LE(at + 30), k = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42), name = buf.toString('utf8', at + 46, at + 46 + n);
    at += 46 + n + x + k;
    if (!want(name)) continue;
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28), raw = buf.subarray(start, start + size);
    out.set(name, (method === 8 ? zlib.inflateRawSync(raw) : raw).toString('latin1'));
  }
  return out;
}
const q = (xs, p) => {const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null;};
const r2 = x => Math.round(x * 100) / 100, mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
const dist = xs => ({n:xs.length, mean:r2(mean(xs)), p10:r2(q(xs, 0.1)), p25:r2(q(xs, 0.25)), median:r2(q(xs, 0.5)), p75:r2(q(xs, 0.75)), p90:r2(q(xs, 0.9))});
function amiStats(files) {
  const durations = new Map(), speakers = new Map();
  for (const m of files.get('corpusResources/meetings.xml').matchAll(/<meeting\b[^>]*observation="([^"]+)"[^>]*duration="(\d+)"[^>]*>([\s\S]*?)<\/meeting>/g)) {
    durations.set(m[1], +m[2]); speakers.set(m[1], (m[3].match(/<speaker\b/g) || []).length);
  }
  const segs = new Map(), wordsBy = new Map();
  for (const [name, xml] of files) {
    const s = name.match(/^segments\/(\w+)\.(\w)\.segments\.xml$/), w = name.match(/^words\/(\w+)\.(\w)\.words\.xml$/);
    if (s) {
      const list = [...xml.matchAll(/transcriber_start="([\d.]+)" transcriber_end="([\d.]+)"/g)].map(x => [+x[1], +x[2]]).filter(x => x[1] > x[0]);
      if (!segs.has(s[1])) segs.set(s[1], new Map());
      segs.get(s[1]).set(s[2], list);
    } else if (w) {
      const list = [...xml.matchAll(/<w\b([^>]*)>/g)].map(x => x[1]).filter(a => !/punc="true"/.test(a))
        .map(a => [+(a.match(/starttime="([\d.]+)"/) || [])[1], +(a.match(/endtime="([\d.]+)"/) || [])[1]]).filter(x => Number.isFinite(x[0]) && Number.isFinite(x[1]));
      if (!wordsBy.has(w[1])) wordsBy.set(w[1], []);
      for (const x of list) wordsBy.get(w[1]).push([x[0], x[1], w[2]]);
    }
  }
  const meetings = [...segs.keys()].filter(id => durations.has(id) && wordsBy.has(id));
  const segDur = [], turnWords = [], turnSec = [], gaps = [], minutes = [], spk = {};
  let words = 0, turnTime = 0, overlapTurns = 0, transitions = 0, speech = 0, overlap = 0, meetingTime = 0;
  for (const id of meetings) {
    const d = durations.get(id) / 60;
    minutes.push(d); meetingTime += durations.get(id);
    const n = [...segs.get(id).values()].filter(l => l.length).length;
    spk[n] = (spk[n] || 0) + 1;
    const marks = [];
    for (const list of segs.get(id).values()) for (const [a, b] of list) {segDur.push(b - a); marks.push([a, 1], [b, -1]);}
    marks.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let open = 0, last = 0;
    for (const [t, dlt] of marks) {if (open >= 1) speech += t - last; if (open >= 2) overlap += t - last; open += dlt; last = t;}
    const ws = wordsBy.get(id).sort((x, y) => x[0] - y[0]);
    words += ws.length;
    let turn = null, prevEnd = null;
    const close = () => {if (!turn) return; turnWords.push(turn.n); turnSec.push(turn.end - turn.start); turnTime += turn.end - turn.start;
      if (prevEnd !== null) {transitions++; if (turn.start < prevEnd) overlapTurns++; else gaps.push(turn.start - prevEnd);} prevEnd = turn.end;};
    for (const [a, b, who] of ws) {
      if (turn && turn.who === who) {turn.n++; turn.end = Math.max(turn.end, b);}
      else {close(); turn = {who, start:a, end:b, n:1};}
    }
    close();
  }
  return {meetings_measured:meetings.length, meetings_listed:durations.size, recorded_hours:r2(meetingTime / 3600),
    meeting_minutes:dist(minutes), speakers_per_meeting:spk, segment_seconds:dist(segDur),
    turn_words:dist(turnWords), turn_seconds:dist(turnSec), pause_between_turns_seconds:dist(gaps),
    overlapping_turn_starts_share:r2(overlapTurns / transitions), overlap_share_of_speech_time:r2(overlap / speech), speech_share_of_meeting_time:r2(speech / meetingTime),
    words_per_minute_of_turn_time:r2(words / (turnTime / 60)), words_per_meeting_minute:r2(words / (meetingTime / 60)), words_counted:words};
}
async function ami() {
  const base = 'https://groups.inf.ed.ac.uk/ami/', corpusUrl = base + 'corpus/', licenseUrl = base + 'corpus/license.shtml';
  const zipUrl = base + 'AMICorpusAnnotations/ami_public_manual_1.6.2.zip';
  const corpus = await get(corpusUrl), license = await get(licenseUrl), zip = await get(zipUrl);
  const stated = text(corpus.toString('latin1')).match(/consisting of (\d+) hours of meeting recordings/);
  if (!/Creative Commons Attribution 4\.0/.test(text(license.toString('latin1')))) throw new Error('AMI licence page does not name CC BY 4.0.');
  const files = unzip(zip, n => n === 'corpusResources/meetings.xml' || /^(segments|words)\/\w+\.\w\.(segments|words)\.xml$/.test(n));
  const terms = 'AMI Meeting Corpus, CC BY 4.0 (licence page ' + licenseUrl + '). Attribution: "AMI Meeting Corpus, University of Edinburgh and the AMI Consortium, CC BY 4.0". ' +
    'Only aggregate statistics are stored; no text, audio, meeting IDs, participant codes or names.';
  return {anchor:'ami-corpus', sources:[source('ami-corpus-page', corpusUrl, corpus, terms, 'text/html', {stated:stated ? stated[0] : null}),
    source('ami-license-page', licenseUrl, license, terms, 'text/html'), source('ami-manual-annotations-1.6.2', zipUrl, zip, terms, 'application/zip')],
    license:'CC-BY-4.0', attribution:'AMI Meeting Corpus, University of Edinburgh and the AMI Consortium, CC BY 4.0',
    method:'Derived from the manual annotations zip: meeting durations and speaker counts from corpusResources/meetings.xml; speech segments from segments/*.xml (transcriber_start/end); ' +
      'word timings from words/*.xml (punctuation tokens excluded). A turn is a maximal run of one speaker\'s consecutive words in time order across the meeting; pauses are the gaps between ' +
      'consecutive turns that do not overlap; overlap shares come from the segments. Meetings without both segments and words are left out.',
    stats:amiStats(files)};
}

async function main() {
  fs.mkdirSync(OUT, {recursive:true});
  const file = path.join(OUT, 'iana-tz.json');
  if (has('--icu')) {
    const anchor = readJson(file), check = icuCheck(anchor);
    anchor.icu_checks = {...anchor.icu_checks, [process.version]:check};
    anchor.icu_checks = Object.fromEntries(Object.entries(anchor.icu_checks).sort(([a], [b]) => a.localeCompare(b, 'en', {numeric:true})));
    writeJson(file, anchor, 1);
    console.log('ICU ' + process.version + ' (tz ' + check.tz + '): ' + (check.agrees ? 'agrees' : 'DIFFERS') + ' with IANA ' + anchor.release.version + '.');
    return;
  }
  const tz = await iana();
  tz.icu_checks = {[process.version]:icuCheck(tz)};
  writeJson(file, tz, 1);
  const hol = await opm();
  writeJson(path.join(OUT, 'opm-holidays.json'), hol, 1);
  const corpus = await ami();
  writeJson(path.join(OUT, 'ami-corpus.json'), corpus, 1);
  console.log('IANA ' + tz.release.version + ' (' + tz.zones.map(x => x.zone + ' ' + x.transitions.length).join(', ') + '); OPM ' + Object.entries(hol.holidays).map(([y, l]) => y + ' ' + l.length).join(', ') +
    '; AMI ' + corpus.stats.meetings_measured + ' meetings, ' + corpus.stats.words_counted + ' words. ICU ' + process.version + ' tz ' + process.versions.tz + ' ' + (tz.icu_checks[process.version].agrees ? 'agrees' : 'DIFFERS') + '.');
}
main().catch(e => {console.error(e.message); process.exit(1);});
