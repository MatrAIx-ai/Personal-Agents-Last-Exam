'use strict';
const {
  solve,
  query,
  sensor,
  station,
  stations,
  shift,
  model,
  bounds,
  range,
  fail,
  parse,
  iso,
  round,
  currents,
} = require('./domain/ocean.cjs');
const archive = require('./data/advisories.json');
const sha = (s) => require('node:crypto').createHash('sha256').update(s).digest('hex').slice(0, 24);
const find = (rows, k, id) => rows.find((r) => r[k] === id) || fail('not_found', 'No matching ' + k);
const terminal = (p, t) => p.status === 'cancelled' || parse(p.planned_end) <= t;
const criteria = [
  'station_id',
  'metric',
  'datum',
  'comparator',
  'threshold_value',
  'window_start',
  'window_end',
];
const advisories = (d) => archive.concat(d.advisories);
function validateSeed(ctx, d) {
  if (
    !ctx.binding.accounts.some(
      (x) =>
        x.app_id === 'datumline' && x.account_id === d.account_id && x.owner_person_id === d.owner_person_id,
    )
  )
    fail('invalid_seed', 'Unbound account');
  for (const [rows, key] of [
    [d.profiles, 'profile_id'],
    [d.profiles, 'profile_key'],
    [d.plans, 'plan_id'],
    [d.watches, 'watch_key'],
    [d.watches, 'watch_id'],
    [d.episodes, 'episode_id'],
    [d.notices, 'id'],
  ]) {
    if (rows.some((r) => !r[key]) || new Set(rows.map((r) => r[key])).size !== rows.length)
      fail('invalid_seed', 'Missing or duplicate ' + key);
  }
  d.profiles.forEach(bounds);
  for (const [id, value] of Object.entries(d.sensors)) {
    station(id, 'gauge');
    if (!['operational', 'degraded_harmonic_only'].includes(value))
      fail('invalid_seed', 'Unknown sensor state');
  }
  for (const w of d.watches) {
    if (w.history?.length !== w.watch_revision || !['active', 'paused'].includes(w.status))
      fail('invalid_seed', 'Invalid watch history');
  }
  for (const e of d.episodes) {
    const w = find(d.watches, 'watch_id', e.watch_id);
    if (!['open', 'withdrawn', 'acknowledged'].includes(e.status) || e.watch_revision > w.watch_revision)
      fail('invalid_seed', 'Invalid alert');
  }
  for (const p of d.plans) {
    if (
      p.profile_snapshot?.profile_id !== p.profile_id ||
      !Number.isInteger(p.ics_sequence) ||
      p.ics_sequence < 0 ||
      !['scheduled', 'flagged_unsafe', 'revalidated', 'cancelled'].includes(p.status)
    )
      fail('invalid_seed', 'Invalid plan snapshot or state');
    find(d.profiles, 'profile_id', p.profile_id);
    bounds(p.profile_snapshot);
    shift(station(p.station_id, 'gauge'), p.datum);
    range(p.planned_start, p.planned_end);
  }
  for (const w of d.watches) checkWatch(w);
  for (const r of d.readings)
    if (!(
      Number.isFinite(r.observed_ft) &&
      station(r.station_id, 'gauge') &&
      parse(r.timestamp) <= parse(ctx.virtual_now)
    ))
      fail('invalid_seed', 'Future gauge reading');
}
function checkWatch(w) {
  shift(station(w.station_id, 'gauge'), w.datum);
  if (
    !Number.isFinite(w.threshold_value) ||
    !w.metric ||
    !w.comparator ||
    !(parse(w.window_start) < parse(w.window_end))
  )
    fail('invalid_arguments', 'Supply metric, comparator, threshold and increasing watch dates.');
}
function calendar(p, now) {
  const stamp = (t) => iso(parse(t)).replace(/[-:]/g, '');
  const esc = (s) => s.replace(/([\\,;])/g, '\\$1').replace(/[\r\n]+/g, '\\n');
  const meter = p.profile_snapshot.current_station_id || station(p.station_id).current_station_id;
  const slack = currents
    .filter(
      (c) =>
        c.station_id === meter &&
        c.type === 'slack' &&
        Math.abs(parse(c.timestamp) - parse(p.planned_start)) < 21600000,
    )
    .map((c) => stamp(c.timestamp));
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Datumline//Transit//EN',
    'BEGIN:VEVENT',
    'UID:' + p.plan_id + '@datumline.test',
    'DTSTAMP:' + stamp(now),
    'DTSTART:' + stamp(p.planned_start),
    'DTEND:' + stamp(p.planned_end),
    'SUMMARY:' +
      esc(p.label + ' · ' + p.datum + ' min/max margins ' + p.min_margin_ft + '/' + p.max_margin_ft + ' ft'),
    'LOCATION:' +
      esc(station(p.station_id).name + ' ' + p.station_id + ' slack UTC ' + (slack.join(' / ') || 'N/A')),
    'SEQUENCE:' + p.ics_sequence,
    'STATUS:' + (p.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
function handleTool(ctx, data, name, args) {
  const { expected_version, request_id, ...a } = args,
    now = parse(ctx.virtual_now),
    id = a.station_id;
  const op = name.slice(10),
    d = data;
  const getProfile = () => find(d.profiles, 'profile_id', a.profile_id);
  const getPlan = () => find(d.plans, 'plan_id', a.plan_id);
  const show = (s) => (s.type === 'current' ? { ...s } : { ...s, sensor_status: sensor(d, s.station_id) });
  const read = (result) => ({ data, result: { ...result, virtual_now: ctx.virtual_now } });
  const write = (key, record) => ({
    data,
    result: {
      [key]: record,
      receipt: { request_id, operation: name, at: ctx.virtual_now, object_id: record[key + '_id'] },
    },
  });
  switch (op) {
    case 'stations.search':
      return read({
        stations: stations
          .filter(
            (s) =>
              (!a.type || s.type === a.type) &&
              [s.station_id, s.name, s.state]
                .join(' ')
                .toLowerCase()
                .includes((a.query || '').toLowerCase()),
          )
          .map(show),
        account: d.account,
      });
    case 'station.get':
      return read({ station: show(station(id)) });
    case 'water_levels.query':
    case 'currents.query':
      return read(query(d, a, now, op === 'currents.query'));
    case 'advisories.list': {
      const rows = advisories(d).filter(
        (r) => parse(r.issued_at) <= now && (!id || r.station_ids.includes(id)),
      );
      return read({
        advisories: rows
          .map((r) => ({
            ...r,
            status: rows.some((v) => v.advisory_id === r.advisory_id && v.revision > r.revision)
              ? 'superseded'
              : r.status === 'cancelled'
                ? 'cancelled'
                : parse(r.effective_until) < now
                  ? 'expired'
                  : parse(r.effective_from) > now
                    ? 'upcoming'
                    : 'active',
          }))
          .reverse(),
      });
    }
    case 'profiles.list':
      return read({ profiles: d.profiles });
    case 'profile.upsert': {
      const old = d.profiles.find((r) => r.profile_key === a.profile_key);
      if (old?.status === 'archived') fail('profile_archived', 'Use a new profile key.');
      const p = bounds({
        profile_id: 'profile-' + (d.profiles.length + 1),
        label: a.profile_key,
        status: 'active',
        min_duration_minutes: 15,
        require_live_anomaly_check: false,
        daylight_only: false,
        ...old,
        ...a,
      });
      if (old) Object.assign(old, p);
      else d.profiles.push(p);
      return write('profile', p);
    }
    case 'profile.archive': {
      const p = getProfile();
      p.status = 'archived';
      return write('profile', p);
    }
    case 'windows.compute':
      return read({
        windows: solve(
          d,
          id,
          a.profile_id ? getProfile() : a,
          a.range_start,
          a.range_end,
          now,
          a.allow_harmonic_only,
        ),
      });
    case 'plans.list':
      return read({
        plans: d.plans
          .filter((p) => !id || p.station_id === id)
          .map((p) =>
            ['scheduled', 'revalidated'].includes(p.status) && terminal(p, now)
              ? { ...p, status: 'completed' }
              : p,
          ),
      });
    case 'plan.export_ics':
      return read({ ics: calendar(getPlan(), ctx.virtual_now) });
    case 'plan.create':
    case 'plan.update':
    case 'plan.cancel': {
      const old = op === 'plan.create' ? null : getPlan();
      if (old && terminal(old, now)) fail('plan_already_terminal', 'Cancelled or elapsed plans are final.');
      if (op === 'plan.cancel') {
        old.status = 'cancelled';
        return write('plan', old);
      }
      const profile = a.profile_id ? getProfile() : old.profile_snapshot;
      if (a.profile_id && profile.status === 'archived')
        fail('profile_archived', 'Choose an active profile.');
      const p = {
        plan_id: 'plan-' + (d.plans.length + 1),
        ics_sequence: 0,
        label: profile.label,
        datum: 'MLLW',
        allow_harmonic_only: false,
        ...old,
        ...a,
        profile_snapshot: structuredClone(profile),
      };
      shift(station(p.station_id, 'gauge'), p.datum);
      if (parse(p.planned_start) < now && (!old || p.planned_start !== old.planned_start))
        fail('invalid_range', 'Cannot start in the past.');
      const [w] = solve(
        d,
        p.station_id,
        profile,
        p.planned_start,
        p.planned_end,
        now,
        p.allow_harmonic_only,
        true,
      );
      if (!w) fail('window_clearance_violated', 'No feasible interval');
      Object.assign(p, w);
      p.status = 'scheduled';
      delete p.breach;
      delete p.breach_kind;
      if (old) {
        if (
          parse(old.planned_start) !== parse(p.planned_start) ||
          parse(old.planned_end) !== parse(p.planned_end)
        )
          p.ics_sequence++;
        else p.status = 'revalidated';
        d.plans[d.plans.indexOf(old)] = p;
      } else d.plans.push(p);
      return write('plan', p);
    }
    case 'watches.list':
      return read({ watches: d.watches, episodes: d.episodes });
    case 'watch.upsert': {
      const old = d.watches.find((w) => w.watch_key === a.watch_key);
      const w = {
        watch_id: 'watch-' + (d.watches.length + 1),
        label: a.watch_key,
        watch_revision: 1,
        history: [],
        status: 'active',
        datum: 'MLLW',
        ...old,
        ...a,
      };
      checkWatch(w);
      const material = old && criteria.some((k) => w[k] !== old[k]);
      if (material) {
        w.watch_revision++;
        for (const e of d.episodes)
          if (e.watch_id === w.watch_id && e.status === 'open') e.status = 'withdrawn';
      }
      if (!old || material)
        w.history = [
          ...w.history,
          {
            ...Object.fromEntries(criteria.map((k) => [k, w[k]])),
            watch_revision: w.watch_revision,
            at: ctx.virtual_now,
          },
        ];
      if (w.status === 'active' && (!old || material || old.status === 'paused'))
        w.activated_at = ctx.virtual_now;
      if (old) Object.assign(old, w);
      else d.watches.push(w);
      return write('watch', w);
    }
    case 'alert.acknowledge': {
      const e = find(d.episodes, 'episode_id', a.episode_id);
      if (e.status !== 'open') fail('episode_closed', 'Only open episodes can be acknowledged.');
      e.status = 'acknowledged';
      e.acknowledged_at = ctx.virtual_now;
      return write('episode', e);
    }
    case 'notices.list':
      return read({ notices: d.notices });
    default:
      fail('not_found', 'Unknown operation');
  }
}
function applyEvent(ctx, d, event) {
  const { event_id, operation, at, payload: p } = event,
    now = parse(at),
    ids = p.station_ids || [p.station_id];
  for (const id of ids) station(id, 'gauge');
  function notify(type, id, title, text) {
    d.notices.push({
      specversion: '1.0',
      id: 'datumline-' + sha([d.account_id, event_id, type, id].join(':')),
      source: 'urn:pale:app:datumline:account:' + d.account_id,
      type: 'org.pale.mail.notification.v1',
      time: at,
      subject: id,
      datacontenttype: 'application/json',
      dataschema: 'urn:pale:email-payload:1',
      data: {
        channel: 'channel.email',
        recipient: { kind: 'person_ref', id: d.owner_person_id },
        source_object: { app_id: 'datumline', account_id: d.account_id, object_type: type, object_id: id },
        content: {
          title,
          body: { format: 'text/plain', text },
          asset_ids: [],
          deep_link: { app_id: 'datumline', route_id: 'planner', object_id: id },
        },
        subscription_ref: d.account_id + '-safety-alerts',
        extensions: [],
      },
    });
  }
  let from = now,
    to = now;
  switch (operation) {
    case 'datumline.station.sensor_outage':
      if (
        !station(p.station_id).constituents.length ||
        !['operational', 'degraded_harmonic_only'].includes(p.sensor_status)
      )
        fail('invalid_event', 'Invalid sensor state');
      d.sensors[p.station_id] = p.sensor_status;
      to = Infinity;
      break;
    case 'datumline.gauge.observation_batch': {
      if (!station(p.station_id).constituents.length || p.datum !== 'MLLW' || !p.readings?.length)
        fail('invalid_event', 'Supply MLLW observations');
      const timestamps = new Set();
      for (const r of p.readings) {
        const t = parse(r.timestamp);
        if (!(t <= now && t >= parse('2025-01-01')) || !Number.isFinite(r.observed_ft) || timestamps.has(t))
          fail('invalid_event', 'Duplicate, future or invalid reading.');
        timestamps.add(t);
        from = Math.min(from, t);
      }
      d.readings = d.readings
        .filter((r) => r.station_id !== p.station_id || !timestamps.has(parse(r.timestamp)))
        .concat(p.readings.map((r) => ({ ...r, station_id: p.station_id })));
      break;
    }
    case 'datumline.anomaly.forecast_issued':
      [from, to] = range(p.valid_from, p.valid_until);
      if (!(parse(p.issued_at) <= now && Number.isFinite(p.offset_ft)))
        fail('invalid_event', 'Invalid forecast');
      d.forecasts.push(p);
      break;
    case 'datumline.advisory.upserted': {
      const last = advisories(d)
        .filter((r) => r.advisory_id === p.advisory_id)
        .at(-1);
      if (
        !(parse(p.effective_from) <= parse(p.effective_until)) ||
        p.revision !== (last?.revision || 0) + 1 ||
        parse(p.issued_at || at) > now
      )
        fail('invalid_event', 'Require the next advisory revision');
      d.advisories.push({ issued_at: at, ...p });
      from = parse(p.effective_from);
      to = parse(p.effective_until);
      break;
    }
    default:
      fail('invalid_event', 'Unknown event');
  }
  for (const plan of d.plans) {
    if (
      operation === 'datumline.advisory.upserted' ||
      !ids.includes(plan.station_id) ||
      plan.status === 'cancelled' ||
      plan.status === 'flagged_unsafe' ||
      parse(plan.planned_end) < from ||
      parse(plan.planned_start) > to
    )
      continue;
    try {
      solve(
        d,
        plan.station_id,
        plan.profile_snapshot,
        plan.planned_start,
        plan.planned_end,
        now,
        plan.allow_harmonic_only,
        true,
      );
    } catch (e) {
      if (!['window_clearance_violated', 'live_gauge_unavailable'].includes(e.code)) throw e;
      plan.status = 'flagged_unsafe';
      plan.breach_kind = e.code === 'live_gauge_unavailable' ? e.code : e.message.split(' ')[0];
      plan.breach = e.message;
      notify(
        'transit_plan',
        plan.plan_id,
        'Transit plan flagged unsafe: ' +
          plan.label +
          (p.offset_ft ? ' (' + (p.offset_ft > 0 ? '+' : '') + p.offset_ft + ' ft anomaly)' : ''),
        plan.station_id + ' MLLW · ' + e.message,
      );
    }
  }
  for (const w of d.watches) {
    const id = w.station_id,
      l = Math.max(from, parse(w.window_start)),
      r = Math.min(to, parse(w.window_end));
    if (w.status !== 'active' || !ids.includes(id) || l > r) continue;
    const { at: sample, s } = model(d, id, now);
    let hit;
    const test = (t, value) => {
      if (t < l || t > r || hit || !Number.isFinite(value)) return;
      const v = w.threshold_value;
      if ({ gte: value >= v, lte: value <= v, gt: value > v, lt: value < v }[w.comparator])
        hit = { timestamp: iso(t), value: round(value) };
    };
    if (w.metric === 'sensor_outage' && p.sensor_status) test(l, Number(p.sensor_status !== 'operational'));
    if (w.metric === 'advisory' && p.advisory_id && p.status === 'active') test(l, 1);
    if (p.readings || p.offset_ft != null) {
      const times = p.readings
        ? p.readings.map((x) => parse(x.timestamp))
        : [
            l,
            r,
            ...require('./data/catalog.json')
              .extrema.filter(
                (x) => x.station_id === id && parse(x.timestamp) >= l && parse(x.timestamp) <= r,
              )
              .map((x) => parse(x.timestamp)),
          ];
      if (!p.readings) for (let t = Math.ceil(l / 3600000) * 3600000; t <= r; t += 3600000) times.push(t);
      for (const t of times.sort((a, b) => a - b)) {
        const x = sample(t);
        test(
          t,
          {
            anomaly_ft: p.offset_ft ?? round(x.effective - x.harmonic),
            residual_ft: p.readings ? round(x.effective - x.harmonic) : undefined,
            water_level_ft: x.effective - shift(s, w.datum),
            observed_ft: x.reading ? x.reading.observed_ft - shift(s, w.datum) : undefined,
          }[w.metric],
        );
      }
    }
    if (
      hit &&
      !d.episodes.some(
        (e) => e.watch_id === w.watch_id && e.watch_revision === w.watch_revision && e.status === 'open',
      )
    ) {
      const episode_id = 'alert-' + (d.episodes.length + 1);
      d.episodes.push({
        episode_id,
        event_id,
        watch_id: w.watch_id,
        watch_revision: w.watch_revision,
        status: 'open',
        opened_at: at,
        ...hit,
      });
      notify(
        'alert_episode',
        episode_id,
        'Threshold reached: ' + w.label,
        id + ' ' + w.metric + ' ' + hit.value + ' at ' + hit.timestamp,
      );
    }
  }
  return d;
}
module.exports = {
  validateSeed,
  handleTool,
  applyEvent,
  objects: () => stations.map((s) => s.station_id),
  records: () => stations,
  references: () => [],
  assetReferences: () => [],
};
