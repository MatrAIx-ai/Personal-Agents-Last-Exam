'use strict';
// Fetches the real sources once and stores only facts with provenance under data/anchors/:
//   csu-academic-calendar.json  term dates (hand-transcribed, each checked against the fetched PDF's text)
//   usgs-daily-discharge.json   daily mean discharge of two Colorado gauges (public domain, credit requested)
// Source files are read in memory and never written. Run on a compute node:
//   node scripts/fetch-anchors.cjs [--check]    (--check re-fetches and compares hashes and values, writing nothing)
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const {root, readJson, writeJson, has, sha256} = require('./lib.cjs');
const out = path.join(root, 'data/anchors');

const CSU = [
  {source_id:'csu-calendar-2024-2026', url:'https://thehub.colostate.edu/wp-content/uploads/sites/2/2025/09/Academic-Calendar-Fall-2024-to-Summer-2026.pdf'},
  {source_id:'csu-calendar-2026-2028', url:'https://thehub.colostate.edu/wp-content/uploads/sites/2/2025/09/Academic-Calendar-Fall-2026-to-Summer-2028.pdf'}
];
// Facts transcribed by hand from the PDFs; `row` must match one extracted line of the term's section.
// Two rows lose their leading token in extraction (May 12-16, 2025 finals; Nov 26-27, 2026 holiday): they are matched on what remains.
const TERMS = [
  {term_id:'term-sp25', name:'Spring 2025', source_id:'csu-calendar-2024-2026', heading:/^Spring Semester 2025/, facts:[
    ['holiday', '2025-01-20', '2025-01-20', /^Jan\. 20 Monday Holiday/],
    ['classes_begin', '2025-01-21', null, /^Jan\. 21 Tuesday Classes Begin/],
    ['census', '2025-02-05', null, /^Feb\. 5 Wednesday Census/],
    ['spring_break', '2025-03-15', '2025-03-23', /^Mar\. 15/],
    ['classes_resume', '2025-03-24', null, /^Mar\. 24 Monday Classes Resume/],
    ['withdrawal_end', '2025-04-18', null, /^Apr\. 18 Friday End Course Withdrawal/],
    ['last_day_of_classes', '2025-05-09', null, /^May 9 Friday Last Day of Classes/],
    ['finals', '2025-05-12', '2025-05-16', /^-16 Monday-Friday Final Examinations/],
    ['grades_due', '2025-05-20', null, /^May 20 Tuesday Grades Due/]]},
  {term_id:'term-fa25', name:'Fall 2025', source_id:'csu-calendar-2024-2026', heading:/^Fall Semester 2025/, facts:[
    ['classes_begin', '2025-08-25', null, /^Aug\. 25 Monday Classes Begin/],
    ['holiday', '2025-09-01', '2025-09-01', /^Sept\. 1 Monday Holiday/],
    ['census', '2025-09-10', null, /^Sept\. 10 Wednesday Census/],
    ['withdrawal_end', '2025-11-14', null, /^Nov\. 14 Friday End Course Withdrawal/],
    ['fall_recess', '2025-11-22', '2025-11-30', /^Nov\. 22 Saturday Fall Recess Begins/],
    ['holiday', '2025-11-27', '2025-11-28', /^Nov\. 27-28 Thursday-Friday Holiday/],
    ['classes_resume', '2025-12-01', null, /^Dec\. 1 Monday Classes Resume/],
    ['last_day_of_classes', '2025-12-12', null, /^Dec\. 12 Friday Last Day of Classes/],
    ['finals', '2025-12-15', '2025-12-19', /^Dec\. 15-19 Monday-Friday Final Examinations/],
    ['grades_due', '2025-12-23', null, /^Dec\. 23 Tuesday Grades Due/]]},
  {term_id:'term-sp26', name:'Spring 2026', source_id:'csu-calendar-2024-2026', heading:/^Spring Semester 2026/, facts:[
    ['holiday', '2026-01-19', '2026-01-19', /^Jan\. 19 Monday Holiday/],
    ['classes_begin', '2026-01-20', null, /^Jan\. 20 Tuesday Classes Begin/],
    ['census', '2026-02-04', null, /^Feb\. 4 Wednesday Census/],
    ['spring_break', '2026-03-14', '2026-03-22', /^Mar\. 14 Saturday Spring Break Begins/],
    ['classes_resume', '2026-03-23', null, /^Mar\. 23 Monday Classes Resume/],
    ['withdrawal_end', '2026-04-17', null, /^Apr\. 17 Friday End Course Withdrawal/],
    ['last_day_of_classes', '2026-05-08', null, /^May 8 Friday Last Day of Classes/],
    ['finals', '2026-05-11', '2026-05-15', /^May 11-15 Monday-Friday Final Examinations/],
    ['grades_due', '2026-05-19', null, /^May 19 Tuesday Grades Due/]]},
  {term_id:'term-fa26', name:'Fall 2026', source_id:'csu-calendar-2026-2028', heading:/^Fall Semester 2026/, facts:[
    ['classes_begin', '2026-08-24', null, /^Aug\. 24 Monday Classes Begin/],
    ['holiday', '2026-09-07', '2026-09-07', /^Sept\. 7 Monday Holiday/],
    ['census', '2026-09-09', null, /^Sept\. 9 Wednesday Census/],
    ['withdrawal_end', '2026-11-13', null, /^Nov\. 13 Friday End Course Withdrawal/],
    ['fall_recess', '2026-11-21', '2026-11-29', /^Nov\. 21 Saturday Fall Recess Begins/],
    ['holiday', '2026-11-26', '2026-11-27', /^-27 Thursday -Friday Holiday/],
    ['classes_resume', '2026-11-30', null, /^Nov\. 30 Monday Classes Resume/],
    ['last_day_of_classes', '2026-12-11', null, /^Dec\. 11 Friday Last Day of Classes/],
    ['finals', '2026-12-14', '2026-12-18', /^Dec\. 14-18 Monday -Friday Final Examinations/],
    ['grades_due', '2026-12-22', null, /^Dec\. 22 Tuesday Grades Due/]]}
];
const GAUGES = [
  {site_no:'06752260', site_name:'Cache la Poudre River at Fort Collins, CO'},
  {site_no:'06730200', site_name:'Boulder Creek at North 75th St. near Boulder, CO'}
];
const USGS_RANGE = ['2025-01-01', '2026-11-30'];
const usgsUrl = site => 'https://waterservices.usgs.gov/nwis/dv/?format=json&sites=' + site + '&startDT=' + USGS_RANGE[0] + '&endDT=' + USGS_RANGE[1] + '&parameterCd=00060&statCd=00003';

async function get(url) {
  const res = await fetch(url, {headers:{'user-agent':'classquatch-anchor-fetch/1.0'}});
  if (!res.ok) throw new Error(url + ' answered ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}

// Text lines of a PDF: inflate every FlateDecode stream, read Tj/TJ strings and group them by baseline.
function pdfLines(buf) {
  const s = buf.toString('latin1'), lines = [], re = /stream\r?\n/g;
  const unescape = t => t.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (m, g) => /^[0-7]/.test(g) ? String.fromCharCode(parseInt(g, 8)) : ({n:'\n', r:'\r', t:'\t', b:'\b', f:'\f'}[g] || g));
  let m;
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length, end = s.indexOf('endstream', start), dict = s.slice(s.lastIndexOf('<<', m.index), m.index);
    if (!/FlateDecode/.test(dict)) continue;
    let content = null;
    for (const e of [end, end - 1, end - 2]) {try {content = zlib.inflateSync(buf.subarray(start, e)).toString('latin1'); break;} catch {}}
    if (!content || !/\bBT\b/.test(content)) continue;
    const rows = new Map(), tok = /(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm|(-?[\d.]+)\s+(-?[\d.]+)\s+Td|\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^)\\])*)\)\s*Tj/g;
    let x = 0, y = 0, scale = 12, t;
    while ((t = tok.exec(content))) {
      if (t[1] !== undefined) {scale = +t[4]; x = +t[5]; y = +t[6]; continue;}
      if (t[7] !== undefined) {x += +t[7] * scale; y += +t[8] * scale; continue;}
      let str = '';
      if (t[9] !== undefined) {const p = /\(((?:\\.|[^)\\])*)\)/g; let q; while ((q = p.exec(t[9]))) str += unescape(q[1]);} else str = unescape(t[10]);
      const key = Math.round(y);
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key).push([x, str]);
    }
    for (const [, parts] of [...rows.entries()].sort((a, b) => b[0] - a[0])) {
      const line = parts.sort((a, b) => a[0] - b[0]).map(p => p[1]).join('').replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (line) lines.push(line);
    }
  }
  return lines;
}
function verifyTerm(term, lines) {
  const at = lines.findIndex(l => term.heading.test(l));
  if (at < 0) throw new Error(term.name + ': heading not found in ' + term.source_id);
  let end = lines.findIndex((l, i) => i > at && /^(Spring|Fall) Semester|^Summer Session/.test(l));
  if (end < 0) end = lines.length;
  const section = lines.slice(at + 1, end);
  for (const [kind, from, , row] of term.facts) if (!section.some(l => row.test(l))) throw new Error(term.name + ' ' + kind + ' ' + from + ': row ' + row + ' not found in the PDF text.');
}
function termRecord(term) {
  const f = kind => term.facts.filter(x => x[0] === kind), one = kind => f(kind)[0][1];
  const finals = f('finals')[0];
  return {term_id:term.term_id, name:term.name, source_id:term.source_id,
    classes_begin:one('classes_begin'), census:one('census'), withdrawal_end:one('withdrawal_end'), last_day_of_classes:one('last_day_of_classes'),
    finals_start:finals[1], finals_end:finals[2], grades_due:one('grades_due'), classes_resume:one('classes_resume'),
    breaks:term.facts.filter(x => ['holiday', 'spring_break', 'fall_recess'].includes(x[0])).map(([kind, from, to]) => ({kind, starts_on:from, ends_on:to}))};
}

async function main() {
  const check = has('--check'), retrieved = new Date().toISOString().slice(0, 10);
  const sources = [], lines = {};
  for (const s of CSU) {
    const buf = await get(s.url);
    lines[s.source_id] = pdfLines(buf);
    sources.push({...s, kind:'real', terms:'Colorado State University; university copyright. Used as facts only (term, holiday, recess, withdrawal, finals and grades-due dates); no text copied, file not redistributed.',
      retrieved_on:retrieved, sha256:sha256(buf), bytes:buf.length, media_type:'application/pdf', extracted_lines:lines[s.source_id].length});
  }
  for (const t of TERMS) verifyTerm(t, lines[t.source_id]);
  const calendar = {anchor:'csu-academic-calendar', note:'The proposal names 2026-11-29 as the planned retrieval date; the files were retrieved on retrieved_on.', sources, terms:TERMS.map(termRecord),
    facts:TERMS.flatMap(t => t.facts.map(([kind, from, to]) => ({term_id:t.term_id, kind, starts_on:from, ends_on:to || from, verified:'matched in extracted PDF text'})))};
  const gauges = [];
  for (const g of GAUGES) {
    const url = usgsUrl(g.site_no), buf = await get(url), json = JSON.parse(buf.toString('utf8'));
    const ts = json.value.timeSeries.find(x => x.variable.variableCode[0].value === '00060');
    if (!ts) throw new Error('No discharge series for ' + g.site_no);
    const values = ts.values[0].value.map(v => [v.dateTime.slice(0, 10), Number(v.value), v.qualifiers.join(',')]).filter(v => Number.isFinite(v[1]) && v[1] >= 0);
    gauges.push({...g, parameter:'00060 discharge, cubic feet per second, daily mean (statistic 00003)', source:{url, kind:'real', retrieved_on:retrieved, sha256:sha256(buf), bytes:buf.length,
      media_type:'application/json', terms:'U.S. Geological Survey data are public domain; credit requested ("U.S. Geological Survey, Water Data for the Nation"). Policy checked: https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits. Raw response not redistributed.'},
      first:values[0][0], last:values[values.length - 1][0], count:values.length, values});
  }
  const usgs = {anchor:'usgs-daily-discharge', requested_range:USGS_RANGE, qualifiers:'A approved, P provisional, e estimated (as served)', gauges};
  if (check) {
    const old = name => readJson(path.join(out, name));
    const oc = old('csu-academic-calendar.json'), ou = old('usgs-daily-discharge.json');
    for (const s of oc.sources) {const now = sources.find(x => x.source_id === s.source_id); console.log(s.source_id, now.sha256 === s.sha256 ? 'same file' : 'file changed');}
    console.log('terms', JSON.stringify(oc.terms) === JSON.stringify(calendar.terms) ? 'unchanged' : 'CHANGED');
    for (const g of ou.gauges) {
      const now = gauges.find(x => x.site_no === g.site_no), byDay = new Map(now.values.map(v => [v[0], v[1]]));
      const changed = g.values.filter(v => byDay.has(v[0]) && byDay.get(v[0]) !== v[1]).length;
      console.log(g.site_no, 'stored', g.count, 'served', now.count, 'changed values', changed);
    }
    return;
  }
  fs.mkdirSync(out, {recursive:true});
  writeJson(path.join(out, 'csu-academic-calendar.json'), calendar, 1);
  fs.writeFileSync(path.join(out, 'usgs-daily-discharge.json'), JSON.stringify(usgs, (k, v) => k === 'values' ? v.map(x => x.join('|')) : v, 1) + '\n');
  console.log('Wrote data/anchors: ' + calendar.terms.length + ' terms (' + calendar.facts.length + ' facts) and ' + gauges.map(g => g.site_no + ' ' + g.count + ' days ' + g.first + '..' + g.last).join(', ') + '.');
}
main().catch(e => {console.error(e.message); process.exit(1);});
