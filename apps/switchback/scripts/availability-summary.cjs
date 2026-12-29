'use strict';
// Summarises availability pages saved by hand from a browser (Chrome, Save Page As)
// into fixtures/calibration/claims.json, the density of the other bookers' claims.
// It reads saved files only and makes no request. The pages stay outside the
// repository; the counts per campground and night are committed, so the shares can
// be recomputed from the file (tests/fixture-checks.cjs does).
//
// Run: node scripts/availability-summary.cjs <folder of saved .html pages>
//
// Counted per night: reserved (R) and open (A, or FF at a site that also shows R or
// A, because the reservation window has passed and the site is left to walk-ups).
// Left out: sites that are first-come, first-served on every night shown, closed
// sites (C, whose cells name no night) and nights not yet released (NR).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const OUT = path.join(__dirname, '..', 'fixtures', 'calibration', 'claims.json');
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const FACILITIES = {
  232219: {fixture: 'high-country', slot: 'aspen-bench', name: 'Buffalo (Idaho)'},
  247571: {fixture: 'high-country', slot: 'elk-meadow', name: 'Mammoth Campground (Yellowstone)'},
  249312: {fixture: 'desert-rivers', slot: 'echo-bar', name: 'Cholla Campground'},
  10068459: {fixture: 'desert-rivers', slot: 'falcon-point', name: 'Callville Bay Campground'},
};
const dayOf = date => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

// Shares of site-nights reserved by night of the week, pooled over a fixture's campgrounds.
function takenShare(campgrounds) {
  const sum = Object.fromEntries(DAYS.map(d => [d, [0, 0]]));
  for (const c of campgrounds) for (const n of c.nights) { const s = sum[dayOf(n.date)]; s[0] += n.reserved; s[1] += n.reserved + n.open; }
  return Object.fromEntries([...DAYS.slice(1), 'sun'].filter(d => sum[d][1]).map(d => [d, Number((sum[d][0] / sum[d][1]).toFixed(3))]));
}

function readPage(file) {
  const raw = fs.readFileSync(file), html = raw.toString('utf8');
  const id = (/saved from url=\(\d+\)https:\/\/www\.recreation\.gov\/camping\/campgrounds\/(\d+)/.exec(html) || [])[1];
  if (!FACILITIES[id]) throw Error(`${file}: not a saved availability page of a listed campground`);
  const cell = /aria-label="([A-Z][a-z]{2} \d{1,2}, \d{4}) - Site (.*?) is (available|Reserved|First-come, First-served|Not Yet Released)[^"]*"/g;
  const sites = new Map(), shown = new Set([...html.matchAll(/aria-label="Open Site (.*?) in a new tab"/g)].map(m => m[1]));
  for (const m of html.matchAll(cell)) {
    const date = new Date(`${m[1]} UTC`).toISOString().slice(0, 10);
    if (!sites.has(m[2])) sites.set(m[2], new Map());
    sites.get(m[2]).set(date, m[3]);
  }
  const nights = new Map();
  let walkUpOnly = 0;
  for (const states of sites.values()) {
    const reservable = [...states.values()].some(s => s === 'Reserved' || s === 'available');
    if (!reservable && [...states.values()].every(s => s === 'First-come, First-served')) walkUpOnly++;
    for (const [date, state] of states) {
      if (!nights.has(date)) nights.set(date, {date, reserved: 0, open: 0});
      if (!reservable) continue;
      if (state === 'Reserved') nights.get(date).reserved++;
      else if (state === 'available' || state === 'First-come, First-served') nights.get(date).open++;
    }
  }
  return {facility_id: id, ...FACILITIES[id], url: `https://www.recreation.gov/camping/campgrounds/${id}`,
    saved_at: fs.statSync(file).mtime.toISOString().replace(/\.\d+Z$/, 'Z'), page_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    sites_shown: shown.size, first_come_only_sites: walkUpOnly, closed_sites: [...shown].filter(s => !sites.has(s)).length,
    nights: [...nights.values()].sort((a, b) => a.date < b.date ? -1 : 1)};
}

function summarise(dir) {
  const pages = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort().map(f => readPage(path.join(dir, f)));
  const used = pages.filter(p => p.nights.some(n => n.reserved + n.open));
  const fixtures = {};
  for (const name of ['high-country', 'desert-rivers']) {
    const own = used.filter(p => p.fixture === name);
    if (own.length) fixtures[name] = {taken_share: takenShare(own)};
  }
  return {
    schema: 'switchback.claims-calibration.v1',
    fixtures,
    source: {
      captured_at: pages.map(p => p.saved_at).sort()[0], pages: pages.length, campgrounds: used.length,
      method: 'Public Recreation.gov availability pages opened and saved by hand in a browser, ten nights each; summarised by scripts/availability-summary.cjs. The pages are kept outside the repository.',
      note: 'Shares are reserved site-nights over reservable site-nights, by night of the week. Limits: ten nights per campground, the week of New Year at Cholla and Callville Bay and the days around Memorial Day 2027 at Buffalo, so holiday nights weigh on the shares; high-country rests on Buffalo alone. No campground was seen at two distances from the capture date, so no lead_factor is set and the shares apply alike over the 180-day window.',
    },
    observed: pages,
  };
}

module.exports = {takenShare};

if (require.main === module) {
  if (!process.argv[2]) { console.error('Usage: node scripts/availability-summary.cjs <folder of saved .html pages>'); process.exit(2); }
  fs.mkdirSync(path.dirname(OUT), {recursive: true});
  // One line per night keeps the counts readable.
  const text = JSON.stringify(summarise(path.resolve(process.argv[2])), null, 2).replace(/\{\n\s+"date": ("[^"]+"),\n\s+"reserved": (\d+),\n\s+"open": (\d+)\n\s+\}/g, '{"date": $1, "reserved": $2, "open": $3}');
  fs.writeFileSync(OUT, text + '\n');
  console.log('Wrote ' + path.relative(process.cwd(), OUT));
}
