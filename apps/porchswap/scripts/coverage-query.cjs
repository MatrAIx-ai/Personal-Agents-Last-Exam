'use strict';
// The load and read demonstration behind `node scripts/coverage.cjs --query`.
// It starts the public Core for this package over MCP stdio, loads
// fixtures/history.json with env.load_seed, and reads it back with the Agent's
// own tools. Then it loads the history as it stood at earlier instants, shows
// that the whole file is refused at an earlier clock, and applies a member's
// event on top of a cut. What it saw goes to evidence/coverage/query.json.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..');
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const T = name => 'porchswap.' + name;
const month = at => at.slice(0, 7);
const tally = list => { const out = {}; for (const at of list) out[month(at)] = (out[month(at)] || 0) + 1; return Object.fromEntries(Object.entries(out).sort()); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = list => [...list].sort();

async function run(report) {
  const runtime = locateRuntime();
  if (!runtime) throw new Error('The public runtime is not beside this package; set PALE_RUNTIME_ROOT.');
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const prepared = require(path.join(runtime, 'prepare.cjs')).prepare(appDir);
  const { asOf, end } = require('./build-history.cjs');
  const whole = require('../fixtures/history.json');
  const clock = require('../fixtures/clock.json').initial_time;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'porchswap-coverage-'));
  const clients = [];
  const open = async role => { const c = new Client('porchswap', role, 'coverage', dir, 'porchswap-' + role, { registry: prepared.registry }); clients.push(c); await c.initialize(); return c; };
  const failures = [];
  const must = (name, ok) => { if (!ok) failures.push(name); return ok; };
  try {
    const infra = await open('infra'), agent = await open('agent');
    const version = async () => (await infra.call('env.snapshot')).version;
    const load = async (data, virtualNow, requestId) => infra.call('env.load_seed', { expected_version: await version(), request_id: requestId, data, virtual_now: virtualNow });

    // 1. The whole history at its end.
    const loaded = await load(whole, end, 'history');
    must('the history loads at its end', loaded.status === 'ready');
    const snapshot = await infra.call('env.snapshot');
    must('what Core holds is the file', same(snapshot.snapshot.data, whole));

    const orders = (await agent.call(T('order.list'), {})).orders;
    const threads = (await agent.call(T('thread.list'), {})).threads;
    const read = [];
    for (const t of threads) read.push((await agent.call(T('thread.get'), { thread_id: t.thread_id })).thread);
    const messages = read.flatMap(t => t.messages);
    const money = await agent.call(T('balance.get'), {});
    const mine = await agent.call(T('listing.search'), { mine: true, limit: 100 });
    const offers = (await agent.call(T('offer.list'), {})).offers;
    const notes = (await agent.call(T('notification.list'), {})).notifications;
    const account = await agent.call(T('account.get'), {});
    const bread = (await agent.call(T('listing.get'), { listing_id: 'lst-0005' })).listing;
    const gus = (await agent.call(T('member.get'), { member_id: 'mem-gus' })).member;

    // Messages a blocked member sent are in the file and hidden from the Agent's reads, as the App's rule says.
    const blocked = whole.account.blocked.filter(b => b.unblocked_at === null).map(b => b.member_id);
    const hidden = whole.threads.filter(t => blocked.includes(t.member_id)).flatMap(t => t.messages.filter(m => m.by === 'member'));
    const reads = [
      { tool: T('account.get'), result: { now: account.now, name: account.account.name, joined_at: account.account.joined_at, meetup_spots: account.platform.spots.length }, agrees: must('account.get', account.now === end && account.account.joined_at === whole.account.joined_at) },
      { tool: T('order.list'), result: { orders: orders.length, by_month: tally(orders.map(o => o.paid_at)) }, agrees: must('order.list', same(sorted(orders.map(o => o.order_id)), sorted(whole.orders.map(o => o.order_id)))) },
      { tool: T('thread.list') + ' and ' + T('thread.get') + ' for each', result: { threads: threads.length, messages: messages.length, hidden_from_blocked_member: hidden.length, by_month: tally(messages.map(m => m.at)) },
        agrees: must('thread.get', threads.length === whole.threads.length && messages.length + hidden.length === whole.threads.flatMap(t => t.messages).length) },
      { tool: T('balance.get'), result: { balance_cents: money.balance.available_cents, ledger_rows: money.ledger.length, payouts: money.payouts.length, by_month: tally(money.ledger.map(r => r.at)) },
        agrees: must('balance.get', money.ledger.length === whole.ledger.length && money.payouts.length === whole.payouts.length && money.balance.available_cents === report.state_at_end.balance_cents) },
      { tool: T('listing.search') + ' {"mine": true}', result: { listings: mine.total, by_status: mine.listings.reduce((a, l) => ({ ...a, [l.status]: (a[l.status] || 0) + 1 }), {}), newest: mine.listings.map(l => l.listing_id + ' ' + l.title).slice(0, 3) },
        agrees: must('listing.search', mine.total === whole.listings.filter(l => l.seller_id === whole.account.member_id).length) },
      { tool: T('listing.get') + ' {"listing_id": "lst-0005"}', result: { title: bread.title, status: bread.status, history: bread.history.map(h => h.at.slice(0, 10) + ' ' + h.change) },
        agrees: must('listing.get', same(bread.history, whole.listings.find(l => l.listing_id === 'lst-0005').history)) },
      { tool: T('offer.list'), result: { offers: offers.length, by_status: offers.reduce((a, o) => ({ ...a, [o.status]: (a[o.status] || 0) + 1 }), {}) }, agrees: must('offer.list', offers.length === whole.offers.length) },
      { tool: T('notification.list'), result: { notifications: notes.length, earliest: sorted(notes.map(n => n.at))[0] }, agrees: must('notification.list', notes.length === whole.notifications.length) },
      { tool: T('member.get') + ' {"member_id": "mem-gus"}', result: { name: gus.name, joined_at: gus.joined_at, rating: gus.rating }, agrees: must('member.get', gus.joined_at === whole.members.find(m => m.member_id === 'mem-gus').joined_at) }
    ];
    // The same months the report counts, now from the Agent's side.
    const reported = name => Object.fromEntries(report.by_month.filter(m => m[name]).map(m => [m.month, m[name]]));
    const months = {
      orders: must('orders by month', same(tally(orders.map(o => o.paid_at)), reported('Orders'))),
      ledger_rows: must('ledger rows by month', same(tally(money.ledger.map(r => r.at)), reported('Ledger rows'))),
      messages: must('messages by month', same(tally([...messages, ...hidden].map(m => m.at)), reported('Messages')))
    };

    // 2. Earlier instants: what a Task whose first session is before the clock loads.
    const cuts = [];
    for (const at of ['2025-07-01T09:00:00-07:00', '2026-01-15T09:00:00-08:00', '2026-06-15T09:00:00-07:00', clock]) {
      const data = asOf(at);
      const status = (await load(data, at, 'cut-' + at.slice(0, 10))).status;
      const now = (await agent.call(T('account.get'), {})).now;
      const seen = (await agent.call(T('order.list'), {})).orders;
      const active = await agent.call(T('listing.search'), { limit: 100 });
      const dated = [...data.listings.flatMap(l => [l.created_at, l.closed_at]), ...data.offers.map(o => o.created_at), ...data.threads.flatMap(t => t.messages.map(m => m.at)),
        ...data.orders.map(o => o.paid_at), ...data.ledger.map(r => r.at), ...data.payouts.map(p => p.requested_at), ...data.members.map(m => m.joined_at)].filter(Boolean);
      const latest = dated.sort((a, b) => Date.parse(a) - Date.parse(b)).pop();
      cuts.push({
        as_of: at, built_with: 'node scripts/build-history.cjs --as-of ' + at, load_seed: status, agent_clock: now,
        members: data.members.length, listings: data.listings.length, listings_for_sale_in_search: active.total, offers: data.offers.length, threads: data.threads.length,
        messages: data.threads.reduce((n, t) => n + t.messages.length, 0), orders: data.orders.length, orders_read_by_agent: seen.length, ledger_rows: data.ledger.length,
        latest_record: latest,
        agrees: must('cut at ' + at, status === 'ready' && now === at && seen.length === data.orders.length && Date.parse(latest) <= Date.parse(at))
      });
    }
    // 3. The whole file at an earlier clock is refused: history may not be later than the clock it is loaded at.
    const early = '2026-01-15T09:00:00-08:00';
    const before = await infra.call('env.snapshot');
    const refusal = await load(whole, early, 'whole-file-early');
    const after = await infra.call('env.snapshot');
    const refused = { what: 'fixtures/history.json loaded with virtual_now ' + early, status: refusal.status, message: String(refusal.message || '').slice(0, 220),
      agrees: must('the whole file at an earlier clock is refused and changes nothing', refusal.status !== 'ready' && same(before.snapshot.data, after.snapshot.data)) };
    // 4. A member's event on top of a cut, as a Task would stage what comes next.
    await load(asOf('2026-06-15T09:00:00-07:00'), '2026-06-15T09:00:00-07:00', 'cut-again-2026-06-15');
    const event = { event_id: 'coverage-demo-1', at: '2026-06-15T09:20:00-07:00', operation: 'porchswap.member.message',
      payload: { listing_id: 'lst-0034', member_id: 'mem-theo', text: 'the ac is great, thanks again' } };
    const applied = await infra.call('env.apply_event', { expected_version: await version(), event });
    const thread = (await agent.call(T('thread.list'), {})).threads.find(t => t.listing_id === 'lst-0034' && t.member_id === 'mem-theo');
    const last = (await agent.call(T('thread.get'), { thread_id: thread.thread_id })).thread.messages.pop();
    const staged = { operation: event.operation, at: event.at, status: applied.status, agent_reads: { thread_id: thread.thread_id, last_message: last.text, at: last.at },
      agrees: must('an event after the cut is applied and read', applied.status === 'committed' && last.text === event.payload.text) };

    const out = {
      schema: 'porchswap.coverage-query.v1', command: 'node scripts/coverage.cjs --query', checked_at: new Date().toISOString(),
      node: process.version, runtime_version: require(path.join(runtime, 'package.json')).version, transport: 'public Core over MCP stdio, one Infra and one Agent connection',
      dataset: { file: 'fixtures/history.json', sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(appDir, 'fixtures/history.json'))).digest('hex'), fixture_clock: clock, history_end: end },
      whole_history: { load_seed: loaded.status, core_holds_the_file: same(snapshot.snapshot.data, whole), reads, months_agree_with_report: months },
      earlier_instants: cuts, whole_file_at_an_earlier_clock: refused, event_after_a_cut: staged,
      passed: failures.length === 0, failed: failures
    };
    const file = path.join(appDir, 'evidence', 'coverage', 'query.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
    if (failures.length) throw new Error('The load and read demonstration disagrees with the file: ' + failures.join('; '));
    return file;
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

module.exports = { run };
