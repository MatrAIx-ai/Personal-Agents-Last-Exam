'use strict';

// Read-only collector for the real public_event facts in fixtures/history/public-events.json.
// Development tool: the App, its tests and the replay suites never run it, and nothing at run time
// depends on the network.
//
//   node fixtures/history/sources/collect.cjs wof [--from 6950] [--to 7940]   WOF tournament pages, one per ID
//   node fixtures/history/sources/collect.cjs bpa                             BPA event histories and WBC schedules
//   node fixtures/history/sources/collect.cjs records                         write fixtures/history/public-events.json
//
// Every request is one plain HTTP GET of a public page (no login, form, cookie or API), at most one
// per second. Pages are parsed in memory and never written to disk. Only page-level facts are kept,
// in the git-ignored folder .artifacts/tableround-sources/: SHA-256 and size of the bytes as
// received, retrieval time and the event-level fields parsed below. Player, winner and GM names,
// player IDs, ratings, scores, rooms and report text are never parsed out or stored.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..', '..', '..', '..', '..');
const STORE = path.join(ROOT, '.artifacts', 'tableround-sources');
const OUT = path.join(__dirname, '..', 'public-events.json');
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const AGENT = 'Mozilla/5.0 (compatible; dataset-collector; read-only, one request per second)';
const VERSION = '2.1.0';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : fallback; };

async function get(url) {
  const res = await fetch(url, {headers: {'User-Agent': AGENT, Accept: 'text/html'}, redirect: 'follow'});
  const buf = Buffer.from(await res.arrayBuffer());
  const page = {url, final_url: res.url, http: res.status, bytes: buf.length, sha256: sha(buf), retrieved_at: now()};
  await sleep(1000);
  return {page, html: buf.toString('utf8')};
}

const ENTITIES = {amp: '&', apos: "'", quot: '"', nbsp: ' ', lt: '<', gt: '>', rarr: '→', ndash: '–', mdash: '—'};
const decode = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();
const cells = row => [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => decode(c[1].replace(/<[^>]+>/g, ' ')));
const rows = html => [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(m => cells(m[0]));

// ---------------------------------------------------------------- WOF ratings
// https://www.worldothello.org/ratings/tournament?tournamentID=<id>
function wofFacts(html) {
  const main = html.match(/<span class="tournamentMainName">([^<]*)<\/span><br><span class="dates">([^<]*)<\/span>/);
  if (!main) return {found: false};
  const title = decode(main[1]);
  const m = title.match(/^(.*)\s\(([^()]+)\)$/);
  const pre = html.indexOf('__________');
  const preEnd = pre >= 0 ? html.indexOf('</pre>', pre) : -1;
  const notes = pre >= 0 && preEnd > pre ? html.slice(pre + 10, preEnd).split('\n').map(decode).filter(Boolean) : [];
  // Only a category line such as "Classical tournament" is kept; any other note line is counted, not copied.
  const category = notes.find(l => /^[A-Za-z][A-Za-z -]{2,40} tournament$/i.test(l)) || null;
  const players = html.match(/<i>(\d+) players<\/i>/);
  return {found: true, name: m ? m[1].trim() : title, country: m ? m[2].trim() : null, title_line: `${title} ${decode(main[2])}`, date_text: decode(main[2]),
    category, other_note_lines: notes.filter(l => l !== category).length, players: players ? Number(players[1]) : null,
    players_line: players ? `${players[1]} players` : null, games: (html.match(/<tr class="game/g) || []).length,
    results_heading: html.includes('Here are all results.'),
    play_dates: [...new Set([...html.matchAll(/<span class="tournamentStartDate">(\d{4}-\d{2}-\d{2})<\/span>/g)].map(x => x[1]))].sort()};
}

async function collectWof() {
  const from = Number(arg('--from', 6950)), to = Number(arg('--to', 7940));
  const file = path.join(STORE, 'wof-ratings.pages.jsonl');
  fs.mkdirSync(STORE, {recursive: true});
  const done = new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).id) : []);
  for (let id = from; id <= to; id++) {
    if (done.has(id)) continue;
    const {page, html} = await get(`https://www.worldothello.org/ratings/tournament?tournamentID=${id}`);
    fs.appendFileSync(file, JSON.stringify({id, http: page.http, bytes: page.bytes, sha256: page.sha256, ...wofFacts(html), retrieved_at: page.retrieved_at}) + '\n');
  }
  console.log(`WOF pages ${from}..${to}: ${fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length} lines in ${path.relative(ROOT, file)}`);
}

// ---------------------------------------------------------------- BPA / WBC
const BPA = 'https://www.boardgamers.org';

// Event history page: the World Boardgaming Championships table (Year | Winner | Players), headed
// "World Boardgaming Championships" (on one page "WBC Tournament Winners"). Many pages continue the same
// HTML table with other tournaments, each under a heading such as "BPA PBEM Tournaments", "WAM Event
// History", "Euro Quest BPA" or "Waterloo Event History", and end with "BPA Laurels". A heading is a one-cell
// row with text, or a cell with BPA's laurelistheader class (some pages write that cell without an opening
// <tr>, so it is found by its place in the page). A footnote row ("* Saratoga", "Formerly Monsters Ravage
// America (MRA)") is not a heading. Only the rows between the WBC heading and the next heading are read,
// and of them only the year and the count; a year listed twice in the WBC section is not used.
const WBC_HEADING = /^(World Boardgaming Championships|WBC Tournament Winners)$/;
const isHeading = r => r.length === 1 && r[0] !== '' && !/^(\*|formerly\b)/i.test(r[0]);

function bpaHistory(html) {
  const table = [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(m => ({at: m.index, cells: cells(m[0])}));
  const headings = [...table.filter(r => isHeading(r.cells)).map(r => ({at: r.at, text: r.cells[0]})),
    ...[...html.matchAll(/<(td|th|span)\b[^>]*\blaurelistheader\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => ({at: m.index, text: decode(m[2].replace(/<[^>]+>/g, ' '))}))
      .filter(h => h.text)].sort((a, b) => a.at - b.at);
  const start = headings.find(h => WBC_HEADING.test(h.text));
  if (!start) return {table: null, unit: null, years: {}, repeated_years: []};
  const next = headings.find(h => h.at > start.at && !WBC_HEADING.test(h.text));
  const section = table.filter(r => r.at > start.at && (!next || r.at < next.at)).map(r => r.cells);
  const header = section.findIndex(r => r.length >= 3 && r[0] === 'Year' && /^(Players|Teams|Pairs)$/.test(r[r.length - 1]));
  if (header < 0) return {table: start.text, unit: null, years: {}, repeated_years: []};
  const unit = section[header][section[header].length - 1].toLowerCase();
  const years = {}, repeated = new Set();
  for (const r of section.slice(header + 1)) {
    if (!(r.length >= 3 && /^(2025|2026)$/.test(r[0]) && /^\d+$/.test(r[r.length - 1]))) continue;
    if (r[0] in years) repeated.add(r[0]);
    years[r[0]] = Number(r[r.length - 1]);
  }
  for (const y of repeated) delete years[y];
  return {table: start.text, unit, years, repeated_years: [...repeated]};
}

// WBC schedule spreadsheet: Date | Day Code | Time | Event Code | Event | Round/Heat | Class | Format | Style | Duration | Location | GM | Change Date.
// Kept: date, day, time, event code, event, round/heat, format, style. Location and GM are dropped.
function bpaSchedule(html) {
  const out = [];
  for (const r of rows(html)) {
    if (r.length < 13) continue;
    const d = r[0].match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
    if (!d) continue;
    out.push({date: `20${d[3]}-${d[1].padStart(2, '0')}-${d[2].padStart(2, '0')}`, day: r[1], time: r[2], code: r[3], event: r[4], session: r[5], format: r[7], style: r[8]});
  }
  return out;
}

function bpaLegend(html) {
  const text = decode(html.replace(/<[^>]+>/g, ' '));
  const legend = {};
  for (const m of text.matchAll(/([A-Z][A-Z :-]{3,60}?) \(([A-Za-z -]{1,8})\):/g)) legend[m[2].toUpperCase()] = m[1].trim();
  return legend;
}

async function collectBpa() {
  fs.mkdirSync(STORE, {recursive: true});
  const out = {collector_version: VERSION, pages: {}, histories: {}, schedules: {}, legend: null, venue: {}};
  const index = await get(`${BPA}/eventhistory/index.html`);
  out.pages.history_index = index.page;
  const codes = [...new Set([...index.html.matchAll(/eventhistory\/([A-Za-z0-9]+)\.html/g)].map(m => m[1]))].filter(c => c !== 'index');
  for (const year of ['2025', '2026']) {
    const s = await get(`${BPA}/wbc${year.slice(2)}/schedule-spreadsheet-${year}.html`);
    out.pages['schedule_' + year] = s.page;
    out.schedules[year] = bpaSchedule(s.html);
  }
  const legend = await get(`${BPA}/wbc-eventdescription.html`);
  out.pages.legend = legend.page;
  out.legend = bpaLegend(legend.html);
  const lodging = await get(`${BPA}/wbclodging.html`);
  out.pages.lodging = lodging.page;
  const venue = decode(lodging.html.replace(/<[^>]+>/g, ' ')).match(/mountainsides of Southwest Pennsylvania from July 26 th\w* August 3, 2025/);
  out.venue['2025'] = venue ? venue[0] : null;
  const shuttle = year => out.schedules[year].some(r => /^Shuttle from Pittsburgh Airport$/.test(r.event));
  out.venue.shuttle = {2025: shuttle('2025'), 2026: shuttle('2026')};
  for (const code of codes) {
    const h = await get(`${BPA}/eventhistory/${code}.html`);
    out.histories[code] = {page: h.page, ...bpaHistory(h.html)};
  }
  const file = path.join(STORE, 'bpa-wbc.pages.json');
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  console.log(`BPA: ${codes.length} event histories, schedules ${Object.entries(out.schedules).map(([y, r]) => y + ' ' + r.length + ' rows').join(', ')} -> ${path.relative(ROOT, file)}`);
}

// ---------------------------------------------------------------- records
function sessionKind(s) {
  if (/^(H|Heat ?)\d+(\/\d+)?$/.test(s) || /^Heat \d+$/.test(s)) return 'heat';
  if (/^(R|Round ?)\d+\/\d+$/.test(s)) return 'round';
  if (/^(R1M|Mulligan)$/.test(s)) return 'mulligan';
  if (/^(QF|Quarterfinal)$/.test(s)) return 'quarterfinal';
  if (/^(SF|Semifinal)$/.test(s)) return 'semifinal';
  if (/^(F|Final)$/.test(s)) return 'final';
  return null; // demos, seminars, meetings, drafts, open gaming
}

function structure(sessions) {
  const of = kind => sessions.filter(s => s.kind === kind);
  const total = list => Math.max(list.length, ...list.map(s => Number((s.session.match(/\/(\d+)$/) || [])[1] || 0)));
  const parts = [];
  const heats = of('heat'), roundsList = of('round');
  if (heats.length) parts.push(`${total(heats)} heat${total(heats) > 1 ? 's' : ''}`);
  if (roundsList.length) parts.push(`${total(roundsList)} round${total(roundsList) > 1 ? 's' : ''}`);
  if (of('mulligan').length) parts.push('mulligan round');
  if (of('quarterfinal').length) parts.push('quarterfinal');
  if (of('semifinal').length) parts.push('semifinal');
  if (of('final').length) parts.push('final');
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
}

const title = s => s.charAt(0) + s.slice(1).toLowerCase();

function wofRecords(lines) {
  const kept = [], excluded = {};
  const skip = (why, l) => { (excluded[why] = excluded[why] || []).push(l.id); };
  const seen = new Map();
  for (const raw of lines) {
    // Page facts stored by an earlier parser left named entities such as &rarr; undecoded; decode them here as well.
    const l = raw.found ? {...raw, name: decode(raw.name), country: decode(raw.country || ''), title_line: decode(raw.title_line), date_text: decode(raw.date_text)} : raw;
    if (l.http !== 200 || !l.found) { skip('no tournament at this ID', l); continue; }
    const date = (l.date_text.match(/\d{4}-\d{2}-\d{2}/) || [])[0];
    if (!date || date < WINDOW.from || date > WINDOW.to) { skip('event date outside 2025-01-01..2026-12-31', l); continue; }
    if (!l.results_heading || !l.games) { skip('no game results on the page (not a completed event)', l); continue; }
    if (!l.players || l.players < 2 || !l.country) { skip('no player count or country on the page', l); continue; }
    // The same tournament entered twice (identical name, date, country, players and games) counts once.
    const key = [l.name, date, l.country, l.players, l.games].join('|');
    if (seen.has(key)) { skip(`duplicate of WOF tournament ${seen.get(key)}`, l); continue; }
    seen.set(key, l.id);
    const url = `https://www.worldothello.org/ratings/tournament?tournamentID=${l.id}`;
    kept.push({record_id: `wof-${l.id}-${date}`, name: l.name, event_date: date, country: l.country, city: null, field_size: l.players, field_unit: 'players',
      format: l.category ? `Othello, ${l.category.charAt(0).toLowerCase()}${l.category.slice(1)}` : 'Othello', system: null,
      source_id: 'wof-ratings', source_url: url, dataset_id: 'tableround-history', provenance: 'real',
      evidence: {retrieved_at: l.retrieved_at, http: l.http, page_bytes: l.bytes, page_sha256: l.sha256, title_line: l.title_line, category_line: l.category,
        players_line: l.players_line, games_listed: l.games, play_dates: l.play_dates}});
  }
  return {kept, excluded};
}

function bpaRecords(store) {
  const kept = [], excluded = {};
  const skip = (why, id) => { (excluded[why] = excluded[why] || []).push(id); };
  for (const year of ['2025', '2026']) {
    const sched = store.schedules[year];
    const byCode = new Map();
    // Event codes are matched without regard to case (the history index writes AoA, the schedule AOA).
    for (const r of sched) { const kind = sessionKind(r.session), k = r.code.toUpperCase(); if (kind) (byCode.get(k) || byCode.set(k, []).get(k)).push({...r, kind}); }
    for (const [code, h] of Object.entries(store.histories)) {
      const id = `${code} ${year}`;
      const count = h.years[year];
      if ((h.repeated_years || []).includes(year)) { skip(`two ${year} rows in the event history's WBC table`, id); continue; }
      if (!count) { skip(`no ${year} row with a field size in the event history's WBC table`, id); continue; }
      const sessions = (byCode.get(code.toUpperCase()) || []).sort((a, b) => (a.date + a.time.padStart(2, '0')).localeCompare(b.date + b.time.padStart(2, '0')));
      if (!sessions.length) { skip(`no competitive session in the WBC ${year} schedule`, id); continue; }
      const finals = sessions.filter(s => s.kind === 'final');
      const last = finals.length ? finals[finals.length - 1] : sessions[sessions.length - 1];
      const codeKey = (last.format || '').toUpperCase();
      const system = store.legend[codeKey] ? `${title(store.legend[codeKey])} (${last.format})` : (last.format ? `${last.format} (code as printed in the schedule)` : null);
      kept.push({record_id: `bpa-wbc${year}-${code.toLowerCase()}`, name: `${last.event} (WBC ${year})`, event_date: last.date, country: 'USA', city: 'Seven Springs, Pennsylvania',
        field_size: count, field_unit: h.unit || 'players', format: `Board game tournament: ${structure(sessions)}`, system,
        source_id: 'bpa-wbc', source_url: h.page.final_url || h.page.url, dataset_id: 'tableround-history', provenance: 'real',
        evidence: {history_page: {url: h.page.final_url || h.page.url, retrieved_at: h.page.retrieved_at, page_bytes: h.page.bytes, page_sha256: h.page.sha256,
          table: h.table, row: `${year} | (winner not copied) | ${count}`, unit_header: h.unit},
        schedule_page: {url: store.pages['schedule_' + year].final_url, retrieved_at: store.pages['schedule_' + year].retrieved_at, page_sha256: store.pages['schedule_' + year].sha256},
        date_basis: finals.length ? 'day of the Final in the WBC schedule' : 'start day of the last competitive session in the WBC schedule (no Final listed)',
        final_session: {date: last.date, day: last.day, time: last.time, session: last.session}, competitive_sessions: sessions.length, format_code: last.format || null}});
    }
  }
  return {kept, excluded};
}

function writeRecords() {
  const wofFile = path.join(STORE, 'wof-ratings.pages.jsonl'), bpaFile = path.join(STORE, 'bpa-wbc.pages.json');
  // One line per tournament ID (a resumed run can repeat the last ID; the first reading is kept).
  const wofLines = [...new Map(fs.readFileSync(wofFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).reverse().map(l => [l.id, l])).values()]
    .sort((a, b) => a.id - b.id);
  const bpa = JSON.parse(fs.readFileSync(bpaFile, 'utf8'));
  const wof = wofRecords(wofLines), wbc = bpaRecords(bpa);
  const records = [...wof.kept, ...wbc.kept].sort((a, b) => a.event_date.localeCompare(b.event_date) || a.record_id.localeCompare(b.record_id));
  const span = list => { const t = list.map(x => x.retrieved_at).filter(Boolean).sort(); return {first: t[0], last: t[t.length - 1]}; };
  const wofSpan = span(wofLines), bpaPages = [...Object.values(bpa.pages), ...Object.values(bpa.histories).map(h => h.page)], bpaSpan = span(bpaPages);
  const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'sources.json'), 'utf8'));
  for (const s of doc.sources) {
    if (s.source_id === 'wof-ratings') Object.assign(s, {retrieved_from: wofSpan.first, retrieved_to: wofSpan.last, pages_read: wofLines.length,
      ids_read: `${wofLines[0].id}..${wofLines[wofLines.length - 1].id}`, records: wof.kept.length,
      excluded: Object.fromEntries(Object.entries(wof.excluded).map(([k, v]) => [k, v.length]))});
    if (s.source_id === 'bpa-wbc') Object.assign(s, {retrieved_from: bpaSpan.first, retrieved_to: bpaSpan.last, pages_read: bpaPages.length,
      pages: Object.fromEntries(Object.entries(bpa.pages).map(([k, p]) => [k, {url: p.final_url, retrieved_at: p.retrieved_at, page_bytes: p.bytes, page_sha256: p.sha256}])),
      format_legend: bpa.legend, venue_evidence: {lodging_2025: bpa.venue['2025'], airport_shuttle_to_seven_springs_in_schedule: bpa.venue.shuttle},
      records: wbc.kept.length, excluded: Object.fromEntries(Object.entries(wbc.excluded).map(([k, v]) => [k, v.length]))});
  }
  const out = {schema: 'tableround.public-events.v2', note: doc.note, collector: {tool: 'fixtures/history/sources/collect.cjs', version: VERSION}, sources: doc.sources, records};
  // One record per line keeps the file readable and diffable.
  const text = '{\n' + Object.entries(out).filter(([k]) => k !== 'records').map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v, null, 2).replace(/\n/g, '\n  ')}`).join(',\n') +
    ',\n  "records": [\n' + records.map(r => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]\n}\n';
  JSON.parse(text);
  fs.writeFileSync(OUT, text);
  console.log(`Wrote ${path.relative(ROOT, OUT)}: ${records.length} records (wof-ratings ${wof.kept.length}, bpa-wbc ${wbc.kept.length}). ` +
    `Excluded WOF ${JSON.stringify(Object.fromEntries(Object.entries(wof.excluded).map(([k, v]) => [k, v.length])))}; BPA ${JSON.stringify(Object.fromEntries(Object.entries(wbc.excluded).map(([k, v]) => [k, v.length])))}.`);
}

const command = process.argv[2];
if (require.main === module) {
  const run = {wof: collectWof, bpa: collectBpa, records: async () => writeRecords()}[command];
  if (!run) { console.error('usage: collect.cjs wof|bpa|records'); process.exitCode = 2; } else run().catch(e => { console.error(e); process.exitCode = 1; });
}

module.exports = {wofFacts, bpaHistory, bpaSchedule, bpaLegend, sessionKind, structure, wofRecords, bpaRecords};
