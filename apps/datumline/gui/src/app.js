import { download } from '/shared/client.js';
const $ = (q) => document.querySelector(q),
  main = $('main'),
  msg = $('#message');
const e = (x) =>
  String(x ?? '—').replace(
    /[&<>"']/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k],
  );
const day = 86400000,
  iso = (t) => new Date(t).toISOString().slice(0, 19) + 'Z',
  date = (t) => iso(t).slice(0, 10),
  shown = (t) => t.slice(0, 16).replace('T', ' ');
let version,
  csrf,
  now,
  gauges,
  meters,
  route,
  busy = false;
const allDatums = ['MLLW', 'MSL', 'MHHW', 'NAVD88'];
const opts = (list, v) =>
  list
    .map((item) => {
      const [id, label] = Array.isArray(item) ? item : [item, item];
      return '<option value="' + e(id) + '" ' + (id === v ? 'selected' : '') + '>' + e(label) + '</option>';
    })
    .join('');
const select = (name, title, choices, v) =>
  '<label>' + title + '<select name="' + name + '">' + opts(choices, v) + '</select></label>';
const field = (n, title, v, type = 'text') =>
  '<label>' +
  title +
  '<input required name="' +
  n +
  '" type="' +
  type +
  '" ' +
  (type === 'number' ? 'step="any"' : '') +
  ' value="' +
  e(v) +
  '"></label>';
const button = (text, cmd = '', id = '') =>
  '<button ' +
  (cmd ? 'type="button" data-cmd="' + cmd + '" data-id="' + e(id) + '"' : 'class="primary"') +
  '>' +
  text +
  '</button>';
const table = (heads, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  heads
    .split('|')
    .map((x) => '<th>' + x + '</th>')
    .join('') +
  '</tr></thead><tbody>' +
  rows
    .map(
      (r) =>
        '<tr ' +
        (r.status ? 'data-status="' + e(r.status) + '"' : '') +
        '>' +
        r.map((x) => '<td>' + x + '</td>').join('') +
        '</tr>',
    )
    .join('') +
  '</tbody></table></div>';
const link = (path, text) => '<a href="#/' + path + '">' + e(text) + '</a>';
const stationLinks = (s) => [s.station_id, s.station_id + ' ' + s.name];
const crumb = (t) =>
  '<div class="crumb">' + link('', 'Home') + '　 /　 ' + link('', 'Products') + '　 /　 ' + t + '</div>';
function message(text = '', err = false) {
  msg.textContent = text;
  msg.className = err ? 'error' : '';
}
async function request(url, body) {
  const res = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || '' },
          body: JSON.stringify(body),
        }
      : {},
  );
  const r = await res.json();
  if (!res.ok || r.error) throw Error(r.error || res.status);
  return r;
}
const pending = new Map();
async function call(op, args = {}, write = false) {
  const key = JSON.stringify([op, args, version]);
  if (write) {
    if (!pending.has(key)) pending.set(key, crypto.randomUUID());
    args = { ...args, request_id: pending.get(key), expected_version: version };
  }
  const r = await request('/api/call', { name: 'datumline.' + op, arguments: args });
  if (write) pending.delete(key);
  if (!['ok', 'committed'].includes(r.status))
    throw Error(r.status + ' · ' + (r.message || 'Refresh to load current state.'));
  return r;
}
const today = () => date(now);
function directory() {
  const states = {
    CA: 'California',
    MA: 'Massachusetts',
    ME: 'Maine',
    SC: 'South Carolina',
    TX: 'Texas',
    WA: 'Washington',
  };
  return (
    crumb('Water Levels') +
    '<div class="center"><h1>Water Levels - Station Selection</h1><p>Search for a station below by name or ID, or choose a coastal region.</p>' +
    button('Active Stations Only', 'active') +
    button('Active &amp; Prediction Stations', 'all') +
    '</div><div class="split"><aside><strong>Jump to area</strong>' +
    Object.entries(states)
      .map(([k, n]) => '<a href="#/?area=' + k + '">' + n + '</a>')
      .join('') +
    '<hr>' +
    link('currents', 'Current meters') +
    link('planner', 'Transit planner') +
    '</aside><div><div class="bar">Sort by ' +
    button('Name', 'name') +
    button('Station ID', 'id') +
    '<label>Filter <input id="filter" placeholder="Enter a station name or ID"></label></div><div id="results">' +
    regions(gauges, states) +
    '</div></div></div>'
  );
}
function regions(list, names) {
  return Object.entries(names)
    .map(([k, n]) => {
      const matches = list.filter((s) => s.state === k);
      return !matches.length
        ? ''
        : '<section class="region" id="' +
            k +
            '"><h2>' +
            e(n) +
            '</h2>' +
            matches
              .map((s) => link('station/' + s.station_id, s.station_id + ' ' + s.name + ', ' + k))
              .join('') +
            '<div class="small muted">' +
            matches
              .map((s) =>
                s.sensor_status === 'operational'
                  ? 'Water levels · Tide predictions'
                  : 'Harmonic predictions only',
              )
              .join(' / ') +
            '</div></section>';
    })
    .join('');
}
function products(s) {
  return (
    '<h3>Products available at ' +
    e(s.station_id + ' ' + s.name) +
    '</h3><div class="four">' +
    [
      ['Water Levels', 'Observed levels', 'Water surface anomaly'],
      ['Tide Predictions', 'High / Low', 'Harmonic chart'],
      ['Currents', 'Speed and direction', 'Slack water'],
      ['Transit Planner', 'Clearance profiles', 'Threshold watches'],
    ]
      .map(
        ([h, a, b], i) =>
          '<article><strong>' +
          h +
          '</strong>' +
          link(
            [
              'station/' + s.station_id + '/water-levels',
              'station/' + s.station_id + '/predictions',
              'currents',
              'planner',
            ][i],
            a + ' · ' + b,
          ) +
          '</article>',
      )
      .join('') +
    '</div>'
  );
}
function tideBox(rows, datum) {
  return (
    '<section class="summary well"><b>Tide turns · ' +
    e(rows[0]?.timestamp.slice(0, 10)) +
    '</b><p class="center"><strong class="reading">' +
    e(rows[0]?.height_ft) +
    ' ft</strong><br>' +
    datum +
    '</p>' +
    table(
      'Time|H/L|Height',
      rows.slice(0, 4).map((r) => [r.timestamp.slice(11, 16), r.type, r.height_ft + ' ft']),
    ) +
    '</section>'
  );
}
function chart(r, s, datum, pred) {
  const rows = r.levels;
  const vals = rows.flatMap((x) => [x.observed_ft, x.predicted_ft, x.effective_ft]).filter(Number.isFinite);
  const min = Math.floor(Math.min(...vals)),
    max = Math.ceil(Math.max(...vals)) + 0.1;
  const left = Date.parse(rows[0].timestamp),
    span = Date.parse(rows.at(-1).timestamp) - left;
  const x = (t) => 50 + (810 * (Date.parse(t) - left)) / span,
    y = (v) => 325 - (302 * (v - min)) / (max - min);
  const line = (k, color) =>
    '<path stroke="' +
    color +
    '" fill="none" stroke-width="2.1" d="' +
    rows
      .map((v, i) =>
        v[k] == null
          ? ''
          : (i &&
            rows[i - 1][k] != null &&
            Date.parse(v.timestamp) - Date.parse(rows[i - 1].timestamp) <= 3600000
              ? 'L'
              : 'M') +
            x(v.timestamp) +
            ',' +
            y(v[k]),
      )
      .join(' ') +
    '"/>';
  const grid = Array.from({ length: 7 }, (_, i) => {
    const v = min + (i * (max - min)) / 6;
    return (
      '<path stroke="#ddd" d="M50 ' +
      y(v) +
      'h810"/><text x="8" y="' +
      y(v) +
      '">' +
      v.toFixed(1) +
      '</text><text text-anchor="middle" x="' +
      (50 + i * 135) +
      '" y="350">' +
      iso(left + (span * i) / 6)
        .slice(5, 16)
        .replace('T', ' ') +
      '</text>'
    );
  }).join('');
  const refs = allDatums
    .filter((k) => s[k.toLowerCase() + '_ft'] != null)
    .map((k) => {
      const v = s[k.toLowerCase() + '_ft'] - s[datum.toLowerCase() + '_ft'];
      return v >= min && v <= max
        ? '<path d="M50 ' +
            y(v) +
            'h810" stroke="#a5b874" stroke-dasharray="6 5"/><text x="860" y="' +
            y(v) +
            '">' +
            k +
            '</text>'
        : '';
    })
    .join('');
  const marks = pred
    ? r.extrema
        .map(
          (v) =>
            '<text x="' +
            x(v.timestamp) +
            '" y="' +
            (y(v.height_ft) - 7) +
            '" text-anchor="middle">' +
            v.height_ft +
            '</text>',
        )
        .join('')
    : '';
  return (
    '<div class="chart"><h3 class="center">Datumline / ' +
    (pred ? 'Tide Predictions' : 'Observed Water Levels') +
    ' · ' +
    s.station_id +
    ' ' +
    e(s.name) +
    '<br>' +
    datum +
    ' (ft) · UTC axis</h3><svg viewBox="0 0 920 372" role="img" aria-label="Interactive water level hydrograph" tabindex="0">' +
    grid +
    refs +
    line('predicted_ft', '#207eaf') +
    (pred
      ? ''
      : line('effective_ft', '#ec9230') + line('predicted_ft', '#207eaf') + line('observed_ft', '#d44648')) +
    marks +
    '<path id="cursor" stroke="#333" stroke-dasharray="2 2"/></svg><output>Blue · Harmonic ' +
    (pred ? '' : '　 Red · Observed 　 Amber · Forecast') +
    '　 Move pointer or use arrow keys</output></div>'
  );
}
let plotted;
function inspect(i) {
  const { levels } = plotted,
    i2 = Math.max(0, Math.min(i, levels.length - 1)),
    v = levels[i2];
  plotted.index = i2;
  $('#cursor').setAttribute(
    'd',
    'M' +
      (50 +
        (810 * (Date.parse(v.timestamp) - Date.parse(levels[0].timestamp))) /
          (Date.parse(levels.at(-1).timestamp) - Date.parse(levels[0].timestamp))) +
      ' 20V325',
  );
  $('.chart output').textContent =
    shown(v.timestamp) +
    ' · Predicted ' +
    v.predicted_ft +
    ' ft' +
    (plotted.pred
      ? ''
      : v.observed_ft != null
        ? ' · Observed ' + v.observed_ft + ' · Residual ' + v.residual_ft
        : ' · ' + (v.observation_gap ? 'observation_gap' : 'Effective ' + v.effective_ft));
}
function controls(s, q, current = false) {
  return (
    '<form id="plot" class="well options"><section>' +
    select('station_id', 'Options for', (current ? meters : gauges).map(stationLinks), s.station_id) +
    field('from', 'From (UTC)', q.from, 'date') +
    field('to', 'Through (UTC)', q.to, 'date') +
    '</section><section>' +
    select('time_zone', 'Table time zone', ['UTC', 'local'], q.time_zone) +
    (current
      ? 'Speed in knots · bearings true'
      : select('datum', 'Datum (ft)', allDatums, q.datum) +
        select('interval_minutes', 'Interval (minutes)', ['60', '30', '6'], String(q.interval_minutes))) +
    '</section><section><b>Shift dates</b><p>' +
    button('‹ Back 1 Day', 'shift', -1) +
    button('Forward 1 Day ›', 'shift', 1) +
    '</p><b>Update</b><br>' +
    button('Plot') +
    button('Data only', 'data') +
    '</section></form>'
  );
}
async function stationView(id, mode, q) {
  const s = (await call('station.get', { station_id: id })).station,
    base = 'station/' + id,
    pred = mode === 'predictions',
    datum = q.datum;
  const [a, r] = await Promise.all([
    call('advisories.list', { station_id: id }),
    call('water_levels.query', params(s, q)),
  ]);
  plotted = { ...r, pred, index: 0 };
  const title = e(s.name + ', ' + s.state);
  const notices =
    a.advisories
      .filter((x) => ['active', 'upcoming'].includes(x.status))
      .map(
        (x) =>
          '<div class="notice"><b>' +
          e(x.headline) +
          '</b> · ' +
          x.status +
          ' until ' +
          shown(x.effective_until) +
          ' UTC · Revision ' +
          x.revision +
          '</div>',
      )
      .join('') +
    (s.sensor_status !== 'operational'
      ? '<p class="notice danger">Gauge degraded · degraded_harmonic_only · Live anomaly check unavailable</p>'
      : '');
  const top =
    crumb(
      (mode ? link('', pred ? 'Tide Predictions' : 'Water Levels') + '　 /　 ' : '') +
        id +
        ' ' +
        title +
        ' ☆',
    ) +
    '<div class="tabs">' +
    link(base, 'Station Info') +
    link(base + '/water-levels', 'Water Levels') +
    link(base + '/predictions', 'Tide Predictions') +
    link('currents', 'Current Predictions') +
    link('planner', 'Transit Planner') +
    '</div>';
  const hourly = r.levels.filter((v) => v.timestamp.slice(14, 16) === '00');
  const paired =
    '<div class="paired">' +
    [0, 1]
      .map((i) => {
        const key = i && !pred ? 'observed_ft' : 'predicted_ft';
        const list = pred
          ? hourly.filter((x, index) => (index % 24 < 12 ? i === 0 : i === 1)).slice(0, 24)
          : hourly.slice(0, 24);
        return (
          '<section><h3>' +
          (!pred ? (i ? 'Observed' : 'Predicted') : i ? 'Hours 13–24' : 'Hours 1–12') +
          ' · ft</h3>' +
          list
            .map(
              (x) =>
                '<div><time>' +
                x.timestamp.slice(5, 16).replace('T', ' ') +
                '</time><b>' +
                e(x[key]) +
                '</b></div>',
            )
            .join('') +
          '</section>'
        );
      })
      .join('') +
    '</div>';
  const latest = r.levels.filter((x) => x.observed_ft != null).at(-1);
  const tides = tideBox(r.extrema, datum);
  const plot = chart(r, s, datum, pred);
  const end =
    products(s) +
    '<details><summary>Coastal bulletin history (' +
    a.advisories.length +
    ')</summary>' +
    table(
      'Issued UTC|Headline|Revision|Status',
      a.advisories.map((x) => [shown(x.issued_at), e(x.headline), x.revision, x.status]),
    ) +
    '</details>';
  if (!mode)
    return (
      top +
      '<h1 class="station">' +
      title +
      ' - Station ID: ' +
      id +
      '</h1><div class="rail">' +
      link(base + '/water-levels', 'Observations') +
      link(base + '/predictions', 'Today’s Tides') +
      link('planner', 'Watch thresholds') +
      '</div><div class="three"><section class="summary">' +
      table('Station Info|Survey', [
        ['Latitude', s.latitude + '°'],
        ['Longitude', s.longitude + '°'],
        ['Time zone', s.time_zone],
        ['Epoch', e(s.epoch)],
        ...allDatums.map((k) => [
          k,
          s[k.toLowerCase() + '_ft'] == null ? 'Unavailable' : s[k.toLowerCase() + '_ft'] + ' ft MLLW',
        ]),
        ...Object.entries(s.flood_mllw_ft).map(([k, v]) => [k + ' flood', v == null ? '—' : v + ' ft']),
      ]) +
      '</section>' +
      tides +
      '<section class="summary photo"><img src="/assets/' +
      id +
      '.svg" alt="Station turning points"><h2>' +
      title +
      '</h2>Harmonic turning points · schematic</section></div><h2>Sensor Information</h2>' +
      table(
        'Sensor|Station|Status|Latest',
        ['Water level', 'Harmonic tide', 'Linked current'].map((x, i) => [
          x,
          id,
          [s.sensor_status, 'Predicted', s.current_station_id || '—'][i],
          [
            latest ? latest.observed_ft + ' ft' : 'observation_gap',
            r.extrema[0]?.timestamp || '—',
            s.current_station_id
              ? link('currents?meter=' + s.current_station_id, 'See current predictions')
              : '—',
          ][i],
        ]),
      ) +
      '<h2>Observations</h2>' +
      notices +
      paired +
      plot +
      end
    );
  const rows = pred
    ? table(
        'Date|Day|Time (' + q.time_zone + ')|Height (ft ' + datum + ')|High/Low',
        r.extrema.map((v) => [
          v.timestamp.slice(0, 10),
          new Date(v.timestamp.slice(0, 10)).toUTCString().slice(0, 3),
          v.timestamp.slice(11, 16),
          v.height_ft,
          v.type,
        ]),
      )
    : table(
        'Time (' + q.time_zone + ')|Predicted|Observed|Residual|Effective|Quality',
        r.levels.map((v) => [
          shown(v.timestamp),
          v.predicted_ft,
          e(v.observed_ft),
          e(v.residual_ft),
          v.effective_ft,
          e(v.quality || (v.observation_gap ? 'observation_gap' : 'Forecast')),
        ]),
      );
  return (
    top +
    (pred
      ? '<div class="bar">' +
        link('', 'Back to Station Listing') +
        button('Print tide tables', 'print') +
        '</div>'
      : notices) +
    '<div class="instrument ' +
    (pred ? '' : 'level') +
    '">' +
    plot +
    (pred
      ? tides
      : '<section><strong>Datums (ft MLLW)</strong>' +
        allDatums
          .map((k) => '<div class="legend"><b>' + k + '</b>' + e(s[k.toLowerCase() + '_ft']) + '</div>')
          .join('') +
        '</section>') +
    '</div>' +
    controls(s, q) +
    paired +
    '<div class="data"><h3>Data Listing</h3>' +
    rows +
    '</div>' +
    end
  );
}
function params(s, q) {
  return {
    station_id: s.station_id,
    range_start: q.from + 'T00:00:00Z',
    range_end: iso(Date.parse(q.to) + day - 1000),
    time_zone: q.time_zone,
    ...(s.type === 'current' ? {} : { datum: q.datum, interval_minutes: +q.interval_minutes }),
  };
}
async function currents(q) {
  const s = meters.find((x) => x.station_id === q.meter) || meters[0],
    r = await call('currents.query', params(s, q));
  return (
    crumb('Current Predictions') +
    '<h1 class="center">Datumline Current Predictions</h1><div class="split current"><aside>' +
    link('', 'Stations') +
    link('planner', 'Slack planner') +
    '<hr><strong>Meters</strong>' +
    meters.map((x) => link('currents?meter=' + x.station_id, x.name)).join('') +
    '</aside><div><p>Choose a current station below or search by name or ID.</p><label>Search Stations <input id="meter" placeholder="Name or ID"></label><div class="data">' +
    table(
      'NAME|ID|BIN|LAT|LON|PREDICTIONS',
      meters.map((x) => [
        link('currents?meter=' + x.station_id, x.name),
        x.station_id,
        x.bin,
        x.latitude.toFixed(4),
        x.longitude.toFixed(4),
        'Harmonic',
      ]),
    ) +
    '</div><h2>' +
    e(s.name) +
    ' · ' +
    s.station_id +
    '</h2><p>Bin ' +
    s.bin +
    ' · Depth ' +
    (s.depth_ft == null ? 'unreported' : s.depth_ft + ' ft') +
    ' · Flood ' +
    s.flood_bearing +
    '° / Ebb ' +
    s.ebb_bearing +
    '°</p>' +
    controls(s, q, true) +
    '<div class="data">' +
    table(
      'Date|Time (' + q.time_zone + ')|Phase|Velocity (kt)|Bearing °T|Bin',
      r.events.map((x) => [
        x.timestamp.slice(0, 10),
        x.timestamp.slice(11, 16),
        x.type,
        x.velocity_knots,
        e(x.bearing),
        s.bin,
      ]),
    ) +
    (s.station_id === 'SFB1203'
      ? '<details><summary>Golden Gate turning points · 18 Nov 2026</summary><img width="100%" alt="Slack, flood and ebb schematic" src="/assets/SFB1203.svg"></details>'
      : '') +
    '</div></div></div>'
  );
}
const check = (n, t) => '<label><input type="checkbox" name="' + n + '"> ' + t + '</label>';
let state = {},
  win = [];
async function planner() {
  const [{ profiles }, { plans }, { watches, episodes }, { notices }] = await Promise.all(
    ['profiles.list', 'plans.list', 'watches.list', 'notices.list'].map((x) => call(x)),
  );
  state = { profiles, plans, watches, episodes };
  const station = select('station_id', 'Gauge', gauges.map(stationLinks)),
    profilesActive = profiles.filter((x) => x.status === 'active').map((x) => [x.profile_id, x.label]),
    fallback = check('allow_harmonic_only', 'Allow harmonic only');
  const form = (id, content, action) =>
    '<form id="' + id + '" class="filters well">' + content + button(action) + '</form>';
  const t = (n, title, d) => field(n, title, iso(now + d * day).slice(0, 16), 'datetime-local');
  const span = (a, b) => t(a, 'Start UTC', 1) + t(b, 'End UTC', 3);
  const actions = (a, x) => a.map((cmd) => button(cmd, cmd, x)).join('');
  return (
    crumb('Transit Planner') +
    '<div class="planner"><div class="bar"><h1>Transit Planner</h1><b id="now">' +
    iso(now) +
    ' · UTC</b></div><p>All clearance bounds use feet above MLLW. Current limits apply in both directions. Daylight includes civil twilight.</p><div class="tabs">' +
    ['Profiles', 'Windows', 'Plans', 'Watches', 'Alerts'].map((x) => button(x, 'jump', x)).join('') +
    '</div><h2 id="Profiles">Clearance profiles</h2>' +
    form(
      'profile',
      field('profile_key', 'Profile key', '') +
        field('label', 'Vessel or outing', '') +
        field('min_water_mllw_ft', 'Minimum ft', 1, 'number') +
        field('max_water_mllw_ft', 'Maximum ft', 6, 'number') +
        field('min_duration_minutes', 'Duration min', 20, 'number') +
        select('current_station_id', 'Current meter', [['', 'No meter'], ...meters.map(stationLinks)]) +
        field('max_current_knots', 'Max knots', 1.2, 'number') +
        check('daylight_only', 'Daylight only') +
        check('require_live_anomaly_check', 'Require live gauge'),
      'Save profile',
    ) +
    table(
      'Profile|Bounds (ft)|Conditions|Status|Actions',
      profiles.map((p) => [
        e(p.label) + ' · ' + e(p.profile_key),
        p.min_water_mllw_ft + ' to ' + p.max_water_mllw_ft,
        p.min_duration_minutes +
          ' min ' +
          (p.daylight_only ? ' · daylight' : '') +
          (p.current_station_id ? ' · ' + p.current_station_id + ' ≤ ' + p.max_current_knots + ' kt' : '') +
          (p.require_live_anomaly_check ? ' · live' : ''),
        p.status,
        p.status === 'active' ? actions(['Edit profile', 'Archive'], p.profile_id) : '—',
      ]),
    ) +
    '<h2 id="Windows">Find a transit window</h2>' +
    form(
      'window',
      station + select('profile_id', 'Profile', profilesActive) + span('range_start', 'range_end') + fallback,
      'Compute windows',
    ) +
    '<div id="windows"></div><h2 id="Plans">Schedule or revalidate</h2>' +
    form(
      'trip',
      '<input type="hidden" name="plan_id">' +
        field('label', 'Trip label', 'Bay transit') +
        station +
        select('profile_id', 'Profile', profilesActive) +
        select('datum', 'Display datum', allDatums) +
        span('planned_start', 'planned_end') +
        fallback +
        button('New trip', 'New trip'),
      'Save trip',
    ) +
    '<p>Editing uses the frozen profile unless a new one is selected. Save without changing dates to revalidate.</p>' +
    table(
      'Trip / gauge|Interval (UTC)|Margins ft|State|Actions',
      plans
        .slice()
        .reverse()
        .map((p) =>
          Object.assign(
            [
              e(p.label) + ' · ' + p.station_id + ' · ' + p.datum,
              e(p.planned_start) + ' → ' + e(p.planned_end),
              p.min_margin_ft + ' / ' + p.max_margin_ft,
              p.status + ' · seq ' + p.ics_sequence + ' ' + e(p.breach || ''),
              actions(['Edit trip', 'Cancel trip', 'Export ICS'], p.plan_id),
            ],
            { status: p.status },
          ),
        ),
    ) +
    '<h2 id="Watches">Threshold watches</h2>' +
    form(
      'watch',
      field('watch_key', 'Watch key', '') +
        field('label', 'Watch name', '') +
        station +
        select('metric', 'Metric', [
          'anomaly_ft',
          'water_level_ft',
          'observed_ft',
          'residual_ft',
          'advisory',
          'sensor_outage',
        ]) +
        select('datum', 'Datum', allDatums) +
        select('comparator', 'Compare', ['gte', 'lte', 'gt', 'lt']) +
        field('threshold_value', 'Threshold', 1, 'number') +
        t('window_start', 'From UTC', 0) +
        t('window_end', 'Until UTC', 10) +
        select('status', 'Status', ['active', 'paused']),
      'Save watch',
    ) +
    table(
      'Watch|Station|Criteria|Revision|State|Actions',
      watches
        .slice()
        .reverse()
        .map((w) => [
          e(w.label),
          w.station_id,
          w.metric + ' ' + w.comparator + ' ' + w.threshold_value + ' ' + w.datum,
          w.watch_revision,
          w.status,
          actions(['Edit watch', w.status === 'active' ? 'Pause' : 'Resume'], w.watch_id),
        ]),
    ) +
    '<h2 id="Alerts">Alert episodes</h2>' +
    table(
      'Watch|Opened|Value|State|Action',
      episodes.map((x) => [
        e(watches.find((w) => w.watch_id === x.watch_id)?.label),
        shown(x.opened_at),
        x.value,
        x.status,
        x.status === 'open' ? button('Acknowledge', 'Acknowledge', x.episode_id) : '—',
      ]),
    ) +
    '<h2>Outbound notices</h2>' +
    notices
      .map(
        (n) =>
          '<details><summary>' +
          e(n.data.content.title) +
          '</summary><p>' +
          e(n.data.content.body.text) +
          '</p><code>' +
          e(n.id) +
          '</code></details>',
      )
      .join('') +
    '</div>'
  );
}
function input(f) {
  const a = Object.fromEntries(new FormData(f));
  for (const x of f.elements) {
    if (!x.name) continue;
    if (x.type === 'checkbox') a[x.name] = x.checked;
    if (x.type === 'number') a[x.name] = +x.value;
    if (x.type === 'datetime-local') a[x.name] = iso(Date.parse(x.value + 'Z'));
  }
  return a;
}
function populate(f, row) {
  for (const x of f.elements)
    if (x.name) {
      const v = row[x.name];
      if (x.type === 'checkbox') x.checked = !!v;
      else if (x.type === 'datetime-local') {
        x.step = 1;
        x.value = iso(Date.parse(v)).slice(0, 19);
      } else x.value = v ?? (x.name === 'max_current_knots' ? 1.2 : '');
    }
  f.scrollIntoView({ block: 'center' });
}
async function write(op, args) {
  const r = await call(op, args, true);
  await render();
  message('Saved · ' + r.receipt.object_id + ' · revision ' + r.version.revision);
}
async function submit(f) {
  const a = input(f);
  if (f.id === 'profile') {
    if (!a.current_station_id) {
      a.current_station_id = null;
      a.max_current_knots = null;
    }
    await write('profile.upsert', a);
  } else if (f.id === 'window') {
    win = (await call('windows.compute', a)).windows.map((x) => ({ ...a, ...x }));
    $('#windows').innerHTML = win.length
      ? table(
          'Start UTC|End UTC|Min / Max margin|Select',
          win.map((x, i) => [
            x.planned_start,
            x.planned_end,
            x.min_margin_ft + ' / ' + x.max_margin_ft,
            button('Use window', 'use', i),
          ]),
        )
      : 'No passable interval for these constraints.';
  } else if (f.id === 'trip') {
    if (!a.plan_id) delete a.plan_id;
    if (!a.profile_id) delete a.profile_id;
    await write(a.plan_id ? 'plan.update' : 'plan.create', a);
  } else if (f.id === 'watch') await write('watch.upsert', a);
  else if (f.id === 'plot') {
    const current = route[0] === 'currents',
      id = a.station_id;
    delete a.station_id;
    if (current) a.meter = id;
    const path = current ? 'currents' : 'station/' + id + '/' + route[2];
    const hash = '#/' + path + '?' + new URLSearchParams(a);
    if (hash === location.hash) await render();
    else location.hash = hash;
  }
}
let activeOnly = false,
  sort = 'name';
function filter() {
  const query = $('#filter').value.toLowerCase();
  const list = gauges
    .filter(
      (s) =>
        (s.name + ' ' + s.station_id + ' ' + s.state).toLowerCase().includes(query) &&
        (!activeOnly || s.sensor_status === 'operational'),
    )
    .sort((a, b) => a[sort].localeCompare(b[sort]));
  $('#results').innerHTML =
    regions(list, {
      CA: 'California',
      MA: 'Massachusetts',
      ME: 'Maine',
      SC: 'South Carolina',
      TX: 'Texas',
      WA: 'Washington',
    }) || 'No matching stations';
}
async function action(cmd, id) {
  if (cmd === 'jump') return document.getElementById(id).scrollIntoView();
  if (['active', 'all', 'name', 'id'].includes(cmd)) {
    if (cmd === 'active' || cmd === 'all') activeOnly = cmd === 'active';
    else sort = cmd === 'id' ? 'station_id' : 'name';
    return filter();
  }
  if (cmd === 'shift') {
    for (const n of ['from', 'to']) $('#plot').elements[n].valueAsNumber += Number(id) * day;
    return submit($('#plot'));
  }
  if (cmd === 'print') return window.print();
  if (cmd === 'data') {
    const el = $('.instrument');
    if (el) el.hidden = true;
    return [...document.querySelectorAll('.data')].at(-1).scrollIntoView();
  }
  if (cmd === 'Archive') return write('profile.archive', { profile_id: id });
  if (cmd === 'Cancel trip') return write('plan.cancel', { plan_id: id });
  if (cmd === 'Acknowledge') return write('alert.acknowledge', { episode_id: id });
  if (cmd === 'Export ICS') {
    const r = await call('plan.export_ics', { plan_id: id });
    return download(id + '.ics', 'text/calendar', r.ics);
  }
  if (cmd === 'Edit profile')
    return populate(
      $('#profile'),
      state.profiles.find((x) => x.profile_id === id),
    );
  const watch = state.watches?.find((w) => w.watch_id === id);
  if (cmd === 'Edit watch') return populate($('#watch'), watch);
  if (cmd === 'Pause' || cmd === 'Resume')
    return write('watch.upsert', {
      watch_key: watch.watch_key,
      status: cmd === 'Pause' ? 'paused' : 'active',
    });
  const trip = $('#trip');
  trip.querySelector('option[value=""]')?.remove();
  if (cmd === 'New trip') {
    trip.reset();
    trip.elements.plan_id.value = '';
    return;
  }
  if (cmd === 'use') return populate(trip, { ...win[id], label: 'Bay transit', datum: 'MLLW' });
  if (cmd === 'Edit trip') {
    const p = state.plans.find((x) => x.plan_id === id);
    trip.elements.profile_id.add(new Option('Frozen · ' + p.profile_snapshot.label, ''));
    return populate(trip, { ...p, profile_id: '' });
  }
}
async function render() {
  message();
  $('nav').classList.remove('open');
  const [path, params] = (location.hash.slice(2) || '').split('?');
  route = path.split('/');
  const r = await call('stations.search');
  version = r.version;
  now = Date.parse(r.virtual_now);
  gauges = r.stations.filter((s) => s.type === 'gauge');
  meters = r.stations.filter((s) => s.type === 'current');
  const anchor = Math.min(now, Date.parse('2026-12-31T23:59Z'));
  const q = {
    from: date(Math.max(Date.parse('2025-01-01'), anchor - (route[2] === 'water-levels' ? day : 0))),
    to: date(
      Math.min(
        Date.parse('2026-12-31T23:59Z'),
        anchor + (route[2] === 'water-levels' || !route[2] ? 0 : day),
      ),
    ),
    datum: 'MLLW',
    time_zone: 'UTC',
    interval_minutes: 60,
    ...Object.fromEntries(new URLSearchParams(params)),
  };
  main.className =
    route[0] === 'station' ? 'stationPage' : route[0] === 'currents' ? 'currentPage' : 'otherPage';
  if (main.dataset.route !== location.hash) {
    main.innerHTML = '<p>Loading station data…</p>';
    main.dataset.route = location.hash;
  }
  if (!allDatums.includes(q.datum) || !['UTC', 'local'].includes(q.time_zone))
    throw Error('Invalid datum or table time zone.');
  const html =
    route[0] === 'planner'
      ? await planner()
      : route[0] === 'currents'
        ? await currents(q)
        : route[0] === 'station'
          ? await stationView(route[1], route[2], q)
          : directory();
  main.innerHTML = html;
  if (route[0] === 'station')
    document
      .querySelectorAll('.tabs a')
      .forEach((x) => x.classList.toggle('active', x.hash.split('?')[0] === location.hash.split('?')[0]));
  main.dataset.version = version.epoch + '.' + version.revision;
  if ($('#filter')) filter();
  if (q.area) document.getElementById(q.area)?.scrollIntoView();
}
async function run(fn) {
  if (busy) return;
  busy = true;
  message();
  main.inert = true;
  try {
    await fn();
  } catch (x) {
    if (!main.querySelector('a'))
      main.innerHTML =
        '<h1>Data unavailable</h1><p>Choose a supported station, datum and date range.</p>' +
        link('', 'Back to station selection');
    message(x.message, true);
  } finally {
    busy = false;
    main.inert = false;
  }
}
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  run(() => submit(ev.target));
});
document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-cmd]');
  if (btn) run(() => action(btn.dataset.cmd, btn.dataset.id));
});
main.addEventListener('input', (ev) => {
  if (ev.target.id === 'filter') filter();
  if (ev.target.id === 'meter')
    document
      .querySelectorAll('.data:first-of-type tbody tr')
      .forEach((r) => (r.hidden = !r.textContent.toLowerCase().includes(ev.target.value.toLowerCase())));
});
main.addEventListener(
  'error',
  (ev) => {
    if (ev.target.tagName === 'IMG') ev.target.replaceWith('diagram_unavailable');
  },
  true,
);
main.addEventListener('pointermove', (ev) => {
  const svg = ev.target.closest('.chart svg');
  if (!svg) return;
  const x = (ev.clientX - svg.getBoundingClientRect().left) / svg.clientWidth;
  const a = plotted.levels,
    t =
      Date.parse(a[0].timestamp) +
      ((920 * x - 50) / 810) * (Date.parse(a.at(-1).timestamp) - Date.parse(a[0].timestamp));
  const i = a.findIndex((v) => Date.parse(v.timestamp) >= t);
  inspect(i < 0 ? a.length - 1 : i);
});
main.addEventListener('keydown', (ev) => {
  if (ev.target.matches('.chart svg') && ev.key.startsWith('Arrow'))
    inspect(plotted.index + (ev.key === 'ArrowLeft' ? -1 : 1));
});
$('#menu').onclick = () => $('nav').classList.toggle('open');
$('#refresh').onclick = () => run(render);
window.onhashchange = () => {
  scrollTo(0, 0);
  run(render);
};
run(async () => {
  const token = location.hash.startsWith('#access=') ? location.hash.slice(8) : null;
  if (token) history.replaceState(null, '', '#/');
  csrf = (await request('/session', token ? { token } : null)).csrf;
  await render();
});
