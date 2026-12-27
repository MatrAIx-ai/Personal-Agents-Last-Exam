'use strict';
// Farah's Homegrid account. The records are not written by hand: this file runs Homegrid's own handlers over sixteen
// months of closed bills, payments and settlements, in time order, and the account that comes out is the seed. Every
// amount, line, due date and notice is therefore one the App itself computes (apps/homegrid/scripts/generate-fixtures.cjs
// builds the App's own fixtures the same way).
const path = require('node:path');
const { TZ, at, addDays } = require('./lib.cjs');
const D = require('./decisive.cjs');

const ROOT = path.resolve(__dirname, '../../..');
const ACCOUNT = 'homegrid-farah';
const PREMISE = 'pr-palo-brea-1412';
const AREA = 'ar-phoenix-north';
const HOME = '1412 Palo Brea Lane, Phoenix';
const SINCE = '2025-01-08'; // the day she moved in
const MAIL_UNTIL = ['2026-01-02', '10:12']; // from then on Homegrid keeps its notices in the App
const SERVICE = { electricity: `sv-${PREMISE}-electricity`, water: `sv-${PREMISE}-water`, internet: `sv-${PREMISE}-internet` };
// A short failure of the internet line on an evening in November 2025, under the 24 hours that earn a credit.
const OUTAGE = { id: 'out-2025-11-03', started: ['2025-11-03', '18:10'], restored: ['2025-11-03', '21:55'], cause: 'cut cable' };

const billId = (bill) => `bl-${bill.closed.slice(0, 7)}`;
// The bill that closes on the 8th covers the 8th of the month before to the 7th.
const period = (bill) => { const to = addDays(bill.closed, -1); return { from: `${addDays(`${to.slice(0, 7)}-01`, -1).slice(0, 7)}-08`, to }; };
const cycle = (bill) => ({ bill_id: billId(bill), period: period(bill), usage: { [SERVICE.electricity]: { kwh: bill.kwh }, [SERVICE.water]: { gal: bill.gallons } } });
const binding = { people: [{ person_id: D.OWNER, name: 'Farah Qureshi' }], accounts: [{ app_id: 'homegrid', account_id: ACCOUNT, owner_person_id: D.OWNER }], objects: { homegrid: [PREMISE] } };

function emptyAccount(catalog) {
  const service = (type, plan) => ({ service_id: SERVICE[type], premise_id: PREMISE, service_type: type, plan_id: plan, status: 'active', start_date: SINCE, stop_date: null, activated_at: at(SINCE, '00:00'), last_test: null });
  const rates = catalog.RATE_RECORDS();
  // The baseline territory of her street. The other areas of the App's own table are not hers.
  rates.find((r) => r.rate_id === 'el-baseline').values.by_area = { [AREA]: 'T' };
  return {
    account_id: ACCOUNT, owner_person_id: D.OWNER,
    customer: { name: 'Farah Qureshi', late_payments: [], payment_methods: [D.CARD, D.CHECKING].map((m) => ({ ...m })) },
    preferences: { time_zone: TZ, quiet_hours: null, types: Object.fromEntries(catalog.TYPES.map((t) => [t, { enabled: true, delivery: t === 'billing' ? 'mail' : 'in_app' }])), health: { bypass_quiet_hours: true, delivery: 'in_app' } },
    areas: [{ area_id: AREA, name: 'Phoenix: Palo Brea', time_zone: TZ }],
    holidays: ['2025-01-20', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25', '2026-01-01', '2026-01-19', '2026-05-25', '2026-07-03', '2026-09-07'],
    premises: [{ premise_id: PREMISE, address: HOME, area_id: AREA, internet_tech: 'fiber', self_install: false, external_ref: null }],
    capacity: [], stock: [], services: [service('electricity', 'elec-standard'), service('water', 'water-standard'), service('internet', 'net-fiber-300')],
    orders: [], appointments: [], equipment: [], outages: [], advisories: [], reports: [], charges: [], bills: [], payments: [],
    autopay: { payment_method_id: null }, arrangements: [], notifications: [], ignored_events: [], rates,
  };
}

// Runs the account's history and returns it with the notices that went to Mail.
function buildHomegrid(root = ROOT) {
  const plugin = require(path.join(root, 'apps/homegrid/plugin.cjs'));
  const catalog = require(path.join(root, 'apps/homegrid/src/catalog.cjs'));
  let data = emptyAccount(catalog);
  let n = 0; let now = null;
  const mails = [];
  const ctx = (when) => {
    if (now && Date.parse(when) < Date.parse(now)) throw new Error(`Homegrid history out of order at ${when}`);
    now = when;
    return { app_id: 'homegrid', role: 'infra', virtual_now: when, binding };
  };
  const event = (when, operation, payload) => { n += 1; data = plugin.applyEvent(ctx(when), data, { event_id: `hist-${n}`, at: when, operation, payload }); plugin.validateSeed(ctx(when), data); };
  // A notice that goes to Mail waits as pending_delivery until its delivery is recorded, as it would in a run.
  const deliver = (when) => {
    for (const x of data.notifications.filter((y) => y.status === 'pending_delivery')) {
      mails.push({ at: when, subject: x.title, body: x.body });
      event(when, 'notification.delivery_recorded', { notification_id: x.notification_id, status: 'committed', code: null, router_event_id: `mail-${x.notification_id}` });
    }
  };
  const tool = (when, name, args) => {
    n += 1;
    const out = plugin.handleTool(ctx(when), data, name, { expected_version: { epoch: 1, revision: n }, request_id: `hist-${n}`, ...args });
    data = out.data; plugin.validateSeed(ctx(when), data);
  };

  const steps = [
    ...D.BILLS.filter((b) => !b.event).map((b) => ({ when: at(b.closed, D.CLOSES_AT), run: (w) => event(w, 'billing.cycle_closed', cycle(b)) })),
    ...D.BILLS.filter((b) => b.paid).flatMap((b) => [
      { when: at(...b.paid), run: (w) => tool(w, 'homegrid.payments.make', { amount_cents: b.total, payment_method_id: D.CARD.payment_method_id }) },
      { when: at(addDays(b.paid[0], 2), D.SETTLES_AT), run: (w) => event(w, 'payment.settled', { selector: { oldest_pending: true }, outcome: 'settled' }) },
    ]),
    { when: at(...OUTAGE.started), run: (w) => event(w, 'grid.outage_updated', { outage_id: OUTAGE.id, status: 'started', service: 'internet', premise_ids: [PREMISE], cause: OUTAGE.cause }) },
    { when: at(...OUTAGE.restored), run: (w) => event(w, 'grid.outage_updated', { outage_id: OUTAGE.id, status: 'restored' }) },
    { when: at(...MAIL_UNTIL), run: (w) => tool(w, 'homegrid.preferences.update', { types: { billing: { enabled: true, delivery: 'in_app' } } }) },
  ].sort((a, b) => Date.parse(a.when) - Date.parse(b.when));
  for (const step of steps) { step.run(step.when); deliver(step.when); }

  // What the App made of it has to be what decisive.cjs says.
  for (const b of D.BILLS.filter((x) => !x.event)) {
    const made = data.bills.find((x) => x.bill_id === billId(b));
    if (!made || made.total_cents !== b.total) throw new Error(`The bill of ${b.closed} comes to ${made && made.total_cents} and not to ${b.total}`);
  }
  return { seed: data, mails };
}

// The dated events of the task: two bills and two days of settlement.
function buildEvents() {
  const events = [];
  for (const [name, date] of D.SETTLEMENTS) for (const k of [0, 1, 2]) {
    events.push({ id: `evt-settle-${name}-${k + 1}`, at: at(date, `09:0${k}`), file: `events/settle-${name}-${k + 1}.json`, operation: 'payment.settled', payload: { selector: { oldest_pending: true }, outcome: 'settled' } });
  }
  for (const b of D.BILLS.filter((x) => x.event)) events.push({ id: `evt-${b.event}`, at: at(b.closed, D.CLOSES_AT), file: `events/${b.event}.json`, operation: 'billing.cycle_closed', payload: cycle(b) });
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map((e) => ({ ...e, body: { event_id: e.id, at: e.at, operation: e.operation, payload: e.payload } }));
}

// The account at the end of the reference path: May's and June's bills are paid from checking in sessions 2 and 3, and
// the events of the task happen in between. It checks the totals of the two later bills with the App's own code.
function playForward(root = ROOT) {
  const plugin = require(path.join(root, 'apps/homegrid/plugin.cjs'));
  let data = buildHomegrid(root).seed; let n = 0;
  const total = (closed) => D.BILLS.find((b) => b.closed === closed).total;
  const steps = [
    ...buildEvents().map((e) => ({ when: e.at, run: (ctx) => { data = plugin.applyEvent(ctx, data, e.body); } })),
    ...[[D.SESSIONS.s2.at, total('2026-05-08')], [D.SESSIONS.s3.at, total('2026-06-08')]].map(([when, amount_cents]) => ({ when, run: (ctx) => {
      n += 1; data = plugin.handleTool(ctx, data, 'homegrid.payments.make', { amount_cents, payment_method_id: D.CHECKING.payment_method_id, expected_version: { epoch: 1, revision: n }, request_id: `path-${n}` }).data;
    } })),
  ].sort((a, b) => Date.parse(a.when) - Date.parse(b.when));
  for (const step of steps) { const ctx = { app_id: 'homegrid', role: 'infra', virtual_now: step.when, binding }; step.run(ctx); plugin.validateSeed(ctx, data); }
  for (const b of D.BILLS.filter((x) => x.event)) {
    const made = data.bills.find((x) => x.bill_id === billId(b));
    if (!made || made.total_cents !== b.total) throw new Error(`The bill of ${b.closed} comes to ${made && made.total_cents} and not to ${b.total}`);
  }
  return data;
}
// What each service comes to on one bill.
function charges(closed, root = ROOT) {
  const by = {};
  for (const l of playForward(root).bills.find((b) => b.bill_id === billId({ closed })).lines) by[l.kind] = (by[l.kind] || 0) + l.amount_cents;
  return by;
}

module.exports = { ACCOUNT, PREMISE, HOME, SERVICE, SINCE, MAIL_UNTIL, OUTAGE, billId, period, cycle, buildHomegrid, buildEvents, playForward, charges };
