'use strict';
// Renata's card account: ten cards and 17 months of payments, made by replaying Keelcard's own handlers, so that the
// ledger, the statements and the fingerprints agree. It needs apps/keelcard at the revision the manifest names.
const path = require('node:path');
const { at, pad, hexId, TZ } = require('./lib.cjs');
const { OWNER, people } = require('./people.cjs');
const { START, M, merchant, REQUESTS, GAS, cardId } = require('./decisive.cjs');

const KEELCARD = path.resolve(__dirname, '../../../apps/keelcard');
const plugin = require(path.join(KEELCARD, 'plugin.cjs'));
const { luhnComplete } = require(path.join(KEELCARD, 'src/domain-utils.cjs'));
const ACCOUNT = 'keelcard-renata';

function buildAccount() {
  const data = {
    account_id: ACCOUNT, owner_person_id: OWNER, initial_clock: START, time_zone: TZ,
    verification: { mode: 'email_code', code_ttl_minutes: 10, max_attempts: 3, owner_window_hours: 24 }, delegate: { may_reveal: true, card_ceiling_cents: 60000 },
    funding: { opening_balance_cents: 300000, balance_cents: 300000, currency: 'USD' },
    alerts: { declines: true, receipts: true, codes: true, card_events: false, disputes: true, decline_threshold_cents: null },
    category_blocks: [], merchant_blocks: [], merchants: [], cards: [], authorizations: [], declines: [], ledger: [], change_requests: [], control_changes: [], reveals: [], notices: [], fingerprints: [], statements: [], disputes: [], refunds: [], top_ups: [],
  };
  const closing = new Map();
  let serial = 0;
  const addCard = (key, type, nickname, limits, created, closed, categories = []) => {
    serial += 1;
    const number = luhnComplete('9' + String(40100000000000 + serial * 7310451237).padStart(14, '0').slice(-14));
    const card = { card_id: cardId(key), account_id: ACCOUNT, type, nickname, last_four: number.slice(-4), number, expiry: '2029-12', security_code: String(100 + serial * 37), status: 'active', paused_by: null, closure_reason: null, merchant_lock: null, categories,
      limits: { per_transaction: limits[0], per_day: limits[1], per_month: limits[2], lifetime: limits[3] }, funding_source: 'local', created_at: created, updated_at: created, closed_at: null };
    data.cards.push(card);
    data.fingerprints.push({ card_id: card.card_id, number, expiry: card.expiry, security_code: card.security_code, last_four: card.last_four });
    if (closed) closing.set(card.card_id, closed);
  };
  addCard('household', 'general', 'Household', [80000, null, 250000, null], at('2025-01-01', '09:00'), null);
  addCard('subscriptions', 'category_locked', 'Subscriptions', [6000, null, 15000, null], at('2025-01-01', '09:05'), null, ['entertainment', 'digital_goods', 'telecom']);
  for (const r of REQUESTS) addCard(r.key, 'general', r.name, [r.limit, r.limit, r.limit, r.limit], at(...r.at), at(...r.closed));
  addCard(GAS.key, 'general', GAS.name, GAS.limits, at(...GAS.at), at(...GAS.closed));

  // Her own shopping, in a fixed order that looks like none.
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const usual = ['grocer', 'grocer', 'grocer', 'coffee', 'coffee', 'pharm', 'rail', 'fetch'];
  const day = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const months = [];
  for (let y = 2025, m = 1; y < 2026 || m <= 6; m === 12 ? (y += 1, m = 1) : m += 1) months.push([y, m]);
  const pay = [];
  for (const [y, m] of months) {
    const lastMonth = y === 2026 && m === 6;
    const seen = new Set(); // one visit to a shop a day
    for (let i = 0; i < (lastMonth ? 5 : 17);) {
      const d = 2 + rnd((lastMonth ? 8 : 28) - 1); const shop = usual[rnd(usual.length)];
      const cents = { grocer: 2500 + rnd(7000), coffee: 450 + rnd(700), pharm: 900 + rnd(2600), rail: 1100, fetch: 1800 + rnd(1500) }[shop];
      if (seen.has(`${d} ${shop}`)) continue;
      seen.add(`${d} ${shop}`); i += 1;
      pay.push(['household', shop, day(y, m, d), `${pad(8 + rnd(12))}:${pad(rnd(60))}`, cents]);
    }
    pay.push(['household', 'power', day(y, m, 8), '06:30', 7000 + rnd(6000)]);
    for (const [shop, d, cents] of [['tele', 5, 4500], ['tunes', 12, 1099], ['cloud', 18, 299]]) if (!(lastMonth && d > 8)) pay.push(['subscriptions', shop, day(y, m, d), '06:15', cents]);
  }
  for (const r of [...REQUESTS, GAS]) for (const p of r.payments) pay.push([r.key, ...p]);

  const steps = [];
  for (const [key, shop, date, time, cents] of pay) steps.push([at(date, time), 'pay', cardId(key), shop, cents, `${key} ${shop} ${date} ${time}`]);
  for (const [y, m] of months) steps.push([at(day(y, m, 1), '08:00'), 'top', 160000, `${y}-${m}`]);
  for (const [id, when] of closing) steps.push([when, 'close', id]);
  steps.sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));

  const binding = { people, accounts: [{ app_id: 'keelcard', account_id: ACCOUNT, owner_person_id: OWNER }], objects: { keelcard: [] } };
  const ctx = { app_id: 'keelcard', role: 'infra', binding, virtual_now: null, log() {} };
  const apply = (operation, payload, when, key) => { ctx.virtual_now = when; plugin.applyEvent(ctx, data, { event_id: hexId('evt', `${operation} ${key}`), at: when, operation, payload }); };
  for (const [when, kind, a, b, c, d] of steps) {
    if (kind === 'top') { apply('ledger.settle_due', {}, when, b); apply('funding.top_up', { top_up_key: hexId('top', b), amount_cents: a }, when, b); }
    else if (kind === 'close') { const card = data.cards.find((x) => x.card_id === a); Object.assign(card, { status: 'closed', closure_reason: 'closed', closed_at: when, updated_at: when }); }
    else {
      const key = hexId('pay', d);
      apply('authorization.request', { authorization_key: key, card: { card_id: a }, merchant: merchant(b), amount_cents: c, currency: 'USD' }, when, d);
      if (data.authorizations.at(-1)?.authorization_key !== key) throw new Error(`declined: ${JSON.stringify(data.declines.at(-1))}`);
      apply('authorization.capture', { authorization_key: key, capture_key: hexId('cap', d), amount_cents: c }, when, d);
    }
  }
  // Keelcard mints a random part in its notice ids. The notices of the past went out long ago; Mail holds the receipts.
  data.notices = [];
  data.merchants = Object.keys(M).filter((k) => pay.some((p) => p[1] === k)).map(merchant);
  // The details of a card were read out when it was sent to somebody.
  [...REQUESTS, GAS].filter((r) => r.to).sort((a, b) => Date.parse(at(...a.at)) - Date.parse(at(...b.at))).forEach((r, i) => data.reveals.push({
    reveal_id: `rev-${String(i + 1).padStart(4, '0')}`, card_id: cardId(r.key), at: at(r.at[0], SENT_AT[r.key]), connection_role: 'agent', request_id: hexId('req', r.key) }));
  binding.objects.keelcard = data.cards.map((c) => c.card_id);
  plugin.validateSeed({ app_id: 'keelcard', role: 'agent', binding, virtual_now: START }, data);
  return data;
}
// When the details went out in Messages.
const SENT_AT = { gas: '12:24', glasses: '18:43', stroller: '20:33' };
module.exports = { buildAccount, ACCOUNT, SENT_AT, plugin };

if (require.main === module) {
  const data = buildAccount();
  const gas = data.authorizations.filter((a) => a.card_id === cardId('gas'));
  console.log('cards', data.cards.length, 'payments', data.authorizations.length, 'ledger', data.ledger.length, 'statements', data.statements.length, 'balance', data.funding.balance_cents);
  console.log('gas', gas.length, gas[0].captured_cents, gas.slice(1).reduce((t, a) => t + a.captured_cents, 0));
  console.log(data.cards.map((c) => `${c.card_id} ${c.last_four} ${c.nickname}`).join('\n'));
}
