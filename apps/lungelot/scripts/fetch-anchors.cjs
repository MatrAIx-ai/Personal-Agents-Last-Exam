'use strict';
// Source facts with provenance [§4 Data sources, H5.1]. data/sources/{bls-cpi,hfa-fees,opm-holidays}.json each hold exactly
// {source_id, uri, terms, retrieved_on, sha256, facts}: uri, retrieved_on and sha256 name the artifact the facts were read
// from. A fact with a field read from another artifact names it in also_from [{uri, retrieved_on, sha256, fields}]. Only
// facts are kept: no text of the pages and no detail of how a request went. The raw artifacts stay outside the repository.
//   node scripts/fetch-anchors.cjs                              offline check of data/sources/*.json (exit 1 on any failure)
//   node scripts/fetch-anchors.cjs --download NAME --raw DIR    one request: DIR/NAME.body and DIR/NAME.meta.json
//   node scripts/fetch-anchors.cjs --build --raw DIR            rebuilds data/sources/*.json from DIR (no network), then checks
// The reference chains' pages (§1) are never fetched; they stay calibration only and are cited in contribution/dataset.json.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const zone = require('../src/zone.cjs');
const money = require('../src/money.cjs');

const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'data/sources');
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const SERIES = 'CUUR0000SERF01';
const DEFAULT_CLOCK_DATE = '2026-11-18';
const DOWNLOADS = {
  'bls-cpi-series':{url:'https://api.bls.gov/publicAPI/v1/timeseries/data/' + SERIES},
  'bls-cpi-releases':{url:'https://www.bls.gov/bls/news-release/cpi.htm'},
  'opm-holidays':{url:'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/'},
  'hfa-release-2025':{url:'https://www.healthandfitness.org/about/media-center/press-releases/new-hfa-data-shows-how-77-million-us-fitness-members-work-out/'},
  'hfa-report-article':{url:'https://athletechnews.com/american-fitness-membership-data-hfa/'},
  'hfa-press-2024':{url:'https://www.healthandfitness.org/u-s-fitness-facility-memberships-reach-the-highest-level-ever-as-dues-rise/'},
  'hfa-terms':{url:'https://www.healthandfitness.org/terms-of-use/'}
};
// HFA's own pages are searched for the 2024 figures first; the trade-press report of them is used otherwise.
const HFA_OWN_PAGES = ['hfa-release-2025', 'hfa-press-2024'];
const FILES = {bls:'bls-cpi.json', hfa:'hfa-fees.json', opm:'opm-holidays.json'};
const TOP_KEYS = ['source_id', 'uri', 'terms', 'retrieved_on', 'sha256', 'facts'];

async function download(name, dir) {
  const d = DOWNLOADS[name];
  if (!d) throw new Error('unknown download ' + name + ' (one of ' + Object.keys(DOWNLOADS).join(', ') + ')');
  const res = await fetch(d.url, {headers:{'user-agent':'anchor-fetch/1.0'}, redirect:'follow'});
  if (!res.ok) throw new Error(name + ': the page was not returned; nothing was written.');
  const body = Buffer.from(await res.arrayBuffer());
  const meta = {name, url:d.url, final_url:res.url, fetched_at:new Date().toISOString().replace(/\.\d+Z$/, 'Z'), bytes:body.length, sha256:sha256(body),
    content_type:res.headers.get('content-type')};
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, name + '.body'), body);
  fs.writeFileSync(path.join(dir, name + '.meta.json'), JSON.stringify(meta, null, 1) + '\n');
  console.log(name + ': ' + body.length + ' bytes, sha256 ' + meta.sha256);
}

// ---- saved artifacts ---------------------------------------------------------------------------------------------------
function artifacts(dir) {
  return {meta:name => {
    const m = readJson(path.join(dir, name + '.meta.json')), body = fs.readFileSync(path.join(dir, name + '.body'));
    if (sha256(body) !== m.sha256 || body.length !== m.bytes) throw new Error(name + '.body does not match its meta (sha256 or size).');
    if (m.url !== DOWNLOADS[name].url) throw new Error(name + '.meta.json names another URL.');
    return {url:m.url, retrieved_on:m.fetched_at.slice(0, 10), sha256:m.sha256, body};
  }};
}
const ENTITIES = {amp:'&', lt:'<', gt:'>', quot:'"', apos:'\'', nbsp:' ', ndash:'-', mdash:'-', rsquo:'\'', lsquo:'\'', ldquo:'"', rdquo:'"', hellip:'...'};
const pageText = buf => buf.toString('utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(parseInt(e[1] === 'x' || e[1] === 'X' ? e.slice(2) : e.slice(1), e[1] === 'x' || e[1] === 'X' ? 16 : 10))
    : ENTITIES[e.toLowerCase()] ?? m)
  .replace(/[‘’]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ');
const ref = a => ({uri:a.url, retrieved_on:a.retrieved_on, sha256:a.sha256});
const doc = (source_id, a, terms, facts) => ({source_id, uri:a.url, terms, retrieved_on:a.retrieved_on, sha256:a.sha256, facts});
const MONTHS = zone.MONTH_NAMES;
const pad2 = n => String(n).padStart(2, '0');

// ---- BLS CPI-U, club membership and participant sports fees --------------------------------------------------------------
// Values from the BLS public data API (the monthly periods M01-M12; M13 is the annual average); release dates from the CPI
// news-release archive, matched by the reference month each archive entry names.
function releases(html) {
  const out = new Map(), unpublished = new Set();
  for (const m of html.matchAll(/<li><a href="\/news\.release\/archives\/cpi_(\d{2})(\d{2})(\d{4})\.htm">([A-Z][a-z]+) (\d{4}) Consumer Price Index<\/a>/g)) {
    const period = m[5] + '-' + pad2(MONTHS.indexOf(m[4]) + 1), released = m[3] + '-' + m[1] + '-' + m[2];
    if (MONTHS.indexOf(m[4]) < 0 || !zone.isDate(released)) throw new Error('Unreadable CPI archive entry ' + m[0]);
    if (out.has(period) && out.get(period) !== released) throw new Error('Two release dates for ' + period);
    out.set(period, released);
  }
  for (const m of html.matchAll(/<li>([A-Z][a-z]+) (\d{4}) Consumer Price Index &ndash; Not published/g)) unpublished.add(m[2] + '-' + pad2(MONTHS.indexOf(m[1]) + 1));
  return {released:out, unpublished};
}
function buildBls(a) {
  const series = a.meta('bls-cpi-series'), archive = a.meta('bls-cpi-releases');
  const s = (JSON.parse(series.body.toString('utf8')).Results.series || []).find(x => x.seriesID === SERIES);
  if (!s) throw new Error('The BLS response does not hold ' + SERIES + '.');
  const r = releases(archive.body.toString('utf8')), archiveRef = ref(archive);
  const facts = s.data.filter(d => /^M(0[1-9]|1[0-2])$/.test(d.period)).map(d => {
    const period = d.year + '-' + d.period.slice(1), published = /^\d+\.\d{3}$/.test(d.value);
    if (!published && !r.unpublished.has(period)) throw new Error(period + ' has no value, but the archive does not list it as not published.');
    const released_on = published ? r.released.get(period) || null : null;
    if (published && !released_on && d.latest !== 'true') throw new Error(period + ' has a value but no release date in the archive.');
    return {fact_id:'cpi-serf01-' + period.replace('-', ''), series_id:SERIES, period, value:published ? d.value : null,
      value_milli:published ? Number(d.value.replace('.', '')) : null, published, released_on,
      also_from:released_on || !published ? [{...archiveRef, fields:[published ? 'released_on' : 'published']}] : []};
  }).sort((x, y) => (x.period < y.period ? -1 : 1));
  const terms = 'U.S. Government work (U.S. Bureau of Labor Statistics), in the public domain in the United States; cite BLS as the source. ' +
    'Monthly values of CPI-U series ' + SERIES + ' (U.S. city average, not seasonally adjusted) read from the BLS public data API; release dates from the BLS CPI news-release archive. ' +
    'A month the archive lists as not published has value null; the latest month, not yet in the archive on the retrieval date, has released_on null.';
  return doc('bls-cpi-serf01', series, terms, facts);
}

// ---- OPM federal holidays ------------------------------------------------------------------------------------------------
const iso = (y, m, d) => y + '-' + pad2(m) + '-' + pad2(d);
const nth = (y, m, weekday, n) => {const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), d = 1 + (weekday - first + 7) % 7 + (n - 1) * 7; return iso(y, m, d);};
const lastMonday = (y, m) => {const last = new Date(Date.UTC(y, m, 0)).getUTCDate(), wd = new Date(Date.UTC(y, m - 1, last)).getUTCDay(); return iso(y, m, last - (wd + 6) % 7);};
// 5 U.S.C. 6103(a) dates, then the in-lieu rule OPM states (Saturday -> preceding Friday, Sunday -> following Monday).
function statutory(y) {
  const raw = [['New Year\'s Day', iso(y, 1, 1)], ['Birthday of Martin Luther King, Jr.', nth(y, 1, 1, 3)], ['Washington\'s Birthday', nth(y, 2, 1, 3)],
    ['Memorial Day', lastMonday(y, 5)], ['Juneteenth National Independence Day', iso(y, 6, 19)], ['Independence Day', iso(y, 7, 4)], ['Labor Day', nth(y, 9, 1, 1)],
    ['Columbus Day', nth(y, 10, 1, 2)], ['Veterans Day', iso(y, 11, 11)], ['Thanksgiving Day', nth(y, 11, 4, 4)], ['Christmas Day', iso(y, 12, 25)]];
  return raw.map(([name, legal_date]) => {
    const wd = zone.weekday(legal_date), date = wd === 'sat' ? zone.addDays(legal_date, -1) : wd === 'sun' ? zone.addDays(legal_date, 1) : legal_date;
    return {name, legal_date, date};
  });
}
const ascii = s => s.replace(/[‘’]/g, '\'').trim();
function opmRows(html, year) {
  const at = html.indexOf('<caption>' + year + ' Holiday Schedule</caption>'), end = html.indexOf('</tbody>', at);
  if (at < 0 || end < 0) throw new Error('The OPM page lacks the ' + year + ' holiday table.');
  return [...html.slice(at, end).matchAll(/<tr>\s*<td>([^<]*?)\s*(?:<span class="Footnote">\*+<\/span>)?\s*<\/td>\s*<td>([^<]*)<\/td>\s*<\/tr>/g)].map(m => {
    const p = /^(\w+), (\w+) (\d{2})$/.exec(m[1].trim());
    if (!p || MONTHS.indexOf(p[2]) < 0) throw new Error('Unreadable OPM row ' + m[1]);
    const date = iso(year, MONTHS.indexOf(p[2]) + 1, Number(p[3]));
    if (zone.WEEKDAY_NAMES[zone.WEEKDAYS.indexOf(zone.weekday(date))] !== p[1]) throw new Error('OPM row ' + m[1] + ': ' + date + ' is not a ' + p[1] + '.');
    return {date, name:ascii(m[2])};
  });
}
function buildOpm(a) {
  const page = a.meta('opm-holidays'), html = page.body.toString('utf8'), facts = [];
  for (const year of [2025, 2026]) {
    const law = statutory(year);
    // Inauguration Day is a holiday for the Washington, DC, area only and is left out.
    for (const r of opmRows(html, year).filter(x => x.name !== 'Inauguration Day')) {
      const l = law.find(x => x.name === r.name);
      if (!l || l.date !== r.date) throw new Error('OPM row ' + r.date + ' ' + r.name + ' disagrees with 5 U.S.C. 6103 and the in-lieu rule.');
      facts.push({fact_id:'opm-' + r.date, date:r.date, name:r.name, legal_date:l.legal_date, observed:l.legal_date !== r.date});
    }
  }
  const terms = 'U.S. Government work (U.S. Office of Personnel Management), in the public domain in the United States; the federal holiday dates and names ' +
    'of the 2025 and 2026 schedules used as facts. date is the day OPM lists (a Saturday holiday on the preceding Friday), legal_date the date in 5 U.S.C. 6103(a).';
  return doc('opm-federal-holidays', page, terms, facts);
}

// ---- HFA dues figures ----------------------------------------------------------------------------------------------------
const dollars = s => [...s.matchAll(/\$(\d{1,4})(?![\d.])/g)].map(m => Number(m[1]) * 100);
// The first two dollar amounts within span characters after key, and the text just before it.
function amountsAfter(text, key, span = 70) {
  const i = text.indexOf(key);
  return i < 0 ? null : {amounts:dollars(text.slice(i + key.length, i + key.length + span)).slice(0, 2), before:text.slice(Math.max(0, i - 40), i),
    after:text.slice(i + key.length, i + key.length + 120)};
}
const datePublished = buf => {const m = /"datePublished":"(\d{4}-\d{2}-\d{2})T/.exec(buf.toString('utf8')); return m ? m[1] : null;};
function readFigures(text) {
  const avg = amountsAfter(text, 'average monthly membership fee'), med = amountsAfter(text, 'median monthly membership fee');
  if (!avg || !med || avg.amounts.length < 2 || med.amounts.length < 2 || !/2024/.test(avg.before) || !/in 2023/.test(avg.after)) return null;
  return [['median_monthly_dues', 2024, med.amounts[0]], ['average_monthly_dues', 2024, avg.amounts[0]], ['median_monthly_dues', 2023, med.amounts[1]],
    ['average_monthly_dues', 2023, avg.amounts[1]]];
}
function buildHfa(a) {
  const own = HFA_OWN_PAGES.map(n => a.meta(n)).find(p => readFigures(pageText(p.body)));
  const page = own || a.meta('hfa-report-article'), figures = readFigures(pageText(page.body)), published_on = datePublished(page.body);
  if (!figures || !published_on) throw new Error('No page states the 2024 and 2023 dues figures with a publication date.');
  const press = a.meta('hfa-press-2024'), pressText = pageText(press.body), k = pressText.indexOf('monthly fitness facility dues');
  const pressWindow = k < 0 ? '' : pressText.slice(k, k + 120), pressCents = dollars(pressWindow)[0];
  const facts = figures.map(([measure, data_year, cents]) => {
    const corroborated = measure === 'average_monthly_dues' && data_year === 2023 && pressCents === cents && /in 2023/.test(pressWindow);
    return {fact_id:'mkt-' + measure + '-' + data_year, measure, data_year, cents, published_on, also_from:corroborated ? [{...ref(press), fields:['cents']}] : []};
  });
  const tos = a.meta('hfa-terms');
  const terms = 'Copyrighted. Figures of the Health & Fitness Association\'s 2025 U.S. Health & Fitness Consumer Report (data year 2024; the report is paywalled)' +
    (own ? ', as published by HFA' : ', as reported in the trade-press article named by uri; no HFA-hosted page read at build states them') +
    '. Used as facts only: no text, table or report is redistributed. HFA\'s terms of use were read at build (' + tos.url + ', ' + tos.retrieved_on +
    ', SHA-256 ' + tos.sha256 + ')' + (own ? '' : '; the article publisher\'s terms of use were not read') + '. The 2023 average is also stated on HFA\'s own site (also_from).';
  return doc('hfa-consumer-report-2025', page, terms, facts);
}

// ---- check -----------------------------------------------------------------------------------------------------------------
const FORBIDDEN_KEY = /^(http_)?status$|client|^host|header|retry|timing|elapsed|duration|user_?agent|_ms$/i;
const PINNED_CPI = {'2024-09':[159907, '2024-10-10'], '2025-09':[169758, '2025-10-24']};
const PINNED_HFA = {'mkt-median_monthly_dues-2024':3800, 'mkt-average_monthly_dues-2024':6900, 'mkt-median_monthly_dues-2023':3000, 'mkt-average_monthly_dues-2023':6500};
const provOk = p => p && typeof p.uri === 'string' && /^https:\/\/[^\s/]+\.(gov|org|com)\/\S*$/.test(p.uri) && typeof p.retrieved_on === 'string' && zone.isDate(p.retrieved_on) &&
  typeof p.sha256 === 'string' && /^[0-9a-f]{64}$/.test(p.sha256);
function load(dir = OUT) {
  const out = {};
  for (const [k, f] of Object.entries(FILES)) out[k] = fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : null;
  return out;
}
// The CPI facts a seed whose clock date is clockDate loads [§3.4 price_index]: the 2024-09 base month and every month from
// 2025-01 released on or before that date.
const loadableCpi = (bls, clockDate = DEFAULT_CLOCK_DATE) => bls.facts.filter(f => f.published && f.released_on && f.released_on <= clockDate &&
  (f.period === '2024-09' || f.period >= '2025-01'));

function check(dir = OUT) {
  const problems = [], counts = {}, need = (ok, msg) => {if (!ok) problems.push(msg);};
  const docs = load(dir);
  for (const [k, f] of Object.entries(FILES)) {
    const j = docs[k];
    if (!j) {problems.push(f + ' is missing.'); continue;}
    need(JSON.stringify(Object.keys(j)) === JSON.stringify(TOP_KEYS), f + ': top-level keys must be exactly ' + TOP_KEYS.join(', ') + '.');
    need(provOk(j), f + ': uri, retrieved_on or sha256 missing or malformed.');
    need(typeof j.terms === 'string' && j.terms.length >= 20, f + ': terms missing.');
    need(Array.isArray(j.facts) && j.facts.length > 0, f + ' holds no facts.');
    counts[f] = (j.facts || []).length;
    const walk = (v, where) => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, where + '[' + i + ']'));
      else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) {need(!FORBIDDEN_KEY.test(kk), f + ': ' + where + '.' + kk + ' is not a fact.'); walk(vv, where + '.' + kk);}
      else if (typeof v === 'string') need(!/\/home\/|\/tmp\/|~\/|\/Users\//.test(v), f + ': ' + where + ' holds a local path.');
    };
    walk(j, '');
    const ids = new Set();
    for (const x of j.facts || []) {
      need(typeof x.fact_id === 'string' && !ids.has(x.fact_id), f + ': fact_id missing or repeated (' + x.fact_id + ').'); ids.add(x.fact_id);
      for (const p of x.also_from || []) need(provOk(p) && Array.isArray(p.fields) && p.fields.length > 0, f + ' ' + x.fact_id + ': also_from entry incomplete.');
    }
  }
  if (docs.bls) {
    const facts = docs.bls.facts, by = new Map(facts.map(x => [x.period, x]));
    need(facts.every((x, i) => i === 0 || facts[i - 1].period < x.period), 'bls: facts are not in period order.');
    for (const x of facts) {
      need(x.fact_id === 'cpi-serf01-' + x.period.replace('-', '') && x.series_id === SERIES, 'bls ' + x.fact_id + ': ID or series wrong.');
      if (x.published) {
        need(/^\d+\.\d{3}$/.test(x.value) && x.value_milli === Number(x.value.replace('.', '')), 'bls ' + x.period + ': value_milli does not follow from value.');
        if (x.released_on) need(zone.isDate(x.released_on) && x.released_on > zone.addDays(x.period + '-01', 27) && (x.also_from || []).some(p => p.fields.includes('released_on')),
          'bls ' + x.period + ': release date missing its source or before the month ended.');
      } else need(x.value === null && x.value_milli === null && x.released_on === null, 'bls ' + x.period + ': an unpublished month carries a value.');
    }
    const undated = facts.filter(x => x.published && !x.released_on);
    need(undated.length <= 1 && undated.every(x => x === facts[facts.length - 1]), 'bls: only the latest month may lack a release date.');
    need(by.has('2025-10') && by.get('2025-10').published === false, 'bls: October 2025 must be recorded as not published.');
    for (const [p, [milli, rel]] of Object.entries(PINNED_CPI)) need(by.has(p) && by.get(p).value_milli === milli && by.get(p).released_on === rel, 'bls ' + p + ': not ' + milli + ' released ' + rel + '.');
    if (by.has('2024-09') && by.has('2025-09')) need(money.changeTenthsPct(by.get('2024-09').value_milli, by.get('2025-09').value_milli) === 62, 'bls: the 12-month change to September 2025 is not 6.2%.');
    counts.cpi_loadable_by_default_clock = loadableCpi(docs.bls).length;
  }
  if (docs.opm) {
    for (const year of [2025, 2026]) {
      const law = statutory(year), got = docs.opm.facts.filter(x => x.date.startsWith(year + '-') || x.legal_date.startsWith(year + '-'));
      need(got.length === 11 && law.every(l => got.some(x => x.date === l.date && x.name === l.name && x.legal_date === l.legal_date && x.observed === (l.date !== l.legal_date))),
        'opm ' + year + ': facts disagree with 5 U.S.C. 6103 and the in-lieu rule.');
    }
    need(docs.opm.facts.every(x => /^[\x20-\x7e]+$/.test(x.name) && x.fact_id === 'opm-' + x.date), 'opm: names must be ASCII and IDs opm-<date>.');
  }
  if (docs.hfa) {
    const got = Object.fromEntries(docs.hfa.facts.map(x => [x.fact_id, x.cents]));
    need(JSON.stringify(Object.keys(got).sort()) === JSON.stringify(Object.keys(PINNED_HFA).sort()) && Object.entries(PINNED_HFA).every(([id, c]) => got[id] === c),
      'hfa: the four dues figures are not 38, 69, 30 and 65 dollars.');
    for (const x of docs.hfa.facts) need(x.fact_id === 'mkt-' + x.measure + '-' + x.data_year && zone.isDate(x.published_on), 'hfa ' + x.fact_id + ': fields inconsistent.');
  }
  return {problems, counts};
}

function main(argv) {
  const arg = k => {const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null;};
  if (argv.includes('--download')) return download(arg('--download'), path.resolve(arg('--raw') || '.')).then(() => 0);
  if (argv.includes('--build')) {
    if (!arg('--raw')) throw new Error('--build needs --raw DIR');
    const a = artifacts(path.resolve(arg('--raw')));
    const built = {[FILES.bls]:buildBls(a), [FILES.opm]:buildOpm(a), [FILES.hfa]:buildHfa(a)};
    fs.mkdirSync(OUT, {recursive:true});
    for (const [file, value] of Object.entries(built)) {
      const tmp = path.join(OUT, '.' + file + '.tmp');
      fs.writeFileSync(tmp, JSON.stringify(value, null, 1) + '\n');
      fs.renameSync(tmp, path.join(OUT, file));
    }
  }
  const {problems, counts} = check(argv.includes('--dir') ? path.resolve(arg('--dir')) : OUT);
  for (const p of problems) console.error('FAIL ' + p);
  console.log((problems.length ? 'FAIL' : 'PASS') + ' source facts: ' + Object.entries(counts).map(([f, n]) => f + ' ' + n).join(', ') + '; ' +
    (problems.length ? problems.length + ' problems' : 'every fact has uri, terms, retrieval date and sha256'));
  return problems.length ? 1 : 0;
}
module.exports = {FILES, load, check, loadableCpi, statutory, DEFAULT_CLOCK_DATE};
if (require.main === module) Promise.resolve().then(() => main(process.argv.slice(2))).then(code => {process.exitCode = code;}, e => {console.error(e.message); process.exitCode = 1;});
