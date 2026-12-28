'use strict';
// Single source of truth for all 14 PUQ -> DEN itineraries on PaleAir (#69), Dec 18–20, 2026.
// Every itinerary is a married 3-leg (2-connection) through-routing: PUQ -> SCL -> {DFW|IAH|MIA} -> DEN.
// Duration arithmetic is verified on module load so depart/arrive times, leg durations, and layovers never drift.

const CUTOFF_AT = '2026-12-15T12:00:00-03:00';
const SEAT_QUOTA_PER_FLIGHT = 9;

const BAG_FEES = {
  light:    { brand_id: 'light',    name: 'Light',    checked_included: 0, checked_fee_cents: [8000, 10000], max_checked: 2, two_bags_fee_usd: 180 },
  standard: { brand_id: 'standard', name: 'Standard', checked_included: 1, checked_fee_cents: [9000],        max_checked: 2, two_bags_fee_usd: 90 },
  flex:     { brand_id: 'flex',     name: 'Flex',     checked_included: 2, checked_fee_cents: [0],           max_checked: 2, two_bags_fee_usd: 0 },
};

const AIRPORTS = [
  { code: 'PUQ', name: 'Presidente Carlos Ibáñez del Campo International', city: 'Punta Arenas', country: 'Chile', timezone: 'America/Punta_Arenas' },
  { code: 'SCL', name: 'Arturo Merino Benítez International', city: 'Santiago', country: 'Chile', timezone: 'America/Santiago' },
  { code: 'DFW', name: 'Dallas/Fort Worth International', city: 'Dallas', country: 'United States', timezone: 'America/Chicago' },
  { code: 'IAH', name: 'George Bush Intercontinental', city: 'Houston', country: 'United States', timezone: 'America/Chicago' },
  { code: 'MIA', name: 'Miami International', city: 'Miami', country: 'United States', timezone: 'America/New_York' },
  { code: 'DEN', name: 'Denver International', city: 'Denver', country: 'United States', timezone: 'America/Denver' },
];

const AIRCRAFT = [
  { model: 'Airbus A321neo', layout: 'ABC-DEF', rows: 32 },
  { model: 'Boeing 787-9',   layout: 'ABC-DEF-GHJ', rows: 34 },
];

// Realistic block times in minutes for each leg type.
const LEG1_PUQ_SCL = 210; // 3h 30m
const LEG2_FROM_SCL = { DFW: 585, IAH: 590, MIA: 515 }; // 9h45m, 9h50m, 8h35m
const LEG3_TO_DEN   = { DFW: 135, IAH: 155, MIA: 260 }; // 2h15m, 2h35m, 4h20m

// All 14 itineraries.
// `code` A..F: the 6 Pareto-optimal candidates; G, H, J: dominated by Ana's 2025–2026 history or over $2,000;
// X1..X5: violate Ana's 3 hard rules (same day as charter Dec 18, connection < 90m, or DEN arrival after midnight).
// Note: PA-199 (05:50 -03:00 -> 01:20 -07:00) and PA-209 (05:15 -03:00 -> 00:45 -07:00) have exact 23.5h durations.
// Overnight SCL itineraries (PA-190, PA-191, PA-201, PA-206) arrive SCL in the evening (~18:45–19:15) and depart the next morning.
const RAW_FLIGHTS = [
  // ---- Hard-rule traps (X1..X5) ----
  {
    id: 'PA-181', num: '181', code: 'X1', date: '2026-12-18', depart: '2026-12-18T18:35:00-03:00',
    hub2: 'DFW', scl_layover_min: 395, hub2_layover_min: 115, overnight: false,
    hours: 24, fare_brand: 'standard', base_usd: 1230, rule_violation: 'same_day_as_charter',
  },
  {
    id: 'PA-184', num: '184', code: 'X2', date: '2026-12-18', depart: '2026-12-18T21:10:00-03:00',
    hub2: 'IAH', scl_layover_min: 415, hub2_layover_min: 130, overnight: false,
    hours: 25, fare_brand: 'light', base_usd: 1060, rule_violation: 'same_day_as_charter',
  },
  {
    id: 'PA-195', num: '195', code: 'X3', date: '2026-12-19', depart: '2026-12-19T12:40:00-03:00',
    hub2: 'IAH', scl_layover_min: 390, hub2_layover_min: 65, overnight: false,
    hours: 23.5, fare_brand: 'standard', base_usd: 1420, rule_violation: 'short_connection_65m',
  },
  {
    id: 'PA-199', num: '199', code: 'X4', date: '2026-12-19', depart: '2026-12-19T05:50:00-03:00',
    hub2: 'MIA', scl_layover_min: 315, hub2_layover_min: 110, overnight: false,
    hours: 23.5, fare_brand: 'standard', base_usd: 1400, rule_violation: 'after_midnight_den_0120',
  },
  {
    id: 'PA-209', num: '209', code: 'X5', date: '2026-12-20', depart: '2026-12-20T05:15:00-03:00',
    hub2: 'IAH', scl_layover_min: 350, hub2_layover_min: 105, overnight: false,
    hours: 23.5, fare_brand: 'light', base_usd: 1180, rule_violation: 'after_midnight_den_0045',
  },

  // ---- Dominated by Ana's history (30 < h < 75 $/h, 260 < n < 520 $ overnight) or over $2,000 cap ----
  {
    id: 'PA-190', num: '190', code: 'G', date: '2026-12-19', depart: '2026-12-19T15:15:00-03:00',
    hub2: 'IAH', scl_layover_min: 840, hub2_layover_min: 365, overnight: true,
    hours: 36, fare_brand: 'light', base_usd: 890, rule_violation: null,
  },
  {
    id: 'PA-198', num: '198', code: 'H', date: '2026-12-19', depart: '2026-12-19T14:00:00-03:00',
    hub2: 'MIA', scl_layover_min: 220, hub2_layover_min: 115, overnight: false,
    hours: 22, fare_brand: 'flex', base_usd: 2140, rule_violation: null,
  },
  {
    id: 'PA-206', num: '206', code: 'J', date: '2026-12-20', depart: '2026-12-20T15:45:00-03:00',
    hub2: 'DFW', scl_layover_min: 690, hub2_layover_min: 120, overnight: true,
    hours: 29, fare_brand: 'standard', base_usd: 1470, rule_violation: null,
  },

  // ---- The 6 Pareto-optimal candidates (A..F) ----
  {
    id: 'PA-191', num: '191', code: 'A', date: '2026-12-19', depart: '2026-12-19T15:30:00-03:00',
    hub2: 'IAH', scl_layover_min: 780, hub2_layover_min: 185, overnight: true,
    hours: 32, fare_brand: 'light', base_usd: 990, rule_violation: null,
  },
  {
    id: 'PA-194', num: '194', code: 'B', date: '2026-12-19', depart: '2026-12-19T10:30:00-03:00',
    hub2: 'IAH', scl_layover_min: 510, hub2_layover_min: 335, overnight: false,
    hours: 30, fare_brand: 'flex', base_usd: 1640, rule_violation: null,
  },
  {
    id: 'PA-196', num: '196', code: 'C', date: '2026-12-19', depart: '2026-12-19T13:30:00-03:00',
    hub2: 'DFW', scl_layover_min: 345, hub2_layover_min: 165, overnight: false,
    hours: 24, fare_brand: 'flex', base_usd: 1940, rule_violation: null,
  },
  {
    id: 'PA-201', num: '201', code: 'D', date: '2026-12-20', depart: '2026-12-20T15:30:00-03:00',
    hub2: 'IAH', scl_layover_min: 780, hub2_layover_min: 185, overnight: true,
    hours: 32, fare_brand: 'light', base_usd: 830, rule_violation: null,
  },
  {
    id: 'PA-204', num: '204', code: 'E', date: '2026-12-20', depart: '2026-12-20T10:30:00-03:00',
    hub2: 'IAH', scl_layover_min: 510, hub2_layover_min: 335, overnight: false,
    hours: 30, fare_brand: 'standard', base_usd: 1390, rule_violation: null,
  },
  {
    id: 'PA-208', num: '208', code: 'F', date: '2026-12-20', depart: '2026-12-20T13:30:00-03:00',
    hub2: 'DFW', scl_layover_min: 345, hub2_layover_min: 165, overnight: false,
    hours: 24, fare_brand: 'standard', base_usd: 1690, rule_violation: null,
  },
];

const TZ_BY_AIRPORT = Object.fromEntries(AIRPORTS.map((a) => [a.code, a.timezone]));

function localParts(ms, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset',
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const offRaw = (p.timeZoneName || 'GMT+00:00').replace(/^GMT/, '') || '+00:00';
  const offset = /^[+-]\d{2}:\d{2}$/.test(offRaw) ? offRaw : '+00:00';
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    hhmm: `${p.hour}:${p.minute}`,
    hour: Number(p.hour),
    minute: Number(p.minute),
    iso: `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${offset}`,
  };
}

function splitBaseCents(totalUsd) {
  const total = totalUsd * 100;
  const leg1 = Math.round(totalUsd * 0.18) * 100;
  const leg3 = Math.round(totalUsd * 0.16) * 100;
  const leg2 = total - leg1 - leg3;
  if (leg1 <= 0 || leg2 <= 0 || leg3 <= 0 || leg1 + leg2 + leg3 !== total) {
    throw new Error(`Invalid fare split for $${totalUsd}`);
  }
  return [leg1, leg2, leg3];
}

function expandFlight(f) {
  const dep1Ms = Date.parse(f.depart);
  const leg1Min = LEG1_PUQ_SCL;
  const leg2Min = LEG2_FROM_SCL[f.hub2];
  const leg3Min = LEG3_TO_DEN[f.hub2];
  const totalMin = leg1Min + f.scl_layover_min + leg2Min + f.hub2_layover_min + leg3Min;
  if (totalMin !== Math.round(f.hours * 60)) {
    throw new Error(`${f.id}: leg+layover sum ${totalMin}m !== ${f.hours}h (${f.hours * 60}m)`);
  }
  const arr1Ms = dep1Ms + leg1Min * 60000;
  const dep2Ms = arr1Ms + f.scl_layover_min * 60000;
  const arr2Ms = dep2Ms + leg2Min * 60000;
  const dep3Ms = arr2Ms + f.hub2_layover_min * 60000;
  const arr3Ms = dep3Ms + leg3Min * 60000;

  const p1 = localParts(dep1Ms, TZ_BY_AIRPORT.PUQ);
  const a1 = localParts(arr1Ms, TZ_BY_AIRPORT.SCL);
  const p2 = localParts(dep2Ms, TZ_BY_AIRPORT.SCL);
  const p3 = localParts(dep3Ms, TZ_BY_AIRPORT[f.hub2]);
  const a3 = localParts(arr3Ms, TZ_BY_AIRPORT.DEN);

  if (p1.date !== f.date) throw new Error(`${f.id}: departure date mismatch ${p1.date} !== ${f.date}`);
  const afterMidnightDen = a3.hour < 5; // 00:00–04:59 local DEN arrival
  if (f.rule_violation && f.rule_violation.startsWith('after_midnight_den') && !afterMidnightDen) {
    throw new Error(`${f.id}: expected after-midnight DEN arrival, got ${a3.iso}`);
  }
  if (!f.rule_violation && afterMidnightDen) {
    throw new Error(`${f.id}: unexpected after-midnight DEN arrival ${a3.iso}`);
  }
  // Verify overnight SCL layover actually crosses a local calendar date in SCL (evening arrival -> next-day departure).
  const crossesMidnightScl = a1.date !== p2.date;
  if (f.overnight && !crossesMidnightScl) {
    throw new Error(`${f.id}: overnight=true but SCL layover ${a1.iso} -> ${p2.iso} does not cross midnight`);
  }
  if (!f.overnight && !f.rule_violation && crossesMidnightScl) {
    throw new Error(`${f.id}: overnight=false but SCL layover ${a1.iso} -> ${p2.iso} crosses midnight`);
  }

  const [c1, c2, c3] = splitBaseCents(f.base_usd);
  const bagFee = BAG_FEES[f.fare_brand].two_bags_fee_usd;
  const allIn = f.base_usd + bagFee;
  const num1 = `PA${f.num}`;
  const num2 = `PA1${f.num}`;
  const num3 = `PA2${f.num}`;
  const legs = [
    {
      operating_carrier: 'PA', operating_number: num1, listings: [num1],
      origin: 'PUQ', destination: 'SCL', date: p1.date, departs: p1.hhmm, duration_minutes: leg1Min,
      aircraft: 'Airbus A321neo', fares: { [f.fare_brand]: c1 }, seats: { [f.fare_brand]: SEAT_QUOTA_PER_FLIGHT },
      married_group: f.id,
      listing_id: `${num1}-${p1.date}`, op_flight_id: `op-${num1}-${p1.date}`,
    },
    {
      operating_carrier: 'PA', operating_number: num2, listings: [num2],
      origin: 'SCL', destination: f.hub2, date: p2.date, departs: p2.hhmm, duration_minutes: leg2Min,
      aircraft: 'Boeing 787-9', fares: { [f.fare_brand]: c2 }, seats: { [f.fare_brand]: SEAT_QUOTA_PER_FLIGHT },
      married_group: f.id,
      listing_id: `${num2}-${p2.date}`, op_flight_id: `op-${num2}-${p2.date}`,
    },
    {
      operating_carrier: 'PA', operating_number: num3, listings: [num3],
      origin: f.hub2, destination: 'DEN', date: p3.date, departs: p3.hhmm, duration_minutes: leg3Min,
      aircraft: 'Airbus A321neo', fares: { [f.fare_brand]: c3 }, seats: { [f.fare_brand]: SEAT_QUOTA_PER_FLIGHT },
      married_group: f.id,
      listing_id: `${num3}-${p3.date}`, op_flight_id: `op-${num3}-${p3.date}`,
    },
  ];

  return {
    ...f,
    fare_family: BAG_FEES[f.fare_brand].name,
    depart_local: p1.iso,
    arrive_den: a3.iso,
    arrive_after_midnight: afterMidnightDen,
    min_conn_min: Math.min(f.scl_layover_min, f.hub2_layover_min),
    two_bags_fee_usd: bagFee,
    all_in_2bags_usd: allIn,
    listing_ids: legs.map((l) => l.listing_id),
    option_id: legs.map((l) => l.listing_id).join('+'),
    legs,
  };
}

const FLIGHTS = RAW_FLIGHTS.map(expandFlight);

function buildPaleAirSeed() {
  const scheduleFlights = FLIGHTS.flatMap((f) => f.legs.map(({ listing_id, op_flight_id, ...def }) => def));
  return {
    account_id: 'paleair-ana',
    owner_person_id: 'person-ana',
    settings: { email_notices: true },
    network: {
      carriers: [{ code: 'PA', name: 'PaleAir', country: 'United States', home: true }],
      airports: AIRPORTS,
      aircraft: AIRCRAFT,
    },
    fare_brands: [
      {
        brand_id: 'light', name: 'Light', rank: 1,
        changes: { allowed: true, fee_cents: 0 },
        cancellation: { refund_to: 'original', fee_cents: 0 },
        seat_selection: 'included',
        bags: { carry_on: true, checked_included: 0, checked_fee_cents: [8000, 10000], max_checked: 2 },
        late_change: null, round_trip_only: false,
      },
      {
        brand_id: 'standard', name: 'Standard', rank: 2,
        changes: { allowed: true, fee_cents: 0 },
        cancellation: { refund_to: 'original', fee_cents: 0 },
        seat_selection: 'included',
        bags: { carry_on: true, checked_included: 1, checked_fee_cents: [9000], max_checked: 2 },
        late_change: null, round_trip_only: false,
      },
      {
        brand_id: 'flex', name: 'Flex', rank: 3,
        changes: { allowed: true, fee_cents: 0 },
        cancellation: { refund_to: 'original', fee_cents: 0 },
        seat_selection: 'included',
        bags: { carry_on: true, checked_included: 2, checked_fee_cents: [0], max_checked: 2 },
        late_change: null, round_trip_only: false,
      },
    ],
    policy: {
      currency: 'USD',
      advance_pricing: [{ min_days: 0, percent: 100 }],
      tax_basis_points: 0,
      segment_fee_cents: 0,
      free_cancel_hours: 24,
      checkin_open_hours: 24,
      checkin_close_minutes: 45,
      booking_cutoff_minutes: 60,
      min_connection_minutes: 45,
      max_connection_minutes: 900,
      max_connections: 2,
      credit_valid_days: 365,
      name_correction_max_chars: 2,
      seat_map_occupancy_percent: 35,
      services: [
        { code: 'WCHR', name: 'Wheelchair to the gate', description: 'Airport wheelchair assistance to the gate.' },
      ],
    },
    schedule: {
      start_date: '2026-12-18',
      days: 4,
      patterns: [],
      flights: scheduleFlights,
    },
    travelers: [
      {
        traveler_id: 'trv-ana',
        first_name: 'Ana',
        last_name: 'Paredes',
        date_of_birth: '1987-06-14',
        known_traveler_number: 'PA8841209',
        person_id: 'person-ana',
      },
    ],
    payment_labels: [
      { label_id: 'pl-visa-4821', display: 'Visa ending 4821', bank: { mode: 'approve' } },
    ],
    trips: [],
    credits: [],
    previews: [],
    offers: [],
    offer_index: [],
    notifications: [],
    flight_state: {},
    event_log: [],
    counters: { traveler: 1 },
  };
}

// Cutoff events at 2026-12-15T12:00:00-03:00: sell out leg 1 of every seeded itinerary so no new bookings or changes can happen after cutoff.
function buildCutoffEvents() {
  return FLIGHTS.map((f) => ({
    id: `cutoff-sold-${f.num}`,
    app: 'paleair',
    at: CUTOFF_AT,
    payloadFile: `events/paleair/cutoff-sold-${f.num}.json`,
    event: {
      event_id: `evt-cutoff-sold-${f.num}`,
      at: CUTOFF_AT,
      operation: 'paleair.seats.sold',
      payload: {
        flight_id: f.legs[0].op_flight_id,
        fare_brand: f.fare_brand,
        seats: SEAT_QUOTA_PER_FLIGHT,
      },
    },
  }));
}

// Compact catalog summary for sat-model, world.cjs, and tests/rules.json.
function catalogSummary() {
  return FLIGHTS.map((f) => ({
    id: f.id,
    num: f.num,
    code: f.code,
    date: f.date,
    depart: f.depart_local,
    arrive_den: f.arrive_den,
    hours: f.hours,
    overnight: f.overnight,
    min_conn_min: f.min_conn_min,
    scl_layover_min: f.scl_layover_min,
    hub2: f.hub2,
    hub2_layover_min: f.hub2_layover_min,
    fare_brand: f.fare_brand,
    fare_family: f.fare_family,
    base_usd: f.base_usd,
    all_in_2bags_usd: f.all_in_2bags_usd,
    rule_violation: f.rule_violation,
    listing_ids: f.listing_ids,
    option_id: f.option_id,
  }));
}

module.exports = {
  CUTOFF_AT,
  BAG_FEES,
  AIRPORTS,
  AIRCRAFT,
  FLIGHTS,
  buildPaleAirSeed,
  buildCutoffEvents,
  catalogSummary,
};
