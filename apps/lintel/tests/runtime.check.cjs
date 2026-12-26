'use strict';
// Real-MCP checks of Lintel on the public PALE runtime: policy profiles and constraints,
// writes with request IDs and versions, events, the virtual clock, history loading, reset
// and instance isolation. Complements `npm run app:verify`, which is generic.
//
//   npm run check:runtime            (from apps/lintel, inside a public PALE checkout)
//   PALE_RUNTIME_ROOT=/path/to/runtime node tests/runtime.check.cjs [--output report.json]
//
// It starts separate Agent and Infra MCP processes on a disposable copy of this package and
// leaves nothing behind. It finds the runtime the way the provided service.cjs does.
const fs = require('node:fs');
const path = require('node:path');
const FIXTURE = require('../fixtures/minimal.json'); // counts the second instance starts from

const appDirectory = path.resolve(__dirname, '..');
let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = appDirectory;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw new Error('Run this in the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
const { prepare } = require(path.join(path.resolve(runtime), 'prepare.cjs'));
const { Client } = require(path.join(path.resolve(runtime), 'client.cjs'));
const { prepareSmoke } = require('./smoke-package.cjs');

const at = (date, time) => date + 'T' + time + ':00-04:00';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, status: ok ? 'passed' : 'failed', ...(detail === undefined ? {} : { detail }) });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail === undefined ? '' : '  ->  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))));
}

async function main() {
  const prepared = prepareSmoke(prepare, appDirectory);
  const clients = [];
  const stateDir = path.join(prepared.root, 'state');
  const open = async (role, run, options = {}, directory = stateDir) => {
    const client = new Client(prepared.app, role, run, directory, 'lintel-runtime-check', { registry: prepared.registry, ...options });
    clients.push(client);
    await client.initialize();
    return client;
  };
  const names = async client => (await client.request('tools/list')).result.tools.map(tool => tool.name).sort();
  try {
    const tools = JSON.parse(fs.readFileSync(path.join(appDirectory, 'tools.json'), 'utf8'));
    const reads = tools.filter(t => t.read_only).map(t => t.name), writes = tools.filter(t => !t.read_only).map(t => t.name);

    // ---- 1. the scenario profile: reads, plus one write limited to one record and field ----
    const infra = await open('infra', 'policy');
    const agent = await open('agent', 'policy');
    const snap = async (client = infra) => client.call('env.snapshot');
    let s = await snap();
    check('scenario profile lists every read and only the constrained write', same(await names(agent), [...reads, 'lintel.applications.update'].sort()), (await names(agent)).length + ' tools');
    check('no Infra operation is listed on the Agent connection', (await names(agent)).every(name => !name.startsWith('env.')));
    const denied = await agent.call('lintel.applications.start', { id: 'lst-0101', request_id: 'p-1', expected_version: s.version });
    check('a write outside the profile is permission_denied and applies nothing', denied.status === 'permission_denied' && denied.applied === false && same((await snap()).snapshot.data, s.snapshot.data), denied.status);
    const documents = [{ kind: 'photo_id', name: 'Driver licence' }, { kind: 'pay_stub', name: 'Pay stub, May 2027' }];
    const otherId = await agent.call('lintel.applications.update', { id: 'app-000003', patch: { documents }, request_id: 'p-2', expected_version: s.version });
    check('the constrained write is refused for another ID', otherId.status === 'permission_denied', otherId.status);
    const otherField = await agent.call('lintel.applications.update', { id: 'app-000004', patch: { desired_lease_months: 12 }, request_id: 'p-3', expected_version: s.version });
    check('the constrained write is refused for another field', otherField.status === 'permission_denied', otherField.status);
    const allowed = await agent.call('lintel.applications.update', { id: 'app-000004', patch: { documents }, request_id: 'p-4', expected_version: s.version });
    check('the constrained write commits for its own ID and field', allowed.status === 'committed' && allowed.application.missing_documents.length === 0 && allowed.version.revision === s.version.revision + 1, allowed.status);
    for (const name of ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.advance_time']) {
      const guess = await agent.call(name, {});
      if (guess.status !== 'permission_denied') check('Agent cannot call ' + name, false, guess.status);
    }
    check('Agent cannot reset, load history, inject events, snapshot or move the clock by guessing names', true);

    // ---- 2. a workflow under the sandbox profile, over real MCP ----------------------------
    s = await snap();
    const reset = await infra.call('env.reset', { expected_version: s.version, profile: 'sandbox' });
    s = await snap();
    check('env.reset switches profile, restores the fixture and starts a new epoch', reset.status === 'ready' && s.version.epoch === 2 && s.version.revision === 0 && s.snapshot.profile === 'sandbox' && same(s.snapshot.data, s.snapshot.initial_data));
    check('sandbox profile lists all ' + tools.length + ' tools', same(await names(agent), tools.map(t => t.name).sort()));
    const listing = JSON.parse(fs.readFileSync(path.join(appDirectory, 'tests/smoke-scenario.json'), 'utf8')).payload.listing;
    const posted = await infra.call('env.apply_event', { expected_version: s.version, event: { event_id: 'evt-post', at: at('2027-06-09', '09:30'), operation: 'lintel.listing.upsert',
      payload: { listing, slots: [{ id: 'slot-0142-0612-1100', start: at('2027-06-12', '11:00'), end: at('2027-06-12', '11:30') }, { id: 'slot-0142-0612-1400', start: at('2027-06-12', '14:00'), end: at('2027-06-12', '14:30') }] } } });
    check('a task event commits and moves the clock to its time', posted.status === 'committed' && (await snap()).snapshot.virtual_now === at('2027-06-09', '09:30'), posted.status);
    const found = await agent.call('lintel.listings.search', { max_rent: 1900, bedrooms: 2, pets: 'cats', move_in_by: '2027-08-01' });
    check('search finds the new listing', found.status === 'ok' && found.items.some(l => l.id === 'lst-0142'), found.items.map(l => l.id));
    const quote = (await agent.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1100' })).quote;
    s = await snap();
    const moved = await infra.call('env.advance_time', { expected_version: s.version, virtual_now: at('2027-06-10', '10:05'), request_id: 'clock-1' });
    check('env.advance_time moves the clock without calling Lintel', moved.status === 'committed' && same((await snap()).snapshot.data, s.snapshot.data));
    s = await snap();
    const confirmArgs = { id: 'slot-0142-0612-1100', quote, request_id: 'book-1', expected_version: s.version };
    const booked = await agent.call('lintel.tours.book.confirm', confirmArgs);
    let after = await snap();
    const stored = after.snapshot.data.tours.find(t => t.id === booked.id);
    check('confirm commits: result, stored record and version agree', booked.status === 'committed' && stored && stored.status === 'confirmed' && stored.request_id === 'book-1' && stored.confirmed_at === at('2027-06-10', '10:05') && same(booked.version, after.version), booked.id);
    const note = after.snapshot.data.notifications.at(-1);
    check('one tour.confirmed notification names the tour and the request', note.kind === 'tour.confirmed' && note.source_object.object_id === booked.id && note.cause.id === 'book-1', note.title);
    const retry = await agent.call('lintel.tours.book.confirm', confirmArgs);
    check('the same request again returns the stored result with duplicate: true and adds nothing', retry.duplicate === true && retry.id === booked.id && same((await snap()).snapshot.data, after.snapshot.data));
    const changed = await agent.call('lintel.tours.book.confirm', { ...confirmArgs, id: 'slot-0142-0612-1400' });
    check('the same request_id with different arguments is idempotency_conflict', changed.status === 'idempotency_conflict' && changed.applied === false, changed.status);
    const stale = await agent.call('lintel.tours.cancel', { id: booked.id, request_id: 'cancel-stale', expected_version: s.version });
    check('a stale expected_version is stale_version and applies nothing', stale.status === 'stale_version' && same((await snap()).snapshot.data, after.snapshot.data), stale.status);

    const second = (await agent.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1400' })).quote;
    await infra.call('env.apply_event', { expected_version: after.version, event: { event_id: 'evt-take', at: at('2027-06-10', '10:10'), operation: 'lintel.tour.slot_take', payload: { slot_id: 'slot-0142-0612-1400' } } });
    after = await snap();
    const taken = await agent.call('lintel.tours.book.confirm', { id: 'slot-0142-0612-1400', quote: second, request_id: 'book-2', expected_version: after.version });
    check('a slot another renter took between quote and confirm is slot_unavailable', taken.status === 'slot_unavailable' && taken.applied === false && same((await snap()).snapshot.data, after.snapshot.data), taken.message);
    const bad = await infra.call('env.apply_event', { expected_version: after.version, event: { event_id: 'evt-take-2', at: at('2027-06-10', '10:11'), operation: 'lintel.tour.slot_take', payload: { slot_id: 'slot-0142-0612-1400' } } });
    check('an event that does not fit the state is invalid_event and leaves data and clock alone', bad.status === 'invalid_event' && same((await snap()).snapshot.data, after.snapshot.data) && (await snap()).snapshot.virtual_now === at('2027-06-10', '10:10'), bad.status);
    const unknown = await infra.call('env.apply_event', { expected_version: after.version, event: { event_id: 'evt-clock', at: at('2027-06-10', '10:12'), operation: 'clock.advance', payload: {} } });
    check('there is no clock event', unknown.status === 'invalid_arguments' || unknown.status === 'invalid_event', unknown.status);

    // ---- 3. time: reads follow the clock, the next write stores what fell due --------------
    after = await snap();
    await infra.call('env.advance_time', { expected_version: after.version, virtual_now: at('2027-06-12', '11:00'), request_id: 'clock-2' });
    const listed = (await agent.call('lintel.tours.list', {})).tours.find(t => t.id === booked.id);
    after = await snap();
    check('after the start time the tour reads as completed while the stored record is untouched', listed.status === 'completed' && after.snapshot.data.tours.find(t => t.id === booked.id).status === 'confirmed');
    const late = await agent.call('lintel.tours.cancel', { id: booked.id, request_id: 'cancel-late', expected_version: after.version });
    check('cancelling a tour that has started is invalid_state', late.status === 'invalid_state', late.status);
    const started = await agent.call('lintel.applications.start', { id: 'lst-0142', request_id: 'start-1', expected_version: after.version });
    after = await snap();
    check('the next write stores the completed tour in the same commit', started.status === 'committed' && after.snapshot.data.tours.find(t => t.id === booked.id).status === 'completed');

    // ---- 3b. saved searches, renewal, landlord offers and notice over real MCP --------------
    after = await snap();
    const saved = await agent.call('lintel.saved_searches.create', { criteria: { max_rent: 1900, bedrooms: 2, pets: 'cats' }, request_id: 'ss-1', expected_version: after.version });
    after = await snap();
    await infra.call('env.apply_event', { expected_version: after.version, event: { event_id: 'evt-post-0143', at: at('2027-06-12', '12:00'), operation: 'lintel.listing.upsert',
      payload: { listing: { ...listing, id: 'lst-0143', address: '43 Alder St, Unit 1A', rent: 1760 } } } });
    after = await snap();
    await infra.call('env.advance_time', { expected_version: after.version, virtual_now: at('2027-06-13', '09:00'), request_id: 'clock-3' });
    const alerts = (await agent.call('lintel.alerts.list', { id: saved.id })).alerts[0];
    after = await snap();
    const digestsStored = data => data.notifications.filter(n => n.kind === 'saved_search.digest');
    check('a matching listing is pending in alerts while no digest is stored without a write', saved.status === 'committed' && alerts.pending.map(m => m.listing_id).join() === 'lst-0143' &&
      alerts.next_digest_at === at('2027-06-13', '08:00') && digestsStored(after.snapshot.data).length === 0, alerts.pending.map(m => m.change));
    const asked = await agent.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 12, break_clause_after_months: 6, request_id: 'rt-1', expected_version: after.version });
    after = await snap();
    const digest = digestsStored(after.snapshot.data)[0];
    check('the first write after 08:00 stores one digest, stamped when it fell due and naming that write', asked.status === 'committed' && digestsStored(after.snapshot.data).length === 1 &&
      digest.created_at === at('2027-06-13', '08:00') && digest.cause.id === 'rt-1' && same(digest.listing_ids, ['lst-0143']), digest && digest.title);
    const answer = await infra.call('env.apply_event', { expected_version: after.version, event: { event_id: 'evt-rnw-answer', at: at('2027-06-13', '10:00'), operation: 'lintel.renewal.answer_terms',
      payload: { renewal_id: 'rnw-0001', terms_request_id: asked.terms_request_id, decision: 'granted', option: { option_id: 'opt-12b', term_months: 12, rent: 1190, break_clause_after_months: 6 } } } });
    after = await snap();
    check('the landlord\'s answer adds the option and one renewal.terms_answered notification', answer.status === 'committed' && after.snapshot.data.notifications.at(-1).kind === 'renewal.terms_answered' &&
      after.snapshot.data.renewals[0].options.some(o => o.option_id === 'opt-12b'));
    const renewalQuote = (await agent.call('lintel.renewal.accept.preview', { id: 'rnw-0001', option_id: 'opt-12b' })).quote;
    const acceptArgs = { id: 'rnw-0001', quote: renewalQuote, request_id: 'acc-1', expected_version: after.version };
    const accepted = await agent.call('lintel.renewal.accept.confirm', acceptArgs);
    after = await snap();
    const lease = after.snapshot.data.leases.find(l => l.id === 'lease-0002');
    check('accepting the renewal stores the accepted offer and the lease\'s next term', accepted.status === 'committed' && after.snapshot.data.renewals[0].status === 'accepted' &&
      after.snapshot.data.renewals[0].request_id === 'acc-1' && lease.next_term.source_id === 'rnw-0001' && lease.next_term.rent === 1190 && lease.next_term.break_clause_after_months === 6, lease.next_term);
    const acceptAgain = await agent.call('lintel.renewal.accept.confirm', acceptArgs);
    check('the accept retried with the same request_id is a duplicate and changes nothing', acceptAgain.duplicate === true && same((await snap()).snapshot.data, after.snapshot.data));
    await infra.call('env.apply_event', { expected_version: after.version, event: { event_id: 'evt-ofr-1', at: at('2027-06-13', '11:00'), operation: 'lintel.offer.issue',
      payload: { offer_id: 'ofr-0001', lease_id: 'lease-0002', kind: 'convert_term', term_months: 24, incentive: 500, respond_by: at('2027-06-27', '17:00') } } });
    after = await snap();
    const conflict = await agent.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'accept', request_id: 'ofr-1', expected_version: after.version });
    check('a landlord offer cannot also convert a lease whose next term is agreed', conflict.status === 'invalid_state' && conflict.applied === false && same((await snap()).snapshot.data, after.snapshot.data), conflict.status);
    const declinedOffer = await agent.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'decline', request_id: 'ofr-2', expected_version: after.version });
    after = await snap();
    const twiceOffer = await agent.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'accept', request_id: 'ofr-3', expected_version: after.version });
    check('declining the offer commits once; a second response is already_responded', declinedOffer.offer.status === 'declined' && twiceOffer.status === 'already_responded', twiceOffer.status);
    const tooShort = await agent.call('lintel.notice.preview', { end_date: '2027-07-01' });
    const noticeQuote = (await agent.call('lintel.notice.preview', { end_date: '2027-12-31' })).quote;
    check('the notice quote refuses a date inside the notice period and charges for leaving before the break clause', tooShort.status === 'notice_too_short' && noticeQuote.charge === 2200 &&
      noticeQuote.earliest_penalty_free_end_date === '2028-01-31', [tooShort.status, noticeQuote.charge]);
    const given = await agent.call('lintel.notice.confirm', { quote: noticeQuote, request_id: 'ntc-1', expected_version: after.version });
    after = await snap();
    check('notice.confirm stores the notice with the quoted charge and marks the lease notice_given', given.status === 'committed' && after.snapshot.data.notices[0].charge === 2200 &&
      after.snapshot.data.leases.find(l => l.id === 'lease-0002').status === 'notice_given', given.id);

    // ---- 4. history a Task loads, reset to it, and what reset clears ------------------------
    const history = structuredClone(after.snapshot.initial_data);
    history.leases = []; history.renewals = []; history.notifications = []; // an account with no tenancy
    history.listings = history.listings.filter(l => ['lst-0101', 'lst-0102', 'lst-0103', 'lst-0104'].includes(l.id));
    history.slots = history.slots.filter(slot => history.listings.some(l => l.id === slot.listing_id));
    history.tours = history.tours.filter(tour => history.slots.some(slot => slot.id === tour.slot_id));
    history.applications = []; history.ledger = [];
    const loaded = await infra.call('env.load_seed', { expected_version: after.version, data: history, virtual_now: at('2027-09-01', '08:00') });
    let base = await snap();
    check('env.load_seed accepts a Task-style seed with no asset bundle', loaded.status === 'ready' && same(base.snapshot.data, history) && base.snapshot.virtual_now === at('2027-09-01', '08:00'), 'loaded ' + loaded.loaded + ' records');
    check('seed loading starts a new epoch and clears receipts', base.version.epoch === 3 && base.version.revision === 0 && Object.keys(base.snapshot.receipts).length === 0);
    check('the loaded history is what tools see', (await agent.call('lintel.lease.get', {})).status === 'no_lease' && (await agent.call('lintel.listings.search', {})).total === 4);
    const dangling = structuredClone(history); dangling.slots[0].listing_id = 'lst-missing';
    const refused = await infra.call('env.load_seed', { expected_version: base.version, data: dangling });
    check('history with a dangling reference is rejected and nothing changes', refused.status === 'invalid_seed' && same((await snap()).snapshot.data, history), refused.message);
    const slot = history.slots.find(x => x.status === 'open');
    const past = await agent.call('lintel.tours.book.preview', { id: slot.id });
    check('a slot whose time has passed at the loaded clock is slot_unavailable', past.status === 'slot_unavailable', past.status);
    const app = await agent.call('lintel.applications.start', { id: history.listings[0].id, request_id: 'start-2', expected_version: base.version });
    const dirty = await snap();
    const again = await infra.call('env.reset', { expected_version: dirty.version });
    const clean = await snap();
    check('reset returns snapshot.data and snapshot.virtual_now to the loaded baseline', app.status === 'committed' && again.status === 'ready' && same(clean.snapshot.data, history) && clean.snapshot.virtual_now === at('2027-09-01', '08:00'));
    check('reset starts a new epoch and clears receipts and earlier audit rows', clean.version.epoch === dirty.version.epoch + 1 && Object.keys(clean.snapshot.receipts).length === 0 && clean.snapshot.audit.length <= 1);
    const replay = await agent.call('lintel.applications.start', { id: history.listings[0].id, request_id: 'start-2', expected_version: clean.version });
    const twice = await snap();
    await infra.call('env.reset', { expected_version: twice.version });
    check('a second run from the same baseline gives the same data', replay.status === 'committed' && replay.id === app.id && same(twice.snapshot.data, dirty.snapshot.data) && same((await snap()).snapshot.data, history));

    // ---- 5. a second instance in the same run, as in the Mail-to-Mail example ---------------
    const secondState = path.join(prepared.root, 'state-second-instance');
    const peerInfra = await open('infra', 'policy', { initialProfile: 'sandbox' }, secondState);
    const peerAgent = await open('agent', 'policy', {}, secondState);
    const peer = await snap(peerInfra);
    const mine = await snap();
    check('a second Lintel instance in the same run has its own data and version', peer.snapshot.run_id === mine.snapshot.run_id && peer.version.epoch === 1 && mine.version.epoch > 1 && peer.snapshot.data.listings.length === FIXTURE.listings.length && mine.snapshot.data.listings.length === 4);
    const peerStart = await peerAgent.call('lintel.applications.start', { id: 'lst-0101', request_id: 'start-2', expected_version: peer.version });
    check('a write in one instance does not appear in the other', peerStart.status === 'committed' && same((await snap()).snapshot.data, history) && same((await snap()).version, mine.version) && (await snap(peerInfra)).snapshot.data.applications.length === FIXTURE.applications.length + 1);
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    prepared.cleanup();
  }
}

main().catch(error => { check('runtime check ran to completion', false, error.stack || String(error)); }).finally(() => {
  const failed = checks.filter(c => c.status === 'failed').length;
  const report = { schema: 'lintel.runtime-check.v1', app_version: require('../app.json').version, runtime_version: require(path.join(path.resolve(runtime), 'package.json')).version, node: process.version, passed: failed === 0, checks };
  const out = process.argv.indexOf('--output');
  if (out > 0 && process.argv[out + 1]) fs.writeFileSync(path.resolve(process.argv[out + 1]), JSON.stringify(report, null, 2) + '\n');
  console.log('\n' + (failed ? failed + ' CHECK(S) FAILED' : 'ALL ' + checks.length + ' RUNTIME CHECKS PASSED') + '  (Lintel ' + report.app_version + ', runtime ' + report.runtime_version + ', Node ' + process.version + ')');
  process.exitCode = failed ? 1 : 0;
});
