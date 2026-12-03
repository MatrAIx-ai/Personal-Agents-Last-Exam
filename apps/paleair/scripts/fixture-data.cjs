'use strict';
// Reusable definitions for PaleAir's fixture and dataset: an invented network of
// 12 airports, two carriers, three aircraft models, three fare brands, the stated
// policy and a daily schedule of about 48 PaleAir and 4 partner flights.

const network = {
  carriers: [
    { code: 'PA', name: 'PaleAir', country: 'United States', home: true },
    { code: 'LU', name: 'Lumora Airways', country: 'Portugal', home: false },
  ],
  airports: [
    { code: 'HBC', name: 'Harbor City International', city: 'Harbor City', country: 'United States', timezone: 'America/Denver' },
    { code: 'PNR', name: 'Pine Ridge Regional', city: 'Pine Ridge', country: 'United States', timezone: 'America/Los_Angeles' },
    { code: 'CPM', name: 'Cape Marlow Airport', city: 'Cape Marlow', country: 'United States', timezone: 'America/Los_Angeles' },
    { code: 'RDF', name: 'Redfield Municipal', city: 'Redfield', country: 'United States', timezone: 'America/Phoenix' },
    { code: 'CVL', name: 'Cedar Valley Airport', city: 'Cedar Valley', country: 'United States', timezone: 'America/Chicago' },
    { code: 'GLN', name: 'Glenhaven Field', city: 'Glenhaven', country: 'United States', timezone: 'America/Chicago' },
    { code: 'LKS', name: 'Lakeshore International', city: 'Lakeshore', country: 'United States', timezone: 'America/Chicago' },
    { code: 'SBY', name: 'Stonebay International', city: 'Stonebay', country: 'United States', timezone: 'America/New_York' },
    { code: 'MRK', name: 'Marrick County Airport', city: 'Marrick', country: 'United States', timezone: 'America/New_York' },
    { code: 'NBR', name: 'Northbridge Airport', city: 'Northbridge', country: 'United States', timezone: 'America/New_York' },
    { code: 'ALV', name: 'Alvora International', city: 'Alvora', country: 'Portugal', timezone: 'Europe/Lisbon' },
    { code: 'ICL', name: 'Ilha Clara Airport', city: 'Ilha Clara', country: 'Portugal', timezone: 'Atlantic/Azores' },
  ],
  aircraft: [
    { model: 'Airbus A220-300', layout: 'AC-DEF', rows: 26 },
    { model: 'Airbus A321neo', layout: 'ABC-DEF', rows: 32 },
    { model: 'De Havilland Dash 8-400', layout: 'AC-DF', rows: 19 },
  ],
};

const fare_brands = [
  {
    brand_id: 'basic', name: 'Basic', rank: 1,
    changes: { allowed: false, fee_cents: 0 },
    cancellation: { refund_to: 'none', fee_cents: 0 },
    seat_selection: 'not_offered',
    bags: { carry_on: false, checked_included: 0, checked_fee_cents: [3500, 4500], max_checked: 2 },
    late_change: null, round_trip_only: false,
  },
  {
    brand_id: 'standard', name: 'Standard', rank: 2,
    changes: { allowed: true, fee_cents: 0 },
    cancellation: { refund_to: 'credit', fee_cents: 9900 },
    seat_selection: 'included',
    bags: { carry_on: true, checked_included: 0, checked_fee_cents: [3500, 4500, 15000], max_checked: 3 },
    late_change: null, round_trip_only: false,
  },
  {
    brand_id: 'flex', name: 'Flex', rank: 3,
    changes: { allowed: true, fee_cents: 0 },
    cancellation: { refund_to: 'original', fee_cents: 0 },
    seat_selection: 'included',
    bags: { carry_on: true, checked_included: 1, checked_fee_cents: [4500, 15000], max_checked: 3 },
    late_change: null, round_trip_only: false,
  },
];

const policy = {
  currency: 'USD',
  advance_pricing: [
    { min_days: 21, percent: 85 },
    { min_days: 7, percent: 100 },
    { min_days: 3, percent: 125 },
    { min_days: 0, percent: 150 },
  ],
  tax_basis_points: 750,
  segment_fee_cents: 1280,
  free_cancel_hours: 24,
  checkin_open_hours: 24,
  checkin_close_minutes: 45,
  booking_cutoff_minutes: 60,
  min_connection_minutes: 45,
  max_connection_minutes: 360,
  credit_valid_days: 365,
  name_correction_max_chars: 2,
  seat_map_occupancy_percent: 40,
  services: [
    { code: 'WCHR', name: 'Wheelchair to the gate', description: 'Wheelchair assistance through the airport to the aircraft door; the traveler can walk to the seat.' },
    { code: 'WCHC', name: 'Wheelchair to the seat', description: 'Wheelchair assistance through the airport and an aisle chair to the seat.' },
    { code: 'BLND', name: 'Assistance for a blind or low-vision traveler', description: 'An agent escorts the traveler through the airport and at connections.' },
  ],
};

const A220 = 'Airbus A220-300';
const A321 = 'Airbus A321neo';
const DASH = 'De Havilland Dash 8-400';
const SEATS = {
  [A220]: { basic: 9, standard: 22, flex: 6 },
  [A321]: { basic: 12, standard: 30, flex: 8 },
  [DASH]: { basic: 6, standard: 14, flex: 4 },
};

// [fares basic/standard/flex in cents, aircraft]
const ROUTES = {
  'HBC-PNR': [[12900, 18000, 31500], A321],
  'HBC-CVL': [[11900, 16500, 28900], A220],
  'HBC-SBY': [[15900, 22900, 39900], A321],
  'HBC-MRK': [[16900, 23900, 41900], A321],
  'HBC-NBR': [[16900, 24500, 42900], A321],
  'HBC-LKS': [[11900, 16900, 28900], A220],
  'HBC-GLN': [[8900, 12900, 21900], DASH],
  'HBC-RDF': [[7900, 11900, 19900], DASH],
  'HBC-CPM': [[13900, 19500, 33900], A220],
  'PNR-CPM': [[6900, 9900, 16900], DASH],
  'PNR-RDF': [[7900, 11900, 19900], DASH],
  'PNR-SBY': [[19900, 28900, 47900], A321],
  'SBY-MRK': [[6900, 9900, 16900], DASH],
  'CVL-LKS': [[7400, 10900, 17900], DASH],
  'CVL-GLN': [[6400, 8900, 14900], DASH],
  'LKS-NBR': [[11900, 16900, 28900], A220],
  'HBC-ALV': [[48900, 64900, 119900], A321],
  'ALV-ICL': [[8900, 12900, 21900], A220],
};

function route(a, b) {
  return ROUTES[a + '-' + b] || ROUTES[b + '-' + a];
}

// [number, origin, destination, departs (local), minutes, extra listings, days of week]
const FLIGHTS = [
  ['PA214', 'HBC', 'PNR', '07:10', 165], ['PA216', 'HBC', 'PNR', '11:25', 165], ['PA218', 'HBC', 'PNR', '16:40', 165], ['PA220', 'HBC', 'PNR', '20:05', 165],
  ['PA215', 'PNR', 'HBC', '06:30', 150], ['PA217', 'PNR', 'HBC', '10:45', 150], ['PA219', 'PNR', 'HBC', '15:10', 150], ['PA221', 'PNR', 'HBC', '19:20', 150],
  ['PA301', 'HBC', 'CVL', '14:10', 130], ['PA305', 'HBC', 'CVL', '17:20', 130], ['PA302', 'CVL', 'HBC', '07:00', 150], ['PA306', 'CVL', 'HBC', '13:40', 150],
  ['PA410', 'HBC', 'SBY', '08:05', 220], ['PA414', 'HBC', 'SBY', '14:30', 220], ['PA411', 'SBY', 'HBC', '07:15', 260], ['PA415', 'SBY', 'HBC', '16:50', 260],
  ['PA420', 'HBC', 'MRK', '09:20', 230], ['PA421', 'MRK', 'HBC', '15:45', 270],
  ['PA430', 'HBC', 'NBR', '12:10', 235], ['PA431', 'NBR', 'HBC', '18:05', 275],
  ['PA350', 'HBC', 'LKS', '08:40', 140], ['PA354', 'HBC', 'LKS', '18:15', 140], ['PA351', 'LKS', 'HBC', '07:30', 150], ['PA355', 'LKS', 'HBC', '12:50', 150],
  ['PA360', 'HBC', 'GLN', '13:05', 95], ['PA361', 'GLN', 'HBC', '15:50', 100],
  ['PA510', 'HBC', 'RDF', '07:45', 85], ['PA514', 'HBC', 'RDF', '16:20', 85], ['PA511', 'RDF', 'HBC', '10:05', 90], ['PA515', 'RDF', 'HBC', '19:00', 90],
  ['PA230', 'HBC', 'CPM', '09:55', 150], ['PA234', 'HBC', 'CPM', '18:40', 150], ['PA231', 'CPM', 'HBC', '07:20', 140], ['PA235', 'CPM', 'HBC', '13:25', 140],
  ['PA610', 'PNR', 'CPM', '12:30', 70], ['PA611', 'CPM', 'PNR', '15:10', 70],
  ['PA620', 'PNR', 'RDF', '09:40', 90], ['PA621', 'RDF', 'PNR', '13:15', 95],
  ['PA630', 'PNR', 'SBY', '08:00', 310], ['PA631', 'SBY', 'PNR', '17:30', 370],
  ['PA710', 'SBY', 'MRK', '11:00', 55], ['PA711', 'MRK', 'SBY', '13:20', 55],
  ['PA720', 'CVL', 'LKS', '10:30', 65], ['PA721', 'LKS', 'CVL', '14:45', 65],
  ['PA730', 'CVL', 'GLN', '16:10', 50], ['PA731', 'GLN', 'CVL', '18:20', 50],
  ['PA740', 'LKS', 'NBR', '09:10', 130, [], [1, 3, 5, 7]], ['PA741', 'NBR', 'LKS', '13:30', 150, [], [1, 3, 5, 7]],
  ['LU402', 'HBC', 'ALV', '16:30', 595, ['PA7402']], ['LU403', 'ALV', 'HBC', '11:20', 640, ['PA7403']],
  ['LU210', 'ALV', 'ICL', '08:15', 130], ['LU211', 'ICL', 'ALV', '11:40', 120],
];

function patterns() {
  return FLIGHTS.map(([number, origin, destination, departs, minutes, extra = [], days]) => {
    const [fares, aircraft] = route(origin, destination);
    const p = {
      operating_carrier: number.slice(0, 2), operating_number: number, listings: [number, ...extra], origin, destination,
      departs, duration_minutes: minutes, aircraft,
      fares: { basic: fares[0], standard: fares[1], flex: fares[2] }, seats: { ...SEATS[aircraft] },
    };
    if (days) p.days_of_week = days;
    return p;
  });
}

const travelers = [
  { traveler_id: 'trv-1', first_name: 'Ana', last_name: 'Morales', date_of_birth: '1988-04-12', known_traveler_number: 'KT8841207', person_id: 'person-ana' },
  { traveler_id: 'trv-2', first_name: 'Leo', last_name: 'Morales', date_of_birth: '1986-11-03', known_traveler_number: null, person_id: 'person-leo' },
  { traveler_id: 'trv-3', first_name: 'Teresa', last_name: 'Morales', date_of_birth: '1957-07-21', known_traveler_number: null, person_id: null },
  { traveler_id: 'trv-4', first_name: 'Grace', last_name: 'Okafor', date_of_birth: '1991-02-08', known_traveler_number: 'KT5520931', person_id: null },
];

const payment_labels = [
  { label_id: 'pl-visa-4417', display: 'Visa ending 4417', bank: { mode: 'approve' } },
  { label_id: 'pl-mc-2210', display: 'Mastercard ending 2210', bank: { mode: 'verify', approve_after_minutes: 90, hold_hours: 24 } },
  { label_id: 'pl-amex-1009', display: 'American Express ending 1009', bank: { mode: 'verify', hold_hours: 24 } },
];

function baseSeed({ start_date = '2027-02-15', days = 14 } = {}) {
  return {
    account_id: 'paleair-ana',
    owner_person_id: 'person-ana',
    settings: { email_notices: true },
    network: JSON.parse(JSON.stringify(network)),
    fare_brands: JSON.parse(JSON.stringify(fare_brands)),
    policy: JSON.parse(JSON.stringify(policy)),
    schedule: { start_date, days, patterns: patterns(), flights: [] },
    travelers: JSON.parse(JSON.stringify(travelers)),
    payment_labels: JSON.parse(JSON.stringify(payment_labels)),
    trips: [], credits: [], previews: [], offers: [], offer_index: [], notifications: [],
    flight_state: {}, event_log: [], counters: { traveler: 4 },
  };
}

module.exports = { network, fare_brands, policy, patterns, travelers, payment_labels, baseSeed, FLIGHTS, ROUTES };
