'use strict';
// Downloads the raw public files behind the evaluation packs into GUSTLINE_RAW (kept on the contributor's
// machine, outside the repository; about 1.5 GB). Files already present are kept, so a run can be resumed.
// Requests go one at a time with a pause, with a descriptive User-Agent, as the archives ask.
//
//   GUSTLINE_RAW=/path/to/raw node scripts/real-collect.cjs [asos|mos|afd|aqa|vtec|airnow]...
//
// Then: node scripts/real-extract.cjs (data/real/*.json) and node scripts/real-extract.cjs --parsed.
const fs = require('node:fs'), path = require('node:path');
const {AREAS, PACKS} = require('./real-extract.cjs');
const RAW = process.env.GUSTLINE_RAW || path.join(process.env.HOME || '', 'PALE-raw/gustline');
const UA = {'User-Agent': 'research-data-build/1.0'};
const IEM = 'https://mesonet.agron.iastate.edu';
const FROM = '2025-01-01', TO = '2026-12-14';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, file, {pause = 1500, retries = 4} = {}) {
  const target = path.join(RAW, file);
  if (fs.existsSync(target) && fs.statSync(target).size > 100) return false;
  fs.mkdirSync(path.dirname(target), {recursive: true});
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch(url, {headers: UA});
      const body = Buffer.from(await r.arrayBuffer());
      if (r.status === 429 || /Too many requests/.test(body.slice(0, 200).toString())) { await sleep(60000); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      fs.writeFileSync(target + '.part', body); fs.renameSync(target + '.part', target);
      await sleep(pause);
      return true;
    } catch (e) { if (i === retries - 1) console.error('failed', url, e.message); await sleep(10000); }
  }
  return false;
}
const days = (from, to) => { const out = []; for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 864e5) out.push(new Date(t)); return out; };
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');

const steps = {
  async asos() {
    const vars = ['tmpf', 'dwpf', 'relh', 'drct', 'sknt', 'gust', 'vsby', 'p01i', 'feel', 'skyc1', 'skyc2', 'skyc3', 'wxcodes'].map(v => 'data=' + v).join('&');
    for (const st of new Set(Object.values(AREAS).map(a => a.asos))) {
      await get(`${IEM}/cgi-bin/request/asos.py?station=${st}&${vars}&year1=2025&month1=1&day1=1&year2=2026&month2=12&day2=14&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=0.0001&report_type=3`, `asos/${st}.csv`, {pause: 20000});
    }
  },
  async mos() {
    const halves = [['2025-01-01', '2025-07-01', 'a'], ['2025-07-01', '2026-01-01', 'b'], ['2026-01-01', '2026-07-01', 'c'], ['2026-07-01', '2026-12-15', 'd']];
    for (const st of new Set(Object.values(AREAS).map(a => a.mos))) {
      for (const model of ['GFS', 'NAM']) for (const [s, e, tag] of halves) await get(`${IEM}/cgi-bin/request/mos.py?station=${st}&model=${model}&sts=${s}T00:00Z&ets=${e}T00:00Z&format=csv`, `mos/${st}-${model}-${tag}.csv`, {pause: 6000});
    }
    // The NAM was retired after its 2026-11-03 run; the National Blend (NBS) carries the office guidance after it.
    for (const st of ['KSAC', 'KEDU']) await get(`${IEM}/cgi-bin/request/mos.py?station=${st}&model=NBS&sts=2026-10-01T00:00Z&ets=2026-12-15T00:00Z&format=csv`, `mos/${st}-NBS-d.csv`, {pause: 8000});
  },
  async afd() {
    for (const office of new Set(Object.values(AREAS).map(a => a.afd))) for (const y of [2025, 2026]) for (const [h, s, e] of [[1, '01-01', '07-01'], [2, '07-01', null]]) {
      await get(`${IEM}/cgi-bin/afos/retrieve.py?pil=AFD${office}&limit=9999&fmt=text&sdate=${y}-${s}&edate=${e ? `${y}-${e}` : `${y + 1}-01-01`}`, `afd/AFD${office}-${y}-${h}.txt`, {pause: 8000});
    }
  },
  async aqa() {
    for (const pil of new Set(Object.values(AREAS).map(a => a.aqa).filter(Boolean))) await get(`${IEM}/cgi-bin/afos/retrieve.py?pil=${pil}&limit=9999&fmt=text&sdate=${FROM}&edate=${TO}`, `aqa/${pil}.txt`, {pause: 6000});
  },
  async vtec() {
    const ugcs = new Set(Object.values(AREAS).flatMap(a => [].concat(a.ugc)));
    for (const u of ugcs) await get(`${IEM}/json/vtec_events_byugc.py?ugc=${u}&sdate=${FROM}&edate=${TO}`, `vtec/vtec_${u}.json`, {pause: 8000});
    const MARINE = new Set(['SC', 'GL', 'MF', 'SR', 'HF', 'LO', 'SE', 'MA']), keys = new Set();
    for (const u of ugcs) for (const e of JSON.parse(fs.readFileSync(path.join(RAW, `vtec/vtec_${u}.json`), 'utf8')).events || []) {
      if (!MARINE.has(e.phenomena)) keys.add([e.wfo, e.issue.slice(0, 4), e.phenomena, e.significance, +e.eventid].join(' '));
    }
    for (const k of [...keys].sort()) {
      const [wfo, yr, ph, sg, etn] = k.split(' ');
      await get(`${IEM}/json/vtec_event.py?wfo=${wfo}&year=${yr}&phenomena=${ph}&significance=${sg}&etn=${etn}`, `vtec/events/${wfo}-${yr}-${ph}.${sg}-${String(etn).padStart(4, '0')}.json`, {pause: 1000});
    }
  },
  async airnow() {
    const AN = 'https://files.airnowtech.org/airnow';
    for (const d of days(FROM, '2026-12-13')) await get(`${AN}/${d.getUTCFullYear()}/${ymd(d)}/daily_data.dat`, `airnow-daily/daily_data_${ymd(d)}.dat`, {pause: 200});
    // 21 UTC each day, and every hour from four days before each pack's clock to the end of its week.
    const hours = new Set(days(FROM, '2026-12-13').map(d => d.getTime() + 21 * 3600e3));
    for (const p of Object.values(PACKS)) for (let t = Date.parse(p.clock) - 4 * 864e5; t <= Date.parse(p.end) + 864e5; t += 3600e3) hours.add(Math.floor(t / 3600e3) * 3600e3);
    for (const t of [...hours].sort()) {
      const d = new Date(t), stamp = ymd(d) + String(d.getUTCHours()).padStart(2, '0');
      await get(`${AN}/${d.getUTCFullYear()}/${ymd(d)}/HourlyData_${stamp}.dat`, `airnow-hourly/HourlyData_${stamp}.dat`, {pause: 150});
    }
  }
};

(async () => {
  const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(steps);
  for (const name of wanted) { console.log('collecting', name); await steps[name](); }
})().catch(e => { console.error(e); process.exit(1); });
