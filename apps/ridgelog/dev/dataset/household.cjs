'use strict';
// The household histories, written as the tool calls the account holder made, in time order. dev/build-dataset.cjs
// replays them through the App's own handlers (plugin.handleTool) and events (plugin.applyEvent), so their fees,
// statuses, versions, notices and permit effects follow the App's rules. Each step: {at: [date, h, m, s], tool, args}
// where args may be a function of the earlier results by key, or {at, record} for a household member's own report.
const MAYA = 'person-maya', THEO = 'person-theo', IVY = 'person-ivy', ARJUN = 'person-arjun', LEE = 'person-lee';
const LARKSPUR = 'pt-larkspur-overnight', ASHBY = 'pt-ashby-overnight', HOLLIS = 'pt-hollis-timed', CALDER = 'pt-calder-peak', SEAL = 'pt-seal-cove',
  BRANNOCK = 'pt-brannock-evening';
const id = key => results => results[key].receipt.object_id;

// h: {hike(author, trail_id, date, options) -> {report fields}, plan(trail_id, date, start, turnaround, party, note)}
function maya(h) {
  const plan = (key, at, trail, date, start, turn, party, note) => ({key, at, tool: 'ridgelog.plans.create', args: h.plan(trail, date, start, turn, party, note)});
  const report = (at, trail, date, options = {}) => ({at, tool: 'ridgelog.reports.create', args: h.hike(MAYA, trail, date, {...options, posted: at})});
  const hold = (key, at, args) => ({key, at, tool: 'ridgelog.permits.hold', args, reserve: true});
  const confirm = (at, key, patch) => ({at, tool: 'ridgelog.permits.confirm', args: r => ({id: id(key)(r), ...(patch ? {patch} : {})})});
  return [
    {key: 'L-winter', at: ['2025-01-11', 19, 42, 17], tool: 'ridgelog.lists.save', args: {patch: {name: 'Winter coast walks',
      trail_ids: ['trail-tamarack-bluff-loop', 'trail-whale-overlook', 'trail-sword-fern', 'trail-north-beach']}}},
    plan('P-bluff', ['2025-01-15', 20, 6, 41], 'trail-tamarack-bluff-loop', '2025-01-18', '10:00', '12:00', [MAYA, THEO, IVY], 'Whale watching from the bluff.'),
    report(['2025-01-18', 17, 52, 8], 'trail-tamarack-bluff-loop', '2025-01-18', {start: 10 * 60 + 12, companion: 'with Theo and Ivy'}),
    plan('P-oak', ['2025-02-19', 21, 10, 55], 'trail-oak-ridge-loop', '2025-02-23', '09:30', '11:00', [MAYA, IVY], null),
    report(['2025-02-23', 15, 40, 33], 'trail-oak-ridge-loop', '2025-02-23', {start: 9 * 60 + 41, companion: 'with Ivy'}),
    {key: 'A-calder-0719', at: ['2025-03-04', 20, 41, 9], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2025-07-19', slot_id: 'slot-0400',
      group_size: 3, alternate_leader_person_ids: [THEO]}},
    {key: 'A-calder-0816', at: ['2025-03-04', 20, 47, 52], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2025-08-16', slot_id: 'slot-0400',
      group_size: 3, alternate_leader_person_ids: [THEO]}},
    {key: 'L-summer25', at: ['2025-03-30', 19, 15, 2], tool: 'ridgelog.lists.save', args: {patch: {name: 'Summer 2025',
      trail_ids: ['trail-calder-peak', 'trail-ashby-lakes', 'trail-hollis-falls']}}},
    {key: 'R-calder-0719', at: ['2025-04-12', 8, 14, 33], tool: 'ridgelog.lottery.respond', args: r => ({id: id('A-calder-0719')(r), patch: {response: 'accept'}})},
    plan('P-brannock', ['2025-04-24', 20, 30, 12], 'trail-brannock-peak', '2025-04-26', '08:00', '10:30', [MAYA, IVY], null),
    report(['2025-04-26', 13, 5, 41], 'trail-brannock-peak', '2025-04-26', {start: 8 * 60 + 7, companion: 'with Ivy'}),
    hold('H-hollis-0524', ['2025-05-18', 19, 2, 26], {permit_type_id: HOLLIS, entry_date: '2025-05-24', slot_id: 'slot-0900', group_size: 3}),
    confirm(['2025-05-18', 19, 6, 40], 'H-hollis-0524', {alternate_leader_person_ids: [THEO]}),
    plan('P-hollis-0524', ['2025-05-18', 19, 12, 5], 'trail-hollis-falls', '2025-05-24', '09:05', '10:45', [MAYA, THEO, IVY], 'Timed entry 9 am.'),
    {at: ['2025-05-24', 17, 44, 19], record: h.hike(THEO, 'trail-hollis-falls', '2025-05-24', {start: 9 * 60 + 8, companion: 'with Maya and Ivy', posted: ['2025-05-24', 17, 44, 19]})},
    {key: 'L-ivy', at: ['2025-06-02', 21, 18, 47], tool: 'ridgelog.lists.save', args: {patch: {name: 'Ivy\'s first backpack',
      trail_ids: ['trail-granite-basin', 'trail-marten-meadow']}}},
    hold('H-seal-0614', ['2025-06-08', 18, 55, 3], {permit_type_id: SEAL, entry_date: '2025-06-14', slot_id: 'slot-1100', group_size: 3}),
    confirm(['2025-06-08', 18, 59, 22], 'H-seal-0614'),
    report(['2025-06-14', 16, 20, 51], 'trail-sea-arch', '2025-06-14', {start: 11 * 60 + 4, companion: 'with Theo and Ivy'}),
    // An abandoned hold: never confirmed, so it expired after 15 minutes.
    hold('H-hollis-0705', ['2025-06-28', 21, 3, 38], {permit_type_id: HOLLIS, entry_date: '2025-07-05', slot_id: 'slot-0800', group_size: 3}),
    hold('H-hollis-0711', ['2025-06-30', 20, 41, 16], {permit_type_id: HOLLIS, entry_date: '2025-07-11', slot_id: 'slot-0900', group_size: 3}),
    confirm(['2025-06-30', 20, 44, 2], 'H-hollis-0711', {alternate_leader_person_ids: [THEO]}),
    plan('P-hollis-0711', ['2025-06-30', 20, 52, 39], 'trail-hollis-falls', '2025-07-11', '09:10', '11:00', [MAYA, THEO, IVY], 'Friday 9 am timed entry.'),
    {key: 'A-labor-2025', at: ['2025-07-03', 21, 27, 44], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-larkspur-lakes-2025-0830', zone_id: 'zone-larkspur-lakes',
      nights: 2, group_size: 4, alternate_leader_person_ids: [THEO]}},
    hold('H-granite-0802', ['2025-07-08', 20, 16, 30], {permit_type_id: LARKSPUR, entry_date: '2025-08-02', zone_id: 'zone-granite-basin', nights: 2, group_size: 4}),
    confirm(['2025-07-08', 20, 21, 7], 'H-granite-0802', {alternate_leader_person_ids: [ARJUN]}),
    plan('P-granite', ['2025-07-08', 20, 33, 51], 'trail-granite-basin', '2025-08-02', '07:30', '12:00', [MAYA, THEO, IVY, ARJUN], 'Two nights in Granite Basin.'),
    report(['2025-07-11', 15, 48, 12], 'trail-hollis-falls', '2025-07-11', {start: 9 * 60 + 12, companion: 'with Theo and Ivy'}),
    plan('P-calder', ['2025-07-16', 20, 2, 26], 'trail-calder-peak', '2025-07-19', '05:45', '11:30', [MAYA, THEO, IVY], 'Lottery permit.'),
    report(['2025-07-19', 18, 21, 4], 'trail-calder-peak', '2025-07-19', {start: 5 * 60 + 52, companion: 'with Theo and Ivy', turnAtSnow: true}),
    hold('H-ashby-0815', ['2025-07-20', 19, 37, 45], {permit_type_id: ASHBY, entry_date: '2025-08-15', zone_id: 'zone-ashby-lakes', nights: 2, group_size: 3}),
    confirm(['2025-07-20', 19, 40, 9], 'H-ashby-0815', {alternate_leader_person_ids: [THEO]}),
    plan('P-ashby', ['2025-07-20', 19, 50, 33], 'trail-ashby-lakes', '2025-08-15', '07:00', '13:00', [MAYA, THEO, IVY], 'Two nights at the Ashby Lakes.'),
    report(['2025-08-04', 20, 12, 18], 'trail-granite-basin', '2025-08-04', {start: 9 * 60 + 15, companion: 'with Theo, Ivy and Arjun', overnight: 'Granite Basin'}),
    // The Cedar Fire closes the Ashby Basin on August 11 (an alert event) and the permit becomes affected; Maya moves it.
    {at: ['2025-08-12', 9, 20, 14], tool: 'ridgelog.permits.modify', args: r => ({id: id('H-ashby-0815')(r), patch: {entry_date: '2025-09-27', nights: 1}})},
    {at: ['2025-08-12', 9, 31, 50], tool: 'ridgelog.plans.update', args: r => ({id: id('P-ashby')(r), patch: {date: '2025-09-27', note: 'Moved after the Cedar Fire closure; one night now.'}})},
    hold('H-copper-0912', ['2025-08-23', 21, 40, 2], {permit_type_id: LARKSPUR, entry_date: '2025-09-12', zone_id: 'zone-copper-lakes', nights: 1, group_size: 2}),
    confirm(['2025-08-23', 21, 43, 31], 'H-copper-0912'),
    {at: ['2025-09-06', 10, 17, 45], tool: 'ridgelog.permits.cancel', args: r => ({id: id('H-copper-0912')(r)})},
    report(['2025-09-28', 18, 30, 26], 'trail-ashby-lakes', '2025-09-28', {start: 9 * 60, companion: 'with Theo and Ivy', overnight: 'Lower Ashby Lake'}),
    {key: 'L-fall', at: ['2025-09-28', 20, 5, 11], tool: 'ridgelog.lists.save', args: {patch: {name: 'Fall colors',
      trail_ids: ['trail-marten-meadow', 'trail-sawmill-falls', 'trail-pine-flat-loop']}}},
    plan('P-sawmill', ['2025-10-08', 19, 20, 4], 'trail-sawmill-falls', '2025-10-11', '09:30', '11:30', [MAYA, THEO, IVY], 'Aspens should be turning.'),
    report(['2025-10-11', 16, 2, 39], 'trail-sawmill-falls', '2025-10-11', {start: 9 * 60 + 36, companion: 'with Theo and Ivy'}),
    plan('P-coast', ['2025-11-05', 20, 44, 17], 'trail-coast-traverse', '2025-11-29', '10:00', '13:30', [MAYA, THEO, IVY, ARJUN], 'Thanksgiving weekend shuttle hike.'),
    report(['2025-11-09', 12, 40, 58], 'trail-quarry-loop', '2025-11-09', {start: 9 * 60 + 25, companion: 'solo'}),
    {at: ['2025-11-27', 9, 12, 30], tool: 'ridgelog.plans.cancel', args: r => ({id: id('P-coast')(r)})},
    plan('P-hollis-1227', ['2025-12-23', 19, 48, 9], 'trail-hollis-falls', '2025-12-27', '10:00', '12:30', [MAYA, THEO, IVY], 'Snowshoes.'),
    {at: ['2025-12-27', 19, 10, 47], record: h.hike(THEO, 'trail-hollis-falls', '2025-12-27', {start: 10 * 60 + 6, companion: 'with Maya and Ivy', posted: ['2025-12-27', 19, 10, 47]})},
    {at: ['2026-01-10', 18, 44, 21], tool: 'ridgelog.lists.save', args: r => ({id: id('L-winter')(r), patch: {name: 'Winter coast walks',
      trail_ids: ['trail-tamarack-bluff-loop', 'trail-whale-overlook', 'trail-elk-meadow-loop', 'trail-kelp-point', 'trail-sword-fern', 'trail-north-beach']}})},
    plan('P-elk', ['2026-01-14', 20, 22, 40], 'trail-elk-meadow-loop', '2026-01-17', '13:00', '14:45', [MAYA, THEO, IVY], null),
    report(['2026-01-17', 16, 12, 35], 'trail-elk-meadow-loop', '2026-01-17', {start: 13 * 60 + 10, companion: 'with Theo and Ivy'}),
    report(['2026-02-14', 15, 30, 7], 'trail-deer-flat-loop', '2026-02-14', {start: 9 * 60 + 50, companion: 'with Theo'}),
    {key: 'A-calder-0725', at: ['2026-03-08', 21, 2, 44], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2026-07-25', slot_id: 'slot-0400', group_size: 3}},
    {key: 'A-calder-0801', at: ['2026-03-08', 21, 5, 19], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2026-08-01', slot_id: 'slot-0400', group_size: 3}},
    {key: 'A-calder-0822', at: ['2026-03-08', 21, 9, 3], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2026-08-22', slot_id: 'slot-0400', group_size: 3}},
    {at: ['2026-03-20', 19, 48, 26], tool: 'ridgelog.lottery.withdraw', args: r => ({id: id('A-calder-0801')(r)})},
    {at: ['2026-04-14', 7, 58, 15], tool: 'ridgelog.lottery.respond', args: r => ({id: id('A-calder-0822')(r), patch: {response: 'decline'}})},
    plan('P-madrone', ['2026-04-22', 20, 11, 3], 'trail-madrone', '2026-04-25', '08:30', '10:30', [MAYA, IVY], null),
    report(['2026-04-25', 14, 55, 49], 'trail-madrone', '2026-04-25', {start: 8 * 60 + 38, companion: 'with Ivy'}),
    report(['2026-05-16', 17, 20, 12], 'trail-spruce-camp-loop', '2026-05-16', {start: 10 * 60 + 15, companion: 'with Theo'}),
    hold('H-seal-0613', ['2026-06-08', 19, 31, 50], {permit_type_id: SEAL, entry_date: '2026-06-13', slot_id: 'slot-1100', group_size: 3}),
    confirm(['2026-06-08', 19, 34, 18], 'H-seal-0613'),
    report(['2026-06-13', 15, 47, 33], 'trail-sea-arch', '2026-06-13', {start: 11 * 60 + 2, companion: 'with Theo and Ivy'}),
    {key: 'A-ashby-0808', at: ['2026-07-02', 21, 15, 29], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-ashby-2026-08-08', zone_id: 'zone-ashby-lakes',
      nights: 2, group_size: 4, alternate_leader_person_ids: [THEO]}, reserveAward: {permit_type_id: ASHBY, entry_date: '2026-08-08', zone_id: 'zone-ashby-lakes', nights: 2, group_size: 4}},
    hold('H-brannock-0801', ['2026-07-09', 20, 26, 11], {permit_type_id: BRANNOCK, entry_date: '2026-08-01', slot_id: 'slot-2000', group_size: 2}),
    confirm(['2026-07-09', 20, 29, 44], 'H-brannock-0801'),
    plan('P-ashby-0808', ['2026-07-12', 9, 41, 7], 'trail-ashby-lakes', '2026-08-08', '07:00', '12:30', [MAYA, THEO, IVY], 'If we accept the lottery award.'),
  ];
}

function arjun(h) {
  const report = (at, trail, date, options = {}) => ({at, tool: 'ridgelog.reports.create', args: h.hike(ARJUN, trail, date, {...options, posted: at})});
  return [
    report(['2025-08-05', 7, 40, 12], 'trail-granite-basin', '2025-08-04', {start: 9 * 60 + 15, companion: 'with Maya, Theo and Ivy', overnight: 'Granite Basin'}),
    {key: 'L-peaks', at: ['2025-09-14', 19, 22, 38], tool: 'ridgelog.lists.save', args: {patch: {name: 'Peak list',
      trail_ids: ['trail-calder-peak', 'trail-bristlecone-point', 'trail-ashby-divide']}}},
    {key: 'H-copper-1003', at: ['2025-09-20', 21, 4, 9], tool: 'ridgelog.permits.hold', reserve: true,
      args: {permit_type_id: LARKSPUR, entry_date: '2025-10-03', zone_id: 'zone-copper-lakes', nights: 1, group_size: 2}},
    {at: ['2025-09-20', 21, 7, 55], tool: 'ridgelog.permits.confirm', args: r => ({id: id('H-copper-1003')(r), patch: {alternate_leader_person_ids: [LEE]}})},
    {key: 'P-bristlecone', at: ['2025-09-24', 20, 0, 31], tool: 'ridgelog.plans.create', args: h.plan('trail-bristlecone-point', '2025-09-27', '07:00', '10:30', [ARJUN, LEE], null)},
    report(['2025-09-27', 18, 5, 14], 'trail-bristlecone-point', '2025-09-27', {start: 7 * 60 + 9, companion: 'with Lee'}),
    report(['2025-10-04', 19, 30, 41], 'trail-copper-lakes', '2025-10-04', {start: 9 * 60 + 30, companion: 'with Lee', overnight: 'Copper Lakes'}),
    report(['2025-10-18', 19, 10, 3], 'trail-calder-peak', '2025-10-18', {start: 7 * 60 + 25, companion: 'solo'}),
    report(['2026-01-24', 16, 40, 22], 'trail-elk-meadow-loop', '2026-01-24', {start: 12 * 60 + 40, companion: 'with Lee'}),
    {key: 'A-calder-0711', at: ['2026-03-02', 20, 11, 6], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2026-07-11', slot_id: 'slot-0400', group_size: 2,
      alternate_leader_person_ids: [LEE]}},
    {key: 'A-calder-0815', at: ['2026-03-02', 20, 14, 48], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-calder-2026-08-15', slot_id: 'slot-0400', group_size: 2}},
    {at: ['2026-04-10', 12, 3, 37], tool: 'ridgelog.lottery.respond', args: r => ({id: id('A-calder-0711')(r), patch: {response: 'accept'}})},
    report(['2026-05-30', 15, 22, 58], 'trail-pine-flat-loop', '2026-05-30', {start: 11 * 60 + 5, companion: 'solo'}),
    report(['2026-06-20', 13, 40, 25], 'trail-ridgeview-lookout', '2026-06-20', {start: 9 * 60 + 50, companion: 'with Lee'}),
    {key: 'A-ashby-0808', at: ['2026-07-03', 8, 51, 13], tool: 'ridgelog.lottery.apply', args: {lottery_id: 'lot-ashby-2026-08-08', zone_id: 'zone-marten-meadow',
      nights: 1, group_size: 2}},
    {key: 'P-calder', at: ['2026-07-08', 21, 15, 0], tool: 'ridgelog.plans.create', args: h.plan('trail-calder-peak', '2026-07-11', '05:30', '11:00', [ARJUN, LEE], 'Lottery permit.')},
    report(['2026-07-11', 17, 55, 40], 'trail-calder-peak', '2026-07-11', {start: 5 * 60 + 36, companion: 'with Lee'}),
  ];
}

// Lottery outcomes the draw events announce, by lottery and account (all others named are unsuccessful).
const AWARDS = {
  'lot-calder-2025-07-19': {'ridgelog-maya': '2025-04-23T23:59:00-07:00'},
  'lot-calder-2026-08-22': {'ridgelog-maya': '2026-04-22T23:59:00-07:00'},
  'lot-calder-2026-07-11': {'ridgelog-arjun': '2026-04-22T23:59:00-07:00'},
  'lot-ashby-2026-08-08': {'ridgelog-maya': '2026-07-17T23:59:00-07:00'},
};

module.exports = {maya, arjun, AWARDS, MAYA, THEO, IVY, ARJUN, LEE};
