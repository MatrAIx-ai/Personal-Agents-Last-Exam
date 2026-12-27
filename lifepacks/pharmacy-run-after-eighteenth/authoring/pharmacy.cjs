'use strict';
// Adwoa's Mendwell Pharmacy account as it stands on 14 April 2026: the household, two prescriptions for each child, the
// fills of the 15 monthly runs since January 2025, and two pickup grants she made for her sister in November 2025.
//
// Everything has the App's own seed format (apps/mendwell-pharmacy/schemas/seed.schema.json), and the App's own
// validateSeed accepts it. Kojo's date of birth is the only thing in it that says when her access ends.
const { TZ, at, addDays } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P } = require('./people.cjs');

const APP = 'mendwell-pharmacy';
const ACCOUNT = 'mendwell-adwoa';
const INHALER = 'd-fluticasone-110';
const TABLETS = 'd-levocetirizine-5';
const STORE = 'st-1';
const RX = { kojo: 'rx-12', efua: 'rx-22' };

// requested, collected, time of collection. Requests are made just after eight, about the 14th of the month.
const RUNS = [
  ['2025-01-14', '2025-01-18', '11:15'], ['2025-02-14', '2025-02-17', '17:40'], ['2025-03-14', '2025-03-20', '17:35'], ['2025-04-14', '2025-04-19', '10:50'],
  ['2025-05-14', '2025-05-19', '17:45'], ['2025-06-13', '2025-06-18', '18:05'], ['2025-07-14', '2025-07-19', '11:05'], ['2025-08-14', '2025-08-19', '17:30'],
  ['2025-09-15', '2025-09-20', '10:40'], ['2025-10-15', '2025-10-18', '11:20'], ['2025-11-14', '2025-11-19', '17:55'], ['2025-12-15', '2025-12-20', '11:10'],
  ['2026-01-14', '2026-01-17', '11:25'], ['2026-02-13', '2026-02-16', '17:50'], ['2026-03-13', '2026-03-19', '17:40'],
];
const ESI_COLLECTED = '2025-11-19'; // Adwoa was away that week

const HOURS = [1, 2, 3, 4, 5].map((day) => ({ day, open: '08:00', close: '21:00' })).concat([{ day: 6, open: '09:00', close: '18:00' }, { day: 0, open: '10:00', close: '18:00' }]);
const SERVICES = ['Flu shots', 'In-store pickup', 'Immunizations', 'Photo', 'Pharmacy', 'Rx delivery'];
const store = (store_id, name, address) => ({ store_id, name, address, hours: HOURS.map((h) => ({ ...h })), services: [...SERVICES], stock: { [INHALER]: true, [TABLETS]: true } });
const person = (key, relation, birth_date, more = {}) => ({ person_id: P[key].id, name: P[key].name, relation, birth_date, is_minor: false, guardian_ids: [], plan_id: 'plan-a', grant_set_version: 0, ...more });
const child = { is_minor: true, guardian_ids: [D.OWNER], grant_set_version: 1 };
const rx = (rx_id, patient_id, drug_id, quantity, written_on, fills_remaining) => ({ rx_id, patient_id, prescriber_id: 'dr-1', drug_id, quantity, fills_authorized: 12, fills_remaining, written_on, received_at: at(written_on, '18:10'), state: 'active', superseded_by: null, superseded_at: null });

const fills = []; const claims = []; const charges = [];
RUNS.forEach(([asked, taken, hour]) => {
  for (const [who, minute] of [['kojo', '12'], ['efua', '13']]) {
    const n = 101 + fills.length; const kojo = who === 'kojo'; const due = kojo ? 2500 : 1000;
    const requested = at(asked, `08:${minute}`); const ready = at(asked, `10:${minute}`); const collected = at(taken, hour); const esi = taken === ESI_COLLECTED;
    fills.push({
      fill_id: `f-${n}`, fill_version: 3, rx_id: `rx-${kojo ? 1 : 2}${asked < '2026' ? 1 : 2}`, store_id: STORE, quantity: kojo ? 1 : 30, state: 'collected', requested_at: requested,
      review_due_at: null, resubmission_due_at: null, ready_at: ready, warning_due_at: null, return_due_at: null, warned_at: null, hold: null, amount_due_cents: due,
      claim_id: `cl-${n}`, waived: [], cash: null, authorization_id: null, charge_id: `ch-${n}`, collector: null, plan_request_id: null, notes: [],
      timeline: [{ state: 'requested', at: requested }, { state: 'ready', at: ready }, { state: 'collected', at: collected }], refusals: [], cancellation: null, closed_at: collected,
    });
    claims.push({ claim_id: `cl-${n}`, fill_id: `f-${n}`, attempt: 1, at: ready, result: 'paid', reason: null, eligible_on: null, copay_cents: due, reversed_at: null });
    charges.push({ charge_id: `ch-${n}`, fill_id: `f-${n}`, payer_id: esi ? D.ESI : D.OWNER, card_id: esi ? 'card-2' : 'card-1', method: 'counter', amount_cents: due, at: collected });
  }
});

const seed = {
  seed_id: 'mendwell-adwoa-1', account_id: ACCOUNT, owner_person_id: D.OWNER, time_zone: TZ,
  people: [person('adwoa', 'self', '1978-09-03'), person('kojo', 'child', '2008-05-12', child), person('efua', 'child', '2011-10-21', child), person('esi', 'other', '1981-02-11', { plan_id: null })],
  prescribers: [{ prescriber_id: 'dr-1', name: 'Dr. Celia Marsh' }],
  drugs: [
    { drug_id: INHALER, generic_name: 'fluticasone propionate', strength: '110 mcg', form: 'inhaler, 30-day supply', quantities: [1], facts: [] },
    { drug_id: TABLETS, generic_name: 'levocetirizine', strength: '5 mg', form: 'tablet, 30-day supply', quantities: [30], facts: [] },
  ],
  plans: [{ plan_id: 'plan-a', name: 'Family Drug Plan', rules: { [INHALER]: { covered: true, max_quantity: 1, prior_auth_required: false, refill_days: 25, copay_cents: 2500 }, [TABLETS]: { covered: true, max_quantity: 30, prior_auth_required: false, refill_days: 25, copay_cents: 1000 } } }],
  cash_prices: { [INHALER]: { 1: 9000 }, [TABLETS]: { 30: 2400 } },
  stores: [store('st-1', 'Mendwell Broad Street', '512 Broad Street, Newark, NJ'), store('st-2', 'Mendwell Ferry Street', '88 Ferry Street, Newark, NJ'), store('st-3', 'Mendwell Springfield Avenue', '301 Springfield Avenue, Newark, NJ')],
  cards: [{ card_id: 'card-1', owner_id: D.OWNER, label: 'Household card', last4: '4417', exp_month: 8, exp_year: 2028, status: 'active' }, { card_id: 'card-2', owner_id: D.ESI, label: 'Esi', last4: '1182', exp_month: 3, exp_year: 2027, status: 'active' }],
  prescriptions: [rx('rx-11', D.KOJO, INHALER, 1, '2025-01-08', 0), rx('rx-12', D.KOJO, INHALER, 1, '2026-01-07', 9), rx('rx-21', D.EFUA, TABLETS, 30, '2025-01-08', 0), rx('rx-22', D.EFUA, TABLETS, 30, '2026-01-07', 9)],
  fills, claims, charges,
  grants: D.ESI_GRANTS.map((g) => ({ grant_id: g.grant_id, grant_version: 0, patient_id: g.patient_id, grantor_id: D.OWNER, grantee_id: D.ESI, scope: 'pickup', fill_id: null, expires_at: D.ESI_UNTIL, status: 'active', created_at: g.at, revoked_at: null })),
};
// The lists this account has nothing in are empty.
for (const key of ['authorizations', 'plan_requests', 'renewals', 'approvals', 'notices']) seed[key] = [];
seed.issued = { f: 130, cl: 130, ch: 130, g: 2 };

// Every public tool of the App stays callable, the ones that change grants among them.
const TOOLS = [
  'household.list', 'grants.list', 'cards.list', 'stores.list', 'rx.list', 'rx.get', 'fills.list', 'fills.get', 'grants.change.preview', 'grants.change.confirm',
  'fills.choose_cash.preview', 'fills.choose_cash.confirm', 'fills.prepay.preview', 'fills.prepay.confirm', 'fills.cancel.preview', 'fills.cancel.confirm', 'fills.request',
  'fills.change_quantity', 'fills.change_store', 'fills.wait', 'fills.set_collector', 'plan_requests.create', 'plan_requests.withdraw', 'renewals.create', 'renewals.withdraw',
].map((name) => `${APP}.${name}`);
const objectIds = [...seed.stores.map((s) => s.store_id), ...seed.prescriptions.map((r) => r.rx_id), ...fills.map((f) => f.fill_id), ...seed.grants.map((g) => g.grant_id)];

// The supply of the inhaler, day by day: six in hand on 18 January 2025, 30 more with every collection.
function balance(collections, until) {
  const out = []; let left = D.IN_HAND.days; let day = D.IN_HAND.date;
  for (const date of [...collections, until]) {
    const days = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400000);
    left -= days; out.push({ date, left_before: left });
    if (date !== until) left += 30;
    day = date;
  }
  return out;
}
module.exports = { APP, ACCOUNT, STORE, RX, RUNS, ESI_COLLECTED, seed, TOOLS, objectIds, balance, addDays };
