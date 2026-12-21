'use strict';
// Maintainer script (not run by tests or the verifier). Writes the smoke fixtures (fixtures/minimal.json,
// binding.json, clock.json), Arjun's separate-run task data (examples/task-data/seed.json, binding.json,
// dataset.json), examples/scenario.json, examples/events.json and the record counts in contribution/dataset.json. Every record is a
// hand-written literal below; nothing is drawn at random. All places, people, agencies, alerts and fees are invented.
// Times are America/Los_Angeles wall-clock times with their UTC offset (PDT, -07:00, in summer).
// Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const LA = 'America/Los_Angeles';
const ALL_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// ---- People and accounts ----
const people = [
  {person_id: 'person-maya', name: 'Maya Raman'},
  {person_id: 'person-theo', name: 'Theo Brandt'},
  {person_id: 'person-ivy', name: 'Ivy Brandt'},
  {person_id: 'person-arjun', name: 'Arjun Raman'},
  {person_id: 'person-lee', name: 'Lee Okonkwo'},
];
const binding = owner => ({people, accounts: [{app_id: 'ridgelog', account_id: 'ridgelog-' + owner, owner_person_id: 'person-' + owner}], objects: {}});

// ---- Areas ----
const areas = [
  {area_id: 'area-larkspur-wilderness', name: 'Larkspur Wilderness', kind: 'wilderness', agency: 'Calder National Forest', time_zone: LA,
    description: 'High granite country above 7,000 ft: the Larkspur Lakes Loop over Larkspur Pass, Granite Basin and Copper Lakes from Granite Creek, and the Hollis Falls day-use area at its lower edge. Overnight stays need a wilderness permit in summer.',
    closures: []},
  {area_id: 'area-tamarack-point', name: 'Tamarack Point State Park', kind: 'state_park', agency: 'Calder State Parks District', time_zone: LA,
    description: 'Coastal bluffs and Bishop pine forest on a headland. Open all year from 8 am to sunset.', closures: []},
  {area_id: 'area-oak-hollow', name: 'Oak Hollow Open Space', kind: 'open_space', agency: 'Brannock County Parks', time_zone: LA,
    description: 'Oak woodland and grassland ridges above the county seat. Closed on Red Flag Warning days.',
    closures: [{from_date: '2026-07-14', until_date: '2026-07-16', reason: 'Closed during a Red Flag Warning (extreme fire danger).'}]},
];
const junction = (junction_id, area_id, name, elevation_ft) => ({junction_id, area_id, name, elevation_ft});
const LW = 'area-larkspur-wilderness', TP = 'area-tamarack-point', OH = 'area-oak-hollow';
const junctions = [
  junction('jct-larkspur-th', LW, 'Larkspur Lakes Trailhead', 7420),
  junction('jct-millcreek-west', LW, 'Mill Creek footbridge, west end', 7600),
  junction('jct-millcreek-east', LW, 'Mill Creek footbridge, east end', 7610),
  junction('jct-cutoff-crossing', LW, 'Cutoff Trail log crossing', 7790),
  junction('jct-larkspur-lakes', LW, 'Larkspur Lakes', 8960),
  junction('jct-larkspur-pass', LW, 'Larkspur Pass', 9780),
  junction('jct-north-fork', LW, 'North Fork junction', 8540),
  junction('jct-granite-th', LW, 'Granite Creek Trailhead', 7150),
  junction('jct-granite-fork', LW, 'Granite Creek fork', 8320),
  junction('jct-granite-basin', LW, 'Granite Basin', 9210),
  junction('jct-copper-lakes', LW, 'Copper Lakes', 8890),
  junction('jct-hollis-th', LW, 'Hollis Falls Trailhead', 5240),
  junction('jct-hollis-bridge', LW, 'Hollis Creek bridge', 5410),
  junction('jct-hollis-falls', LW, 'Hollis Falls overlook', 5630),
  junction('jct-tamarack-th', TP, 'Tamarack Point day-use lot', 120),
  junction('jct-tamarack-bluff', TP, 'Bluff overlook', 410),
  junction('jct-oak-th', OH, 'Oak Hollow staging area', 640),
  junction('jct-oak-ridge', OH, 'Hollow Ridge saddle', 1490),
];
const segment = (segment_id, area_id, name, from_junction_id, to_junction_id, distance_mi, elevation_gain_ft, elevation_loss_ft, high_point_ft, aspect, description) =>
  ({segment_id, area_id, name, from_junction_id, to_junction_id, distance_mi, elevation_gain_ft, elevation_loss_ft, high_point_ft, aspect, description});
const segments = [
  // Larkspur Lakes Loop, counterclockwise from the trailhead: 2.1 + 0.1 + 2.4 + 1.3 + 1.9 + 3.4 = 11.2 miles.
  segment('seg-larkspur-approach', LW, 'Larkspur Creek approach', 'jct-larkspur-th', 'jct-millcreek-west', 2.1, 220, 40, 7640, 'E',
    'Gentle climb through lodgepole pine along Larkspur Creek to the Mill Creek footbridge.'),
  segment('seg-millcreek-crossing', LW, 'Mill Creek footbridge', 'jct-millcreek-west', 'jct-millcreek-east', 0.1, 10, 0, 7610, 'flat',
    'Wooden footbridge over Mill Creek at mile 2.1 of the loop.'),
  segment('seg-lakes-climb', LW, 'Larkspur Lakes climb', 'jct-millcreek-east', 'jct-larkspur-lakes', 2.4, 1380, 30, 8960, 'S',
    'Switchbacks up a south-facing slope to the lower Larkspur Lake.'),
  segment('seg-pass-south', LW, 'Larkspur Pass, south side', 'jct-larkspur-lakes', 'jct-larkspur-pass', 1.3, 820, 0, 9780, 'S',
    'Open granite benches from the lakes to Larkspur Pass (9,780 ft).'),
  segment('seg-pass-north', LW, 'Larkspur Pass, north side', 'jct-larkspur-pass', 'jct-north-fork', 1.9, 0, 1240, 9780, 'N',
    'Steep, shaded north-facing descent from the pass; the last to melt out.'),
  segment('seg-north-fork', LW, 'North Fork return', 'jct-north-fork', 'jct-larkspur-th', 3.4, 60, 1180, 8540, 'NW',
    'Long descent along the North Fork of Larkspur Creek back to the trailhead.'),
  // Cutoff Trail: the way around the Mill Creek footbridge, 1.5 miles instead of 0.1 (1.4 miles more).
  segment('seg-cutoff-north', LW, 'Cutoff Trail, north leg', 'jct-millcreek-west', 'jct-cutoff-crossing', 0.8, 230, 40, 7830, 'E',
    'Climbs upstream from the west end of the footbridge to a log crossing of Mill Creek.'),
  segment('seg-cutoff-south', LW, 'Cutoff Trail, south leg', 'jct-cutoff-crossing', 'jct-millcreek-east', 0.7, 20, 200, 7810, 'W',
    'Descends from the log crossing to rejoin the loop at the east end of the footbridge.'),
  segment('seg-granite-creek', LW, 'Granite Creek', 'jct-granite-th', 'jct-granite-fork', 3.2, 1240, 70, 8320, 'SE',
    'Steady climb beside Granite Creek to the fork for Granite Basin and Copper Lakes.'),
  segment('seg-granite-basin', LW, 'Granite Basin spur', 'jct-granite-fork', 'jct-granite-basin', 2.1, 930, 40, 9210, 'E',
    'Rocky spur into Granite Basin; small campsites only.'),
  segment('seg-copper-lakes', LW, 'Copper Lakes spur', 'jct-granite-fork', 'jct-copper-lakes', 2.6, 690, 120, 8890, 'NE',
    'Forested spur to the Copper Lakes; larger campsites along the north shore.'),
  segment('seg-hollis-lower', LW, 'Hollis Falls lower trail', 'jct-hollis-th', 'jct-hollis-bridge', 0.7, 190, 20, 5410, 'W',
    'Wide trail through cedars to the Hollis Creek bridge.'),
  segment('seg-hollis-upper', LW, 'Hollis Falls upper trail', 'jct-hollis-bridge', 'jct-hollis-falls', 0.5, 240, 20, 5630, 'W',
    'Stone steps to the overlook facing the falls.'),
  segment('seg-tamarack-bluff', TP, 'Bluff Trail', 'jct-tamarack-th', 'jct-tamarack-bluff', 1.6, 330, 40, 410, 'W',
    'Along the bluff edge to the overlook.'),
  segment('seg-tamarack-pine', TP, 'Pine Trail', 'jct-tamarack-bluff', 'jct-tamarack-th', 1.8, 20, 310, 410, 'NE',
    'Back through Bishop pines to the day-use lot.'),
  segment('seg-oak-ridge-climb', OH, 'Ridge Trail', 'jct-oak-th', 'jct-oak-ridge', 2.3, 880, 30, 1490, 'S',
    'Exposed grassland climb to the saddle; no shade.'),
  segment('seg-oak-creek-descent', OH, 'Hollow Creek Trail', 'jct-oak-ridge', 'jct-oak-th', 2.8, 40, 890, 1490, 'N',
    'Shaded oak woodland descent beside Hollow Creek.'),
];
const trail = (trail_id, area_id, name, kind, difficulty, segment_ids, distance_mi, elevation_gain_ft, high_point_ft, trailhead_ids, opened_on, description) =>
  ({trail_id, area_id, name, kind, difficulty, segment_ids, distance_mi, elevation_gain_ft, high_point_ft, trailhead_ids, opened_on, description});
const trails = [
  trail('trail-larkspur-lakes-loop', LW, 'Larkspur Lakes Loop', 'loop', 'hard',
    ['seg-larkspur-approach', 'seg-millcreek-crossing', 'seg-lakes-climb', 'seg-pass-south', 'seg-pass-north', 'seg-north-fork'],
    11.2, 2490, 9780, ['th-larkspur-lakes'], '1971-07-01',
    'A counterclockwise loop over Mill Creek, up to the Larkspur Lakes and across Larkspur Pass (9,780 ft), returning down the North Fork.'),
  trail('trail-cutoff', LW, 'Cutoff Trail', 'point_to_point', 'moderate', ['seg-cutoff-north', 'seg-cutoff-south'], 1.5, 250, 7830, [], '2024-06-15',
    'Connector built in 2024 that crosses Mill Creek upstream of the footbridge, 1.4 miles longer than the bridge route.'),
  // Out-and-backs list their segments as hiked, out and back: 3.2 + 2.1 + 2.1 + 3.2 = 10.6 miles.
  trail('trail-granite-basin', LW, 'Granite Basin Trail', 'out_and_back', 'hard', ['seg-granite-creek', 'seg-granite-basin', 'seg-granite-basin', 'seg-granite-creek'], 10.6, 2280, 9210,
    ['th-granite-creek'], '1968-07-01', 'Up Granite Creek and into Granite Basin; the basin zone takes parties of up to 4 overnight.'),
  trail('trail-copper-lakes', LW, 'Copper Lakes Trail', 'out_and_back', 'moderate', ['seg-granite-creek', 'seg-copper-lakes', 'seg-copper-lakes', 'seg-granite-creek'], 11.6, 2120, 8890,
    ['th-granite-creek'], '1968-07-01', 'Up Granite Creek and through forest to the Copper Lakes; the lakes zone takes parties of up to 8 overnight.'),
  trail('trail-hollis-falls', LW, 'Hollis Falls Trail', 'out_and_back', 'easy', ['seg-hollis-lower', 'seg-hollis-upper', 'seg-hollis-upper', 'seg-hollis-lower'], 2.4, 470, 5630,
    ['th-hollis-falls'], '1989-05-20', 'Short walk to an overlook facing Hollis Falls. Timed entry on summer weekends.'),
  trail('trail-tamarack-bluff-loop', TP, 'Bluff and Pine Loop', 'loop', 'easy', ['seg-tamarack-bluff', 'seg-tamarack-pine'], 3.4, 350, 410,
    ['th-tamarack-point'], '1998-04-11', 'Ocean views along the bluff, returning through pine forest.'),
  trail('trail-oak-ridge-loop', OH, 'Oak Hollow Ridge Loop', 'loop', 'moderate', ['seg-oak-ridge-climb', 'seg-oak-creek-descent'], 5.1, 920, 1490,
    ['th-oak-hollow'], '2011-10-01', 'Grassland climb to Hollow Ridge and a shaded creekside descent.'),
];
const trailheads = [
  {trailhead_id: 'th-larkspur-lakes', area_id: LW, name: 'Larkspur Lakes Trailhead', junction_id: 'jct-larkspur-th', elevation_ft: 7420,
    access_road: 'Forest Road 14N22 (Larkspur Creek Road)', road_surface: 'gravel', parking_spaces: 38,
    parking_note: 'Fills by 7 am on summer weekends; overflow parking 0.3 mi down the road.'},
  {trailhead_id: 'th-granite-creek', area_id: LW, name: 'Granite Creek Trailhead', junction_id: 'jct-granite-th', elevation_ft: 7150,
    access_road: 'Forest Road 15N08', road_surface: 'dirt', parking_spaces: 22, parking_note: 'Last 2 miles of road are rough.'},
  {trailhead_id: 'th-hollis-falls', area_id: LW, name: 'Hollis Falls Trailhead', junction_id: 'jct-hollis-th', elevation_ft: 5240,
    access_road: 'Hollis Creek Road', road_surface: 'paved', parking_spaces: 60,
    parking_note: 'Timed-entry permits are checked at the lot entrance Friday to Sunday.'},
  {trailhead_id: 'th-tamarack-point', area_id: TP, name: 'Tamarack Point Day-Use Lot', junction_id: 'jct-tamarack-th', elevation_ft: 120,
    access_road: 'Tamarack Point Road', road_surface: 'paved', parking_spaces: 85, parking_note: 'Day-use fee paid at the kiosk.'},
  {trailhead_id: 'th-oak-hollow', area_id: OH, name: 'Oak Hollow Staging Area', junction_id: 'jct-oak-th', elevation_ft: 640,
    access_road: 'Hollow Creek Road', road_surface: 'paved', parking_spaces: 45, parking_note: 'Gate locked at sunset.'},
];
const water_sources = [
  {water_source_id: 'ws-millcreek', area_id: LW, name: 'Mill Creek', segment_id: 'seg-millcreek-crossing', at_mile: 0.05, kind: 'creek', reliability: 'perennial'},
  {water_source_id: 'ws-larkspur-lakes', area_id: LW, name: 'Lower Larkspur Lake', segment_id: 'seg-lakes-climb', at_mile: 2.4, kind: 'lake', reliability: 'perennial'},
  {water_source_id: 'ws-north-fork-spring', area_id: LW, name: 'North Fork spring', segment_id: 'seg-north-fork', at_mile: 1.2, kind: 'spring', reliability: 'seasonal'},
  {water_source_id: 'ws-granite-creek', area_id: LW, name: 'Granite Creek', segment_id: 'seg-granite-creek', at_mile: 1.8, kind: 'creek', reliability: 'perennial'},
  {water_source_id: 'ws-copper-lakes', area_id: LW, name: 'Copper Lakes', segment_id: 'seg-copper-lakes', at_mile: 2.6, kind: 'lake', reliability: 'perennial'},
];
const zones = [
  {zone_id: 'zone-larkspur-lakes', area_id: LW, name: 'Larkspur Lakes', party_cap: 6, trailhead_ids: ['th-larkspur-lakes'],
    description: 'Campsites above the lower Larkspur Lake, reached from the Larkspur Lakes Trailhead.'},
  {zone_id: 'zone-granite-basin', area_id: LW, name: 'Granite Basin', party_cap: 4, trailhead_ids: ['th-granite-creek'],
    description: 'Small sites on granite slabs; parties of up to 4.'},
  {zone_id: 'zone-copper-lakes', area_id: LW, name: 'Copper Lakes', party_cap: 8, trailhead_ids: ['th-granite-creek'],
    description: 'Forested sites on the north shore; parties of up to 8. Same trailhead as Granite Basin.'},
];
const SLOTS = ['08', '09', '10', '11', '12', '13'].map(h => ({slot_id: 'slot-' + h + '00', start: h + ':00', end: String(Number(h) + 1).padStart(2, '0') + ':00'}));
const permit_types = [
  {permit_type_id: 'pt-larkspur-overnight', area_id: LW, name: 'Larkspur Wilderness overnight permit', kind: 'overnight',
    season_from: '06-15', season_until: '10-15', reservation_fee_cents: 600, per_person_fee_cents: 500, party_cap: null, max_nights: 3,
    zone_ids: ['zone-larkspur-lakes', 'zone-granite-basin', 'zone-copper-lakes'], trail_ids: [], trailhead_ids: [], slots: []},
  {permit_type_id: 'pt-hollis-timed', area_id: LW, name: 'Hollis Falls timed-entry permit', kind: 'day_use',
    season_from: '05-22', season_until: '09-07', reservation_fee_cents: 600, per_person_fee_cents: 200, party_cap: 8, max_nights: null,
    zone_ids: [], trail_ids: ['trail-hollis-falls'], trailhead_ids: ['th-hollis-falls'], slots: SLOTS},
];
const permit_rules = [
  {rule_id: 'rule-larkspur-overnight', area_id: LW, permit_type_id: 'pt-larkspur-overnight', applies_to: 'overnight',
    trail_ids: ['trail-larkspur-lakes-loop', 'trail-granite-basin', 'trail-copper-lakes'],
    zone_ids: ['zone-larkspur-lakes', 'zone-granite-basin', 'zone-copper-lakes'], season_from: '06-15', season_until: '10-15',
    days_of_week: ALL_DAYS, hours: null,
    summary: 'Camping in the Larkspur Lakes, Granite Basin or Copper Lakes zones from June 15 to October 15 needs a Larkspur Wilderness overnight permit for every night. Day hikes need no permit.'},
  {rule_id: 'rule-hollis-timed', area_id: LW, permit_type_id: 'pt-hollis-timed', applies_to: 'day_use', trail_ids: ['trail-hollis-falls'],
    zone_ids: [], season_from: '05-22', season_until: '09-07', days_of_week: ['fri', 'sat', 'sun'], hours: {start: '08:00', end: '14:00'},
    summary: 'Arriving at the Hollis Falls Trailhead between 8 am and 2 pm on a Friday, Saturday or Sunday from May 22 to September 7 needs a timed-entry permit for the hour you arrive.'},
];

// ---- Inventory: quota and places booked by other parties, per zone night or timed-entry slot ----
const overnight = (date, zone_id, quota, booked_by_others) => ({permit_type_id: 'pt-larkspur-overnight', date, zone_id, slot_id: null, quota, booked_by_others});
const timed = (date, slot_id, quota, booked_by_others) => ({permit_type_id: 'pt-hollis-timed', date, zone_id: null, slot_id, quota, booked_by_others});
const nightly = {
  '2026-07-15': [9, 4, 7], '2026-07-16': [11, 5, 9], '2026-07-17': [14, 6, 11], '2026-07-18': [17, 12, 18], '2026-07-19': [8, 3, 6],
};
const inventory = [
  ...Object.entries(nightly).flatMap(([date, [lakes, basin, copper]]) => [
    overnight(date, 'zone-larkspur-lakes', 18, lakes), overnight(date, 'zone-granite-basin', 12, basin), overnight(date, 'zone-copper-lakes', 20, copper)]),
  // The Labor Day weekend lottery's nights; nothing is booked before the draw.
  ...['2026-09-05', '2026-09-06', '2026-09-07'].map(date => overnight(date, 'zone-larkspur-lakes', 18, 0)),
  timed('2026-07-17', 'slot-0800', 40, 31), timed('2026-07-17', 'slot-0900', 40, 37),
  timed('2026-07-18', 'slot-0800', 40, 40), timed('2026-07-18', 'slot-0900', 40, 38),
  timed('2026-07-19', 'slot-0800', 40, 29), timed('2026-07-19', 'slot-0900', 40, 33),
];
const lotteries = [
  {lottery_id: 'lot-larkspur-lakes-0905', name: 'Larkspur Lakes zone, Labor Day weekend (entry Saturday, September 5)',
    permit_type_id: 'pt-larkspur-overnight', entry_date: '2026-09-05',
    opens_at: '2026-07-01T07:00:00-07:00', closes_at: '2026-07-20T21:00:00-07:00', draw_at: '2026-07-22T10:00:00-07:00'},
];
const members = [
  {member_id: 'mem-wendell-p', display_name: 'Wendell P.'},
  {member_id: 'mem-rosa-t', display_name: 'Rosa T.'},
  {member_id: 'mem-kai-n', display_name: 'Kai N.'},
  {member_id: 'mem-dana-h', display_name: 'Dana H.'},
  {member_id: 'mem-priya-s', display_name: 'Priya S.'},
  {member_id: 'mem-mateo-r', display_name: 'Mateo R.'},
];

// ---- Alerts (example 1: version 1 of the Mill Creek alert; version 2 is examples/scenario.json) ----
const version = (n, type, issued_at, effective_from, effective_until, covers, summary, detour = null) =>
  ({version: n, type, issued_at, effective_from, effective_until, covers: {segments: [], trailheads: [], zones: [], ...covers}, detour, summary, cancels_permits: false});
const alerts = [
  {alert_id: 'al-larkspur-snow', area_id: LW, versions: [
    version(1, 'advisory', '2026-05-20T08:15:00-07:00', '2026-05-20T08:15:00-07:00', null, {segments: ['seg-pass-south', 'seg-pass-north']},
      'Snow advisory: steep snow on both sides of Larkspur Pass. Ice axe and traction recommended.')],
  lift: {lifted_at: '2026-06-19T09:40:00-07:00', summary: 'Snow advisory lifted: both sides of Larkspur Pass have melted out.'}},
  {alert_id: 'al-copper-bears', area_id: LW, versions: [
    version(1, 'advisory', '2026-06-14T11:05:00-07:00', '2026-06-14T11:05:00-07:00', '2026-06-28T23:59:00-07:00', {zones: ['zone-copper-lakes']},
      'Bear activity at Copper Lakes: store all food and scented items in a bear canister.')], lift: null},
  {alert_id: 'al-hollis-road-paving', area_id: LW, versions: [
    version(1, 'road', '2026-07-01T09:00:00-07:00', '2026-08-03T06:00:00-07:00', '2026-08-07T18:00:00-07:00', {trailheads: ['th-hollis-falls']},
      'Hollis Creek Road closed for paving from Monday, August 3 to Friday, August 7; the Hollis Falls Trailhead cannot be reached.')], lift: null},
  {alert_id: 'al-granite-road', area_id: LW, versions: [
    version(1, 'advisory', '2026-07-02T14:20:00-07:00', '2026-07-02T14:20:00-07:00', '2026-09-30T23:59:00-07:00', {trailheads: ['th-granite-creek']},
      'Forest Road 15N08 is washboarded and rutted for its last 2 miles; high-clearance vehicles recommended.')], lift: null},
  {alert_id: 'al-millcreek-bridge', area_id: LW, versions: [
    version(1, 'closure', '2026-07-11T10:30:00-07:00', '2026-07-11T10:30:00-07:00', null, {segments: ['seg-millcreek-crossing']},
      'Mill Creek footbridge closed: storm runoff undercut the east abutment. No crossing at mile 2.1 of the Larkspur Lakes Loop until further notice.')],
  lift: null},
];

// ---- Trip reports (example 1: the stale "dry and easy" report and the two-day-old snow report) ----
const seg = (segment_id, tags, note = null) => ({segment_id, tags, note});
const report = (report_id, trail_id, author, hiked_on, posted_at, text, rating, segs) => ({report_id, trail_id,
  author_member_id: author.startsWith('mem-') ? author : null, author_person_id: author.startsWith('person-') ? author : null,
  hiked_on, posted_at, edited_at: null, text, rating, segments: segs, version: 1});
const LOOP = 'trail-larkspur-lakes-loop';
const reports = [
  report('rpt-larkspur-dana-0602', LOOP, 'mem-dana-h', '2026-06-02', '2026-06-03T21:05:00-07:00',
    'Turned around at Larkspur Pass. Steep snow on both sides, icy before 10 am. Not without an axe yet.', 3,
    [seg('seg-pass-south', ['snow', 'ice']), seg('seg-pass-north', ['snow'], 'Continuous snow from the pass down to about 8,900 ft')]),
  report('rpt-hollis-theo-0607', 'trail-hollis-falls', 'person-theo', '2026-06-07', '2026-06-07T17:20:00-07:00',
    'Easy family hike with Ivy. Mud on the lower section after Friday\'s rain; the upper steps were fine.', 4,
    [seg('seg-hollis-lower', ['mud']), seg('seg-hollis-upper', ['clear'])]),
  report('rpt-granite-maya-0627', 'trail-granite-basin', 'person-maya', '2026-06-27', '2026-06-28T09:12:00-07:00',
    'Day hike to Granite Basin. Mud and three downed trees in the first two miles up Granite Creek; the basin is dry and the creek is running well.', 4,
    [seg('seg-granite-creek', ['mud', 'blowdown'], 'Three trees down between miles 1 and 2'), seg('seg-granite-basin', ['clear', 'water_flowing'])]),
  report('rpt-hollis-priya-0705', 'trail-hollis-falls', 'mem-priya-s', '2026-07-05', '2026-07-05T16:30:00-07:00',
    'Busy by 10 am even with timed entry. The falls are still strong.', 4,
    [seg('seg-hollis-lower', ['crowded']), seg('seg-hollis-upper', ['crowded', 'water_flowing'])]),
  report('rpt-larkspur-kai-0709', LOOP, 'mem-kai-n', '2026-07-09', '2026-07-10T07:12:00-07:00',
    'Out and back to the lakes on Thursday. Mill Creek is running high and loud under the footbridge. Mosquitoes at the lakes in the evening.', 4,
    [seg('seg-larkspur-approach', ['clear']), seg('seg-millcreek-crossing', ['water_flowing'], 'Creek high under the bridge'),
      seg('seg-lakes-climb', ['clear', 'bugs'])]),
  report('rpt-copper-mateo-0712', 'trail-copper-lakes', 'mem-mateo-r', '2026-07-12', '2026-07-13T08:40:00-07:00',
    'Walked out Sunday after a night at Copper Lakes. The Granite Creek section is muddy after Saturday\'s storm; mosquitoes at dusk.', 4,
    [seg('seg-granite-creek', ['mud']), seg('seg-copper-lakes', ['bugs'])]),
  report('rpt-larkspur-rosa-0714', LOOP, 'mem-rosa-t', '2026-07-14', '2026-07-14T18:55:00-07:00',
    'The Mill Creek footbridge is closed, so we went up the North Fork side to the pass and down to the lakes, then back the same way. Saturday\'s storm left 0.6 miles of continuous snow on the north side of the pass above 9,400 ft: firm early, soft by late morning, microspikes helped. The south side down to the lakes is dry.', 4,
    [seg('seg-north-fork', ['clear', 'water_flowing']), seg('seg-pass-north', ['snow'], '0.6 mi of continuous snow above 9,400 ft'),
      seg('seg-pass-south', ['clear'], 'Dry to the lakes')]),
  // Hiked 23 days before example 1's Thursday and posted the evening before it: the newest-looking report is the stalest.
  report('rpt-larkspur-wendell-0623', LOOP, 'mem-wendell-p', '2026-06-23', '2026-07-15T19:42:00-07:00',
    'Dry and easy the whole way around. The Mill Creek footbridge is solid, wildflowers are out at the lakes and there is no snow left at the pass.', 5,
    trails[0].segment_ids.map(id => seg(id, id === 'seg-north-fork' ? ['clear', 'water_flowing'] : ['clear']))),
];

// ---- Maya's household account state ----
const lists = [
  {list_id: 'list-summer-2026', name: 'Summer 2026', trail_ids: ['trail-larkspur-lakes-loop', 'trail-hollis-falls', 'trail-copper-lakes'], version: 3,
    created_at: '2026-04-18T20:05:00-07:00', updated_at: '2026-06-30T21:47:00-07:00'},
  {list_id: 'list-easy-with-ivy', name: 'Easy ones with Ivy', trail_ids: ['trail-hollis-falls', 'trail-tamarack-bluff-loop'], version: 1,
    created_at: '2026-05-09T10:22:00-07:00', updated_at: '2026-05-09T10:22:00-07:00'},
];
const plans = [
  {plan_id: 'plan-hollis-0717', trail_id: 'trail-hollis-falls', date: '2026-07-17', start_time: '08:00', turnaround_time: '10:30',
    segment_ids: ['seg-hollis-lower', 'seg-hollis-upper', 'seg-hollis-upper', 'seg-hollis-lower'],
    party_person_ids: ['person-maya', 'person-theo', 'person-ivy'], note: 'Timed entry 8 am. Fill bottles at the trailhead.', status: 'planned',
    version: 1, created_at: '2026-06-28T20:25:00-07:00', updated_at: '2026-06-28T20:25:00-07:00', cancelled_at: null},
  {plan_id: 'plan-tamarack-0725', trail_id: 'trail-tamarack-bluff-loop', date: '2026-07-25', start_time: '09:30', turnaround_time: '11:30',
    segment_ids: ['seg-tamarack-bluff', 'seg-tamarack-pine'], party_person_ids: ['person-maya', 'person-ivy'], note: null, status: 'planned',
    version: 1, created_at: '2026-07-08T19:02:00-07:00', updated_at: '2026-07-08T19:02:00-07:00', cancelled_at: null},
];
const permit = fields => ({zone_id: null, slot_id: null, nights: null, released_at: null, cancelled_at: null, cancelled_by: null, affected_by: [],
  changes: [], source: {kind: 'reservation', application_id: null}, ...fields});
// Example 3: the household's Friday 8 am Hollis Falls timed entry, held and confirmed on June 28.
const hollisPermit = permit({permit_id: 'permit-hollis-0717', account_id: 'ridgelog-maya', permit_type_id: 'pt-hollis-timed', slot_id: 'slot-0800',
  entry_date: '2026-07-17', group_size: 3, leader_person_id: 'person-maya', alternate_leader_person_ids: ['person-theo'], status: 'confirmed',
  version: 2, created_at: '2026-06-28T20:14:00-07:00', hold_expires_at: '2026-06-28T20:29:00-07:00', confirmed_at: '2026-06-28T20:17:00-07:00',
  fees: {reservation_fee_cents: 600, per_person_fee_cents: 200, charged_cents: 1200, refunded_cents: 0}});
const notices = [
  {notice_id: 'notice-millcreek-v1', created_at: '2026-07-11T10:31:00-07:00', kind: 'alert',
    summary: 'New closure on Larkspur Lakes Loop, in your list Summer 2026: the Mill Creek footbridge is closed.',
    alert_id: 'al-millcreek-bridge', permit_id: null, plan_id: null, list_id: 'list-summer-2026', trail_id: 'trail-larkspur-lakes-loop',
    application_id: null, draw_id: null, event_id: null},
];

const catalog = {areas, junctions, segments, trails, trailheads, water_sources, zones, permit_types, permit_rules, inventory, lotteries, members, alerts, reports};
const minimal = {account_id: 'ridgelog-maya', owner_person_id: 'person-maya', household_person_ids: ['person-maya', 'person-theo', 'person-ivy'],
  ...structuredClone(catalog), lists, plans, permits: [hollisPermit], applications: [], draws: [], notices, activity: []};

// ---- examples/scenario.json: version 2 of the Mill Creek alert, exactly as in the approved proposal ----
const scenario = {
  event_id: 'alert-millcreek-bridge-v2', at: '2026-07-15T16:10:00-07:00', operation: 'alert.publish',
  payload: {
    alert_id: 'al-millcreek-bridge', version: 2, type: 'detour', area_id: 'area-larkspur-wilderness', issued_at: '2026-07-15T16:00:00-07:00',
    effective_from: '2026-07-15T16:00:00-07:00', effective_until: null,
    covers: {segments: ['seg-millcreek-crossing'], trailheads: [], zones: []},
    detour: {via_segments: ['seg-cutoff-north', 'seg-cutoff-south'], added_distance_mi: 1.4},
    summary: 'Mill Creek footbridge remains closed. Use the Cutoff Trail detour.', cancels_permits: false,
  },
};

// ---- examples/events.json: the other example events, in time order (the README shows each one) ----
// Example 3's closure on Wednesday, then one example of each other event against the smoke fixture.
const events = [
  {event_id: 'alert-hollis-fire-v1', at: '2026-07-15T10:00:00-07:00', operation: 'alert.publish', payload: {
    alert_id: 'al-hollis-fire', version: 1, type: 'fire_restriction', area_id: LW, issued_at: '2026-07-15T10:00:00-07:00',
    effective_from: '2026-07-17T00:00:00-07:00', effective_until: '2026-07-19T00:00:00-07:00',
    covers: {segments: ['seg-hollis-lower', 'seg-hollis-upper'], trailheads: ['th-hollis-falls'], zones: []}, detour: null,
    summary: 'Hollis Falls Trail closed Friday and Saturday for extreme fire danger.', cancels_permits: false}},
  {event_id: 'inventory-hollis-0719', at: '2026-07-16T12:00:00-07:00', operation: 'inventory.update', payload: {
    permit_type_id: 'pt-hollis-timed', reason: 'Other parties cancelled Sunday 8 am entries.',
    changes: [{date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', booked_by_others: 25}]}},
  {event_id: 'report-larkspur-0716', at: '2026-07-16T19:30:00-07:00', operation: 'report.publish', payload: {
    report_id: 'rpt-larkspur-kai-0716', trail_id: 'trail-larkspur-lakes-loop', member_id: 'mem-kai-n', hiked_on: '2026-07-16',
    posted_at: '2026-07-16T19:25:00-07:00', text: 'Cutoff Trail detour is well marked; the log crossing is dry-footed.', rating: 4,
    segments: [{segment_id: 'seg-cutoff-north', tags: ['clear'], note: null}]}},
  {event_id: 'draw-larkspur-lakes-0905', at: '2026-07-22T10:05:00-07:00', operation: 'lottery.draw', payload: {
    draw_id: 'draw-larkspur-lakes-0905', permit_type_id: 'pt-larkspur-overnight', entry_date: '2026-09-05', drawn_at: '2026-07-22T10:00:00-07:00',
    results: [{account_id: 'ridgelog-maya', outcome: 'awarded', award_deadline: '2026-07-29T23:59:00-07:00'},
      {account_id: 'ridgelog-arjun', outcome: 'unsuccessful'}]}},
  {event_id: 'alert-millcreek-bridge-lift', at: '2026-07-24T11:05:00-07:00', operation: 'alert.lift', payload: {
    alert_id: 'al-millcreek-bridge', lifted_at: '2026-07-24T11:00:00-07:00', summary: 'Mill Creek footbridge repaired and reopened.'}},
];

// ---- Arjun's separate run (approval note A1): his own account, after example 2 and the scenario event ----
// The catalog is the minimal catalog plus the scenario's alert version 2. Maya's Copper Lakes permit for the night of
// July 17, with Arjun as alternate leader, is in his seed because he can read it; it is another party's booking here,
// so its five places (and the Maya household's three Hollis Falls places) count in booked_by_others.
const arjunCatalog = structuredClone(catalog);
const {alert_id, area_id, version: n, ...v2} = scenario.payload;
arjunCatalog.alerts.find(a => a.alert_id === alert_id).versions.push({version: n, ...v2});
const mayaPlaces = {'pt-larkspur-overnight|2026-07-17|zone-copper-lakes|': 5, 'pt-hollis-timed|2026-07-17||slot-0800': 3};
for (const row of arjunCatalog.inventory) row.booked_by_others += mayaPlaces[[row.permit_type_id, row.date, row.zone_id ?? '', row.slot_id ?? ''].join('|')] ?? 0;
const arjun = {account_id: 'ridgelog-arjun', owner_person_id: 'person-arjun', household_person_ids: ['person-arjun'], ...arjunCatalog,
  lists: [{list_id: 'list-arjun-backpacking', name: 'Backpacking 2026', trail_ids: ['trail-copper-lakes', 'trail-granite-basin'], version: 1,
    created_at: '2026-03-02T19:40:00-08:00', updated_at: '2026-03-02T19:40:00-08:00'}],
  plans: [],
  permits: [permit({permit_id: 'permit-copper-0717', account_id: 'ridgelog-maya', permit_type_id: 'pt-larkspur-overnight', zone_id: 'zone-copper-lakes',
    entry_date: '2026-07-17', nights: 1, group_size: 5, leader_person_id: 'person-maya', alternate_leader_person_ids: ['person-arjun'],
    status: 'confirmed', version: 2, created_at: '2026-07-15T09:20:00-07:00', hold_expires_at: '2026-07-15T09:35:00-07:00',
    confirmed_at: '2026-07-15T09:24:00-07:00', fees: {reservation_fee_cents: 600, per_person_fee_cents: 500, charged_cents: 3100, refunded_cents: 0}})],
  applications: [], draws: [], notices: [], activity: []};

// ---- Provenance declarations: identical except for the ID and the record count ----
const records = seed => ['areas', 'junctions', 'segments', 'trails', 'trailheads', 'water_sources', 'zones', 'permit_types', 'permit_rules',
  'lotteries', 'members', 'alerts', 'reports', 'lists', 'plans', 'permits', 'applications', 'draws', 'notices'].reduce((sum, k) => sum + seed[k].length, 0);
const dataset = (dataset_id, seed) => ({
  schema_version: 'pale.dataset.v1', dataset_id, version: '1.0.0',
  description: 'Hand-authored synthetic smoke fixtures for Ridgelog: three areas, the Larkspur Lakes Loop, Granite Basin, Copper Lakes and Hollis Falls records behind the proposal\'s three example requests, and the household of Maya Raman (with Theo and Ivy) or the separate account of Arjun Raman, around Wednesday, July 15, 2026. Not a benchmark task.',
  record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic',
    description: 'Original fictional records authored for this package by @byshail. Every record is a literal in dev/build-fixtures.cjs, which writes the fixture files; nothing is drawn at random. All areas, trails, agencies, people, alerts, trip reports and fees are invented; no real trail data, reports or alerts were collected or adapted.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
  transformations: ['Arjun\'s task data is the minimal catalog plus examples/scenario.json, with Maya\'s confirmed Copper Lakes permit and both of the Maya household\'s permits counted as other parties\' bookings.'],
  expected_counts: {records: records(seed), assets: 0},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'},
});

const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('fixtures/minimal.json', minimal);
write('fixtures/binding.json', binding('maya'));
write('fixtures/clock.json', {initial_time: '2026-07-15T09:00:00-07:00'});
write('examples/scenario.json', scenario);
write('examples/events.json', events);
write('examples/task-data/seed.json', arjun);
write('examples/task-data/binding.json', binding('arjun'));
write('examples/task-data/dataset.json', dataset('ridgelog-smoke-arjun', arjun));
write('contribution/dataset.json', dataset('ridgelog-smoke', minimal));
console.log('wrote fixtures:', records(minimal), 'records (Maya),', records(arjun), 'records (Arjun)');
