'use strict';
// The hourly rows of an issuance. A seed or an event gives them as rows (`hourly`), or as the source prints them (`hours`):
// the first row's hour, each row's distance from it in hours, and a line of text per element with a value for every row,
// "-" where the source published nothing ("temp_f": "45 44 - 51"). A forecast office's matrices and the MOS guidance are
// such lines; kept so they take a tenth of the room and of the time to read. Both forms give the same rows: every reader
// goes through hourlyRows. A value that stands several times in a row may be written once with its count ("CL*7"), and
// hours at one distance from each other as a range ("0-35 38-68/3": every hour to the 35th, then every third).
const { HOUR, ms, isoAt } = require('./util.cjs');
const valuesOf = line => line.split(' ').flatMap(x => { const i = x.indexOf('*'); return i < 0 ? [x] : Array(+x.slice(i + 1)).fill(x.slice(0, i)); });
const distancesOf = line => line.split(' ').flatMap(x => {
  const m = /^(\d+)-(\d+)(?:\/(\d+))?$/.exec(x), out = [];
  if (!m) return [+x];
  for (let h = +m[1]; h <= +m[2]; h += +(m[3] ?? 1)) out.push(h);
  return out;
});
// The reverse, for authoring scripts: the shorter of the two ways to write each run.
function valueLine(values) {
  const out = [];
  for (let i = 0, n; i < values.length; i += n) {
    for (n = 1; values[i + n] === values[i]; ) n += 1;
    const v = String(values[i]), short = v + '*' + n, long = Array(n).fill(v).join(' ');
    out.push(short.length < long.length ? short : long);
  }
  return out.join(' ');
}
function distanceLine(hours) {
  const out = [];
  for (let i = 0, n; i < hours.length; i += n) {
    const step = hours[i + 1] - hours[i];
    for (n = 1; hours[i + n] - hours[i + n - 1] === step; ) n += 1;
    if (n < 3) { n = 1; out.push(hours[i]); } else out.push(hours[i] + '-' + hours[i + n - 1] + (step === 1 ? '' : '/' + step));
  }
  return out.join(' ');
}

// The App's sky word for a cloud-cover class, for a table that gives only the class.
const SKY_OF_CLASS = { CL: 'clear', FW: 'mostly_clear', SC: 'partly_cloudy', B1: 'mostly_cloudy', B2: 'mostly_cloudy', BK: 'mostly_cloudy', OV: 'cloudy' };
// The same word for a table that gives the cover itself, in per cent, by the bounds of the forecast matrices' classes.
const skyOf = cover => (cover <= 5 ? 'clear' : cover <= 25 ? 'mostly_clear' : cover <= 50 ? 'partly_cloudy' : cover <= 87 ? 'mostly_cloudy' : 'cloudy');
// The lines whose values cover a period, with the field that says how many hours.
const PERIODS = { pop: 'pop_hours', precip_in: 'precip_hours', precip_mm: 'precip_hours', thunder_prob: 'thunder_hours' };
const PERIOD_FIELDS = new Set(Object.values(PERIODS));
const NOT_COLUMNS = new Set(['start', 'offsets', 'wx', ...PERIOD_FIELDS]);
const columnsOf = table => Object.keys(table).filter(k => !NOT_COLUMNS.has(k));
// The range of each number, the same as in the row form's schema, which a line of text cannot state.
const LIMITS = {
  temp_c: [-90, 60], temp_f: [-130, 140], apparent_temp_c: [-110, 70], apparent_temp_f: [-166, 158], dewpoint_c: [-90, 40], dewpoint_f: [-130, 104],
  wind_chill_c: [-110, 60], wind_chill_f: [-166, 140], heat_index_c: [-90, 80], heat_index_f: [-130, 176], humidity: [0, 200],
  wind_kph: [0, 500], wind_mph: [0, 320], wind_kt: [0, 270], gust_kph: [0, 500], gust_mph: [0, 320], gust_kt: [0, 270], wind_dir: [0, 360],
  pop: [0, 100], precip_mm: [0, 500], precip_in: [0, 20], thunder_prob: [0, 100], sky_cover: [0, 100],
};
const cellsOf = (line, column) => valuesOf(line).map(x => (x === '-' ? null : LIMITS[column] ? Number(x) : x));
const lineOf = values => valueLine(values.map(v => v ?? '-'));

const cache = new WeakMap();
function rowsOfTable(table, tz) {
  const known = cache.get(table);
  if (known && known.tz === tz) return known.rows;
  const first = ms(table.start), columns = columnsOf(table).map(c => [c, cellsOf(table[c], c)]), weather = Object.entries(table.wx ?? {}).map(([kind, line]) => [kind, cellsOf(line)]);
  const rows = distancesOf(table.offsets).map((offset, k) => {
    const row = { start: isoAt(first + offset * HOUR, tz) };
    for (const [c, values] of columns) {
      if (values[k] === null) continue;
      row[c] = values[k];
      if (PERIODS[c] && table[PERIODS[c]]) row[PERIODS[c]] = table[PERIODS[c]];
    }
    if (row.sky === undefined) row.sky = row.clouds !== undefined ? SKY_OF_CLASS[row.clouds] : skyOf(row.sky_cover);
    const wx = {};
    for (const [kind, values] of weather) if (values[k] !== null) wx[kind] = values[k];
    if (Object.keys(wx).length) row.wx = wx;
    return row;
  });
  cache.set(table, { tz, rows });
  return rows;
}
const hourlyRows = (issuance, tz) => (issuance.hours ? rowsOfTable(issuance.hours, tz) : issuance.hourly ?? []);

// What is wrong with a table, or null: every line as long as the offsets and within its range, each row with a temperature
// and a sky.
function tableFault(table) {
  const offsets = distancesOf(table.offsets), n = offsets.length, held = new Map();
  for (const c of columnsOf(table)) {
    const values = cellsOf(table[c], c), [min, max] = LIMITS[c] ?? [];
    if (values.length !== n) return 'line ' + c + ' has ' + values.length + ' values for ' + n + ' hours';
    if (min !== undefined && values.some(v => v !== null && (v < min || v > max))) return 'line ' + c + ' has a value outside ' + min + ' to ' + max;
    held.set(c, values);
  }
  for (const [kind, line] of Object.entries(table.wx ?? {})) if (cellsOf(line).length !== n) return 'line wx.' + kind + ' has ' + cellsOf(line).length + ' values for ' + n + ' hours';
  if (offsets[0] !== 0 || offsets.some((x, k) => k && x <= offsets[k - 1])) return 'offsets start at 0 and ascend';
  if ((held.get('temp_f') ?? held.get('temp_c')).some(v => v === null)) return 'an hour has no temperature';
  if (offsets.some((_, k) => (held.get('sky')?.[k] ?? held.get('clouds')?.[k] ?? held.get('sky_cover')?.[k] ?? null) === null)) return 'an hour has no sky';
  return null;
}

// Rows as a table (for authoring scripts): the reverse of rowsOfTable for rows that start with whole-hour distances.
function toTable(rows) {
  const first = ms(rows[0].start), table = { start: rows[0].start, offsets: distanceLine(rows.map(r => Math.round((ms(r.start) - first) / HOUR))) };
  const names = [...new Set(rows.flatMap(r => Object.keys(r)))].filter(k => !NOT_COLUMNS.has(k));
  for (const c of names) {
    if (c === 'sky' && rows.every(r => (r.clouds !== undefined ? SKY_OF_CLASS[r.clouds] : r.sky_cover !== undefined && skyOf(r.sky_cover)) === r.sky)) continue;
    table[c] = lineOf(rows.map(r => r[c]));
    const span = PERIODS[c];
    if (!span) continue;
    const spans = [...new Set(rows.filter(r => r[c] !== undefined).map(r => r[span]))];
    if (spans.length > 1) throw Error('Rows with ' + span + ' ' + spans.join(' and ') + ' do not fit one table');
    if (spans[0] !== undefined) table[span] = spans[0];
  }
  const kinds = [...new Set(rows.flatMap(r => Object.keys(r.wx ?? {})))];
  if (kinds.length) table.wx = Object.fromEntries(kinds.map(k => [k, lineOf(rows.map(r => r.wx?.[k]))]));
  return table;
}

// A period's headline is the first sentence of its words; a day that stores only the words is read with it.
function headlineOf(words) {
  const m = /^(.*?[.!?])(\s|$)/.exec(words), first = (m ? m[1] : words).replace(/[.!?]$/, '').trim();
  return first.length <= 160 ? first : first.slice(0, 159).replace(/\s+\S*$/, '') + '…';
}

module.exports = { valuesOf, distancesOf, valueLine, distanceLine, headlineOf, SKY_OF_CLASS, skyOf, LIMITS, hourlyRows, tableFault, toTable };
