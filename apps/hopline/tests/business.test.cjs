'use strict';
// Business tests for the approved Hopline workflows (proposal §2 core examples, rules and error paths),
// plus the three implementation items from the plan review.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
const {ev, T, el12Out, tap, plan, rides} = require('./helpers.cjs');
const {message} = require('../src/publisher.cjs');
const {render} = require('../src/time.cjs');
const net = require('../src/network.cjs');

const fails = (f, fn, code, text) => {
  const before = f.data;
  assert.throws(fn, e => e.code === code && (!text || e.message.includes(text)), code);
  assert.deepEqual(f.data, before, 'no partial effect');
};
const notes = (f, args = {}) => f.call('hopline.notifications.list', args).notifications;
const note = (f, id) => notes(f).find(n => n.notification_id === id);
const card = (f, id) => f.call('hopline.cards.get', {card_id: id}).cards[0];
const withSeed = change => { const seed = structuredClone(require('../fixtures/minimal.json')); change(seed); return fixture({seed}); };
const lastTap = f => f.data.taps.at(-1);

test('generated contracts and fixtures match their generators', () => {
  require('../scripts/build-contracts.cjs').build({check: true});
  require('../scripts/generate-fixtures.cjs').build({check: true});
});

test('Mail wire schema copy is byte-identical to the receiver-owned schema', {skip: !fs.existsSync(path.resolve(__dirname, '../../../examples/apps/mail'))}, () => {
  const ours = fs.readFileSync(path.resolve(__dirname, '../schemas/mail-router-message.schema.json'));
  const mail = fs.readFileSync(path.resolve(__dirname, '../../../examples/apps/mail/schemas/router-message.schema.json'));
  assert.ok(ours.equals(mail));
});

// ---- Workflow 1: network, stops and departures ----
test('W1 places, stops with pathways and facilities, routes with the trip ID rule', () => {
  const f = fixture();
  assert.deepEqual(f.call('hopline.places.search', {query: 'harbor'}).places.map(p => p.place_id), ['pl-harbor-sq']);
  const central = f.call('hopline.stops.get', {stop_id: 'st-central'}).stop;
  assert.deepEqual(central.routes.sort(), ['rt-12', 'rt-blue', 'rt-red']);
  const el = central.facilities.find(x => x.facility_id === 'fac-el12');
  assert.deepEqual([el.code, el.kind, el.status], ['EL-12', 'elevator', 'in_service']);
  assert.ok(central.pathways.some(p => p.mode === 'stairs') && central.pathways.some(p => p.facility_id === 'fac-el12'));
  const r = f.call('hopline.routes.get', {route_id: 'rt-40'}).route;
  assert.equal(r.trip_id_rule, 'trip:40:<direction>:<service date YYYY-MM-DD>:<HHMM leaving the first stop>');
  assert.equal(r.patterns.length, 3);
  fails(f, () => f.call('hopline.stops.get', {stop_id: 'st-x'}), 'stop_not_found');
  fails(f, () => f.call('hopline.routes.get', {route_id: 'rt-x'}), 'route_not_found');
});

test('W1 core example: a 9-minute trip update shows on departures; an unknown trip is rejected', () => {
  const f = fixture();
  f.event(ev(T('11-16', '07:46'), 'service.trip_updated', {trip_id: 'trip:blue:nb:2026-11-16:0752', delay_min: 9, cancelled: false, skipped_stop_ids: []}));
  const deps = f.call('hopline.departures.list', {stop_id: 'st-central', from: T('11-16', '07:45'), to: T('11-16', '08:15')}).departures;
  const d = deps.find(x => x.trip_id === 'trip:blue:nb:2026-11-16:0752');
  assert.deepEqual([d.scheduled, d.estimate, d.status, d.trip_update.seq], [T('11-16', '07:52'), T('11-16', '08:01'), 'delayed', 1]);
  assert.equal(deps.find(x => x.trip_id === 'trip:blue:nb:2026-11-16:0758').status, 'scheduled');
  fails(f, () => f.event(ev(T('11-16', '07:50'), 'service.trip_updated', {trip_id: 'trip:blue:nb:2026-11-16:0753', delay_min: 3})), 'unknown_trip');
  fails(f, () => f.call('hopline.departures.list', {stop_id: 'st-central', from: T('11-16', '09:00'), to: T('11-16', '08:00')}), 'invalid_window');
  fails(f, () => f.call('hopline.departures.list', {stop_id: 'st-central', from: T('11-24', '09:00'), to: T('11-24', '10:00')}), 'outside_planning_horizon');
});

test('W1 trips are computed deterministically, including across the end of DST', () => {
  const data = require('../fixtures/minimal.json');
  const trips = net.tripsOn(data, '2026-11-01');
  const first = trips.find(t => t.trip_id === 'trip:blue:nb:2026-11-01:0700');
  assert.equal(render(first.start, 'America/New_York'), '2026-11-01T07:00:00-05:00');
  assert.deepEqual(net.tripsOn(data, '2026-11-16').map(t => t.trip_id), net.tripsOn(structuredClone(data), '2026-11-16').map(t => t.trip_id));
  assert.ok(net.tripById(data, 'trip:40:nb:2026-11-16:0756'), 'the short-turn trip exists');
});

// ---- Workflow 2: trip planning ----
test('W2 core example: EL-12 out; step-free gives Bus 40 direct at 08:21 for $0.85; Central only with uses_estimates on Tuesday', () => {
  const f = fixture();
  f.event(el12Out());
  f.advance(T('11-16', '07:30'));
  const sf = plan(f, {depart_at: T('11-16', '07:35'), step_free: true, card_id: 'cd-dana'});
  assert.equal(sf.itineraries.length, 1);
  const it = sf.itineraries[0];
  assert.deepEqual([it.arrive, it.step_free, it.fare.total_cents, rides(it)], [T('11-16', '08:21'), true, 85, ['trip:40:nb:2026-11-16:0741']]);
  assert.deepEqual(sf.blockers.map(b => [b.id, b.reason]), [['fac-el12', 'out_of_service']]);
  assert.equal(sf.service_state.facilities[0].facility_id, 'fac-el12');
  const any = plan(f, {depart_at: T('11-16', '07:35')});
  assert.deepEqual([any.itineraries[0].arrive, rides(any.itineraries[0])], [T('11-16', '08:03'), ['trip:12:nb:2026-11-16:0740', 'trip:blue:nb:2026-11-16:0758']]);
  assert.equal(any.itineraries[0].step_free, false);
  const tue = plan(f, {depart_at: T('11-17', '19:00'), step_free: true});
  assert.deepEqual(tue.itineraries[0].uses_estimates.map(e => e.code), ['EL-12']);
  assert.ok(rides(tue.itineraries[0]).some(id => id.startsWith('trip:blue')));
});

test('W2 core example: Bus 40 07:41 cancelled; no_step_free_route names both blockers; one transfer goes via the 07:56 trip', () => {
  const f = fixture();
  f.event(el12Out());
  f.event(ev(T('11-16', '07:20'), 'service.trip_updated', {trip_id: 'trip:40:nb:2026-11-16:0741', cancelled: true}));
  f.advance(T('11-16', '07:30'));
  fails(f, () => plan(f, {depart_at: T('11-16', '07:35'), step_free: true, max_transfers: 0}), 'no_step_free_route', 'fac-el12');
  assert.throws(() => plan(f, {depart_at: T('11-16', '07:35'), step_free: true, max_transfers: 0}), e => e.message.includes('trip:40:nb:2026-11-16:0741'));
  const one = plan(f, {depart_at: T('11-16', '07:35'), step_free: true, max_transfers: 1});
  assert.deepEqual(one.itineraries.map(rides), [['trip:12:nb:2026-11-16:0740', 'trip:40:nb:2026-11-16:0756']]);
});

test('W2 planning rules: arrive_by, avoid_modes, max_walk_m, horizon and unknown places', () => {
  const f = fixture();
  const by = plan(f, {arrive_by: T('11-16', '08:30')});
  assert.ok(by.itineraries.every(i => Date.parse(i.arrive) <= Date.parse(T('11-16', '08:30'))));
  assert.ok(Date.parse(by.itineraries[0].depart) >= Date.parse(T('11-16', '07:50')), 'leaves as late as possible');
  const bus = plan(f, {depart_at: T('11-16', '07:35'), avoid_modes: ['rail']});
  assert.ok(bus.itineraries.every(i => i.legs.every(l => l.kind !== 'ride' || l.mode === 'bus')));
  fails(f, () => plan(f, {depart_at: T('11-16', '07:35'), max_walk_m: 50}), 'no_route');
  fails(f, () => plan(f, {depart_at: T('11-24', '07:35')}), 'outside_planning_horizon');
  fails(f, () => plan(f, {depart_at: T('11-16', '07:35'), to: 'pl-nowhere'}), 'place_not_found');
  fails(f, () => plan(f, {}), 'invalid_window');
  fails(f, () => plan(f, {depart_at: T('11-16', '02:00')}), 'outside_service_hours');
});

// Replays an itinerary's edges against the network, as a task grader would from a snapshot.
function replayEdges(data, p, it) {
  const e = it.edges, ms = Date.parse;
  assert.deepEqual([e[0].from, e.at(-1).to, e[0].enter_at, e.at(-1).exit_at], [p.from, p.to, it.depart, it.arrive]);
  e.forEach((x, i) => {
    if (i) assert.ok(x.from === e[i - 1].to && ms(x.enter_at) >= ms(e[i - 1].exit_at), 'joined end to end, in time order');
    if (x.kind === 'access') {
      assert.ok(i === 0 || i === e.length - 1, 'access links only at the ends');
      const [ref, node] = i === 0 ? [p.from, x.to] : [p.to, x.from], place = data.places.find(pl => pl.place_id === ref);
      const link = place ? place.access.find(a => a.node_id === node) : data.nodes.some(n => n.node_id === node && n.stop_id === ref) && {seconds: 0, length_m: 0, step_free: true};
      assert.ok(link, 'link exists');
      assert.deepEqual([x.link_id, x.length_m, x.step_free, ms(x.exit_at) - ms(x.enter_at)], [`acc:${ref}:${node}`, link.length_m, link.step_free, link.seconds * 1000]);
    } else if (x.kind === 'pathway') {
      const pw = data.pathways.find(q => q.pathway_id === x.pathway_id);
      assert.ok((pw.from === x.from && pw.to === x.to) || (pw.bidirectional && pw.to === x.from && pw.from === x.to), 'direction allowed');
      assert.deepEqual([x.mode, x.length_m, x.facility_id, ms(x.exit_at) - ms(x.enter_at)], [pw.mode, pw.length_m, pw.facility_id, pw.seconds * 1000]);
      if (x.facility_id) {
        const st = net.facilityAt(data.facilities.find(f => f.facility_id === x.facility_id), ms(x.enter_at), ms(p.as_of));
        assert.ok(st.usable);
        assert.deepEqual([x.facility_status, x.facility_status_seq, x.uses_estimate], [st.status, st.seq, !!st.uses_estimate]);
      }
    } else {
      const t = net.live(data, net.tripById(data, x.trip_id)), a = t.stops.findIndex(s => s.node_id === x.from && s.time === ms(x.enter_at));
      assert.ok(a >= 0 && t.stops[a].served && !t.cancelled && t.stops.slice(a + 1).some(s => s.served && s.node_id === x.to && s.time === ms(x.exit_at)), 'the trip serves both');
    }
  });
  assert.deepEqual(e.filter(x => x.kind === 'ride').map(x => [x.trip_id, x.from_stop_id, x.to_stop_id, x.enter_at, x.exit_at]),
    it.legs.filter(l => l.kind === 'ride').map(l => [l.trip_id, l.from_stop_id, l.to_stop_id, l.departure, l.arrival]));
  assert.equal(e.filter(x => x.kind !== 'ride').reduce((s, x) => s + x.length_m, 0), it.walk_m);
  assert.equal(it.step_free, e.every(x => x.kind === 'ride' || x.step_free));
}

test('W2 itinerary edges join the origin to the destination and replay against the network', () => {
  const f = fixture();
  f.event(el12Out());
  f.event(ev(T('11-16', '07:00'), 'service.alert_published', {alert_id: 'al-40-detour', version: 1, msg_type: 'alert', cause: 'construction', effect: 'stop_moved',
    informed: {route_ids: ['rt-40'], stop_ids: ['st-elm-3rd']}, replacement_stop_id: 'st-elm-4th', active_periods: [{start: T('11-16', '09:00'), end: T('11-16', '17:00')}], header: 'Stop moved'}));
  f.advance(T('11-16', '07:30'));
  const plans = [plan(f, {depart_at: T('11-16', '07:35')}), plan(f, {depart_at: T('11-16', '07:35'), step_free: true}), plan(f, {arrive_by: T('11-16', '08:30')}),
    plan(f, {depart_at: T('11-16', '10:00')}), plan(f, {from: 'st-central', to: 'st-mill', depart_at: T('11-16', '07:35')}), plan(f, {depart_at: T('11-17', '19:00'), step_free: true})];
  for (const p of plans) for (const it of p.itineraries) replayEdges(f.data, p, it);
  const est = plans[5].itineraries[0].edges.find(x => x.pathway_id === 'pw-central-el-12');
  assert.deepEqual([est.facility_status, est.facility_status_seq, est.uses_estimate], ['out_of_service', 1, true]);
  assert.ok(plans[3].itineraries.some(i => i.edges.some(x => x.kind === 'ride' && x.from_stop_id === 'st-elm-4th')), 'a moved stop joins at its replacement');
  assert.deepEqual(f.call('hopline.places.search', {query: 'pl-elm-3rd'}).places[0].nearby_stops.map(s => s.link_id), ['acc:pl-elm-3rd:st-elm-3rd', 'acc:pl-elm-3rd:st-elm-4th']);
});

// A seed with no routes or rider history, in Asia/Singapore, for walking-only networks.
const S = hhmm => `2026-11-21T${hhmm}:00+08:00`;
const wnode = (node_id, stop_id) => ({node_id, stop_id, kind: 'entrance', name: node_id});
const wpath = (pathway_id, from, to, mode, seconds, length_m, facility_id = null) => ({pathway_id, from, to, mode, seconds, length_m, bidirectional: true, facility_id});
const walkingSeed = network => Object.assign(structuredClone(require('../fixtures/minimal.json')), {settings: {time_zone: 'Asia/Singapore'}, routes: [], patterns: [],
  alerts: [], trip_updates: [], cards: [], ledger: [], taps: [], passes: [], applications: [], saved: [], subscriptions: [], notifications: [], ignored_events: [], redirects: [],
  facilities: [], ...network});
// Two street levels joined by a lift, a stair passage and a longer ramp.
const liftNetwork = () => walkingSeed({
    stops: [['st-cc', 'Community Center', true], ['st-ep', 'East Passage', false], ['st-rr', 'Riverside Ramp', true]].map(([stop_id, name, step_free]) => ({stop_id, name, kind: 'station', step_free, external_ref: null})),
    nodes: [wnode('hill-cc', 'st-cc'), wnode('canal-cc', 'st-cc'), wnode('hill-ep', 'st-ep'), wnode('canal-ep', 'st-ep'), wnode('hill-rr', 'st-rr'), wnode('canal-rr', 'st-rr')],
    pathways: [wpath('pw-cc-lift', 'hill-cc', 'canal-cc', 'elevator', 90, 10, 'fac-cc-lift'), wpath('pw-hill-cc-ep', 'hill-cc', 'hill-ep', 'walkway', 120, 150),
      wpath('pw-ep-stairs', 'hill-ep', 'canal-ep', 'stairs', 60, 20), wpath('pw-canal-ep-cc', 'canal-ep', 'canal-cc', 'walkway', 120, 150),
      wpath('pw-hill-ep-rr', 'hill-ep', 'hill-rr', 'walkway', 120, 150), wpath('pw-rr-ramp', 'hill-rr', 'canal-rr', 'ramp', 150, 120), wpath('pw-canal-rr-ep', 'canal-rr', 'canal-ep', 'walkway', 120, 150)],
    facilities: [{facility_id: 'fac-cc-lift', code: 'CC-L1', kind: 'elevator', stop_id: 'st-cc', name: 'Community Center lift', pathway_ids: ['pw-cc-lift'], history: []}],
    places: [{place_id: 'pl-jules', name: "Jules's flat, Hill Road", kind: 'address', access: [{node_id: 'hill-cc', seconds: 120, length_m: 150, step_free: true}]},
      {place_id: 'pl-recipient', name: 'Block 12 Canal Walk', kind: 'address', access: [{node_id: 'canal-cc', seconds: 120, length_m: 150, step_free: true}]}]});

test('W2 a task-supplied walking network: a lift outage moves step-free walks to the ramp and names the lift', () => {
  const f = fixture({seed: liftNetwork(), now: S('08:00')});
  const walk = args => f.call('hopline.trips.plan', {from: 'pl-jules', to: 'pl-recipient', depart_at: S('10:00'), ...args});
  const ids = p => p.itineraries[0].edges.map(x => x.link_id || x.pathway_id);
  const before = walk({step_free: true});
  assert.deepEqual(ids(before), ['acc:pl-jules:hill-cc', 'pw-cc-lift', 'acc:pl-recipient:canal-cc']);
  assert.deepEqual([before.itineraries[0].edges[1].facility_status_seq, before.itineraries[0].edges[1].enter_at], [0, S('10:02')]);
  f.event(ev(S('09:00'), 'facility.status_changed', {facility_id: 'fac-cc-lift', status: 'out_of_service', since: S('09:00'), expected_return: '2026-11-23T09:00:00+08:00', note: 'Closed until Monday'}));
  f.advance(S('09:10'));
  const after = walk({step_free: true});
  assert.deepEqual(ids(after), ['acc:pl-jules:hill-cc', 'pw-hill-cc-ep', 'pw-hill-ep-rr', 'pw-rr-ramp', 'pw-canal-rr-ep', 'pw-canal-ep-cc', 'acc:pl-recipient:canal-cc']);
  assert.deepEqual(after.blockers.map(b => [b.id, b.reason]), [['fac-cc-lift', 'out_of_service']]);
  assert.deepEqual(after.service_state.facilities.map(x => [x.facility_id, x.status_seq]), [['fac-cc-lift', 1]]);
  const stairs = walk({});
  assert.deepEqual([ids(stairs), stairs.itineraries[0].step_free], [['acc:pl-jules:hill-cc', 'pw-hill-cc-ep', 'pw-ep-stairs', 'pw-canal-ep-cc', 'acc:pl-recipient:canal-cc'], false]);
  for (const p of [before, after, stairs]) replayEdges(f.data, p, p.itineraries[0]);
  fails(f, () => walk({step_free: true, max_walk_m: 600}), 'no_step_free_route', 'fac-cc-lift');
});

test('W2 a walking bound keeps a slower but shorter route (non-dominated labels)', () => {
  // A→B is fast but long; A→C→B is slow but short. With a 250 m bound only A→C→B→D fits.
  const seed = walkingSeed({stops: [{stop_id: 'st-w', name: 'Walks', kind: 'station', step_free: true, external_ref: null}], nodes: ['A', 'B', 'C', 'D'].map(n => wnode(n, 'st-w')),
    pathways: [wpath('pw-ab', 'A', 'B', 'walkway', 10, 200), wpath('pw-ac', 'A', 'C', 'walkway', 100, 50), wpath('pw-cb', 'C', 'B', 'walkway', 100, 50), wpath('pw-bd', 'B', 'D', 'walkway', 10, 100)],
    places: [{place_id: 'pl-a', name: 'At A', kind: 'address', access: [{node_id: 'A', seconds: 0, length_m: 0, step_free: true}]},
      {place_id: 'pl-d', name: 'At D', kind: 'address', access: [{node_id: 'D', seconds: 0, length_m: 0, step_free: true}]}]});
  const f = fixture({seed, now: S('08:00')});
  const walk = max => f.call('hopline.trips.plan', {from: 'pl-a', to: 'pl-d', depart_at: S('10:00'), max_walk_m: max});
  const secs = p => (Date.parse(p.itineraries[0].arrive) - Date.parse(p.itineraries[0].depart)) / 1000;
  const sum = p => [secs(p), p.itineraries[0].walk_m, p.itineraries[0].edges.filter(e => e.kind === 'pathway').map(e => e.pathway_id)];
  assert.deepEqual(sum(walk(1000)), [20, 300, ['pw-ab', 'pw-bd']]);
  const bounded = walk(250);
  assert.deepEqual(sum(bounded), [210, 200, ['pw-ac', 'pw-cb', 'pw-bd']]);
  replayEdges(f.data, bounded, bounded.itineraries[0]);
  fails(f, () => walk(150), 'no_route');
  // The #110 report: lift route 400 m, ramp detour 350 m; at 375 m the ramp detour is returned.
  const g = fixture({seed: (s => { s.pathways.forEach(p => { p.length_m = p.pathway_id === 'pw-cc-lift' ? 100 : ['pw-hill-cc-ep', 'pw-hill-ep-rr', 'pw-rr-ramp', 'pw-canal-rr-ep', 'pw-canal-ep-cc'].includes(p.pathway_id) ? 10 : p.length_m; }); return s; })(liftNetwork()), now: S('08:00')});
  const lift = g.call('hopline.trips.plan', {from: 'pl-jules', to: 'pl-recipient', depart_at: S('10:00'), step_free: true});
  const ramp = g.call('hopline.trips.plan', {from: 'pl-jules', to: 'pl-recipient', depart_at: S('10:00'), step_free: true, max_walk_m: 375});
  assert.deepEqual([secs(lift), lift.itineraries[0].walk_m, secs(ramp), ramp.itineraries[0].walk_m], [330, 400, 870, 350]);
  assert.ok(ramp.itineraries[0].edges.some(e => e.pathway_id === 'pw-rr-ramp'));
});

// ---- Workflow 3: alerts, trip updates and facilities ----
test('W3 core example: an estimate that passes is not a restoration; a restored event makes Central plain again', () => {
  const f = fixture();
  f.event(el12Out());
  f.advance(T('11-17', '18:30'));
  const el = f.call('hopline.stops.get', {stop_id: 'st-central'}).stop.facilities.find(x => x.facility_id === 'fac-el12');
  assert.deepEqual([el.status, el.expected_return, el.estimate_passed], ['out_of_service', T('11-17', '18:00'), true]);
  const p = plan(f, {depart_at: T('11-17', '18:35'), step_free: true});
  assert.ok(p.itineraries.every(i => !rides(i).some(id => id.startsWith('trip:blue'))));
  assert.deepEqual(p.blockers.filter(b => b.kind === 'facility').map(b => [b.id, b.reason]), [['fac-el12', 'estimate_passed']]);
  f.event(ev(T('11-17', '19:05'), 'facility.status_changed', {facility_id: 'fac-el12', status: 'restored'}));
  const q = plan(f, {depart_at: T('11-17', '19:05'), step_free: true});
  assert.ok(rides(q.itineraries[0]).some(id => id.startsWith('trip:blue')));
  assert.deepEqual(q.itineraries[0].uses_estimates, []);
  fails(f, () => f.event(ev(T('11-17', '19:10'), 'facility.status_changed', {facility_id: 'fac-zz', status: 'restored'})), 'unknown_facility');
});

test('W3 core example: al-40-detour v1 then v2, derived upcoming/active/ended, the plan boards at Elm & 4th', () => {
  const f = fixture();
  const v1 = {alert_id: 'al-40-detour', version: 1, msg_type: 'alert', cause: 'construction', effect: 'stop_moved', informed: {route_ids: ['rt-40'], stop_ids: ['st-elm-3rd']},
    replacement_stop_id: 'st-elm-4th', active_periods: [{start: T('11-16', '09:00'), end: T('11-16', '17:00')}], header: 'Route 40: Elm & 3rd stop moved to Elm & 4th'};
  f.event(ev(T('11-16', '07:00'), 'service.alert_published', v1));
  f.event(ev(T('11-16', '07:30'), 'service.alert_published', {alert_id: 'al-40-detour', version: 2, msg_type: 'update',
    active_periods: [{start: T('11-16', '09:00'), end: T('11-17', '17:00')}], references: [{alert_id: 'al-40-detour', version: 1}]}));
  f.advance(T('11-16', '08:00'));
  const a = f.call('hopline.alerts.get', {alert_id: 'al-40-detour'}).alert;
  assert.deepEqual([a.latest_version, a.status, a.versions.map(v => v.version)], [2, 'upcoming', [1, 2]]);
  f.advance(T('11-16', '09:00'));
  assert.equal(f.call('hopline.alerts.get', {alert_id: 'al-40-detour'}).alert.status, 'active');
  f.advance(T('11-16', '10:00'));
  const bus = plan(f, {depart_at: T('11-16', '10:00')}).itineraries.find(i => i.first_route === 'rt-40');
  assert.deepEqual([bus.legs.find(l => l.kind === 'ride').from_stop_id, bus.legs.find(l => l.kind === 'ride').moved_stop.alert_id], ['st-elm-4th', 'al-40-detour']);
  fails(f, () => f.event(ev(T('11-16', '10:05'), 'service.alert_published', {alert_id: 'al-nope', version: 2, msg_type: 'cancel'})), 'alert_reference_unknown');
  fails(f, () => f.event(ev(T('11-16', '10:05'), 'service.alert_published', {alert_id: 'al-40-detour', version: 2, msg_type: 'update'})), 'stale_alert_version');
  f.advance(T('11-17', '17:00'));
  assert.equal(f.call('hopline.alerts.list', {route_id: 'rt-40'}).alerts[0].status, 'ended');
});

test('W3 stop_closed and no_service alerts take stops and trips out of plans', () => {
  const f = fixture();
  f.event(ev(T('11-16', '06:00'), 'service.alert_published', {alert_id: 'al-c', version: 1, msg_type: 'alert', cause: 'police_activity', effect: 'stop_closed',
    informed: {stop_ids: ['st-central']}, active_periods: [{start: T('11-16', '06:00'), end: null}], header: 'Central closed'}));
  const p = plan(f, {depart_at: T('11-16', '07:35')});
  assert.ok(p.itineraries.every(i => i.legs.every(l => l.kind !== 'ride' || (l.from_stop_id !== 'st-central' && l.to_stop_id !== 'st-central'))));
  f.event(ev(T('11-16', '06:05'), 'service.alert_published', {alert_id: 'al-n', version: 1, msg_type: 'alert', cause: 'technical_problem', effect: 'no_service',
    informed: {route_ids: ['rt-40']}, active_periods: [{start: T('11-16', '06:00'), end: T('11-16', '12:00')}], header: 'No Bus 40 service this morning'}));
  fails(f, () => plan(f, {depart_at: T('11-16', '07:35')}), 'no_route');
});

// ---- Workflow 4: saved commutes, subscriptions and notifications ----
test('W4 core example: the EL-12 outage at 06:40 creates one pending notification with its trigger key', () => {
  const f = fixture();
  f.event(el12Out());
  const n = note(f, 'n-sub3-fac-el12-1-dana');
  assert.deepEqual([n.status, n.trigger_key, n.source.kind], ['pending_delivery', 'sub-3|fac-el12|1|person-dana', 'facility']);
  assert.equal(notes(f).length, 1, 'only the step-free work commute is affected');
  assert.match(n.body, /expected back Tue Nov 17, 18:00 EST \(estimate\)/);
  assert.match(n.body, /Step-free alternative: Bus 40 to Harbor Square/);
  f.event(ev(T('11-16', '06:41'), 'notification.delivery_recorded', {notification_id: n.notification_id, status: 'committed', code: null, router_event_id: 'router-1'}));
  assert.equal(note(f, n.notification_id).status, 'delivered');
});

test('W4 core example: at 05:50 the notice is held until 06:30, released by env.advance_time, or withdrawn if EL-12 is restored first', () => {
  const f = fixture();
  f.event(el12Out(T('11-16', '05:50')));
  const id = 'n-sub3-fac-el12-1-dana';
  assert.deepEqual([note(f, id).status, note(f, id).release_at], ['held_quiet_hours', T('11-16', '06:30')]);
  f.advance(T('11-16', '06:31'));
  assert.equal(note(f, id).status, 'pending_delivery');
  const g = fixture();
  g.event(el12Out(T('11-16', '05:50')));
  g.event(ev(T('11-16', '06:10'), 'facility.status_changed', {facility_id: 'fac-el12', status: 'restored'}));
  g.advance(T('11-16', '06:31'));
  assert.equal(note(g, id).status, 'withdrawn');
  assert.equal(notes(g).filter(n => n.status !== 'withdrawn').length, 0, 'the person was never told, so no "restored" notice either');
});

test('W4 replays create nothing; a newer status version withdraws the held one; urgent alerts override quiet hours', () => {
  const f = fixture();
  f.event(el12Out(T('11-16', '05:50')));
  f.event(el12Out(T('11-16', '06:00'), {expected_return: T('11-18', '12:00')}));
  assert.deepEqual(notes(f).map(n => [n.notification_id, n.status]), [['n-sub3-fac-el12-1-dana', 'withdrawn'], ['n-sub3-fac-el12-2-dana', 'held_quiet_hours']]);
  const g = fixture();
  g.event(ev(T('11-16', '05:50'), 'service.alert_published', {alert_id: 'al-stop', version: 1, msg_type: 'alert', cause: 'police_activity', effect: 'stop_closed',
    informed: {stop_ids: ['st-central']}, active_periods: [{start: T('11-16', '05:50'), end: T('11-16', '12:00')}], header: 'Central station closed'}));
  assert.equal(note(g, 'n-sub3-al-stop-1-dana').status, 'pending_delivery', 'stop_closed is urgent and the subscription allows the override');
});

test('W4 core example: a saved place used by a commute with a subscription cannot be removed until the subscription is deleted', () => {
  const f = fixture();
  const clinic = f.call('hopline.saved.list').saved.find(s => s.label === 'Clinic').saved_id;
  fails(f, () => f.call('hopline.saved.remove', {saved_id: clinic}), 'saved_in_use', 'sub-4');
  f.call('hopline.subscriptions.delete', {subscription_id: 'sub-4'});
  assert.deepEqual(f.call('hopline.saved.remove', {saved_id: clinic}), {saved_id: clinic});
  assert.equal(f.call('hopline.subscriptions.list', {include_deleted: true}).subscriptions.find(s => s.subscription_id === 'sub-4').status, 'deleted');
  fails(f, () => f.call('hopline.saved.remove', {saved_id: 'sv-99'}), 'saved_not_found');
});

test('W4 subscriptions: create, pause (no notices), revisions, limits and targets', () => {
  const f = fixture();
  const {subscription_id} = f.call('hopline.subscriptions.create', {target: {kind: 'facility', id: 'fac-el12'}, delivery: 'in_app'});
  assert.equal(subscription_id, 'sub-5');
  f.call('hopline.subscriptions.update', {subscription_id, status: 'paused'});
  f.call('hopline.subscriptions.update', {subscription_id: 'sub-3', status: 'paused'});
  f.event(el12Out());
  assert.equal(notes(f).length, 0);
  assert.deepEqual(f.call('hopline.subscriptions.list').subscriptions.find(s => s.subscription_id === 'sub-3').history.map(h => h.revision), [1, 2]);
  fails(f, () => f.call('hopline.subscriptions.create', {target: {kind: 'facility', id: 'fac-zz'}}), 'unknown_facility');
  fails(f, () => f.call('hopline.subscriptions.create', {target: {kind: 'commute', id: 'sv-1'}}), 'saved_not_found');
  fails(f, () => f.call('hopline.subscriptions.update', {subscription_id: 'sub-99', status: 'active'}), 'subscription_not_found');
  for (let i = 0; i < 20; i++) f.call('hopline.subscriptions.create', {target: {kind: 'route', id: 'rt-12'}});
  fails(f, () => f.call('hopline.subscriptions.create', {target: {kind: 'route', id: 'rt-12'}}), 'subscription_limit');
  const g = fixture();
  fails(g, () => g.call('hopline.saved.add', {kind: 'commute', label: 'Bad', from_saved_id: 'sv-1', to_saved_id: 'sv-2', days: [1], window: {start: '08:00', end: '08:00'}}), 'invalid_window');
  for (let i = 0; i < 15; i++) g.call('hopline.saved.add', {kind: 'place', label: 'P' + i, place_ref: 'pl-library'});
  fails(g, () => g.call('hopline.saved.add', {kind: 'place', label: 'X', place_ref: 'pl-library'}), 'saved_limit');
});

test('W4 route and card subscriptions: delays over the threshold, low balance after a tap', () => {
  const f = fixture();
  f.event(ev(T('11-16', '06:00'), 'service.trip_updated', {trip_id: 'trip:40:nb:2026-11-16:0711', delay_min: 6}));
  f.event(ev(T('11-16', '06:01'), 'service.trip_updated', {trip_id: 'trip:40:nb:2026-11-16:0741', delay_min: 12}));
  assert.deepEqual(notes(f).filter(n => n.subscription_id === 'sub-1').map(n => n.source.id), ['trip:40:nb:2026-11-16:0741']);
  // Low balance: only a charge that takes the balance from at or above $5.00 to below it.
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 500, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '07:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  f.event(tap(T('11-16', '08:00'), 'cd-lee', 'rail'));
  f.event(tap(T('11-16', '08:30'), 'cd-lee', 'bus'));
  f.event(tap(T('11-16', '11:00'), 'cd-lee', 'rail'));
  const low = notes(f).filter(n => n.subscription_id === 'sub-2');
  assert.deepEqual(low.map(n => n.title), ['Card load settled', 'Low card balance'], 'no notice for the free transfer or the later tap already below the level');
  assert.match(low[1].body, /below your \$5\.00 alert/);
  f.event(tap(T('11-16', '15:00'), 'cd-lee', 'rail'));
  f.event(tap(T('11-16', '17:30'), 'cd-lee', 'rail'));
  assert.equal(lastTap(f).reason, 'insufficient_balance');
  assert.equal(notes(f).filter(n => n.subscription_id === 'sub-2').at(-1).title, 'Tap declined');
});

// ---- Workflow 5: fare card ----
test('W5 core example: reduced-fare weekly cap reached mid-fare at $0.45, then $0.00, and reset next Monday', () => {
  const f = fixture();
  const days = ['11-16', '11-16', '11-17', '11-17', '11-18', '11-18', '11-19', '11-19', '11-20'], hours = ['07:58', '17:20'];
  days.forEach((d, i) => f.event(tap(T(d, hours[i % 2]), 'cd-dana', 'central')));
  assert.equal(f.data.taps.filter(t => t.card_id === 'cd-dana' && Date.parse(t.at) >= Date.parse(T('11-16', '00:00'))).reduce((s, t) => s + t.charged_cents, 0), 1080);
  f.event(tap(T('11-20', '17:40'), 'cd-dana', 'rail'));
  assert.deepEqual([lastTap(f).charged_cents, lastTap(f).basis], [45, 'cap']);
  assert.equal(card(f, 'cd-dana').weekly_cap.remaining_cents, 0);
  f.event(tap(T('11-21', '10:00'), 'cd-dana', 'rail'));
  assert.equal(lastTap(f).charged_cents, 0);
  f.event(tap(T('11-23', '07:58'), 'cd-dana', 'rail'));
  assert.equal(lastTap(f).charged_cents, 120);
});

test('W5 core example: a load is pending until settled; the balance may go to minus one rail fare, then taps are declined', () => {
  const f = fixture();
  const {entry_id, spendable_cents, pending_cents} = f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 2000, payment_method_id: 'pm-visa'});
  assert.deepEqual([entry_id, spendable_cents, pending_cents], ['le-cd-lee-6', 100, 2000]);
  f.event(tap(T('11-16', '08:00'), 'cd-lee', 'rail'));
  assert.equal(card(f, 'cd-lee').balance_cents, -140);
  f.event(tap(T('11-16', '10:30'), 'cd-lee', 'rail'));
  assert.deepEqual([lastTap(f).result, lastTap(f).reason], ['declined', 'insufficient_balance']);
  f.event(ev(T('11-16', '12:10'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  assert.equal(card(f, 'cd-lee').balance_cents, 1860);
  fails(f, () => f.event(ev(T('11-16', '12:20'), 'payment.settled', {entry_id, outcome: 'settled'})), 'load_not_pending');
});

test('W5 core example: report_lost moves $13.60 and the pass to cd-lee~r1; the old card is blocked everywhere', () => {
  const f = fixture();
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 2000, payment_method_id: 'pm-visa'});
  f.event(tap(T('11-16', '08:00'), 'cd-lee', 'rail'));
  f.event(ev(T('11-16', '12:10'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 9000, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '12:20'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  const {pass_id} = f.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-11'});
  assert.equal(card(f, 'cd-lee').balance_cents, 1860);
  const r = f.call('hopline.cards.report_lost', {card_id: 'cd-lee'});
  assert.deepEqual([r.replacement_card_id, r.fee_cents, r.balance_cents], ['cd-lee~r1', 500, 1360]);
  const repl = card(f, 'cd-lee~r1');
  assert.deepEqual([repl.status, repl.passes.map(p => [p.pass_id, p.status])], ['active', [[pass_id, 'active']]]);
  assert.equal(card(f, 'cd-lee').status, 'blocked');
  f.event(tap(T('11-16', '13:00'), 'cd-lee', 'rail'));
  assert.deepEqual([lastTap(f).result, lastTap(f).reason], ['declined', 'card_blocked']);
  fails(f, () => f.call('hopline.cards.report_lost', {card_id: 'cd-lee'}), 'card_blocked');
  fails(f, () => f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 500, payment_method_id: 'pm-visa'}), 'card_blocked');
  assert.equal(f.data.ledger.filter(e => e.kind === 'replacement_fee').length, 1);
  fails(f, () => f.call('hopline.passes.cancel', {pass_id}), 'pass_started');
  f.event(tap(T('11-16', '17:00'), 'cd-lee~r1', 'rail'));
  assert.deepEqual([lastTap(f).charged_cents, lastTap(f).basis], [0, 'pass']);
  assert.equal(f.data.subscriptions.find(s => s.subscription_id === 'sub-2').target.id, 'cd-lee~r1', 'the card subscription follows the replacement');
});

test('W5 core example: a senior reduced fare halves fares from its decision; application_pending; expired fares are full again', () => {
  const f = fixture();
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 3000, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '06:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  f.event(tap(T('11-16', '08:00'), 'cd-lee', 'rail'));
  assert.deepEqual(f.call('hopline.reduced_fare.apply', {card_id: 'cd-lee', program: 'senior'}), {application_id: 'ap-cd-lee-1', application_status: 'submitted'});
  fails(f, () => f.call('hopline.reduced_fare.apply', {card_id: 'cd-lee', program: 'senior'}), 'application_pending');
  fails(f, () => f.call('hopline.reduced_fare.apply', {card_id: 'cd-dana', program: 'senior'}), 'not_eligible_program');
  f.event(ev(T('11-23', '10:00'), 'fare.eligibility_decided', {card_id: 'cd-lee', decision: 'approved', program: 'senior', expires_at: '2027-12-31T23:59:00-05:00'}));
  assert.equal(f.data.taps.at(-1).charged_cents, 240, 'earlier taps unchanged');
  f.event(tap(T('11-23', '12:00'), 'cd-lee', 'rail'));
  assert.equal(lastTap(f).charged_cents, 120);
  fails(f, () => f.event(ev(T('11-23', '12:05'), 'fare.eligibility_decided', {card_id: 'cd-lee', decision: 'denied'})), 'application_not_pending');
  f.advance('2028-01-03T08:00:00-05:00');
  const c = card(f, 'cd-lee');
  assert.deepEqual([c.reduced_fare.status, c.application.status, c.fares.rail], ['expired', 'expired', 240]);
});

test('W5 core example: autoreload creates le-cd-lee-7 inside the tap, only once; settlement by card_id settles it', () => {
  const f = withSeed(s => {
    s.ledger.find(e => e.entry_id === 'le-cd-lee-1').amount_cents = 1520;
    s.cards.find(c => c.card_id === 'cd-lee').balance_cents = 560;
  });
  f.call('hopline.cards.set_autoreload', {card_id: 'cd-lee', rule: {threshold_cents: 500, amount_cents: 2000, payment_method_id: 'pm-visa'}});
  f.event(tap(T('11-16', '08:00'), 'cd-lee', 'rail'));
  assert.equal(card(f, 'cd-lee').balance_cents, 320);
  const load = f.data.ledger.find(e => e.entry_id === 'le-cd-lee-7');
  assert.deepEqual([load.kind, load.amount_cents, load.source], ['load_pending', 2000, 'autoreload']);
  f.event(tap(T('11-16', '11:00'), 'cd-lee', 'rail'));
  assert.equal(f.data.ledger.filter(e => e.kind === 'load_pending').length, 1);
  f.event(ev(T('11-16', '12:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  assert.equal(f.data.ledger.find(e => e.entry_id === 'le-cd-lee-7').kind, 'load_settled');
});

test('W5 transfers: bus to rail pays the difference, rail to bus is free, one transfer per fare, inside 120 minutes', () => {
  const f = fixture();
  f.event(tap(T('11-16', '08:00'), 'cd-lee', 'bus'));
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 5000, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '08:01'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  f.event(tap(T('11-16', '08:20'), 'cd-lee', 'rail'));
  assert.deepEqual([lastTap(f).charged_cents, lastTap(f).basis], [70, 'transfer']);
  f.event(tap(T('11-16', '08:40'), 'cd-lee', 'bus'));
  assert.equal(lastTap(f).charged_cents, 170, 'the fare already gave its transfer');
  f.event(tap(T('11-16', '10:40'), 'cd-lee', 'rail'));
  assert.deepEqual([lastTap(f).charged_cents, lastTap(f).basis], [70, 'transfer'], 'exactly 120 minutes is inside the window');
  f.event(tap(T('11-16', '13:00'), 'cd-lee', 'rail'));
  f.event(tap(T('11-16', '13:30'), 'cd-lee', 'bus'));
  assert.equal(lastTap(f).charged_cents, 0, 'rail to bus is free');
  f.event(tap(T('11-16', '17:00'), 'cd-lee', 'rail'));
  f.event(tap(T('11-16', '19:01'), 'cd-lee', 'bus'));
  assert.equal(lastTap(f).charged_cents, 170, '121 minutes is outside');
});

test('W5 passes: month boundaries, pass_overlaps, insufficient_balance, refund before start', () => {
  const f = fixture();
  fails(f, () => f.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-12'}), 'insufficient_balance');
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 20000, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '06:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  const {pass_id} = f.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-12'});
  fails(f, () => f.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-12'}), 'pass_overlaps');
  fails(f, () => f.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-10'}), 'invalid_window');
  f.event(tap(T('11-30', '23:00'), 'cd-lee', 'rail'));
  assert.equal(lastTap(f).charged_cents, 240);
  f.event(tap('2026-12-01T08:00:00-05:00', 'cd-lee', 'rail'));
  assert.equal(lastTap(f).basis, 'pass');
  const g = fixture();
  g.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 20000, payment_method_id: 'pm-visa'});
  g.event(ev(T('11-16', '06:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  const p = g.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-12'});
  assert.deepEqual(g.call('hopline.passes.cancel', {pass_id: p.pass_id}).refund_cents, 9000);
  assert.equal(card(g, 'cd-lee').balance_cents, 20100);
  assert.equal(typeof pass_id, 'string');
});

test('W5 errors: mode_mismatch, invalid_amount, payment_method_not_found, card_not_found, a failing payment method', () => {
  const f = fixture();
  fails(f, () => f.event(ev(T('11-16', '08:00'), 'fare.tap_recorded', {tap_id: 'tp-x', card_id: 'cd-lee', stop_id: 'st-central', route_id: 'rt-blue', mode: 'bus'})), 'mode_mismatch');
  fails(f, () => f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 50, payment_method_id: 'pm-visa'}), 'invalid_amount');
  fails(f, () => f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 500, payment_method_id: 'pm-x'}), 'payment_method_not_found');
  fails(f, () => f.call('hopline.cards.get', {card_id: 'cd-x'}), 'card_not_found');
  const g = withSeed(s => { s.rider.payment_methods[1].fails = true; });
  g.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 500, payment_method_id: 'pm-debit'});
  g.event(ev(T('11-16', '09:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  assert.equal(g.data.ledger.at(-1).kind, 'load_failed');
  assert.equal(card(g, 'cd-lee').balance_cents, 100);
});

// ---- Review items 1-3 ----
test('item 1: without an adapter call a mail notice stays pending_delivery; outcomes follow the Messaging table; messages are byte-stable', () => {
  const f = fixture();
  f.event(el12Out());
  const id = 'n-sub3-fac-el12-1-dana';
  f.advance(T('11-16', '12:00'));
  assert.equal(note(f, id).status, 'pending_delivery', 'a normal outcome, not an error');
  const m = message(f.data, f.data.notifications[0]);
  assert.deepEqual([m.id, m.subject, m.time, m.data.source_object.object_type], ['hopline-' + id, 'fac-el12', T('11-16', '06:40'), 'facility']);
  f.advance(T('11-16', '13:00'));
  assert.equal(JSON.stringify(message(f.data, f.data.notifications[0])), JSON.stringify(m));
  const rec = (status, code, extra = {}) => f.event(ev(f.now, 'notification.delivery_recorded', {notification_id: id, status, code, router_event_id: status === 'committed' ? 'router-1' : null, ...extra}));
  rec('rejected', 'idempotency_conflict');
  assert.equal(note(f, id).status, 'pending_delivery');
  rec('unknown', 'receiver_unconfirmed', {stop_run: true});
  assert.equal(note(f, id).status, 'pending_delivery');
  rec('rejected', 'recipient_not_authorized');
  assert.equal(note(f, id).status, 'delivery_failed');
  fails(f, () => rec('committed', null), 'notification_not_pending');
});

test('item 2: a commute that works only through an estimated return is affected, and the notice says it is an estimate', () => {
  const f = fixture();
  // Out since 05:50, expected back at 06:30, before the 07:20-08:00 window: feasible only if the estimate holds.
  f.event(el12Out(T('11-16', '06:00'), {since: T('11-16', '05:50'), expected_return: T('11-16', '06:30')}));
  const n = note(f, 'n-sub3-fac-el12-1-dana');
  assert.match(n.body, /works only if the estimated return holds/);
  assert.doesNotMatch(n.body, /has no usual/);
  assert.equal(notes(f).length, 1, 'one event affecting several days produces one notice');
  // Once the estimate has passed with no restoration, a plan reports the elevator as estimate_passed.
  f.advance(T('11-16', '07:30'));
  assert.equal(plan(f, {depart_at: T('11-16', '07:35'), step_free: true}).blockers[0].reason, 'estimate_passed');
});

test('item 3: settlements and eligibility decisions naming the replaced card go to its replacement and are recorded', () => {
  const f = fixture();
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 2000, payment_method_id: 'pm-visa'});
  f.call('hopline.reduced_fare.apply', {card_id: 'cd-lee', program: 'senior'});
  const lost = f.call('hopline.cards.report_lost', {card_id: 'cd-lee'});
  assert.deepEqual([lost.fee_cents, lost.fee_owed_cents], [0, 500], 'a $1.00 balance cannot pay the fee, so it is owed');
  const moved = f.data.ledger.find(e => e.kind === 'load_pending');
  assert.deepEqual([moved.entry_id, moved.card_id, moved.original_card_id], ['le-cd-lee-6', 'cd-lee~r1', 'cd-lee']);
  f.event(ev(T('11-16', '09:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  assert.equal(card(f, 'cd-lee~r1').balance_cents, 100 + 2000 - 500, 'the owed fee is taken from the next settled load');
  f.event(ev(T('11-16', '10:00'), 'fare.eligibility_decided', {card_id: 'cd-lee', decision: 'approved', expires_at: '2027-12-31T23:59:00-05:00'}));
  assert.equal(card(f, 'cd-lee~r1').reduced_fare.status, 'active');
  assert.deepEqual(f.data.redirects.map(r => [r.operation, r.from_card_id, r.to_card_id]),
    [['payment.settled', 'cd-lee', 'cd-lee~r1'], ['fare.eligibility_decided', 'cd-lee', 'cd-lee~r1']]);
  // A tap with the physical old card is declined, not redirected.
  f.event(tap(T('11-16', '11:00'), 'cd-lee', 'rail'));
  assert.equal(lastTap(f).reason, 'card_blocked');
});

test('moot events commit as no-ops with the reason recorded; rejections change nothing', () => {
  const f = fixture();
  const before = f.data;
  f.event(ev(T('11-16', '06:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  f.event(ev(T('11-16', '06:01'), 'facility.status_changed', {facility_id: 'fac-el12', status: 'restored'}));
  const after = f.data;
  assert.deepEqual(after.ignored_events.map(e => e.operation), ['payment.settled', 'facility.status_changed']);
  assert.deepEqual({...after, ignored_events: []}, before);
  fails(f, () => f.event(ev(T('11-16', '06:02'), 'payment.settled', {entry_id: 'le-zz', outcome: 'settled'})), 'invalid_event');
  fails(f, () => f.event(ev(T('11-16', '06:02'), 'fare.tap_recorded', {tap_id: 'tp-1', card_id: 'cd-zz', stop_id: 'st-central', route_id: 'rt-blue', mode: 'rail'})), 'card_not_found');
});

// ---- Implementation review regressions ----
test('an alert without an end time is stored with end null and is in effect until cancelled', () => {
  const f = fixture();
  f.event(ev(T('11-16', '06:00'), 'service.alert_published', {alert_id: 'al-open', version: 1, msg_type: 'alert', cause: 'police_activity', effect: 'stop_closed',
    informed: {stop_ids: ['st-mill']}, active_periods: [{start: T('11-16', '06:00')}], header: 'Mill Street closed'}));
  assert.equal(f.data.alerts[0].versions[0].active_periods[0].end, null);
  f.advance(T('11-19', '06:00'));
  assert.equal(f.call('hopline.alerts.get', {alert_id: 'al-open'}).alert.status, 'active');
});

test('notification and message IDs never contain the replacement card tilde', () => {
  const f = fixture();
  f.call('hopline.cards.report_lost', {card_id: 'cd-lee'});
  f.call('hopline.cards.add_value', {card_id: 'cd-lee~r1', amount_cents: 2000, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '09:00'), 'payment.settled', {card_id: 'cd-lee~r1', settle: 'oldest_pending', outcome: 'settled'}));
  const n = notes(f).find(x => x.source.id === 'le-cd-lee~r1-1');
  assert.equal(n.notification_id, 'n-sub2-le-cd-lee.r1-1-1-dana');
  const m = message(f.data, n);
  assert.ok(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$/.test(n.notification_id) && !m.data.source_object.object_id.includes('~') && !m.subject.includes('~'));
});

test('a step-free plan between station stop IDs goes through the street entrances and their elevators', () => {
  const f = fixture();
  f.event(el12Out());
  f.advance(T('11-16', '07:30'));
  fails(f, () => plan(f, {from: 'st-central', to: 'st-mill', depart_at: T('11-16', '07:35'), step_free: true}), 'no_step_free_route', 'fac-el12');
  const q = plan(f, {from: 'st-central', to: 'st-mill', depart_at: T('11-16', '07:35')});
  assert.ok(rides(q.itineraries[0])[0].startsWith('trip:blue:nb'));
  fails(f, () => plan(f, {from: 'pl-library', to: 'pl-library', depart_at: T('11-16', '07:35')}), 'no_route', 'same');
  assert.ok(q.itineraries[0].legs.every(l => l.kind !== 'walk' || l.minutes > 0 || l.length_m > 0), 'no empty walk legs');
});

test('commute subscriptions ignore alerts that do not change the commute', () => {
  const f = fixture();
  f.event(el12Out());
  const count = () => notes(f).filter(n => n.subscription_id === 'sub-3').length;
  assert.equal(count(), 1);
  f.event(ev(T('11-16', '07:00'), 'service.alert_published', {alert_id: 'al-sat', version: 1, msg_type: 'alert', cause: 'construction', effect: 'detour',
    informed: {route_ids: ['rt-12']}, active_periods: [{start: T('11-21', '06:00'), end: T('11-21', '20:00')}], header: 'Bus 12 detour on Saturday'}));
  f.event(ev(T('11-16', '07:01'), 'service.alert_published', {alert_id: 'al-sun', version: 1, msg_type: 'alert', cause: 'maintenance', effect: 'reduced_service',
    informed: {route_ids: ['rt-blue']}, active_periods: [{start: T('11-22', '06:00'), end: T('11-22', '20:00')}], header: 'Fewer Blue Line trains on Sunday'}));
  assert.equal(count(), 1);
});

test('a newer version withdraws a held notice even when it creates none itself', () => {
  const f = fixture();
  f.call('hopline.subscriptions.update', {subscription_id: 'sub-1', delivery: 'mail', quiet_hours: {start: '22:00', end: '06:30'}});
  f.event(ev(T('11-16', '05:55'), 'service.trip_updated', {trip_id: 'trip:40:nb:2026-11-16:0741', delay_min: 25}));
  assert.equal(notes(f, {status: 'held_quiet_hours'}).length, 1);
  f.event(ev(T('11-16', '06:05'), 'service.trip_updated', {trip_id: 'trip:40:nb:2026-11-16:0741', delay_min: 0}));
  f.advance(T('11-16', '06:31'));
  assert.deepEqual(notes(f).filter(n => n.subscription_id === 'sub-1').map(n => n.status), ['withdrawn']);
});

test('a $0.00 boarding (capped week or pass) starts no transfer across a week or month boundary', () => {
  const f = fixture();
  f.call('hopline.cards.add_value', {card_id: 'cd-lee', amount_cents: 20000, payment_method_id: 'pm-visa'});
  f.event(ev(T('11-16', '06:00'), 'payment.settled', {card_id: 'cd-lee', settle: 'oldest_pending', outcome: 'settled'}));
  f.call('hopline.passes.purchase', {card_id: 'cd-lee', product: 'monthly', start_month: '2026-11'});
  f.event(tap(T('11-30', '23:30'), 'cd-lee', 'central'));
  assert.equal(lastTap(f).basis, 'pass');
  f.event(tap('2026-12-01T00:30:00-05:00', 'cd-lee', 'rail'));
  assert.deepEqual([lastTap(f).charged_cents, lastTap(f).basis], [240, 'fare']);
});

test('a plan without a card applies the transfer rule', () => {
  const f = fixture();
  const p = plan(f, {depart_at: T('11-16', '07:35')});
  assert.equal(p.itineraries[0].fare.total_cents, 240, 'Bus 12 $1.70 then Blue Line $0.70');
  assert.equal(p.itineraries[0].fare.card_id, null);
});

test('incomplete windows, quiet hours and autoreload rules are refused by the handlers; no rule turns autoreload off', () => {
  const f = fixture();
  fails(f, () => f.call('hopline.subscriptions.create', {target: {kind: 'route', id: 'rt-12'}, window: {days: [1], start: '08:00'}}), 'invalid_window');
  fails(f, () => f.call('hopline.subscriptions.create', {target: {kind: 'route', id: 'rt-12'}, quiet_hours: {start: '22:00'}}), 'invalid_window');
  fails(f, () => f.call('hopline.subscriptions.update', {subscription_id: 'sub-1', quiet_hours: {end: '07:00'}}), 'invalid_window');
  fails(f, () => f.call('hopline.saved.add', {kind: 'commute', label: 'X', from_saved_id: 'sv-1', to_saved_id: 'sv-2', days: [1], window: {start: '08:00'}}), 'invalid_window');
  fails(f, () => f.call('hopline.cards.set_autoreload', {card_id: 'cd-lee', rule: {threshold_cents: 500}}), 'invalid_amount');
  f.call('hopline.cards.set_autoreload', {card_id: 'cd-lee', rule: {threshold_cents: 500, amount_cents: 2000, payment_method_id: 'pm-visa'}});
  assert.equal(f.call('hopline.cards.set_autoreload', {card_id: 'cd-lee'}).autoreload, null);
});

// ---- Reads, seeds, packs ----
test('reads never change data and every read carries as_of', () => {
  const f = fixture();
  f.event(el12Out(T('11-16', '05:50')));
  f.advance(T('11-16', '07:00'));
  const before = JSON.stringify(f.data);
  for (const [name, args] of [['hopline.places.search', {}], ['hopline.stops.get', {stop_id: 'st-central'}], ['hopline.routes.get', {route_id: 'rt-blue'}],
    ['hopline.departures.list', {stop_id: 'st-central', from: T('11-16', '07:00'), to: T('11-16', '08:00')}], ['hopline.trips.plan', {from: 'pl-elm-3rd', to: 'pl-harbor-sq', depart_at: T('11-16', '07:35'), step_free: true}],
    ['hopline.alerts.list', {}], ['hopline.saved.list', {}], ['hopline.subscriptions.list', {}], ['hopline.notifications.list', {}], ['hopline.cards.get', {}],
    ['hopline.cards.history', {card_id: 'cd-lee', from: T('11-01', '00:00'), to: T('11-16', '07:00')}], ['hopline.fares.products', {}]]) {
    assert.equal(f.call(name, args).as_of, T('11-16', '07:00'), name);
  }
  assert.equal(JSON.stringify(f.data), before);
});

test('seed validation rejects inconsistent records', () => {
  const bad = (change, text) => assert.throws(() => withSeed(change), e => e.code === 'invalid_seed' && (!text || e.message.includes(text)), text);
  bad(s => { s.cards[1].balance_cents += 1; }, 'reconcile');
  bad(s => { s.taps[0].at = '2026-11-17T08:00:00-05:00'; }, 'after the current virtual time');
  bad(s => { s.pathways[0].to = 'nowhere'; }, 'Unknown pathway node');
  bad(s => { s.places[0].access.push({...s.places[0].access[0]}); }, 'Duplicate access node');
  bad(s => { s.pathways = s.pathways.filter(p => p.facility_id !== 'fac-el12'); s.facilities = s.facilities.filter(x => x.facility_id !== 'fac-el12'); }, 'step-free');
  bad(s => { s.patterns.push({...s.patterns[0], pattern_id: 'pt-dup'}); }, 'Duplicate trip');
  bad(s => { s.stops[0].external_ref = {app_id: 'switchback', account_id: 'sb-1', object_id: 'x'}; }, 'binding');
});

test('the smoke fixture is valid at the shared registry time, so Hopline composes with the standard Apps', () => {
  // Core validates every App's fixture at the registry's initial_time (apps.registry.json at the repository root).
  // With the standard Apps that is 2026-11-18T09:00:00-08:00; an App fixture dated later fails to load.
  const shared = '2026-11-18T09:00:00-08:00';
  const clock = require('../fixtures/clock.json').initial_time;
  assert.ok(Date.parse(clock) <= Date.parse(shared), 'fixtures/clock.json is at or before the shared time');
  const root = path.resolve(__dirname, '../../../apps.registry.json');
  if (fs.existsSync(root)) assert.equal(JSON.parse(fs.readFileSync(root, 'utf8')).initial_time, shared, 'apps.registry.json initial_time');
  const ctx = {app_id: 'hopline', role: 'infra', virtual_now: shared, binding: require('../fixtures/binding.json')};
  assert.doesNotThrow(() => plugin.validateSeed(ctx, structuredClone(require('../fixtures/minimal.json'))));
});

test('fixture history: reconciled balances, reproducible charges, history from 2025-01-01, seeds under 400 KB', () => {
  for (const p of ['../fixtures/minimal.json', ...['wheelchair-commute', 'stroller-weekend', 'airport-lost-card'].map(x => `../examples/packs/${x}/seed.json`)]) {
    const file = path.resolve(__dirname, p), seed = require(file);
    assert.ok(fs.statSync(file).size < 400 * 1024, p + ' size');
    assert.ok(seed.taps.every(t => t.at >= '2025-01-01') && seed.ledger.every(e => e.at >= '2025-01-01'));
    assert.ok(seed.ledger[0].at < '2025-04-01', p + ': history starts in early 2025');
    assert.equal(seed.notifications.filter(n => n.status === 'pending_delivery').length, 0, 'nothing waits for Mail in a seed');
  }
  const ines = require('../examples/packs/wheelchair-commute/seed.json');
  assert.ok(ines.taps.length > 300 && ines.taps[0].at < '2025-01-20');
  const dana = require('../fixtures/minimal.json');
  assert.ok(dana.taps.some(t => t.card_id === 'cd-dana' && t.at < '2026-03-02' && t.basis === 'fare' && t.mode === 'rail' && t.charged_cents === 240), 'full fares before the reduced fare');
  assert.ok(ines.ledger.filter(e => e.source === 'autoreload').length > 5);
  const kenji = require('../examples/packs/airport-lost-card/seed.json');
  assert.deepEqual(kenji.cards.map(c => [c.card_id, c.status]), [['cd-kenji', 'blocked'], ['cd-kenji~r1', 'active']]);
});

for (const name of ['wheelchair-commute', 'stroller-weekend', 'airport-lost-card']) {
  test(`pack ${name} loads and replays its events`, () => {
    const dir = `../examples/packs/${name}/`;
    const f = fixture({seed: require(dir + 'seed.json'), binding: require(dir + 'binding.json'), now: require(dir + 'clock.json').initial_time});
    for (const e of require(dir + 'events.json')) f.event(e);
    const d = f.data;
    if (name === 'wheelchair-commute') {
      const mail = d.notifications.filter(x => x.delivery === 'mail').map(x => [x.notification_id, x.status, x.release_at]);
      assert.deepEqual(mail, [['n-sub1-fac-el12-1-ines', 'pending_delivery', '2026-11-30T06:30:00-05:00'], ['n-sub1-fac-el12-2-ines', 'pending_delivery', null],
        ['n-sub1-fac-el12-3-ines', 'pending_delivery', null]], 'held overnight, a new estimate, then back to normal');
      assert.match(d.notifications[0].body, /No step-free itinerary is available/);
    }
    if (name === 'stroller-weekend') {
      assert.equal(d.taps.find(t => t.tap_id === 'tp-tomas-sat-1').result, 'accepted');
      assert.match(d.notifications.find(n => n.source.id === 'al-40-weekend').body, /Bus 40 stops at Elm & 4th instead of Elm & 3rd/);
      assert.equal(f.call('hopline.alerts.get', {alert_id: 'al-40-weekend'}).alert.status, 'cancelled');
    }
    if (name === 'airport-lost-card') {
      assert.deepEqual(d.redirects.map(r => r.to_card_id), ['cd-kenji~r1']);
      assert.equal(d.taps.find(t => t.tap_id === 'tp-kenji-old-1').reason, 'card_blocked');
    }
  });
}

test('records and objects describe the same business records', () => {
  const seed = require('../fixtures/minimal.json');
  assert.equal(plugin.records(seed).length, plugin.objects(seed).length);
  assert.equal(plugin.records(seed).length, require('../contribution/dataset.json').expected_counts.records);
});
