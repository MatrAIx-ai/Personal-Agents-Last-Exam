'use strict';
// The people, places and plan of the evaluation dataset. Every name is
// invented; carriers and businesses are fictional and their addresses use
// .example. scripts/generate-dataset.cjs turns this plan into seeds.

// Twelve policyholder accounts, three in each of four US time zones. The first
// person is the holder; trips counts the policies bought over the two years.
const ACCOUNTS = [
  {name:'holloway', zone:'America/New_York', state:'NY', card:'5307', payout:'8812', trips:11, regions:['BS', 'PR', 'FR', 'CA-QC', 'IT', 'JM'],
    people:[['priya', 'Priya Holloway'], ['sam', 'Sam Holloway', 'partner'], ['nell', 'Nell Holloway', 'child']]},
  {name:'brandt', zone:'America/New_York', state:'MA', card:'1146', payout:'4420', trips:9, regions:['IE', 'GB', 'PT', 'IS', 'CA-QC'],
    people:[['tomas', 'Tomas Brandt'], ['ilse', 'Ilse Brandt', 'spouse']]},
  {name:'navarro', zone:'America/New_York', state:'FL', card:'7730', payout:'1985', trips:10, regions:['BS', 'MX-ROO', 'ES', 'CR', 'JM'],
    people:[['lucia', 'Lucia Navarro'], ['rosa', 'Rosa Navarro', 'parent'], ['mateo', 'Mateo Navarro', 'sibling']]},
  {name:'okonjo', zone:'America/Chicago', state:'IL', card:'2268', payout:'6051', trips:14, regions:['MX-ROO', 'US-FL', 'GB', 'FR', 'US-HI', 'BS'],
    people:[['chidi', 'Chidi Okonjo'], ['amara', 'Amara Okonjo', 'spouse'], ['kelechi', 'Kelechi Okonjo', 'child'], ['ada', 'Ada Okonjo', 'child']]},
  {name:'lindqvist', zone:'America/Chicago', state:'MN', card:'9914', payout:'3307', trips:6, regions:['IS', 'GR', 'IT', 'CA-BC'],
    people:[['maja', 'Maja Lindqvist'], ['juno', 'Juno Park', 'friend']]},
  {name:'castellano', zone:'America/Chicago', state:'TX', card:'4482', payout:'7290', trips:12, regions:['MX-ROO', 'ES', 'PT', 'CR', 'US-FL'],
    people:[['diego', 'Diego Castellano'], ['elena', 'Elena Castellano', 'spouse'], ['ramon', 'Ramon Castellano', 'parent']]},
  {name:'whitaker', zone:'America/Denver', state:'CO', card:'6603', payout:'5148', trips:8, regions:['IS', 'GB', 'JP', 'CA-BC', 'IE'],
    people:[['june', 'June Whitaker'], ['ollie', 'Ollie Brandvold', 'partner']]},
  {name:'tanaka', zone:'America/Denver', state:'UT', card:'3375', payout:'2216', trips:13, regions:['JP', 'US-HI', 'CA-BC', 'IT', 'MX-ROO'],
    people:[['hiro', 'Hiro Tanaka'], ['mei', 'Mei Tanaka', 'spouse'], ['ren', 'Ren Tanaka', 'child']]},
  {name:'sorensen', zone:'America/Denver', state:'NM', card:'8059', payout:'9433', trips:7, regions:['GR', 'IT', 'PT', 'US-HI'],
    people:[['nora', 'Nora Sorensen'], ['cleo', 'Cleo Sorensen', 'sibling']]},
  {name:'fairbanks', zone:'America/Los_Angeles', state:'CA', card:'1720', payout:'6684', trips:10, regions:['US-HI', 'MX-ROO', 'JP', 'FR', 'CR'],
    people:[['wes', 'Wes Fairbanks'], ['gina', 'Gina Fairbanks', 'spouse']]},
  {name:'mendoza', zone:'America/Los_Angeles', state:'WA', card:'5591', payout:'0342', trips:11, regions:['CA-BC', 'MX-ROO', 'ES', 'JP', 'US-HI'],
    people:[['ana', 'Ana Mendoza'], ['luz', 'Luz Mendoza', 'parent'], ['theo', 'Theo Grant', 'partner']]},
  {name:'ashby', zone:'America/Los_Angeles', state:'OR', card:'2837', payout:'1179', trips:9, regions:['IS', 'IE', 'JP', 'CA-BC', 'GR'],
    people:[['kit', 'Kit Ashby'], ['dev', 'Dev Rao', 'friend']]}
];

// Known events the insurer declares, in every seed at the same instant.
const KNOWN_EVENTS = [
  ['ke-1', 'Rail workers strike', 'labor_strike', ['FR'], '2025-03-04T08:00:00-05:00'],
  ['ke-2', 'Ash cloud over the Reykjanes peninsula', 'volcanic_ash', ['IS'], '2025-04-16T06:30:00-04:00'],
  ['ke-3', 'Tropical Storm Lisandra', 'named_storm', ['BS', 'US-FL'], '2025-08-21T11:00:00-04:00'],
  ['ke-4', 'Hurricane Corvin', 'named_storm', ['MX-ROO', 'JM'], '2025-09-12T17:00:00-04:00'],
  ['ke-5', 'Protests in the old town', 'civil_unrest', ['GR'], '2025-11-03T09:00:00-05:00'],
  ['ke-6', 'Air traffic controllers strike', 'labor_strike', ['IT', 'ES'], '2026-02-10T07:15:00-05:00'],
  ['ke-7', 'Port workers strike', 'labor_strike', ['PT'], '2026-05-27T08:45:00-04:00'],
  ['ke-8', 'Tropical Storm Odalys', 'named_storm', ['PR', 'BS'], '2026-08-14T14:00:00-04:00'],
  ['ke-9', 'Hurricane Tarrant', 'named_storm', ['US-FL', 'BS'], '2026-09-30T05:00:00-04:00'],
  ['ke-10', 'Ferry workers strike', 'labor_strike', ['GR'], '2026-11-18T10:30:00-05:00']
].map(([id, name, kind, regions, known_at]) => ({id, name, kind, regions, known_at}));

// Trips that a claim of the plan needs: a Bahamas trip bought before Tropical Storm Lisandra was declared.
const FIXED_TRIPS = {
  navarro:[{tag:'storm', region:'BS', plan:'plus', addon:true, deposit:'2025-07-10', purchase:'2025-07-15T19:10', departure:'2025-08-29', length:7, travelers:2}]
};

// Fifty claims that end in every stored status, every outcome and closed_incomplete.
// Options: pre_existing for sickness; short, a delay below the plan's threshold; late, an add-on
// cancellation less than 48 hours before departure; credit, a refund or credit line; request, a
// request for information before the decision; after, the stage at which a claim is withdrawn.
const claim = (final, type, reason, options = {}) => ({final, type, reason, ...options});
const CLAIMS = [
  ...[1, 2, 3, 4].map(() => claim('approved', 'trip_delay', 'carrier_delay')),
  claim('approved', 'baggage_delay', 'carrier_baggage_delay'), claim('approved', 'baggage_delay', 'carrier_baggage_delay'),
  claim('approved', 'cancellation', 'sickness_injury', {pre_existing:false}), claim('approved', 'interruption', 'home_uninhabitable'),
  claim('partially_approved', 'trip_delay', 'carrier_delay', {request:true}), claim('partially_approved', 'trip_delay', 'carrier_delay'),
  claim('partially_approved', 'trip_delay', 'carrier_delay'), claim('partially_approved', 'baggage_delay', 'carrier_baggage_delay'),
  claim('partially_approved', 'baggage_delay', 'carrier_baggage_delay', {request:true}), claim('partially_approved', 'cancellation', 'layoff', {credit:true}),
  claim('partially_approved', 'cancellation', 'change_of_plans'), claim('partially_approved', 'interruption', 'sickness_injury', {pre_existing:false}),
  claim('denied', 'trip_delay', 'carrier_delay', {short:true, denial:'delay_below_threshold'}),
  claim('denied', 'baggage_delay', 'carrier_baggage_delay', {short:true, denial:'delay_below_threshold'}),
  claim('denied', 'cancellation', 'sickness_injury', {pre_existing:true, denial:'pre_existing_condition'}),
  claim('denied', 'cancellation', 'fear_of_travel', {late:true, denial:'less_than_48_hours_notice'}),
  claim('denied', 'interruption', 'home_uninhabitable', {denial:'damage_not_confirmed'}),
  claim('revised', 'cancellation', 'named_storm', {tag:'storm'}), claim('revised', 'baggage_delay', 'carrier_baggage_delay'),
  claim('revised', 'trip_delay', 'carrier_delay'),
  claim('affirmed', 'trip_delay', 'carrier_delay'), claim('affirmed', 'interruption', 'sickness_injury', {pre_existing:false}),
  claim('appealed', 'trip_delay', 'carrier_delay'), claim('appealed', 'baggage_delay', 'carrier_baggage_delay'),
  claim('appealed', 'cancellation', 'jury_duty_subpoena'),
  claim('under_review', 'trip_delay', 'carrier_delay'), claim('under_review', 'cancellation', 'carrier_weather_cancellation'),
  claim('under_review', 'interruption', 'sickness_injury', {pre_existing:false}), claim('under_review', 'baggage_delay', 'carrier_baggage_delay'),
  claim('info_requested', 'trip_delay', 'carrier_delay'), claim('info_requested', 'cancellation', 'sickness_injury', {pre_existing:false}),
  claim('info_requested', 'interruption', 'home_uninhabitable'),
  claim('closed_incomplete', 'trip_delay', 'carrier_delay'), claim('closed_incomplete', 'baggage_delay', 'carrier_baggage_delay'),
  claim('submitted', 'trip_delay', 'carrier_delay'), claim('submitted', 'baggage_delay', 'carrier_baggage_delay'),
  claim('submitted', 'cancellation', 'layoff'), claim('submitted', 'interruption', 'carrier_weather_cancellation'),
  claim('draft', 'trip_delay', 'carrier_delay'), claim('draft', 'cancellation', 'work_obligation'), claim('draft', 'baggage_delay', 'carrier_baggage_delay'),
  claim('withdrawn', 'trip_delay', 'carrier_delay', {after:'draft'}), claim('withdrawn', 'cancellation', 'sickness_injury', {pre_existing:false, after:'submitted'}),
  claim('withdrawn', 'baggage_delay', 'carrier_baggage_delay', {after:'submitted'}),
  claim('withdrawn', 'interruption', 'sickness_injury', {pre_existing:false, after:'under_review'}),
  claim('withdrawn', 'trip_delay', 'carrier_delay', {after:'info_requested'})
];

// Fictional businesses for documents.
const NAMES = {
  carriers:[['Larkspur Air', 'LK'], ['Bluewren Airways', 'BW'], ['Northgale Airlines', 'NG'], ['Cinder Coast Air', 'CC']],
  hotels:['Gullwing Airport Hotel', 'Harbour Day Rooms', 'Saltbush Inn', 'Lantern Quay Hotel', 'Pinecrest Transit Lodge'],
  shops:['Coral Street Outfitters', 'Terminal Corner Shop', 'Quayside Pharmacy', 'Driftwood General Store'],
  clinics:['Riverside Family Clinic', 'Maple Hollow Medical Group', 'Northside Urgent Care'],
  employers:['Marlow Supply Co.', 'Brightwater Logistics', 'Oakfield Printing'],
  agencies:['Wayfarer Tours', 'Bluehaven Holidays', 'Compass Rose Travel']
};
module.exports = {ACCOUNTS, KNOWN_EVENTS, FIXED_TRIPS, CLAIMS, NAMES};
