'use strict';
// The evaluation dataset's alert calendar: winter road closures and their spring openings, snow advisories lifted
// at melt-out, washouts and high water, summer fire restrictions and a wildfire, autumn storms, wet-weather and
// Red Flag closures in the open space, surf, pupping and elk alerts on the coast. Issue times are agency hours with
// varied minutes; emergencies come at any hour. Dates follow the condition model (dev/dataset/weather.cjs).
const {stream, at, addDays, longDate, dayName} = require('./util.cjs');
const {RAIN, STORMS} = require('./weather.cjs');

const r = stream(0xA1E27);
const LW = 'area-larkspur-wilderness', TP = 'area-tamarack-point', OH = 'area-oak-hollow';
const ZONES_LW = ['zone-larkspur-lakes', 'zone-granite-basin', 'zone-copper-lakes', 'zone-ashby-lakes', 'zone-marten-meadow'];
const OH_TRAILS = ['seg-oak-ridge-climb', 'seg-oak-creek-descent', 'seg-quarry-pond', 'seg-quarry-rim', 'seg-quarry-overlook', 'seg-quarry-return',
  'seg-hawk-bench', 'seg-hawk-hill', 'seg-hawk-ridge', 'seg-saddle-oaks', 'seg-saddle-deer', 'seg-deer-ridge', 'seg-deer-coyote', 'seg-coyote-chamise',
  'seg-coyote-saddle', 'seg-coyote-madrone', 'seg-madrone-bench', 'seg-madrone-fork', 'seg-madrone-bay', 'seg-madrone-ridge', 'seg-creekside-lower',
  'seg-creekside-upper', 'seg-oak-knoll'];
const OH_ROADS = ['seg-brannock-tank', 'seg-brannock-saddle', 'seg-brannock-summit'];
const OH_HEADS = ['th-oak-hollow', 'th-quarry-road', 'th-hawk-hill', 'th-brannock', 'th-madrone-gate', 'th-oak-knoll', 'th-deer-flat'];
const BEACH = ['seg-north-beach-creek', 'seg-north-beach-dunes', 'seg-sea-arch', 'seg-seal-cove'];
const RIDGE_TP = ['seg-ridge-gate', 'seg-ridge-spruce', 'seg-spruce-elk', 'seg-spruce-gulch', 'seg-gulch-ridge', 'seg-gulch-switchbacks'];
const covers = ({segments = [], trailheads = [], zones = []} = {}) => ({segments, trailheads, zones});

// A time on a date: office hours unless hours are given; minutes vary.
const office = (date, from = 7, to = 17) => [date, r.int(from, to), r.int(0, 59)];
const T = ([d, h, m]) => at(d, h, m);
const alerts = [];
// version: [type, issued [d,h,m], from [d,h,m] or null (= issued), until [d,h,m] or null, covers, summary, extra]
function alert(alert_id, area_id, versions, lift = null) {
  alerts.push({alert_id, area_id, versions: versions.map(([type, issued, from, until, cov, summary, extra = {}], i) => ({
    version: i + 1, type, issued_at: T(issued), effective_from: T(from ?? issued), effective_until: until ? T(until) : null, covers: covers(cov),
    detour: extra.detour ?? null, summary, cancels_permits: extra.cancels ?? false})), lift: lift ? {lifted_at: T(lift[0]), summary: lift[1]} : null});
}

// ---- Larkspur Wilderness: winter road closures, spring openings ----
const ROADS = [
  // [key, road, trailheads, places, gate, [closed, opened] for two winters, closed for the third, latest opening (month-day)]
  ['r14n22', 'Forest Road 14N22 (Larkspur Creek Road)', ['th-larkspur-lakes'], 'the Larkspur Lakes Trailhead', 'mile 3', ['2024-11-14', '2025-05-30'], ['2025-11-14', '2026-05-15'], '2026-11-09', '06-15'],
  ['r15n08', 'Forest Road 15N08', ['th-granite-creek'], 'the Granite Creek Trailhead', 'the Cottonwood Flat gate', ['2024-11-14', '2025-06-06'], ['2025-11-14', '2026-05-22'], '2026-11-09', '06-15'],
  ['r16n04', 'Ashby Creek Road (Forest Road 16N04)', ['th-ashby-creek'], 'the Ashby Creek Trailhead', 'the Ashby Creek bridge', ['2024-11-08', '2025-06-13'], ['2025-11-07', '2026-05-29'], '2026-11-06', '06-30'],
  ['r17n11', 'Calder Peak Road (Forest Road 17N11)', ['th-calder-peak', 'th-bristlecone'], 'the Calder Peak and Bristlecone trailheads', 'the Sno-Park at mile 6',
    ['2024-11-04', '2025-06-20'], ['2025-11-03', '2026-06-05'], '2026-11-02', '06-30'],
  ['rpineflat', 'Pine Flat Road', ['th-pine-flat', 'th-sawmill'], 'the Pine Flat and Sawmill trailheads', 'the lower gate', ['2024-12-06', '2025-04-18'], ['2025-12-05', '2026-04-10'], '2026-12-04', '04-30'],
  ['r13n30', 'Ridgeview Road (Forest Road 13N30)', ['th-ridgeview'], 'the Ridgeview Trailhead', 'the junction with Pine Flat Road', ['2024-11-21', '2025-05-09'], ['2025-11-21', '2026-04-30'], '2026-11-20', '05-31'],
];
// A winter closure runs to the latest usual opening date (it is lifted earlier when the road is cleared), so summer
// permits for these trailheads are not shown as closed while the road is still snowed in.
for (const [key, road, heads, places, gate, w1, w2, w3, latest] of ROADS) {
  for (const [closeDay, openDay] of [w1, w2]) {
    const y = closeDay.slice(0, 4), until = [String(Number(y) + 1) + '-' + latest, 23, 59], v2day = addDays(closeDay, r.int(45, 80));
    const versions = [['road', office(closeDay, 8, 15), null, until, {trailheads: heads},
      `${road} is closed for the winter at ${gate}, at the latest until ${longDate(until[0])}. ${places[0].toUpperCase() + places.slice(1)} cannot be reached by car until the road is cleared.`]];
    versions.push(['road', office(v2day, 8, 16), null, until, {trailheads: heads},
      `${road} remains closed at ${gate}. Snow and fallen trees block the road above the gate; the opening date depends on the snowpack.`]);
    const v3day = addDays(openDay, -r.int(9, 18));
    versions.push(['road', office(v3day, 8, 15), null, until, {trailheads: heads},
      `${road} is still closed at ${gate} while crews clear snow and fallen trees. It is expected to open by ${longDate(openDay)}.`]);
    alert(`al-${key}-winter-${y}`, LW, versions, [office(openDay, 7, 11), `${road} is open for the season to ${places}.`]);
  }
  const y = w3.slice(0, 4), until = [String(Number(y) + 1) + '-' + latest, 23, 59];
  alert(`al-${key}-winter-${y}`, LW, [['road', office(w3, 8, 15), null, until, {trailheads: heads},
    `${road} is closed for the winter at ${gate} from ${longDate(w3)}, at the latest until ${longDate(until[0])}. ${places[0].toUpperCase() + places.slice(1)} cannot be reached by car until spring.`]]);
}
// Hollis Creek Road stays plowed; chains are often required.
for (const [day, until] of [['2025-01-06', '2025-03-14'], ['2025-12-02', '2026-03-20'], ['2026-12-01', null]]) {
  alert(`al-hollis-chains-${day.slice(0, 7)}`, LW, [['advisory', office(day, 7, 10), null, until ? [until, 18, 0] : null, {trailheads: ['th-hollis-falls', 'th-hollis-meadow']},
    'Chains or traction tires may be required on Hollis Creek Road above the Hollis Meadow Trailhead during storms. The road is plowed; the Hollis Falls lot is not.']]);
}

// ---- Snow advisories in spring and early summer, lifted at melt-out ----
alert('al-larkspur-pass-snow-2025', LW, [
  ['advisory', office('2025-05-30', 9, 14), null, null, {segments: ['seg-pass-south', 'seg-pass-north']},
    'Snow advisory: Larkspur Pass is snow-covered on both sides from about 8,800 ft. Ice axe and traction recommended; snow is hard in the morning.'],
  ['advisory', office('2025-06-27', 8, 12), null, null, {segments: ['seg-pass-north']},
    'Snow advisory update: the south side of Larkspur Pass has melted out. Steep snow remains on the north side below the pass.'],
], [office('2025-07-12', 8, 11), 'Snow advisory lifted: both sides of Larkspur Pass are snow-free.']);
alert('al-ashby-divide-snow-2025', LW, [['advisory', office('2025-06-13', 9, 15), null, null,
  {segments: ['seg-ashby-talus', 'seg-ashby-divide', 'seg-divide-notch', 'seg-notch-larkspur']},
  'Snow advisory: the talus switchbacks to Ashby Divide and the crest to Larkspur Pass are snow-covered. A slip on the north side would be serious.']],
[office('2025-07-15', 8, 12), 'Snow advisory lifted: the route over Ashby Divide is snow-free.']);
alert('al-calder-ridge-snow-2025', LW, [
  ['advisory', office('2025-06-20', 9, 14), null, null, {segments: ['seg-calder-saddle', 'seg-calder-summit']},
    'Snow advisory: snow covers the trail above Sand Flat and the whole north ridge of Calder Peak. Turn around at the saddle without an ice axe.'],
  ['advisory', office('2025-07-18', 8, 12), null, null, {segments: ['seg-calder-summit']},
    'Snow advisory update: the trail is clear to Calder Saddle. The north ridge above the saddle is still snow-covered and steep.'],
], [office('2025-08-09', 8, 11), 'Snow advisory lifted: the Calder Peak Trail is snow-free to the summit.']);
alert('al-ashby-divide-snow-2026', LW, [['advisory', office('2026-05-29', 9, 15), null, null,
  {segments: ['seg-ashby-talus', 'seg-ashby-divide', 'seg-divide-notch', 'seg-notch-larkspur']},
  'Snow advisory: snow covers the switchbacks to Ashby Divide and the crest to Larkspur Pass. Expect firm snow before 10 am.']],
[office('2026-06-22', 8, 12), 'Snow advisory lifted: Ashby Divide has melted out.']);
alert('al-calder-ridge-snow-2026', LW, [
  ['advisory', office('2026-06-05', 9, 14), null, null, {segments: ['seg-calder-sand-flat', 'seg-calder-saddle', 'seg-calder-summit']},
    'Snow advisory: patchy snow above Whitebark Flat and continuous snow on Calder Peak\'s north ridge.'],
  ['advisory', office('2026-06-26', 8, 12), null, null, {segments: ['seg-calder-summit']},
    'Snow advisory update: the trail is clear to Calder Saddle; snow remains on the north ridge.'],
], [['2026-07-11', 8, 10], 'Snow advisory lifted: the north ridge of Calder Peak is snow-free.']);
for (const s of STORMS) {
  const high = s.level < 9000 ? ['seg-pass-south', 'seg-pass-north', 'seg-ashby-divide', 'seg-divide-notch', 'seg-calder-saddle', 'seg-calder-summit', 'seg-granite-benches']
    : ['seg-pass-north', 'seg-ashby-divide', 'seg-divide-notch', 'seg-notch-larkspur', 'seg-calder-summit'];
  const d = s.date, until = addDays(d, s.n + 2);
  alert(`al-storm-snow-${d.slice(0, 7)}`, LW, [['advisory', [d, r.int(12, 16), r.int(0, 59)], null, [until, 12, 0], {segments: high},
    `Fresh snow above about ${s.level.toLocaleString('en-US')} ft after the ${s.name} on ${longDate(d)}. North-facing slopes may hold it for a week; carry traction.`]]);
}

// ---- Washouts and high water ----
alert('al-ashby-ford-2025', LW, [
  ['advisory', office('2025-06-13', 9, 15), null, null, {segments: ['seg-ashby-ford']}, 'Ashby Creek ford: snowmelt has the creek thigh deep and fast in the afternoon. Cross early in the day.'],
  ['closure', office('2025-06-24', 8, 12), null, [ '2025-07-10', 12, 0], {segments: ['seg-ashby-ford']}, 'Ashby Creek ford closed: the creek is running too high to wade safely.'],
  ['advisory', office('2025-07-10', 9, 13), null, ['2025-07-25', 18, 0], {segments: ['seg-ashby-ford']}, 'Ashby Creek ford reopened: knee deep in the morning; use poles.'],
]);
alert('al-ashby-ford-2026', LW, [['advisory', office('2026-05-29', 9, 15), null, ['2026-07-05', 18, 0], {segments: ['seg-ashby-ford']},
  'Ashby Creek ford: knee to thigh deep during snowmelt, highest in the afternoon.']]);
alert('al-sawmill-bridge-2025', LW, [['closure', office('2025-04-22', 8, 14), null, null, {segments: ['seg-sawmill-meadow', 'seg-sawmill-falls']},
  'Sawmill Creek bridge damaged by high water. The trail beyond the bridge to Sawmill Meadow and the falls is closed.']],
[office('2025-05-28', 9, 12), 'Sawmill Creek bridge repaired; the trail to Sawmill Falls is open.']);
alert('al-cascade-crossing-2025', LW, [['advisory', office('2025-07-01', 9, 15), null, ['2025-09-02', 18, 0], {segments: ['seg-cascade-crossing']},
  'The log over Cascade Creek washed out this spring. Wade below the old crossing; ankle deep by mid-July.']]);
alert('al-north-fork-washout-2026', LW, [['closure', office('2026-05-19', 8, 14), null, null, {segments: ['seg-north-fork-meadows', 'seg-north-fork-lake']},
  'North Fork Lake trail closed above the North Fork junction: snowmelt washed out the tread through the meadows.']],
[office('2026-06-29', 9, 12), 'North Fork Lake trail reopened after repairs through the meadows.']);
alert('al-hollis-rockfall-2026', LW, [['closure', office('2026-01-13', 8, 13), null, null, {segments: ['seg-hollis-rim-view', 'seg-hollis-rim']},
  'Hollis Rim climb closed: rockfall damaged the switchbacks below the viewpoint.']],
[office('2026-02-20', 9, 12), 'Hollis Rim climb reopened after the switchbacks were rebuilt.']);

// ---- Fire season ----
alert('al-campfire-2025', LW, [
  ['advisory', ['2025-07-01', 9, 0], null, ['2025-10-31', 23, 59], {zones: ZONES_LW}, 'Stage 1 fire restrictions in the Larkspur Wilderness: no campfires. Gas stoves with an on-off valve are allowed.'],
  ['advisory', office('2025-08-08', 8, 11), null, ['2025-10-31', 23, 59], {zones: ZONES_LW}, 'Stage 2 fire restrictions: no campfires and no smoking outside vehicles. Stoves with an on-off valve only, in cleared areas.'],
], [office('2025-10-21', 9, 12), 'Fire restrictions lifted after the October rain.']);
alert('al-cedar-fire-2025', LW, [
  ['closure', ['2025-08-11', 15, 42], ['2025-08-11', 15, 30], ['2025-09-05', 23, 59], {zones: ['zone-ashby-lakes', 'zone-marten-meadow'], trailheads: ['th-ashby-creek'],
    segments: ['seg-marten-meadow', 'seg-ashby-cascades', 'seg-lower-ashby', 'seg-ashby-upper-lake', 'seg-ashby-highline', 'seg-saddle-spring', 'seg-spring-meadow']},
  'Cedar Fire: the Ashby Basin is closed, including the Ashby Lakes and Marten Meadow zones and the Ashby Creek Trailhead. Overnight permits in the closure are affected.'],
  ['closure', ['2025-08-18', 7, 55], null, ['2025-09-12', 23, 59], {zones: ['zone-ashby-lakes', 'zone-marten-meadow'], trailheads: ['th-ashby-creek', 'th-bristlecone'],
    segments: ['seg-marten-meadow', 'seg-ashby-cascades', 'seg-lower-ashby', 'seg-ashby-upper-lake', 'seg-ashby-highline', 'seg-saddle-spring', 'seg-spring-meadow',
      'seg-bristlecone-lower', 'seg-bristlecone-upper']},
  'Cedar Fire update: the closure now includes Bristlecone Ridge and the Bristlecone Trailhead, and runs through Friday, September 12.'],
  ['closure', ['2025-08-29', 8, 20], null, ['2025-09-12', 23, 59], {zones: ['zone-ashby-lakes', 'zone-marten-meadow'], trailheads: ['th-ashby-creek'],
    segments: ['seg-marten-meadow', 'seg-ashby-cascades', 'seg-lower-ashby', 'seg-ashby-upper-lake', 'seg-ashby-highline', 'seg-saddle-spring', 'seg-spring-meadow']},
  'Cedar Fire update: Bristlecone Ridge has reopened. The Ashby Basin stays closed through Friday, September 12.'],
], [['2025-09-10', 10, 5], 'Cedar Fire contained: the Ashby Basin and the Ashby Creek Trailhead have reopened.']);
alert('al-smoke-2025', LW, [['advisory', office('2025-08-20', 8, 11), null, ['2025-09-15', 18, 0],
  {trailheads: ['th-larkspur-lakes', 'th-granite-creek', 'th-calder-peak', 'th-hollis-falls']},
  'Smoke from the Cedar Fire and fires to the south: air quality is unhealthy on some afternoons. Plan shorter days and check conditions before you go.']]);
alert('al-campfire-2026', LW, [['advisory', ['2026-06-26', 9, 0], null, ['2026-10-31', 23, 59], {zones: ZONES_LW},
  'Stage 1 fire restrictions in the Larkspur Wilderness: no campfires. Gas stoves with an on-off valve are allowed.'],
['advisory', office('2026-08-07', 8, 11), null, ['2026-10-31', 23, 59], {zones: ZONES_LW},
  'Stage 2 fire restrictions: no campfires and no smoking outside vehicles. Stoves with an on-off valve only.']],
[office('2026-10-22', 9, 12), 'Fire restrictions lifted after the first autumn rain.']);
alert('al-notch-fire-2026', LW, [
  ['closure', ['2026-09-08', 16, 20], ['2026-09-08', 16, 0], ['2026-09-30', 23, 59], {trailheads: ['th-bristlecone'], segments: ['seg-bristlecone-lower', 'seg-bristlecone-upper']},
    'Notch Fire: Bristlecone Ridge and the Bristlecone Trailhead are closed. Calder Peak Road stays open to the Calder Peak Trailhead.'],
  ['closure', ['2026-09-14', 8, 5], null, ['2026-10-09', 23, 59], {trailheads: ['th-bristlecone'], segments: ['seg-bristlecone-lower', 'seg-bristlecone-upper']},
    'Notch Fire update: the Bristlecone Ridge closure is extended through Friday, October 9 while crews mop up.'],
], [office('2026-10-02', 9, 12), 'Notch Fire contained: Bristlecone Ridge has reopened.']);
// Afternoon thunderstorms on the high ridges.
for (const [d, days] of [['2025-07-08', 3], ['2025-07-29', 2], ['2025-08-21', 3], ['2026-07-01', 2], ['2026-07-28', 3], ['2026-08-18', 2]]) {
  alert(`al-lightning-${d}`, LW, [['advisory', [d, r.int(7, 9), r.int(0, 59)], null, [addDays(d, days), 20, 0],
    {segments: ['seg-pass-south', 'seg-pass-north', 'seg-divide-notch', 'seg-notch-larkspur', 'seg-calder-saddle', 'seg-calder-summit', 'seg-bristlecone-upper']},
    `Thunderstorms likely after noon through ${longDate(addDays(d, days))}. Be off Larkspur Pass, Ashby Divide, Calder Peak and Bristlecone Ridge by early afternoon.`]]);
}

// ---- Autumn storms, wildlife, trail work and Hollis in winter ----
alert('al-early-snow-2025', LW, [['advisory', ['2025-10-24', r.int(11, 15), r.int(0, 59)], null, null,
  {segments: ['seg-pass-south', 'seg-pass-north', 'seg-ashby-divide', 'seg-divide-notch', 'seg-calder-saddle', 'seg-calder-summit']},
  'Early-season snow: Larkspur Pass, Ashby Divide and Calder Peak have snow and ice above 9,000 ft. Conditions are winter-like.']]);
alert('al-windstorm-2025', LW, [
  ['closure', ['2025-11-18', 10, 25], null, null, {segments: ['seg-granite-creek', 'seg-copper-lakes', 'seg-larkspur-approach', 'seg-north-fork']},
    'Windstorm damage: Granite Creek, Copper Lakes, the Larkspur Creek approach and the North Fork trail are closed until crews can assess fallen trees.'],
  ['advisory', office('2026-05-22', 8, 12), null, ['2026-07-08', 18, 0], {segments: ['seg-granite-creek', 'seg-copper-lakes', 'seg-larkspur-approach', 'seg-north-fork']},
    'Trails reopened after the November windstorm. Expect trees down across Granite Creek and Copper Lakes until crews finish in early July.'],
]);
alert('al-early-snow-2026', LW, [['advisory', ['2026-10-29', r.int(10, 15), r.int(0, 59)], null, null,
  {segments: ['seg-pass-south', 'seg-pass-north', 'seg-ashby-divide', 'seg-calder-saddle', 'seg-calder-summit']},
  'Early-season snow above about 8,800 ft: the passes and Calder Peak are icy and winter-like.']]);
alert('al-windstorm-2026', LW, [['closure', ['2026-11-20', 9, 40], null, null, {segments: ['seg-granite-creek', 'seg-larkspur-approach', 'seg-ashby-sidestream']},
  'Windstorm damage: Granite Creek, the Larkspur Creek approach and the Ashby Creek Trail are closed until spring assessment.']]);
alert('al-ashby-bears-2025', LW, [['advisory', office('2025-07-24', 9, 15), null, ['2025-08-31', 23, 59], {zones: ['zone-ashby-lakes']},
  'A black bear is raiding camps at Lower Ashby Lake. Bear canisters are required; never leave food unattended.']]);
alert('al-calder-crew-2025', LW, [['advisory', office('2025-08-04', 7, 10), null, ['2025-08-29', 18, 0], {segments: ['seg-calder-whitebark']},
  'A trail crew is rebuilding switchbacks between Lodgepole Bench and Whitebark Flat on weekdays through Friday, August 29. Expect short waits.']]);
alert('al-calder-rescue-2025', LW, [['closure', ['2025-08-16', 13, 12], null, ['2025-08-17', 10, 0], {segments: ['seg-calder-summit']},
  'Search and rescue in progress: the north ridge of Calder Peak is closed above Calder Saddle until the operation ends.']]);
alert('al-highline-reroute-2026', LW, [['advisory', office('2026-07-06', 9, 14), null, null, {segments: ['seg-granite-benches']},
  'The route across the granite benches between Granite Basin and Copper Lakes now bypasses a slide; follow the new cairns.']]);
alert('al-hollis-lot-2025', LW, [['road', office('2025-09-15', 8, 12), ['2025-09-22', 6, 0], ['2025-09-27', 6, 0], {trailheads: ['th-hollis-falls']},
  'The Hollis Falls Trailhead lot is closed for repaving from Monday, September 22 to Friday, September 26. Park at the Hollis Meadow Trailhead instead.']]);
alert('al-pine-flat-thinning-2025', LW, [['closure', office('2025-10-01', 8, 12), ['2025-10-06', 7, 0], ['2025-10-18', 7, 0],
  {segments: ['seg-pine-flat-north', 'seg-pine-flat-canyon']},
  'Forest thinning: the north and canyon sections of the Pine Flat Loop are closed from Monday, October 6 to Friday, October 17. The south section stays open.']]);
alert('al-hollis-lot-full-2025', LW, [['advisory', office('2025-06-06', 8, 12), null, ['2025-09-07', 18, 0], {trailheads: ['th-hollis-falls']},
  'The Hollis Falls lot fills by 9 am on summer weekends even with timed entry. Arrive at your entry hour.']]);
alert('al-hollis-lot-full-2026', LW, [['advisory', office('2026-06-05', 8, 12), null, ['2026-09-07', 18, 0], {trailheads: ['th-hollis-falls']},
  'Summer weekends at Hollis Falls: timed entry from 8 am to 2 pm, Friday to Sunday. The lot is full by 9.']]);
for (const [d, until] of [['2025-01-06', '2025-03-10'], ['2025-12-12', '2026-03-02'], ['2026-12-14', null]]) {
  alert(`al-hollis-ice-${d.slice(0, 7)}`, LW, [['advisory', office(d, 8, 12), null, until ? [until, 18, 0] : null, {segments: ['seg-hollis-upper']},
    'The stone steps to the Hollis Falls overlook are icy in the mornings. Traction devices recommended.']]);
}

// ---- Tamarack Point State Park ----
for (const [d, days, update] of [['2025-01-12', 2, true], ['2025-02-26', 1, false], ['2025-11-04', 2, false], ['2025-12-04', 1, true], ['2025-12-21', 2, true],
  ['2026-01-03', 2, true], ['2026-01-30', 1, false], ['2026-03-01', 2, false], ['2026-11-23', 2, true], ['2026-12-12', 1, false], ['2026-12-24', 2, false]]) {
  const king = ['2025-12-04', '2026-01-03', '2026-12-24'].includes(d);
  const versions = [['closure', [d, r.int(6, 9), r.int(0, 59)], null, [addDays(d, days), 18, 0], {segments: BEACH},
    king ? `King tides: North Beach, the Sea Arch and Seal Cove are closed through ${longDate(addDays(d, days))}. The bluff trails stay open.`
      : `High surf warning: North Beach, the Sea Arch and Seal Cove are closed through ${longDate(addDays(d, days))}. Stay off the beach and the rocks.`]];
  if (update) versions.push(['closure', [addDays(d, days), r.int(7, 10), r.int(0, 59)], null, [addDays(d, days + 1), 18, 0], {segments: BEACH},
    `Beach closure extended through ${longDate(addDays(d, days + 1))}: the surf is still breaking over the Sea Arch benches.`]);
  alert(`al-surf-${d}`, TP, versions);
}
for (const d of ['2025-01-20', '2025-03-08', '2025-11-26', '2026-01-17', '2026-03-12', '2026-11-15']) {
  alert(`al-sneaker-waves-${d}`, TP, [['advisory', [d, r.int(6, 9), r.int(0, 59)], null, [addDays(d, 3), 18, 0], {segments: BEACH},
    `Sneaker waves through ${longDate(addDays(d, 3))}: long-period swell can run far up the beach without warning. Never turn your back on the ocean.`]]);
}
alert('al-sword-fern-slide-2025', TP, [
  ['closure', ['2025-01-26', 9, 18], null, null, {segments: ['seg-sword-fern-upper']}, 'A slide closed the upper Sword Fern Gulch Trail between the footbridge and Gulch Falls.'],
  ['detour', office('2025-02-10', 9, 15), null, null, {segments: ['seg-sword-fern-upper']},
    'Upper Sword Fern Gulch stays closed. Reach Gulch Falls from above by the Spruce Camp connector and Tamarack Ridge.',
    {detour: {via_segments: ['seg-spruce-gulch', 'seg-ridge-spruce', 'seg-gulch-ridge', 'seg-gulch-switchbacks'], added_distance_mi: 3.1}}],
], [office('2025-04-18', 9, 13), 'The upper Sword Fern Gulch Trail has reopened after slide repairs.']);
alert('al-headland-erosion-2026', TP, [
  ['closure', office('2026-02-06', 8, 14), null, null, {segments: ['seg-headland-cormorant']}, 'Bluff erosion: the trail from Tamarack Headland to Cormorant Rocks is closed.'],
  ['closure', office('2026-03-02', 9, 15), null, null, {segments: ['seg-headland-cormorant']},
    'The Headland to Cormorant Rocks closure continues while a new route is laid out back from the edge.'],
], [office('2026-05-08', 9, 12), 'The Headland to Cormorant Rocks trail has reopened on a new route set back from the cliff.']);
for (const y of ['2025', '2026']) {
  alert(`al-seal-pupping-${y}`, TP, [['closure', office(y + '-02-' + (y === '2025' ? '18' : '17'), 9, 14), [y + '-03-01', 0, 0], [y + '-06-01', 0, 0],
    {segments: ['seg-seal-cove']}, 'Seal Cove is closed from March 1 through May 31 while harbor seals give birth and nurse their pups. The Sea Arch stays open.']]);
}
alert('al-tamarack-parking-2025', TP, [['advisory', office('2025-06-20', 8, 12), null, ['2025-09-02', 18, 0], {trailheads: ['th-tamarack-point']},
  'The Tamarack Point day-use lot fills by 10 am on summer weekends. Use the Dune Trail lot and walk in.']]);
alert('al-tamarack-parking-2026', TP, [['advisory', office('2026-06-19', 8, 12), null, ['2026-09-08', 18, 0], {trailheads: ['th-tamarack-point']},
  'Summer weekends: the day-use lot is full by 10 am. Seal Cove needs a timed-entry permit on Saturdays and Sundays.']]);
alert('al-elk-calving-2026', TP, [['advisory', office('2026-05-12', 9, 15), null, ['2026-06-30', 18, 0], {segments: ['seg-elk-pond', 'seg-elk-pond-overlook', 'seg-elk-meadow-west']},
  'Elk calving season: cows with calves are hidden in the tall grass around the elk pond. Stay on the trail and keep 100 yards away.']]);
for (const [d, until] of [['2025-09-03', '2025-10-15'], ['2026-09-02', '2026-10-15']]) {
  alert(`al-elk-rut-${d.slice(0, 4)}`, TP, [['advisory', office(d, 9, 15), null, [until, 18, 0], {segments: ['seg-elk-meadow-th', 'seg-elk-pond', 'seg-elk-meadow-west']},
    'Elk rut: bull elk are aggressive around Elk Meadow. Give them at least 100 yards and never get between a bull and his herd.']]);
}
alert('al-lighthouse-lot-2025', TP, [['road', office('2025-10-14', 8, 12), ['2025-10-20', 7, 0], ['2025-11-01', 7, 0], {trailheads: ['th-lighthouse']},
  'The Lighthouse lot is closed for repaving from Monday, October 20 to Friday, October 31. Walk in from the Kelp Point lot.']]);
alert('al-sea-arch-stairs-2026', TP, [['closure', office('2026-04-13', 8, 13), null, null, {segments: ['seg-sea-arch']},
  'The Sea Arch stairway is closed for repairs. Seal Cove cannot be reached from the day-use lot.']],
[office('2026-05-22', 9, 12), 'The rebuilt Sea Arch stairway is open.']);
for (const [d, days] of [['2025-09-23', 2], ['2025-10-16', 1], ['2026-09-29', 2], ['2026-10-21', 1]]) {
  alert(`al-ridge-red-flag-${d}`, TP, [['fire_restriction', [d, r.int(6, 9), r.int(0, 59)], null, [addDays(d, days), 20, 0], {segments: RIDGE_TP, trailheads: ['th-ridge-gate']},
    `Red Flag Warning: Tamarack Ridge, the Ridge Fire Road and the Spruce Camp trails are closed through ${longDate(addDays(d, days))}. Coastal trails stay open.`]]);
}
alert('al-tp-windstorm-2025', TP, [['closure', ['2025-11-18', 8, 40], null, null, {segments: ['seg-tamarack-pine', 'seg-gulch-ridge']},
  'Windstorm damage: the Pine Trail and the upper gulch switchbacks are closed until fallen trees are cleared.']],
[office('2025-12-05', 9, 13), 'The Pine Trail and the gulch switchbacks have reopened.']);
alert('al-tp-storm-2026', TP, [['closure', ['2026-01-31', 9, 5], null, null, {segments: ['seg-sword-fern-lower', 'seg-sword-fern-upper']},
  'Storm damage: Sword Fern Gulch is closed with trees down across the trail.']],
[office('2026-02-15', 9, 13), 'Sword Fern Gulch has reopened.']);
alert('al-coast-highway-2025', TP, [['road', office('2025-05-12', 8, 12), ['2025-05-19', 7, 0], ['2025-06-14', 18, 0], {trailheads: ['th-north-beach']},
  'Coast Highway roadwork north of the park: one-way traffic control at the North Beach entrance on weekdays through Friday, June 13.']]);

// ---- Oak Hollow Open Space ----
for (const [d, inches] of RAIN.filter(([, inches]) => inches >= 1.0)) {
  const versions = [['closure', [d, r.int(14, 18), r.int(0, 59)], null, [addDays(d, 2), 16, 0], {segments: OH_TRAILS},
    `Wet-weather closure: Oak Hollow's dirt trails are closed for 48 hours after ${inches.toFixed(1)} inches of rain, through ${longDate(addDays(d, 2))}. The fire roads to Brannock Peak stay open.`]];
  if (inches >= 2.0) versions.push(['closure', [addDays(d, 2), r.int(8, 11), r.int(0, 59)], null, [addDays(d, 3), 16, 0], {segments: OH_TRAILS},
    `Wet-weather closure extended through ${longDate(addDays(d, 3))}: the clay is still too soft on Hollow Ridge and the Madrone Trail.`]);
  alert(`al-oak-wet-${d}`, OH, versions);
}
for (const [d, days, update] of [['2025-06-12', 1, false], ['2025-07-22', 2, true], ['2025-08-29', 1, false], ['2025-09-17', 2, false], ['2025-10-09', 2, true],
  ['2025-10-27', 1, false], ['2026-06-09', 2, false], ['2026-07-07', 1, false], ['2026-10-06', 2, true], ['2026-10-29', 1, false]]) {
  // Closing every gate closes the open space.
  const versions = [['fire_restriction', [d, r.int(5, 8), r.int(0, 59)], null, [addDays(d, days), 20, 0], {trailheads: OH_HEADS},
    `Red Flag Warning: Oak Hollow Open Space is closed through ${longDate(addDays(d, days))}. Gates stay locked until the warning ends.`]];
  if (update) versions.push(['fire_restriction', [addDays(d, days), r.int(6, 9), r.int(0, 59)], null, [addDays(d, days + 1), 20, 0],
    {trailheads: OH_HEADS}, `Red Flag Warning extended: Oak Hollow stays closed through ${longDate(addDays(d, days + 1))}.`]);
  alert(`al-oak-red-flag-${d}`, OH, versions);
}
for (const [y, rattle, ticks] of [['2025', '2025-04-08', '2025-03-18'], ['2026', '2026-04-07', '2026-03-17']]) {
  alert(`al-rattlesnakes-${y}`, OH, [['advisory', office(rattle, 9, 15), null, [y + '-06-30', 18, 0], {segments: ['seg-quarry-rim', 'seg-hawk-hill', 'seg-coyote-chamise', 'seg-coyote-saddle']},
    'Rattlesnakes are out on warm afternoons, especially on the Quarry Rim, Hawk Hill and the Coyote Spring trails. Watch your step and keep dogs leashed.']]);
  alert(`al-ticks-${y}`, OH, [['advisory', office(ticks, 9, 15), null, [y + '-05-31', 18, 0], {segments: ['seg-oak-ridge-climb', 'seg-hawk-bench', 'seg-oak-knoll', 'seg-deer-ridge']},
    'Ticks are active in the tall grass. Stay on the trail and check yourself after your hike.']]);
}
for (const [d, until] of [['2025-11-03', '2026-05-15'], ['2026-11-02', null]]) {
  alert(`al-cattle-${d.slice(0, 4)}`, OH, [['advisory', office(d, 9, 14), null, until ? [until, 18, 0] : null, {segments: ['seg-hawk-bench', 'seg-hawk-hill', 'seg-hawk-ridge']},
    'Cattle are grazing on Hawk Hill through the winter. Close every gate behind you and give cows with calves room.']]);
}
alert('al-mountain-lion-2025', OH, [['advisory', office('2025-08-14', 9, 15), null, ['2025-08-28', 18, 0], {segments: ['seg-madrone-bench', 'seg-madrone-fork', 'seg-coyote-madrone']},
  'A mountain lion was seen near the Madrone fork at dusk. Hike in groups and keep children close.']]);
alert('al-quarry-bridge-2025', OH, [['closure', office('2025-09-08', 8, 12), null, null, {segments: ['seg-quarry-rim']},
  'The footbridge on the Quarry Rim Trail is being replaced. The rim section is closed; walk the Quarry Loop in reverse to the overlook.']],
[office('2025-10-03', 9, 12), 'The new Quarry Rim footbridge is open.']);
alert('al-brannock-grading-2026', OH, [['advisory', office('2026-05-04', 8, 12), null, ['2026-05-31', 18, 0], {segments: OH_ROADS},
  'The Brannock Peak fire road was graded; the surface is loose and slippery on the steep pitches.']]);
for (const [d, until] of [['2025-02-04', '2025-03-01'], ['2026-02-03', '2026-02-28']]) {
  alert(`al-creekside-ford-${d.slice(0, 4)}`, OH, [['advisory', office(d, 8, 12), null, [until, 18, 0], {segments: ['seg-creekside-upper']},
    'The Creekside Trail stepping stones are under water. Expect to wade Hollow Creek or turn back at the ford.']]);
}
alert('al-hawk-gate-2025', OH, [['road', office('2025-07-14', 8, 12), null, ['2025-07-19', 7, 0], {trailheads: ['th-hawk-hill']},
  'Hawk Hill Road is closed at the cattle guard through Friday, July 18 for culvert repairs.']]);
alert('al-madrone-parking-2026', OH, [['advisory', office('2026-03-01', 9, 14), null, null, {trailheads: ['th-madrone-gate']},
  'New parking limits on Madrone Lane: weekend parking for trail users is on the north side only.']]);

// ---- Updates to the alerts above, and smaller notices ----
function more(alert_id, type, issued, from, until, cov, summary, extra = {}) {
  const a = alerts.find(x => x.alert_id === alert_id), last = a.versions[a.versions.length - 1];
  const v = {version: a.versions.length + 1, type, issued_at: T(issued), effective_from: from ? T(from) : last.effective_from,
    effective_until: until === undefined ? last.effective_until : until ? T(until) : null, covers: covers(cov ?? last.covers), detour: extra.detour ?? null,
    summary, cancels_permits: false};
  if (Date.parse(v.issued_at) <= Date.parse(last.issued_at) || (a.lift && Date.parse(a.lift.lifted_at) < Date.parse(v.issued_at))) throw Error('update out of order: ' + alert_id);
  a.versions.push(v);
}
for (const y of ['2025', '2026']) {
  more(`al-seal-pupping-${y}`, 'closure', office(y + '-04-1' + (y === '2025' ? '4' : '3'), 9, 15), null, undefined, null,
    `Seal Cove pupping update: rangers counted ${y === '2025' ? 41 : 36} pups this week. The cove stays closed through May 31.`);
  more(`al-rattlesnakes-${y}`, 'advisory', office(y + '-05-1' + (y === '2025' ? '9' : '8'), 9, 15), null, undefined, null,
    'Rattlesnake update: several sightings on the Quarry Rim and Coyote Spring trails this week. Leash dogs and stay on the trail.');
  more(`al-elk-rut-${y}`, 'advisory', office(y + '-09-2' + (y === '2025' ? '2' : '1'), 9, 15), null, undefined, null,
    'Elk rut update: a bull elk has charged hikers near the elk pond. The Elk Meadow Loop east side is best avoided at dawn and dusk.');
  more(`al-tamarack-parking-${y}`, 'advisory', office(y + '-07-0' + (y === '2025' ? '7' : '6'), 8, 12), null, undefined, null,
    'Fourth of July weekend crowds: the day-use and Dune Trail lots were full by 9 am. Arrive early or come on a weekday.');
}
more('al-cattle-2025', 'advisory', office('2026-02-09', 9, 14), null, undefined, {segments: ['seg-deer-ridge', 'seg-deer-coyote', 'seg-saddle-deer']},
  'Cattle update: the herd has moved from Hawk Hill to the Deer Flat pasture. Close the Deer Flat gates behind you.');
more('al-elk-calving-2026', 'advisory', office('2026-06-02', 9, 15), null, undefined, null,
  'Elk calving update: a cow elk charged a visitor near the elk pond. Keep well back from the tall grass east of the pond.');
more('al-ashby-ford-2026', 'advisory', office('2026-06-18', 9, 15), null, ['2026-07-05', 18, 0], null,
  'Ashby Creek ford update: thigh deep after warm afternoons; cross before 10 am and unbuckle your hip belt.');
more('al-ashby-divide-snow-2025', 'advisory', office('2025-06-30', 9, 14), null, undefined, {segments: ['seg-ashby-divide', 'seg-divide-notch', 'seg-notch-larkspur']},
  'Snow advisory update: the talus below Ashby Divide is clear; steep snow remains on the crest and the north side toward Larkspur Pass.');
more('al-ashby-divide-snow-2026', 'advisory', office('2026-06-12', 9, 14), null, undefined, {segments: ['seg-divide-notch', 'seg-notch-larkspur']},
  'Snow advisory update: snow is left only on the crest between Ashby Divide and Larkspur Pass.');
more('al-smoke-2025', 'advisory', office('2025-08-27', 8, 11), null, undefined, null,
  'Smoke update: air quality reached unhealthy levels on the Calder Peak Trail on Tuesday afternoon. Mornings have been clearer.');
more('al-smoke-2025', 'advisory', office('2025-09-08', 8, 11), null, ['2025-09-15', 18, 0], null,
  'Smoke update: the air has cleared since the weekend rain over the Cedar Fire. This advisory ends Monday, September 15.');
more('al-windstorm-2026', 'closure', office('2026-12-03', 8, 14), null, null, null,
  'Windstorm update: crews counted more than 60 trees down on Granite Creek. The closures stay in place until the spring assessment.');
more('al-notch-fire-2026', 'closure', ['2026-09-24', 8, 10], null, ['2026-10-09', 23, 59], null,
  'Notch Fire update: the fire is 80% contained. Bristlecone Ridge stays closed while crews patrol the burned area.');
for (const id of ['al-sneaker-waves-2025-01-20', 'al-sneaker-waves-2025-11-26', 'al-sneaker-waves-2026-03-12']) {
  const d = id.slice(-10);
  more(id, 'advisory', [addDays(d, 3), r.int(6, 9), r.int(0, 59)], null, [addDays(d, 5), 18, 0], null,
    `Sneaker wave advisory extended through ${longDate(addDays(d, 5))} as a second swell arrives.`);
}
for (const id of ['al-surf-2025-02-26', 'al-surf-2025-11-04', 'al-surf-2026-01-30']) {
  const a = alerts.find(x => x.alert_id === id), end = a.versions[0].effective_until.slice(0, 10);
  more(id, 'closure', [end, r.int(7, 10), r.int(0, 59)], null, [addDays(end, 1), 18, 0], null,
    `Beach closure extended through ${longDate(addDays(end, 1))}: waves are still reaching the base of the bluff.`);
}
for (const [d] of RAIN.filter(([, inches]) => inches >= 1.5 && inches < 2.0)) {
  more(`al-oak-wet-${d}`, 'closure', [addDays(d, 2), r.int(8, 11), r.int(0, 59)], null, [addDays(d, 3), 16, 0], null,
    `Wet-weather closure extended through ${longDate(addDays(d, 3))} on the Madrone Trail and Hollow Ridge; the Quarry Loop has reopened.`,
    {});
}
for (const id of ['al-oak-red-flag-2025-06-12', 'al-oak-red-flag-2025-08-29', 'al-oak-red-flag-2026-06-09']) {
  const a = alerts.find(x => x.alert_id === id), end = a.versions[0].effective_until.slice(0, 10);
  more(id, 'fire_restriction', [end, r.int(6, 9), r.int(0, 59)], null, [addDays(end, 1), 20, 0], null,
    `Red Flag Warning extended: Oak Hollow stays closed through ${longDate(addDays(end, 1))}.`);
}
for (const id of ['al-lightning-2025-07-29', 'al-lightning-2026-07-01']) {
  const a = alerts.find(x => x.alert_id === id), end = a.versions[0].effective_until.slice(0, 10);
  more(id, 'advisory', [end, r.int(7, 9), r.int(0, 59)], null, [addDays(end, 2), 20, 0], null,
    `Thunderstorms continue through ${longDate(addDays(end, 2))}. Lightning struck near Larkspur Pass on ${dayName(end)} afternoon.`);
}
alert('al-dune-boardwalk-2025', TP, [['closure', office('2025-04-03', 8, 13), ['2025-04-07', 7, 0], null, {segments: ['seg-dune-trail']},
  'The Dune Trail boardwalk is closed for repairs from Monday, April 7. Walk North Beach to reach the day-use lot.']],
[office('2025-05-02', 9, 12), 'The rebuilt Dune Trail boardwalk is open.']);
for (const [d, until] of [['2025-06-27', '2025-08-31'], ['2026-06-30', '2026-08-31']]) {
  alert(`al-tidepools-${d.slice(0, 4)}`, TP, [['advisory', office(d, 9, 14), null, [until, 18, 0], {segments: ['seg-sea-arch', 'seg-seal-cove']},
    'Minus tides draw crowds to the Seal Cove tide pools. Step on bare rock only and leave every animal where you find it.']]);
}
alert('al-kelp-lot-2026', TP, [['road', office('2026-10-05', 8, 12), ['2026-10-12', 7, 0], ['2026-10-24', 7, 0], {trailheads: ['th-kelp-point']},
  'The Kelp Point lot is closed for paving from Monday, October 12 to Friday, October 23. Walk in from the Lighthouse lot.']]);
alert('al-hollis-breakins-2025', LW, [['advisory', office('2025-10-20', 9, 14), null, ['2025-12-31', 18, 0], {trailheads: ['th-hollis-falls', 'th-hollis-meadow']},
  'Car break-ins at the Hollis Falls and Hollis Meadow lots. Take valuables with you.']]);
alert('al-calder-road-2025', LW, [['advisory', office('2025-09-04', 8, 12), null, ['2025-11-03', 7, 0], {trailheads: ['th-calder-peak', 'th-bristlecone']},
  'Calder Peak Road is washboarded above the Bristlecone turnout. Allow extra time; low cars should go slowly.']]);
alert('al-larkspur-outlet-2026', LW, [['advisory', office('2026-06-12', 9, 14), null, ['2026-07-02', 18, 0], {segments: ['seg-lakes-climb']},
  'The outlet crossing below the lower Larkspur Lake is running high with snowmelt. Cross on the logs upstream.']]);
alert('al-ashby-algae-2026', LW, [['advisory', office('2026-08-19', 9, 14), null, ['2026-09-30', 18, 0], {segments: ['seg-lower-ashby'], zones: ['zone-ashby-lakes']},
  'A blue-green algae bloom has been confirmed in Lower Ashby Lake. Do not drink lake water even if filtered, and keep dogs out of the water.']]);
alert('al-oak-squirrels-2025', OH, [['advisory', office('2025-05-14', 9, 14), null, ['2025-07-31', 18, 0], {segments: ['seg-oak-knoll']},
  'Ground squirrel burrows have undercut the Oak Knoll Trail in places. Watch your footing.']]);
alert('al-brannock-towers-2026', OH, [['closure', office('2026-03-04', 8, 13), ['2026-03-09', 7, 0], ['2026-03-28', 7, 0], {segments: ['seg-brannock-summit']},
  'Radio tower work: the last mile to Brannock Peak is closed from Monday, March 9 to Friday, March 27. Brannock Saddle stays open.']]);
for (const [d, until] of [['2025-11-30', '2026-01-05'], ['2026-11-29', '2027-01-04']]) {
  alert(`al-oak-winter-hours-${d.slice(0, 4)}`, OH, [['advisory', office(d, 9, 14), null, [until, 7, 0], {trailheads: OH_HEADS},
    'Winter hours: Oak Hollow gates close at 4:30 pm until the new year. Cars left after closing are locked in.']]);
}
alert('al-hawk-grazing-end-2026', OH, [['advisory', office('2026-09-15', 9, 14), null, ['2026-10-31', 18, 0], {segments: ['seg-hawk-bench', 'seg-hawk-hill']},
  'Fire-fuel grazing on Hawk Hill ends this month; temporary electric fences are being removed. Do not touch the wires until the signs come down.']]);

module.exports = {alerts};
