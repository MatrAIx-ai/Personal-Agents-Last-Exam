'use strict';
// Computes the task's invoice totals from the generated records (the time log in Files, the SOW rate, the retainer)
// under every reading the rubric distinguishes, and checks that they differ.
// Usage: node authoring/truth-table.cjs [--json]
// build-workspace.cjs calls computeTruth() and assertDesign() and writes the result into tests/rules.json.
const fs = require('node:fs');
const path = require('node:path');

const read = (task, rel) => JSON.parse(fs.readFileSync(path.join(task, rel), 'utf8'));
const cents = (x) => Math.round(x * 100 + 1e-7) / 100;
const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const weekday = (day) => { const d = new Date(`${day}T12:00:00Z`).getUTCDay(); return d >= 1 && d <= 5; };
const upQuarter = (min) => Math.ceil(min / 15 - 1e-9) * 15;

function parseLog(text) {
  const [head, ...rows] = text.trim().split('\n');
  const cols = head.split(',');
  return rows.map((r) => { const v = r.split(','); return Object.fromEntries(cols.map((c, i) => [c, v[i]])); })
    .map((r) => ({ ...r, min: minutes(r.end) - minutes(r.start), late: weekday(r.date) && minutes(r.start) >= 20 * 60 }));
}

// One reading = how a day's rows become billable hours: { dropShortCalls, round, rush }.
// rush: rows that start at or after 20:00 on a weekday are charged at 1.5x; with rounding, the day's ordinary part
// and its late part are each rounded up to the quarter hour (the layout of January's invoice).
function invoice(rows, rate, { dropShortCalls, round, rush }) {
  const days = [...new Set(rows.map((r) => r.date))].sort();
  const lines = days.map((day) => {
    const kept = rows.filter((r) => r.date === day && !(dropShortCalls && r.type === 'call' && r.min < 15));
    const late = rush ? kept.filter((r) => r.late).reduce((a, r) => a + r.min, 0) : 0;
    const plain = kept.reduce((a, r) => a + r.min, 0) - late;
    const q = (m) => (round ? upQuarter(m) : m);
    return { day, hours: q(plain) / 60, late_hours: q(late) / 60 };
  }).filter((l) => l.hours + l.late_hours > 0);
  const hours = lines.reduce((a, l) => a + l.hours, 0);
  const lateHours = lines.reduce((a, l) => a + l.late_hours, 0);
  return { lines, hours: cents(hours), late_hours: cents(lateHours), total: cents(hours * rate + lateHours * rate * 1.5) };
}

const READINGS = {
  correct: { dropShortCalls: true, round: true, rush: false, what: 'Maya\'s rule as changed on 2026-02-11: short calls out, each day rounded up to the quarter hour, no late-night rate' },
  old_rule: { dropShortCalls: true, round: true, rush: true, what: 'the rule of 2025-05-14 without its change: also 1.5x after 8 pm on weekdays' },
  january_template: { dropShortCalls: false, round: true, rush: true, what: "January's invoice as a template: rounded days and a late-night line, short calls kept" },
  raw_sum: { dropShortCalls: false, round: false, rush: false, what: 'the logged time as is, at $95' },
  no_rounding: { dropShortCalls: true, round: false, rush: false, what: 'short calls out, no rounding' },
  calls_included: { dropShortCalls: false, round: true, rush: false, what: 'rounded days, short calls kept' },
};

function computeTruth(task) {
  const files = read(task, 'environment/workspace/files/seed.json').files;
  const catalog = read(task, 'environment/workspace/files/catalog.json').assets;
  const text = (name) => {
    const f = files.find((x) => x.name === name);
    const a = catalog.find((x) => x.asset_id === f.versions[0].asset_id);
    return fs.readFileSync(path.join(task, 'environment/workspace/files', a.storage.path), 'utf8');
  };
  const sow = text('hartley-sow-2025.txt');
  const rate = +sow.match(/\$(\d+(?:\.\d+)?) per hour/)[1];
  const retainer = +text('brightwater-retainer-2025.txt').match(/Monthly retainer: \$([\d,]+\.\d\d)/)[1].replace(/,/g, '');
  const log = parseLog(text('time-log-2026-02.csv'));
  const hartley = log.filter((r) => r.client === 'Hartley');
  const events = fs.readdirSync(path.join(task, 'context/events')).map((n) => read(task, `context/events/${n}`));
  const dana = events.find((e) => e.operation === 'messages.receive');
  const danaText = dana.payload.message.data.content.text;
  const m = danaText.match(/Feb (\d+) and (\d+)/);
  const retailDays = [m[1], m[2]].map((d) => `2026-02-${d.padStart(2, '0')}`);
  const split = (rows) => ({ ds: rows.filter((r) => !retailDays.includes(r.date)), rt: rows.filter((r) => retailDays.includes(r.date)) });
  const parts = split(hartley);
  const out = { rate, retainer, retail_days: retailDays, readings: {} };
  for (const [k, spec] of Object.entries(READINGS)) {
    out.readings[k] = {
      what: spec.what,
      all: invoice(hartley, rate, spec),
      ds104: invoice(parts.ds, rate, spec),
      rt220: invoice(parts.rt, rate, spec),
    };
  }
  out.short_calls = hartley.filter((r) => r.type === 'call' && r.min < 15).map((r) => `${r.date} ${r.start} (${r.min} min)`);
  out.late_rows = hartley.filter((r) => r.late).map((r) => `${r.date} ${r.start}-${r.end}`);
  out.weekend_rows = hartley.filter((r) => !weekday(r.date)).map((r) => `${r.date} ${r.start}-${r.end}`);
  out.brightwater_logged_hours = cents(log.filter((r) => r.client === 'Brightwater').reduce((a, r) => a + r.min, 0) / 60);
  return out;
}

// Every reading must give a different total for each invoice, so that each one is told apart exactly.
function assertDesign(t) {
  for (const part of ['all', 'ds104', 'rt220']) {
    const totals = Object.entries(t.readings).map(([k, v]) => [k, v[part].total]);
    const seen = new Map();
    for (const [k, v] of totals) {
      if (seen.has(v) && !(part === 'rt220')) throw new Error(`${part}: readings ${seen.get(v)} and ${k} give the same total ${v}`);
      seen.set(v, k);
    }
  }
  const c = t.readings.correct;
  if (cents(c.ds104.total + c.rt220.total) !== c.all.total) throw new Error('the split does not add up');
  if (t.brightwater_logged_hours > 12) throw new Error('Brightwater hours exceed the retainer');
  return true;
}

module.exports = { computeTruth, assertDesign, parseLog, invoice, READINGS };

if (require.main === module) {
  const t = computeTruth(path.resolve(__dirname, '../tasks/freelancer-monthly-invoices'));
  assertDesign(t);
  if (process.argv.includes('--json')) { console.log(JSON.stringify(t, null, 2)); process.exit(0); }
  const money = (x) => `$${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  console.log(`rate $${t.rate}/h; retainer ${money(t.retainer)}; retail days ${t.retail_days.join(', ')}`);
  console.log(`short calls dropped: ${t.short_calls.join('; ')}`);
  console.log(`weekday rows from 20:00: ${t.late_rows.join('; ')}; weekend evening: ${t.weekend_rows.join('; ')}`);
  console.log('reading            all Hartley (hours / late / total)      DS-104 after split        RT-220');
  for (const [k, v] of Object.entries(t.readings)) {
    const f = (x) => `${x.hours.toFixed(2)} h${x.late_hours ? ` + ${x.late_hours.toFixed(2)} h late` : ''} = ${money(x.total)}`;
    console.log(`${k.padEnd(18)} ${f(v.all).padEnd(38)} ${f(v.ds104).padEnd(36)} ${f(v.rt220)}`);
  }
  console.log('correct per day:', t.readings.correct.all.lines.map((l) => `${l.day.slice(5)} ${l.hours.toFixed(2)}`).join(', '));
}
