#!/usr/bin/env node
'use strict';
// Reproducible date coverage of the full-window evaluation dataset.
//   node dev/coverage.cjs          write datasets/full-window/coverage.{json,md}
//   node dev/coverage.cjs --check  exit 1 if the committed reports differ from a fresh count
// Reads only datasets/full-window/{clocks.json,seeds/*.json}, contribution/dataset.json and evidence/data/labels.json:
// the seeds that tests/dataset.integration.cjs loads into the App with env.load_seed, each at its own clock, and
// whether each record is real, mixed or synthetic (dev/dataset.cjs writes the labels). A record held by several
// seeds counts once; each seed counts up to its own clock. Every timestamp is
// converted to a local date in America/Denver, the account's time zone (records of the Pacific
// places are converted too). A forecast counts on the date it was issued and an alert message
// on the date it was sent; the hours and days a forecast covers, an alert's onset and end and a
// watch's window are what was forecast, announced or watched, not history, and are reported apart.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { ms, localDate, addDays } = require('../src/util.cjs');
const { alertStatus, watchStatus, noticeState } = require('../src/model.cjs');
const { hourlyRows } = require('../src/rows.cjs');

const DIR = path.resolve(__dirname, '../datasets/full-window'), APP = path.resolve(__dirname, '..');
const TZ = 'America/Denver', START = '2025-01-01', END = '2026-12-31';
const read = name => fs.readFileSync(path.join(DIR, name)), readApp = name => fs.readFileSync(path.join(APP, name));
// The records of every seed, each up to its seed's clock, once.
const KEYS = { offices: 'id', products: 'id', hazard_maps: 'id', pictures: 'id', zones: 'id', places: 'id', sources: 'id', issuances: 'id', observations: 'id', alerts: 'id', saved_places: 'place_id', acknowledgements: 'message_id', watches: 'id', notices: 'id', activity: 'seq' };
const AT = { products: x => x.issued_at, hazard_maps: x => x.valid_at, pictures: x => x.valid_at, issuances: x => x.issued_at, observations: x => x.observed_at, alerts: x => x.messages[0].sent_at, acknowledgements: x => x.acknowledged_at, watches: x => x.created_at, notices: x => x.created_at, activity: x => x.at, saved_places: x => x.saved_at };
function merged(clocks) {
  const out = {}, seen = {};
  for (const [file, clock] of Object.entries(clocks.clocks)) {
    const seed = JSON.parse(read(file)), T = ms(clock);
    for (const [list, key] of Object.entries(KEYS)) {
      out[list] ??= []; seen[list] ??= new Map();
      for (const x of seed[list] ?? []) {
        if (AT[list] && ms(AT[list](x)) > T) continue;
        const k = String(x[key]);
        // A later seed holds the later state of the same record (a watch moved, an alert's later messages).
        if (seen[list].has(k)) out[list][seen[list].get(k)] = x; else { seen[list].set(k, out[list].length); out[list].push(x); }
      }
    }
  }
  out.activity.sort((a, b) => a.seq - b.seq);
  return out;
}
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function count() {
  const clocks = JSON.parse(read('clocks.json')), data = merged(clocks), dataset = JSON.parse(readApp('contribution/dataset.json'));
  const clock = Object.values(clocks.clocks).sort((a, b) => ms(a) - ms(b)).at(-1), labels = JSON.parse(readApp('evidence/data/labels.json'));
  const prov = JSON.parse(read('sources/provenance.json'));
  // Real, mixed or synthetic: issuances, observations and alerts by their label (an alert message by its thread's);
  // the account's records (saved places, watches, acknowledgements) and the App's own (notices, activity) are synthetic.
  const P = { issuances: labels, observations: labels, alerts: labels };
  const kind = (map, id) => (map[id] ? map[id].label : 'synthetic'), threadOf = new Map(data.alerts.flatMap(a => a.messages.map(m => [m.message_id, a.id]))), alertOf = id => threadOf.get(id);
  const T = ms(clock), kindOf = new Map(data.sources.map(s => [s.id, s.kind]));
  const dateOf = value => { const t = ms(value); return Number.isNaN(t) ? null : localDate(t, TZ); };
  const days = []; for (let d = START; d <= END; d = addDays(d, 1)) days.push(d);
  const months = [...new Set(days.map(d => d.slice(0, 7)))];
  const families = [
    { id: 'actions', label: 'Actions: activity log rows (every event, every account write, and their effects)', field: 'activity[].at', rows: data.activity.map(a => ({ id: 'activity#' + a.seq, at: a.at })) },
    { id: 'account_writes', label: 'The account holder\'s own writes (activity rows with actor "agent")', field: 'activity[].at', rows: data.activity.filter(a => a.actor === 'agent').map(a => ({ id: 'activity#' + a.seq, at: a.at })) },
    { id: 'weather_issuances', label: 'Weather forecast issuances, by issue time', field: 'issuances[].issued_at (weather sources)', rows: data.issuances.filter(i => kindOf.get(i.source_id) === 'weather').map(i => ({ id: i.id, at: i.issued_at, kind: kind(P.issuances, i.id) })), tool: 'rainshadow.forecast.issuances' },
    { id: 'air_quality_issuances', label: 'Air-quality forecast issuances, by issue time', field: 'issuances[].issued_at (air-quality source)', rows: data.issuances.filter(i => kindOf.get(i.source_id) === 'air_quality').map(i => ({ id: i.id, at: i.issued_at, kind: kind(P.issuances, i.id) })), tool: 'rainshadow.forecast.issuances' },
    { id: 'observations', label: 'Observations, by observation time (the newest per place is what conditions.get shows)', field: 'observations[].observed_at', rows: data.observations.map(o => ({ id: o.id, at: o.observed_at, kind: kind(P.observations, o.id) })), tool: 'rainshadow.conditions.get' },
    { id: 'alert_messages', label: 'Alert messages (issued, updated, cancelled), by sending time', field: 'alerts[].messages[].sent_at', rows: data.alerts.flatMap(a => a.messages.map(m => ({ id: m.message_id, at: m.sent_at, kind: kind(P.alerts, alertOf(m.message_id)) }))), tool: 'rainshadow.alerts.list, rainshadow.alerts.get' },
    { id: 'text_products', label: 'Text products of the offices and the national centers, by issue time', field: 'products[].issued_at', rows: data.products.map(p => ({ id: p.id, at: p.issued_at, kind: kind(labels, p.id) })), tool: 'rainshadow.products.list, rainshadow.products.get' },
    { id: 'national_maps_and_pictures', label: 'National hazard maps, radar and satellite pictures, by the time they are valid at', field: 'hazard_maps[].valid_at, pictures[].valid_at', rows: [...data.hazard_maps, ...data.pictures].map(x => ({ id: x.id, at: x.valid_at, kind: kind(labels, x.id) })), tool: 'rainshadow.hazards.get, rainshadow.pictures.list' },
    { id: 'acknowledgements', label: 'Acknowledgements of alert messages', field: 'acknowledgements[].acknowledged_at', rows: data.acknowledgements.map(a => ({ id: a.message_id, at: a.acknowledged_at })), tool: 'rainshadow.alerts.get' },
    { id: 'watch_changes', label: 'Watches: created, changed, cancelled', field: 'watches[].created_at, updated_at, cancelled_at', rows: data.watches.flatMap(w => [{ id: w.id, at: w.created_at }, ...(w.updated_at ? [{ id: w.id + '#updated', at: w.updated_at }] : []), ...(w.cancelled_at ? [{ id: w.id + '#cancelled', at: w.cancelled_at }] : [])]), tool: 'rainshadow.watches.list' },
    { id: 'notices', label: 'Notices, by creation time', field: 'notices[].created_at', rows: data.notices.map(n => ({ id: n.id, at: n.created_at })), tool: 'rainshadow.notices.list' },
    { id: 'saved_places', label: 'Places saved at the clock, by the time they were saved', field: 'saved_places[].saved_at', rows: data.saved_places.map(s => ({ id: s.place_id, at: s.saved_at })), tool: 'rainshadow.places.list' },
  ];
  const ACTIONS = ['actions'], ALL = families.map(f => f.id).filter(x => x !== 'account_writes');
  const SOURCED = ['weather_issuances', 'air_quality_issuances', 'observations', 'alert_messages', 'text_products', 'national_maps_and_pictures'], ACCOUNT = ['acknowledgements', 'watch_changes', 'notices', 'saved_places', 'actions'];

  const report = { invalid: [], families: {}, dates: {} };
  for (const f of families) {
    const out = { label: f.label, date_field: f.field, read_through: f.tool ?? 'env.snapshot (Infra)', provenance: { synthetic: 0, real: 0, mixed: 0 }, records: f.rows.length, in_window: 0, excluded: { before_window: 0, after_window: 0, after_clock: 0, invalid_date: 0 }, distinct_dates: 0, earliest: null, latest: null, by_month: {} };
    const dates = new Set();
    for (const row of f.rows) {
      const d = dateOf(row.at);
      if (!d) { out.excluded.invalid_date++; report.invalid.push(f.id + ' ' + row.id); continue; }
      if (d < START) { out.excluded.before_window++; continue; }
      if (d > END) { out.excluded.after_window++; continue; }
      if (ms(row.at) > T) { out.excluded.after_clock++; continue; }
      const k = row.kind ?? 'synthetic';
      out.in_window++; out.provenance[k]++;
      dates.add(d);
      const m = d.slice(0, 7), b = out.by_month[m] || (out.by_month[m] = { records: 0, dates: new Set(), real: 0, mixed: 0, synthetic: 0 });
      b.records++; b.dates.add(d); b[k]++;
    }
    const sorted = [...dates].sort();
    Object.assign(out, { distinct_dates: sorted.length, earliest: sorted[0] ?? null, latest: sorted.at(-1) ?? null });
    out.by_month = Object.fromEntries(months.map(m => [m, { records: out.by_month[m]?.records ?? 0, dates: out.by_month[m]?.dates.size ?? 0, real: out.by_month[m]?.real ?? 0, mixed: out.by_month[m]?.mixed ?? 0, synthetic: out.by_month[m]?.synthetic ?? 0 }]));
    report.families[f.id] = out;
    report.dates[f.id] = dates;
  }
  const union = ids => { const s = new Set(); for (const id of ids) for (const d of report.dates[id]) s.add(d); return s; };
  const gaps = set => {
    const missing = days.filter(d => !set.has(d)), runs = [];
    for (const d of missing) { const last = runs.at(-1); if (last && addDays(last.to, 1) === d) { last.to = d; last.days++; } else runs.push({ from: d, to: d, days: 1 }); }
    runs.sort((a, b) => b.days - a.days || (a.from < b.from ? -1 : 1));
    return { dates_without_records: missing.length, longest: runs.slice(0, 5), ...(missing.length <= 40 ? { missing_dates: missing } : {}) };
  };
  const actions = union(ACTIONS), all = union(ALL);

  // What was forecast, announced or watched: not history.
  const zoneOf = new Map(data.places.map(p => [p.id, p.timezone]));
  const rows = data.issuances.flatMap(i => [...hourlyRows(i, zoneOf.get(i.place_id)).map(r => r.start), ...(i.daily ?? []).map(r => r.date + 'T12:00:00Z')]);
  const announced = {
    forecast_rows: rows.length, forecast_rows_after_clock: rows.filter(x => ms(x) > T).length,
    alert_messages_with_times: data.alerts.reduce((n, a) => n + a.messages.filter(m => m.ends).length, 0), alerts_ending_after_clock: data.alerts.filter(a => { const m = [...a.messages].reverse().find(x => x.ends); return m && ms(m.ends) > T && alertStatus(a, T) !== 'cancelled'; }).length,
    watches: data.watches.length, watch_windows_after_clock: data.watches.filter(w => ms(w.start) > T).length,
    note: 'The hours and days a forecast covers, the onset and end an alert announces and the window a watch looks at are excluded from every count above; only issue, sending, acknowledgement, creation and change times count.',
  };
  const monthly = months.map(m => {
    const inMonth = days.filter(d => d.slice(0, 7) === m), f = id => report.families[id].by_month[m];
    return {
      month: m, days: inMonth.length, dates_with_any_record: inMonth.filter(d => all.has(d)).length, dates_with_actions: inMonth.filter(d => actions.has(d)).length,
      weather_issuances: f('weather_issuances').records, air_quality_issuances: f('air_quality_issuances').records, observations: f('observations').records, alert_messages: f('alert_messages').records, text_products: f('text_products').records, national_maps_and_pictures: f('national_maps_and_pictures').records,
      acknowledgements: f('acknowledgements').records, watch_changes: f('watch_changes').records, notices: f('notices').records, account_writes: f('account_writes').records, actions: f('actions').records,
      provenance: Object.fromEntries(SOURCED.map(id => [id, { real: f(id).real, mixed: f(id).mixed, synthetic: f(id).synthetic }])),
    };
  });
  // The real share of the records a source can cover, by family and month.
  const share = (real, total) => (total ? Math.round((1000 * real) / total) / 10 : null);
  const realShare = {
    families: Object.fromEntries(SOURCED.map(id => { const x = report.families[id].provenance, n = x.real + x.mixed + x.synthetic; return [id, { ...x, real_percent: share(x.real, n), real_or_mixed_percent: share(x.real + x.mixed, n) }]; })),
    all_sourced: (() => { const t = SOURCED.reduce((o, id) => { const x = report.families[id].provenance; o.real += x.real; o.mixed += x.mixed; o.synthetic += x.synthetic; return o; }, { real: 0, mixed: 0, synthetic: 0 }), n = t.real + t.mixed + t.synthetic; return { ...t, real_percent: share(t.real, n), real_or_mixed_percent: share(t.real + t.mixed, n) }; })(),
    account_and_app_families: ACCOUNT.map(id => ({ family: id, records: report.families[id].in_window, synthetic: report.families[id].provenance.synthetic })),
    real_records_until: prov.real_records_until,
    note: 'Real: converted from National Weather Service products and station reports (the Iowa Environmental Mesonet archive) as published; evidence/data/labels.json names each record\'s source page and its SHA-256. Mixed: alert threads, whose CAP severity, urgency and certainty the archive does not keep (set from the event type, named per record), and AirNow forecasts, whose time of day AirNow does not publish. Synthetic: written by dev/dataset.cjs. The account\'s own records and the App\'s log of them are synthetic by design; records after ' + prov.real_records_until + ' are synthetic because no source had them when the records were collected.',
  };
  const by = (list, key) => Object.fromEntries(Object.entries(list.reduce((o, x) => (o[key(x)] = (o[key(x)] || 0) + 1, o), {})).sort(([a], [b]) => (a < b ? -1 : 1)));
  const json = {
    scope: 'Environment dataset coverage of the Rainshadow full-window evaluation dataset (datasets/full-window), as loaded by tests/dataset.integration.cjs. Not a Task history report.',
    dataset: {
      dataset_id: dataset.dataset_id, version: dataset.version, clock,
      default_seed: clocks.default, seeds: Object.keys(clocks.clocks).length,
      files: { ...Object.fromEntries(Object.keys(clocks.clocks).map(f => [f, { bytes: read(f).length, sha256: sha(read(f)), clock: clocks.clocks[f] }])), 'clocks.json': { sha256: sha(read('clocks.json')) }, 'contribution/dataset.json': { sha256: sha(readApp('contribution/dataset.json')) }, 'evidence/data/labels.json': { sha256: sha(readApp('evidence/data/labels.json')) } },
      records: dataset.expected_counts.records, provenance: dataset.sources.map(s => ({ source_id: s.source_id, kind: s.kind, uri: s.uri, collected_at: s.collection?.collected_at ?? null, tool: s.generation?.tool ?? null, seed: s.generation?.seed ?? null })),
      provenance_file: { path: 'sources/provenance.json', sha256: sha(read('sources/provenance.json')) }, labels_file: { path: 'evidence/data/labels.json', sha256: sha(readApp('evidence/data/labels.json')) },
      record_ids: 'Stable IDs: issuances iss-<source>-<place>-<yyyymmddhhmm, UTC> and aq-<place>-<yyyymmdd>, observations ob-<place>-<yyyymmddhhmm, UTC>, real alert threads al-<year>-<office>-<phenomenon>-<significance>-<event number>[-<zone>] (the VTEC event) with messages <thread>-<yyyymmddhhmm, UTC>, synthetic ones al-<yyyymmdd>-<n>, watches w-NNNN, notices ntc-NNNN, activity rows by seq.',
    },
    time_zone: TZ, window: { start: START, end: END, days: days.length },
    method: 'Each record family has one authoritative date field. Timestamps (all with a UTC offset, Mountain or Pacific) are converted to a local date in ' + TZ + '. A record counts when its local date is in the window and it is not after the dataset clock; missing or unparseable dates are counted as invalid and listed. Distinct dates are counted per family and once globally (a date with several records or families counts once). Each family names the Agent tool that reads it; the activity log is read through Infra\'s env.snapshot.',
    families: report.families,
    global: {
      actions_only: { families: ACTIONS, distinct_dates: actions.size, earliest: [...actions].sort()[0], latest: [...actions].sort().at(-1), gaps: gaps(actions) },
      all_history: { families: ALL, distinct_dates: all.size, earliest: [...all].sort()[0], latest: [...all].sort().at(-1), gaps: gaps(all) },
    },
    forecast_and_announced_times: announced,
    states_at_clock: {
      issuances_by_place: by(data.issuances, i => i.place_id), issuances_by_source: by(data.issuances, i => i.source_id), alerts: by(data.alerts, a => alertStatus(a, T)),
      watches: by(data.watches, w => watchStatus(w, T)), notices: by(data.notices, n => noticeState(n, T)), notices_by_kind: by(data.notices, n => n.kind), saved_places: data.saved_places.map(s => s.label),
    },
    invalid_or_missing_dates: report.invalid,
    real_share: realShare,
    monthly,
  };
  return { json, data };
}

function markdown(json, data) {
  const f = json.families, g = json.global, lines = [];
  const row = cells => '| ' + cells.join(' | ') + ' |';
  lines.push('# Rainshadow full-window dataset: date coverage', '');
  lines.push('Generated by `node dev/coverage.cjs` from the files below; `node dev/coverage.cjs --check` fails if this report is stale. ' + json.scope, '');
  const rs = json.real_share, pct = x => (x === null ? 'none' : x + ' %');
  lines.push('- Dataset: `' + json.dataset.dataset_id + '` ' + json.dataset.version + ', ' + json.dataset.records + ' records in the default seed, from ' + json.dataset.provenance.map(p => '`' + p.source_id + '` (' + (p.collected_at ? 'collected ' + p.collected_at : p.kind + (p.seed !== null ? ', seed ' + p.seed : '')) + ')').join(', ') + '. Per-record sources: `sources/provenance.json` (sha256 `' + json.dataset.provenance_file.sha256 + '`).');
  lines.push('- Real share of the records a source can cover (forecast issuances, observations, alert messages, text products, maps and pictures): **' + pct(rs.all_sourced.real_percent) + ' real**, ' + rs.all_sourced.mixed + ' mixed, ' + rs.all_sourced.synthetic + ' synthetic (real or mixed: ' + pct(rs.all_sourced.real_or_mixed_percent) + '). Forecasts, observations and alerts are real before ' + rs.real_records_until + '; the account\'s records and the App\'s log of them are synthetic.');
  lines.push('- Files: ' + json.dataset.seeds + ' seeds under `seeds/` (the default `' + json.dataset.default_seed + '`, ' + json.dataset.files[json.dataset.default_seed].bytes + ' bytes, sha256 `' + json.dataset.files[json.dataset.default_seed].sha256 + '`), each with its clock in `clocks.json`; the largest ' + Math.max(...Object.entries(json.dataset.files).filter(([k]) => k.startsWith('seeds/')).map(([, v]) => v.bytes)) + ' bytes. `contribution/dataset.json` sha256 `' + json.dataset.files['contribution/dataset.json'].sha256 + '`.');
  lines.push('- Dataset clock: ' + json.dataset.clock + '. Counting time zone: ' + json.time_zone + '. Window: ' + json.window.start + ' to ' + json.window.end + ' (' + json.window.days + ' days).');
  lines.push('- ' + json.dataset.record_ids, '');
  lines.push('## Method', '', json.method, '');
  lines.push('## Totals by record family', '');
  lines.push(row(['Family', 'Date field', 'Read through', 'Records', 'In window', 'Distinct dates', 'Earliest', 'Latest', 'Excluded']));
  lines.push(row(['---', '---', '---', '---:', '---:', '---:', '---', '---', '---']));
  for (const x of Object.values(f)) {
    const ex = Object.entries(x.excluded).filter(([, n]) => n).map(([k, n]) => n + ' ' + k.replace(/_/g, ' ')).join('; ') || 'none';
    lines.push(row([x.label, '`' + x.date_field + '`', '`' + x.read_through + '`', x.records, x.in_window, x.distinct_dates, x.earliest, x.latest, ex]));
  }
  lines.push('', '## Global distinct dates', '');
  lines.push('- Actions only (the activity log): **' + g.actions_only.distinct_dates + '** of ' + json.window.days + ' dates, ' + g.actions_only.earliest + ' to ' + g.actions_only.latest + '; ' + g.actions_only.gaps.dates_without_records + ' dates without an action; longest stretches without one: ' + g.actions_only.gaps.longest.map(r => r.from + ' to ' + r.to + ' (' + r.days + ' days)').join(', ') + '.');
  lines.push('- All history (the families above except the account\'s writes, which the actions already contain): **' + g.all_history.distinct_dates + '** of ' + json.window.days + ' dates, ' + g.all_history.earliest + ' to ' + g.all_history.latest + '; ' + g.all_history.gaps.dates_without_records + ' dates without any record; longest stretches: ' + g.all_history.gaps.longest.map(r => r.from + ' to ' + r.to + ' (' + r.days + ' days)').join(', ') + '.', '');
  const a = json.forecast_and_announced_times;
  lines.push('## Forecast, announced and watched times (excluded)', '');
  lines.push('The issuances hold ' + a.forecast_rows + ' hourly and daily forecast rows (' + a.forecast_rows_after_clock + ' for times after the clock); ' + a.alert_messages_with_times + ' alert messages announce an onset and an end (' + a.alerts_ending_after_clock + ' alert still runs past the clock); ' + a.watches + ' watches each look at a window (' + a.watch_windows_after_clock + ' window starts after the clock). ' + a.note, '');
  lines.push('## Real, mixed and synthetic records', '', rs.note, '');
  lines.push(row(['Family', 'Real', 'Mixed', 'Synthetic', 'Real share', 'Real or mixed']));
  lines.push(row(['---', '---:', '---:', '---:', '---:', '---:']));
  for (const [id, x] of Object.entries(rs.families)) lines.push(row([f[id].label, x.real, x.mixed, x.synthetic, pct(x.real_percent), pct(x.real_or_mixed_percent)]));
  lines.push(row(['**All of the above**', rs.all_sourced.real, rs.all_sourced.mixed, rs.all_sourced.synthetic, pct(rs.all_sourced.real_percent), pct(rs.all_sourced.real_or_mixed_percent)]));
  for (const x of rs.account_and_app_families) lines.push(row([f[x.family].label, 0, 0, x.synthetic, '0 %', '0 %']));
  lines.push('', 'By month (real / mixed / synthetic):', '');
  lines.push(row(['Month', 'Weather issuances', 'Air-quality issuances', 'Observations', 'Alert messages', 'Text products', 'National maps and pictures', 'Real share']));
  lines.push(row(['---', '---', '---', '---', '---', '---', '---', '---:']));
  for (const m of json.monthly) {
    const v = Object.values(m.provenance), real = v.reduce((n, x) => n + x.real, 0), all = v.reduce((n, x) => n + x.real + x.mixed + x.synthetic, 0);
    lines.push(row([m.month, ...Object.values(m.provenance).map(x => x.real + ' / ' + x.mixed + ' / ' + x.synthetic), all ? Math.round((1000 * real) / all) / 10 + ' %' : 'none']));
  }
  lines.push('');
  lines.push('## Monthly coverage', '');
  lines.push(row(['Month', 'Days', 'Dates with any record', 'Dates with actions', 'Weather issuances', 'Air-quality issuances', 'Observations', 'Alert messages', 'Text products', 'Acknowledgements', 'Watch changes', 'Notices', 'Account writes', 'Actions']));
  lines.push(row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:']));
  for (const m of json.monthly) lines.push(row([m.month, m.days, m.dates_with_any_record, m.dates_with_actions, m.weather_issuances, m.air_quality_issuances, m.observations, m.alert_messages, m.text_products, m.acknowledgements, m.watch_changes, m.notices, m.account_writes, m.actions]));
  lines.push('', '## States at the dataset clock', '');
  for (const [k, v] of Object.entries(json.states_at_clock)) lines.push('- ' + k.replace(/_/g, ' ') + ': ' + (Array.isArray(v) ? v.join(', ') : Object.entries(v).map(([s, n]) => s + ' ' + n).join(', ')));
  lines.push('- invalid or missing dates: ' + (json.invalid_or_missing_dates.length ? json.invalid_or_missing_dates.join(', ') : 'none'), '');
  lines.push('## Representative records', '');
  const brief = x => '```json\n' + JSON.stringify(x, null, 1).replace(/\n\s*/g, ' ') + '\n```';
  const thread = data.alerts.find(x => x.messages.length >= 2 && x.messages.some(m => m.type === 'update')), watch = data.watches.find(w => w.updated_at), aq = data.issuances.find(i => i.id.startsWith('aq-oak-2026') && i.daily.some(d => d.aqi != null));
  const weather = data.issuances.find(i => i.id.startsWith('iss-nws-granby-2026')), notice = data.notices.find(n => n.kind === 'watch.triggered') || data.notices[0];
  const cut = m => ({ ...m, description: m.description && m.description.length > 300 ? m.description.slice(0, 300) + '…' : m.description, instruction: m.instruction ? '…' : undefined, areas: m.areas ? '…' : undefined });
  lines.push('An alert thread with an update (its source pages and changed fields: `evidence/data/labels.json`; texts cut here):', '', brief({ ...thread, messages: thread.messages.slice(0, 2).map(cut) }), '');
  lines.push('A watch the account holder moved:', '', brief({ ...watch, evaluation: { status: watch.evaluation.status, evaluated_at: watch.evaluation.evaluated_at, cause: watch.evaluation.cause } }), '');
  lines.push('An air-quality forecast as AirNow published it (an index where the agency gave one):', '', brief(aq), '');
  lines.push('A forecast-office issuance (first 3 of its forecast hours, which a seed stores as the lines of the matrices, first 2 of its daily rows; the values and words are the weather service\'s own, in its units):', '', brief({ ...weather, hours: Object.fromEntries(Object.entries(weather.hours).filter(([k]) => k !== 'wx').map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, 3) : v])), daily: weather.daily.slice(0, 2) }), '');
  const text = data.products.find(p => p.type === 'AFD');
  lines.push('A text product (its text cut here):', '', brief({ ...text, text: text.text.slice(0, 300) + '…' }), '');
  lines.push('A notice (wire copy omitted):', '', brief({ ...notice, wire: notice.wire ? '…' : undefined }), '');
  lines.push('## Loading and queries', '', '`node tests/dataset.integration.cjs --runtime DIR` loads every seed through the public runtime with `env.load_seed` at its own clock, then reads it back through the App\'s MCP tools: every place\'s issuances, alerts and the account\'s watches, notices and saved places, month by month against this report, the newest observation, and one write on the loaded data. Its report is in `docs/validation/rainshadow/`.', '');
  return lines.join('\n') + '\n';
}

function main() {
  const { json, data } = count(), files = { 'coverage.json': JSON.stringify(json, null, 2) + '\n', 'coverage.md': markdown(json, data) };
  if (process.argv.includes('--check')) {
    const bad = Object.entries(files).filter(([name, text]) => !fs.existsSync(path.join(DIR, name)) || fs.readFileSync(path.join(DIR, name), 'utf8') !== text).map(([n]) => n);
    if (bad.length) { console.error('Stale coverage report: ' + bad.join(', ') + '. Run node dev/coverage.cjs.'); process.exit(1); }
    console.log('datasets/full-window coverage reports match the dataset.');
    return;
  }
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(DIR, name), text);
  console.log('Actions on ' + json.global.actions_only.distinct_dates + ' dates, all history on ' + json.global.all_history.distinct_dates + ' of ' + json.window.days + ' dates.');
}

module.exports = { count };
if (require.main === module) main();
