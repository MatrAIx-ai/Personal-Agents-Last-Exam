'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const id = JSON.parse(fs.readFileSync(path.join(pkg, 'manifest.json'))).tasks[0].id;
const base = path.join(pkg, 'tasks', id);
const load = (file) => fs.readFileSync(path.join(base, file), 'utf8');
const zone = JSON.parse(load('context/user/persona.json')).timezone;
const timeline = load('context/timeline.yaml');
const cutoff = timeline.match(/^\s+at: (\S+)/m)[1];
const fmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const sources = {},
  dates = {},
  excluded = [];
for (const app of fs.readdirSync(path.join(base, 'environment/workspace')).sort()) {
  const file = 'environment/workspace/' + app + '/seed.json';
  if (!fs.existsSync(path.join(base, file))) continue;
  const raw = load(file),
    seed = JSON.parse(raw);
  const records = seed[{ mail: 'messages', calendar: 'events' }[app] || app];
  const map = {};
  sources[app] = {
    file,
    sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    records: records.length,
    selected: map,
  };
  for (const rec of records) {
    const field = app === 'mail' ? (rec.sent_at ? 'sent_at' : 'received_at') : 'created_at';
    const instant = rec[field];
    if (!instant && app === 'calendar') {
      excluded.push({
        app,
        id: rec.id,
        reason: 'Calendar has no creation time. The future event start is not a history date.',
      });
      continue;
    }
    if (!instant || !Number.isFinite(Date.parse(instant)) || !/(Z|[+-]\d\d:\d\d)$/.test(instant))
      throw Error('Invalid timestamp for ' + rec.id);
    if (Date.parse(instant) >= Date.parse(cutoff)) {
      excluded.push({ app, id: rec.id, reason: 'At or after the first session' });
      continue;
    }
    const day = fmt.format(new Date(instant));
    (dates[day] ??= []).push(app + '/' + rec.id);
    map[rec.id] = { field, instant, day };
  }
  sources[app].distinct_dates = new Set(Object.values(map).map((r) => r.day)).size;
}
const days = Object.keys(dates).sort();
const result = {
  schema: 'pale.history-report/0.2',
  timezone: zone,
  cutoff,
  provenance:
    'Synthetic records only. Count the dated records needed for this decision. Scheduled updates and actions during the trial are excluded.',
  sources,
  excluded,
  selected_pre_session_dates: days,
  distinct_dates: days.length,
  first: days[0],
  last: days.at(-1),
  by_date: dates,
  selected_records: Object.values(dates).flat().length,
  inter_session_events: [...timeline.split('\nevents:')[1].matchAll(/^\s+- id: (\S+)/gm)].map(
    (m) => m[1],
  ),
};
const out = path.join(pkg, 'demo', id, 'evidence');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'history.json'), JSON.stringify(result, null, 2) + '\n');
