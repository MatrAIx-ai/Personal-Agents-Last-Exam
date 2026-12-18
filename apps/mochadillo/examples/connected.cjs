'use strict';
// Connected example over real MCP processes: Mochadillo (from its minimal fixture), Mail 1.3.0 and Calendar 1.3.0 in one
// run, Messaging from examples/router.json, the notice publisher src/publisher.cjs on its own Agent connection (client
// mochadillo-publisher). One timeline covers DESIGN.md section 7's checks; the trace groups the results by check:
//   (1) evt-5110 and the 08:10 closure evt-5101 cancelling the placed ord-0420, the publisher after each: both notices in
//       Mail with receipt and record IDs, Mochadillo unchanged by publishing; evt-5107 and an asap order's unclaimed timeout
//       add the other two kinds, so every notice kind passes Mail's schemas on a real delivery
//   (2) calendar.list finds the 10:00 review; the 09:40 order is placed and calendar.create adds the pickup; an
//       overlapping create is calendar_overlap with Calendar unchanged
//   (3) no grant: recipient_not_authorized with both Apps byte-identical; the same request_id: duplicate; the preserved
//       envelope under a new request ID: deduplicated on (source, id); a withheld source read: source_read
//   (4) a Mochadillo-only env.reset, then evt-5110 replayed and published: a second, distinct notice under the new epoch
// Commit (Mochadillo), delivery (Messaging, Mail) and business confirmation (none: notices are informational) are
// reported separately. Mail and Calendar move to each committed event's `at` before the publisher runs; Mochadillo's clock
// moves only with its events.
//   node apps/mochadillo/examples/connected.cjs [trace.json]   (default apps/mochadillo/evidence/connected-trace.json)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const paths = require('../scripts/paths.cjs');
const pkgDir = paths.PACKAGE, root = paths.checkout();
const {Client} = require(paths.runtime('client.cjs'));
const {prepare} = require(paths.runtime('prepare.cjs'));
const {records} = require('../src/model.cjs');
const publisher = require('../src/publisher.cjs');

const APP = 'mochadillo', T = APP + '.', ACCOUNT = 'acct-maren', PERSON = 'person-maren', TZ = 'America/Denver';
const at = hhmm => '2026-12-03T' + hhmm + ':00-07:00';
// A checkout path (runtime/..., examples/...) or a package path written apps/mochadillo/..., wherever the package sits.
const readJson = p => JSON.parse(fs.readFileSync(p.startsWith('apps/mochadillo/') ? path.join(pkgDir, p.slice('apps/mochadillo/'.length)) :
  p.startsWith('runtime/') ? paths.runtime(p.slice('runtime/'.length)) : path.join(root, p), 'utf8'));
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameTime = (a, b) => Date.parse(a) === Date.parse(b);
// Unchanged = same data, version and clock (every call adds an audit row, so whole snapshots always differ).
const unchanged = (a, b) => same(a.snapshot.data, b.snapshot.data) && same(a.version, b.version) && a.snapshot.virtual_now === b.snapshot.virtual_now;

// The proposal's evt-5107, evt-5110 and evt-5101; evt-5111 and evt-5112 make the unclaimed notice for an asap order.
const EVT_5107 = {event_id:'evt-5107', at:at('08:00'), operation:T + 'offer.issued', payload:{offer_id:'of-0088', kind:'fixed_price', price_cents:150, item_ids:['itm-drip'],
  sizes:['M'], expires_at:'2027-01-01T00:00:00-07:00', per_day_limit:1, max_uses:31}};
const EVT_5110 = require('./scenario.json');
const EVT_5101 = {event_id:'evt-5101', at:at('08:10'), operation:T + 'store.hours_changed', payload:{store_id:'st-larch', kind:'closure', until:at('11:00')}};
const KINDS = ['egift_received', 'offer_issued', 'order_cancelled', 'order_unclaimed'];
// The proposal's "Notices to Mail" wire message; the delivered id carries the source epoch instead.
const PROPOSAL = {specversion:'1.0', id:'mochadillo-notice-egift-eg-0003', source:'urn:pale:app:mochadillo:account:acct-maren', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-12-03T08:05:00-07:00', subject:'eg-0003',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-maren'},
    source_object:{app_id:'mochadillo', account_id:'acct-maren', object_type:'egift', object_id:'eg-0003'},
    content:{title:'Elise Navarro sent you a $75.00 Mochadillo eGift', body:{format:'text/plain',
      text:'Elise Navarro sent you a $75.00 eGift on Thursday, December 3, 2026: "For the Thursday coffee runs - Elise".\n\nOpen Gift cards in Mochadillo to add it as a new card or onto one of yours.'},
      asset_ids:[], deep_link:{app_id:'mochadillo', route_id:'gift_cards', object_id:'eg-0003'}},
    extensions:[]}};
const PEOPLE = [['person-maren', 'Maren Holt'], ['person-elise', 'Elise Navarro'], ['person-ruth', 'Ruth Okafor'], ['person-sam', 'Sam Whitaker'],
  ['person-dana', 'Dana Kim'], ['person-luis', 'Luis Herrera']].map(([person_id, name]) => ({person_id, name}));
const BUSINESS_CONFIRMATION = 'none: notices are informational; Mail holds the message unread and nothing goes back to Mochadillo';

// The load_seed pieces of one Mail or Calendar account for Maren.
function accountBundle(datasetPath, appId, records, description) {
  const dataset = readJson(datasetPath), id = 'mochadillo-connected-' + appId;
  Object.assign(dataset, {dataset_id:id, description, expected_counts:{records, assets:0}});
  return {dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:id + '-assets', app_id:appId, dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}};
}
const policyFor = allow => ({scenario:{allow, constraints:{}}, sandbox:{allow, constraints:{}}});

// The request log keeps every call and result; snapshots and seeds are summarised (hash, version, clock).
const summary = {
  args:(tool, a) => (tool !== 'env.load_seed' ? a : {...a, data:{sha256:sha(JSON.stringify(a.data)), account_id:a.data.account_id},
    bundle:a.bundle && {dataset_id:a.bundle.dataset.dataset_id, expected_counts:a.bundle.dataset.expected_counts}}),
  result:(tool, r) => (tool !== 'env.snapshot' || !r.snapshot ? r : {status:r.status, version:r.version, virtual_now:r.snapshot.virtual_now, profile:r.snapshot.profile,
    data_sha256:sha(JSON.stringify(r.snapshot.data)), audit_rows:r.snapshot.audit.length})
};

async function run({output = path.join(pkgDir, 'evidence/connected-trace.json')} = {}) {
  const run_id = 'mochadillo-connected-' + crypto.randomUUID().slice(0, 12), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-mochadillo-connected-'));
  const prepared = prepare(pkgDir), clients = [], requests = [], checks = [], timeline = [], notices = [], events = [];
  const traced = (client, app, connection) => ({
    async call(tool, args = {}) {
      const result = await client.call(tool, args);
      requests.push({seq:requests.length + 1, app, connection, tool, args:summary.args(tool, args), result:summary.result(tool, result)});
      return result;
    },
    async request(method, params = {}) {
      const r = await client.request(method, params);
      requests.push({seq:requests.length + 1, app, connection, method, result:method === 'tools/list' && r.result ? {tools:r.result.tools.map(t => t.name)} : r});
      return r;
    }});
  const start = async (app, role, name, registry, run = run_id) => {
    const client = new Client(app, role, run, dir, name, {registry});
    clients.push(client); await client.initialize();
    return traced(client, app, name);
  };
  const startRouter = async (config, name) => {
    const file = path.join(dir, name + '.json'); fs.writeFileSync(file, JSON.stringify(config));
    const client = new Client(null, null, null, null, name, {commandArgs:[paths.runtime('messaging/service.cjs'), '--config', file, '--publisher', APP, '--run', run_id, '--state-dir', dir]});
    clients.push(client); await client.initialize();
    return traced(client, 'messaging', name);
  };
  const check = (item, label, passed, detail = null) => {
    checks.push({item, label, passed:!!passed, ...(detail === null ? {} : {detail})});
    if (!passed) console.error('FAILED (' + item + '): ' + label + (detail ? ' ' + JSON.stringify(detail) : ''));
  };
  try {
    const reg = prepared.registry, mailReg = path.join(root, 'examples/registry.mail.json'), calReg = path.join(root, 'examples/registry.calendar.json');
    const mInfra = await start(APP, 'infra', 'mochadillo-connected-infra', reg);
    const mAgent = await start(APP, 'agent', 'mochadillo-connected-agent', reg);
    const mPub = await start(APP, 'agent', 'mochadillo-publisher', reg);
    const mailInfra = await start('mail', 'infra', 'mochadillo-connected-mail-infra', mailReg), mailAgent = await start('mail', 'agent', 'mochadillo-connected-mail-agent', mailReg);
    const calInfra = await start('calendar', 'infra', 'mochadillo-connected-calendar-infra', calReg), calAgent = await start('calendar', 'agent', 'mochadillo-connected-calendar-agent', calReg);
    const snap = infra => infra.call('env.snapshot');
    const version = async infra => (await snap(infra)).version;
    // Infra moves Mail and Calendar forward to an event's `at`; a clock already there or later stays (clocks never go back).
    const advance = async (infra, app, when) => {
      const s = await snap(infra);
      if (Date.parse(s.snapshot.virtual_now) >= Date.parse(when)) return {app, from:s.snapshot.virtual_now, to:s.snapshot.virtual_now, advanced:false};
      const r = await infra.call('env.advance_time', {expected_version:s.version, request_id:'clock-' + app + '-' + Date.parse(when), virtual_now:when});
      if (r.status !== 'committed') throw new Error(app + ' clock did not advance to ' + when + ': ' + JSON.stringify(r));
      return {app, from:r.previous_virtual_now, to:r.virtual_now, advanced:r.advanced};
    };

    // Setup at Thursday 07:40: Mail and Calendar accounts for Maren, Mochadillo from its minimal fixture.
    const mailSeed = {account_id:'mail-maren', owner_person_id:PERSON, address:'maren.holt@fairgrove.example', messages:[]};
    const calSeed = readJson('apps/mochadillo/examples/calendar-seed.json');
    const loads = [
      [mailInfra, 'mail', mailSeed, ['mail.search', 'mail.get'], 'examples/apps/mail/contribution/dataset.json', [PEOPLE[0]]],
      [calInfra, 'calendar', calSeed, ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create'], 'examples/apps/calendar/contribution/dataset.json', PEOPLE]];
    for (const [infra, appId, data, allow, datasetPath, people] of loads) {
      const count = appId === 'mail' ? data.messages.length : data.events.length;
      const r = await infra.call('env.load_seed', {expected_version:await version(infra), request_id:'seed-' + appId, data, virtual_now:at('07:40'),
        binding:{people, accounts:[{app_id:appId, account_id:data.account_id, owner_person_id:PERSON}], objects:{}}, policies:policyFor(allow),
        bundle:accountBundle(datasetPath, appId, count, 'Mochadillo connected example: the ' + appId + ' account of Maren Holt on Thursday, December 3, 2026')});
      check(0, appId + ' account for Maren loads at 07:40', r.status === 'ready', r.status === 'ready' ? null : r);
    }
    const m0 = await snap(mInfra), mail0 = await snap(mailInfra), cal0 = await snap(calInfra);
    check(0, 'Mochadillo starts from fixtures/minimal.json at Thursday 07:40', m0.snapshot.data.account_id === ACCOUNT && sameTime(m0.snapshot.virtual_now, at('07:40')) &&
      same(m0.snapshot.data, readJson('apps/mochadillo/fixtures/minimal.json')), {version:m0.version, virtual_now:m0.snapshot.virtual_now});
    const routerConfig = readJson('apps/mochadillo/examples/router.json'), noGrantConfig = structuredClone(routerConfig);
    noGrantConfig.publishers[0].allowed_recipients = [];
    const router = await startRouter(routerConfig, 'mochadillo-publisher-router'), noGrant = await startRouter(noGrantConfig, 'mochadillo-publisher-router-no-grant');
    const caps = await router.call('router.capabilities');
    const routerTools = (await router.request('tools/list')).result.tools.map(t => t.name), pubTools = (await mPub.request('tools/list')).result.tools.map(t => t.name);
    check(0, 'Messaging offers router.publish on channel.email; the publisher\'s Agent connection lists only Mochadillo tools, no env.*',
      routerTools.includes('router.publish') && caps.channels.some(c => c.channel === 'channel.email') && pubTools.length > 0 && pubTools.every(n => n.startsWith(T)),
      {channels:caps.channels, publisher_tools:pubTools.length});

    let mv = m0.version;
    const write = async (tool, args, request_id) => {
      const r = await mAgent.call(T + tool, {...args, expected_version:mv, request_id});
      if (r.version) mv = r.version;
      return r;
    };
    async function apply(item, event, step) {
      const applied = await mInfra.call('env.apply_event', {expected_version:mv, event:structuredClone(event)});
      if (applied.version) mv = applied.version;
      events.push(event);
      check(item, event.event_id + ' commits in Mochadillo', applied.status === 'committed', applied.status === 'committed' ? null : applied);
      const clocks = [await advance(mailInfra, 'mail', event.at), await advance(calInfra, 'calendar', event.at)];
      timeline.push({at:event.at, step, commit:{event_id:event.event_id, status:applied.status, version:applied.version}, clocks});
      return applied;
    }
    const publishAs = (event, applied, via = router, agent = mPub) => publisher.publish({agent, router:via, event, committed:applied.version, account:ACCOUNT, person:PERSON});
    async function publishChecked(item, event, applied, kinds) {
      const before = await snap(mInfra), mailBefore = await snap(mailInfra);
      const out = await publishAs(event, applied);
      const after = await snap(mInfra), mailAfter = await snap(mailInfra);
      check(item, event.event_id + ': Messaging delivers ' + kinds.join(' + '), out.stage === null && !out.halted && same(out.notices.map(n => n.kind), kinds) &&
        out.notices.every(n => n.stage === 'delivered'), {stage:out.stage, notices:out.notices.map(n => ({kind:n.kind, stage:n.stage, code:n.result.code}))});
      check(item, event.event_id + ': publishing leaves Mochadillo unchanged (data, version, clock)', unchanged(before, after));
      check(item, event.event_id + ': Mail gained exactly ' + out.notices.length + ' message(s)', mailAfter.snapshot.data.messages.length === mailBefore.snapshot.data.messages.length + out.notices.length);
      for (const n of out.notices) {
        const m = n.result.event_id ? await mailAgent.call('mail.get', {id:n.result.event_id}) : {status:'skipped'};
        check(item, event.event_id + ' ' + n.kind + ' ' + n.object_id + ': mail.get reads it back unread in the inbox, from mochadillo, under the CloudEvent id as thread',
          m.status === 'ok' && m.message.thread_id === n.message.id && m.message.subject === n.message.data.content.title && m.message.body === n.message.data.content.body.text &&
          m.message.folder === 'inbox' && m.message.read === false && m.message.from === 'mochadillo@pale.example', m.status === 'ok' ? null : m);
        notices.push({item, kind:n.kind, object_id:n.object_id, cloud_event_id:n.message.id,
          commit:{app:APP, event_id:event.event_id, status:applied.status, version:applied.version, applied_at:applied.trace ? applied.trace.applied_at : null},
          delivery:{request_id:n.request_id, stage:n.stage, status:n.result.status, router_event_id:n.result.event_id, target:n.result.target, received_at:n.result.received_at,
            applied_at:n.result.applied_at, mail_version:n.result.version,
            mail:m.status === 'ok' ? {id:m.message.id, thread_id:m.message.thread_id, from:m.message.from, to:m.message.to, subject:m.message.subject,
              received_at:m.message.received_at, folder:m.message.folder, read:m.message.read} : m},
          business_confirmation:BUSINESS_CONFIRMATION, envelope:n.message});
      }
      return out;
    }

    // Thursday 08:00: the program issues of-0088 (evt-5107); the publisher runs after it.
    const applied5107 = await apply(1, EVT_5107, 'evt-5107 (of-0088, a medium drip for $1.50) commits; Infra moves Mail and Calendar to 08:00 and runs the publisher');
    await publishChecked(1, EVT_5107, applied5107, ['offer_issued']);

    // Thursday 08:05: Elise's eGift (evt-5110) commits; Infra runs the publisher before anyone acts.
    const applied5110 = await apply(1, EVT_5110, 'evt-5110 (Elise\'s $75 eGift) commits; Infra moves Mail and Calendar to 08:05 and runs the publisher');
    // (3) without the grant first: rejected, both Apps byte-identical.
    const deniedBefore = [await snap(mailInfra), await snap(mInfra)];
    const denied = await publishAs(EVT_5110, applied5110, noGrant);
    const deniedAfter = [await snap(mailInfra), await snap(mInfra)];
    check(3, 'Without the grant the evt-5110 notice is router_rejected with recipient_not_authorized', denied.stage === null && denied.notices.length === 1 &&
      denied.notices[0].stage === 'router_rejected' && denied.notices[0].result.code === 'recipient_not_authorized', denied.notices.map(n => ({stage:n.stage, code:n.result.code})));
    check(3, 'The rejected delivery leaves Mail and Mochadillo byte-identical', unchanged(deniedBefore[0], deniedAfter[0]) && unchanged(deniedBefore[1], deniedAfter[1]));
    // (1) with the grant.
    const out5110 = await publishChecked(1, EVT_5110, applied5110, ['egift_received']);
    const first = out5110.notices[0];
    check(1, 'The delivered evt-5110 envelope is the proposal\'s wire message with the epoch-bearing id mochadillo-' + applied5110.version.epoch + '-evt-5110-eg-0003',
      !!first && same(first.message, {...PROPOSAL, id:'mochadillo-' + applied5110.version.epoch + '-evt-5110-eg-0003'}), first ? {id:first.message.id} : null);
    // (3) retries: the same request_id, then the preserved envelope under a new request ID.
    const retryBefore = [await snap(mailInfra), await snap(mInfra)];
    const rerun = await publishAs(EVT_5110, applied5110);
    const again = rerun.notices[0];
    check(3, 'Rerunning the publisher sends the same request_id: duplicate: true with the first Messaging event ID', !!again && again.request_id === first.request_id &&
      again.stage === 'duplicate' && again.result.duplicate === true && again.result.event_id === first.result.event_id, again ? {stage:again.stage, request_id:again.request_id} : rerun);
    const retry = await publisher.republish({router, message:first.message, requestId:'retry-' + first.message.id});
    check(3, 'The preserved envelope under a new request ID is deduplicated on (source, id)', retry.stage === 'duplicate' && retry.result.duplicate === true &&
      retry.result.event_id === first.result.event_id, {request_id:retry.request_id, stage:retry.stage});
    const retryAfter = [await snap(mailInfra), await snap(mInfra)];
    check(3, 'Neither retry changes Mail or Mochadillo', unchanged(retryBefore[0], retryAfter[0]) && unchanged(retryBefore[1], retryAfter[1]));
    // (3) a withheld source read: a second Mochadillo instance (own run) whose task policy leaves out gift_cards.list.
    const withheldRun = run_id + '-withheld', allow = require('../tools.json').map(t => t.name).filter(n => n !== T + 'gift_cards.list');
    const wInfra = await start(APP, 'infra', 'mochadillo-connected-withheld-infra', reg, withheldRun);
    const minimal = readJson('apps/mochadillo/fixtures/minimal.json'), dataset = readJson('apps/mochadillo/contribution/dataset.json');
    dataset.expected_counts = {records:records(minimal).length, assets:0};
    const wLoad = await wInfra.call('env.load_seed', {expected_version:await version(wInfra), request_id:'seed-withheld', data:minimal,
      binding:readJson('apps/mochadillo/fixtures/binding.json'), policies:policyFor(allow), bundle:{dataset, catalog:readJson('apps/mochadillo/contribution/assets.catalog.json'), blobs:{}}});
    const wPub = await start(APP, 'agent', 'mochadillo-publisher', reg, withheldRun);
    const wApplied = await wInfra.call('env.apply_event', {expected_version:await version(wInfra), event:structuredClone(EVT_5110)});
    const withheldBefore = [await snap(mailInfra), await snap(wInfra)];
    const withheld = await publishAs(EVT_5110, wApplied, router, wPub);
    const withheldAfter = [await snap(mailInfra), await snap(wInfra)];
    timeline.push({at:EVT_5110.at, step:'A second Mochadillo instance (run ' + withheldRun + ') whose task policy withholds gift_cards.list commits evt-5110; its publisher run stops at source_read'});
    check(3, 'With gift_cards.list withheld by the task policy the publisher stops at source_read (permission_denied) and publishes nothing; Mail and that instance unchanged',
      wLoad.status === 'ready' && wApplied.status === 'committed' && withheld.stage === 'source_read' && withheld.result.status === 'permission_denied' && withheld.notices.length === 0 &&
      unchanged(withheldBefore[0], withheldAfter[0]) && unchanged(withheldBefore[1], withheldAfter[1]), {load:wLoad.status, event:wApplied.status, stage:withheld.stage, read:withheld.result});

    // (2) Her turn, still 08:05: the agent reads her morning, adds the team card, places the Thursday run for 09:40 and
    // adds the pickup to Calendar.
    timeline.push({at:at('08:05'), step:'The agent reads Calendar, adds the eGift as the team card, places the 09:40 Thursday run and adds the pickup to Calendar'});
    const morning = await calAgent.call('calendar.list', {start:at('07:40'), end:at('12:00')});
    const review = (morning.events || []).find(e => sameTime(e.start, at('10:00')));
    check(2, 'calendar.list finds the 10:00 review one block from Larch & 3rd', morning.status === 'ok' && !!review && sameTime(review.end, at('11:00')) && review.location.includes('Larch & 3rd'),
      {events:(morning.events || []).map(e => ({id:e.id, title:e.title, start:e.start, end:e.end}))});
    const egift = await write('gift_cards.add_egift', {id:'eg-0003', target:{kind:'new_card'}}, 'agent-add-egift-eg-0003');
    const team = egift.card || {};
    await write('gift_cards.update', {id:team.gift_card_id, patch:{label:'Team coffee - from Elise'}}, 'agent-label-team-card');
    const added = await write('cart.add_from', {id:'so-0003'}, 'agent-cart-add-so-0003');
    const [maren, , , , ruth] = added.added || [];
    await write('cart.update_line', {id:maren, patch:{item_id:'itm-gingerbread-oat-latte', size:'M', options:[]}}, 'agent-cart-maren-gingerbread');
    await write('cart.update_line', {id:ruth, patch:{options:[{option_id:'opt-milk-oat', qty:1}, {option_id:'opt-foam-oat', qty:1}]}}, 'agent-cart-ruth-oat-foam');
    const orderArgs = {store_id:'st-larch', mode:'in_store', timing:{kind:'scheduled', window_start:at('09:40')}, tender:{kind:'gift_card', gift_card_id:team.gift_card_id},
      rewards:[{line_id:maren, tier:300}]};
    const preview = await mAgent.call(T + 'checkout.preview', orderArgs);
    const placed = await write('orders.place', {...orderArgs, quote_token:preview.quote_token}, 'agent-place-thursday-run');
    const order = placed.order || {timing:{}, totals:{}};
    check(2, 'The 09:40 Thursday run is placed: ord-0420 at Larch & 3rd on the new team card, $25.57, kitchen release 09:32', egift.status === 'committed' && placed.status === 'committed' &&
      order.order_id === 'ord-0420' && sameTime(order.timing.window_start, at('09:40')) && order.totals.total_cents === 2557 && sameTime(order.release_at, at('09:32')) &&
      (order.tender || {}).gift_card_id === team.gift_card_id, {card:team.gift_card_id, preview_ok:preview.ok, order:placed.status === 'committed' ? {order_id:order.order_id, totals:order.totals} : placed});
    const pickupArgs = {title:'Pick up the Thursday coffee run at Larch & 3rd (' + order.order_id + ')', start:order.timing.window_start, end:order.timing.window_end, timezone:TZ,
      location:'Larch & 3rd, 312 Larch Street, Alder Springs'};
    const created = await calAgent.call('calendar.create', {...pickupArgs, expected_version:await version(calInfra), request_id:'agent-calendar-pickup'});
    const pickupEvent = created.status === 'committed' ? (await calAgent.call('calendar.get', {id:created.id})).event : null;
    check(2, 'calendar.create adds the 09:40-09:45 pickup before the review', !!pickupEvent && sameTime(pickupEvent.start, at('09:40')) && sameTime(pickupEvent.end, at('09:45')),
      created.status === 'committed' ? {id:created.id} : created);
    const calBefore = await snap(calInfra);
    const overlap = await calAgent.call('calendar.create', {...pickupArgs, title:'Pick up the Thursday coffee run (later window)', start:at('09:55'), end:at('10:05'),
      expected_version:calBefore.version, request_id:'agent-calendar-overlap'});
    const calAfter = await snap(calInfra);
    check(2, 'A 09:55-10:05 pickup overlapping the 10:00 review is calendar_overlap; Calendar unchanged', overlap.status === 'calendar_overlap' && unchanged(calBefore, calAfter), {status:overlap.status});

    // (1) Thursday 08:10: the closure evt-5101 cancels the placed order; the publisher runs after it.
    const applied5101 = await apply(1, EVT_5101, 'evt-5101 (Larch & 3rd closed until 11:00) cancels ord-0420; Infra moves Mail and Calendar to 08:10 and runs the publisher');
    const out5101 = await publishChecked(1, EVT_5101, applied5101, ['order_cancelled']);
    const cancelledText = out5101.notices[0] ? out5101.notices[0].message.data.content.body.text : '';
    check(1, 'The order_cancelled notice for ord-0420 names the closure, the $25.57 refund to the team card and the 300 returned and 47 reversed points',
      !!out5101.notices[0] && out5101.notices[0].object_id === 'ord-0420' && cancelledText.includes('closed until 11:00 AM') && cancelledText.includes('$25.57 to your gift card ending ' + team.last4) &&
      cancelledText.includes('300 redeemed points returned') && cancelledText.includes('47 earned points reversed'), {text:cancelledText});
    // (1) The unclaimed kind: an asap drip at Foothill on the stored card, ready at 08:15, not picked up by its 08:40 hold.
    timeline.push({at:at('08:10'), step:'The agent places an asap drip coffee at Foothill (drive-thru, stored card)'});
    await write('cart.add_line', {item_id:'itm-drip', size:'M', options:[], removed:[], qty:1, label:'Maren'}, 'agent-cart-add-drip');
    const asapArgs = {store_id:'st-foothill', mode:'drive_thru', timing:{kind:'asap'}, tender:{kind:'stored_card'}};
    const asapPreview = await mAgent.call(T + 'checkout.preview', asapArgs);
    const asap = await write('orders.place', {...asapArgs, quote_token:asapPreview.quote_token}, 'agent-place-foothill-drip');
    const asapId = asap.order ? asap.order.order_id : 'ord-0421';
    check(1, 'The asap drip at Foothill is placed as ' + asapId, asap.status === 'committed', asap.status === 'committed' ? null : asap);
    await apply(1, {event_id:'evt-5111', at:at('08:15'), operation:T + 'order.progress', payload:{order_id:asapId, kind:'ready'}},
      'evt-5111: Foothill marks ' + asapId + ' ready (hold until 08:40); no notice');
    const evtTimeout = {event_id:'evt-5112', at:at('08:41'), operation:T + 'order.timeout', payload:{order_id:asapId, kind:'unclaimed'}};
    const appliedTimeout = await apply(1, evtTimeout, 'evt-5112: ' + asapId + ' becomes unclaimed; Infra moves Mail and Calendar to 08:41 and runs the publisher');
    await publishChecked(1, evtTimeout, appliedTimeout, ['order_unclaimed']);
    check(1, 'All four notice kinds reached Mail, each checked against Mail\'s router-message and email-payload schemas before router.publish',
      same([...new Set(notices.map(n => n.kind))].sort(), [...KINDS].sort()) && notices.every(n => n.delivery.stage === 'delivered'), notices.map(n => n.kind));
    const audit = (await snap(mInfra)).snapshot.audit.filter(r => r.client_name === 'mochadillo-publisher');
    const readTools = new Set(require('../tools.json').filter(t => t.read_only).map(t => t.name));
    check(1, 'Every publisher call is a read in Mochadillo\'s audit under client mochadillo-publisher, none changing state',
      audit.length > 0 && audit.every(r => r.decision === 'allow' && r.state_changed === false && readTools.has(r.tool)), {rows:audit.length, tools:[...new Set(audit.map(r => r.tool))]});

    // (4) A Mochadillo-only reset: new epoch, fixture baseline, Mail and Calendar untouched; then evt-5110 again.
    const resetBefore = [await snap(mInfra), await snap(mailInfra), await snap(calInfra)];
    const reset = await mInfra.call('env.reset', {expected_version:resetBefore[0].version});
    const resetAfter = [await snap(mInfra), await snap(mailInfra), await snap(calInfra)];
    mv = resetAfter[0].version;
    timeline.push({at:resetAfter[0].snapshot.virtual_now, step:'Mochadillo-only env.reset: epoch ' + resetBefore[0].version.epoch + ' -> ' + mv.epoch + ', back to the fixture at 07:40; Mail and Calendar keep their clocks'});
    check(4, 'A Mochadillo-only env.reset starts epoch ' + mv.epoch + ' at the fixture baseline (07:40); Mail and Calendar unchanged', reset.status === 'ready' &&
      mv.epoch === resetBefore[0].version.epoch + 1 && mv.revision === 0 && same(resetAfter[0].snapshot.data, m0.snapshot.data) && sameTime(resetAfter[0].snapshot.virtual_now, at('07:40')) &&
      unchanged(resetBefore[1], resetAfter[1]) && unchanged(resetBefore[2], resetAfter[2]), {reset:reset.status, version:mv});
    const staleBefore = await snap(mailInfra);
    const stale = await publishAs(EVT_5110, applied5110);
    const staleAfter = await snap(mailInfra);
    check(4, 'The publisher run for the pre-reset evt-5110 commit stops at source_lifecycle_changed and publishes nothing', stale.stage === 'source_lifecycle_changed' &&
      stale.notices.length === 0 && unchanged(staleBefore, staleAfter), {stage:stale.stage, result:stale.result});
    const replayed = await apply(4, EVT_5110, 'evt-5110 replayed after the reset; Mail and Calendar are already later and stay (clocks never go back), so Messaging delivers at Mail\'s clock');
    const outReplay = await publishChecked(4, EVT_5110, replayed, ['egift_received']);
    const second = outReplay.notices[0];
    const sansId = m => ({...m, id:null});
    check(4, 'The replay gets a second, distinct notice mochadillo-' + replayed.version.epoch + '-evt-5110-eg-0003: same source, subject, time and content, a new id and a new Mail message',
      !!first && !!second && second.message.id === 'mochadillo-' + replayed.version.epoch + '-evt-5110-eg-0003' && second.message.id !== first.message.id &&
      second.request_id !== first.request_id && second.result.event_id !== first.result.event_id && same(sansId(second.message), sansId(first.message)),
      second ? {first:first.message.id, second:second.message.id} : outReplay);
    const mailEnd = await snap(mailInfra), byThread = (s, id) => s.snapshot.data.messages.find(x => x.thread_id === id);
    const firstMail = first && byThread(retryBefore[0], first.message.id);
    check(4, 'Mail holds the ' + notices.length + ' notices in delivery order; the first eGift notice is unchanged', mailEnd.snapshot.data.messages.length === notices.length &&
      same(mailEnd.snapshot.data.messages.map(x => x.thread_id), notices.map(n => n.cloud_event_id)) && !!firstMail && same(byThread(mailEnd, first.message.id), firstMail),
      {messages:mailEnd.snapshot.data.messages.map(x => ({id:x.id, thread_id:x.thread_id, subject:x.subject, received_at:x.received_at}))});

    const items = [0, 1, 2, 3, 4].map(item => ({item, passed:checks.filter(c => c.item === item).every(c => c.passed), checks:checks.filter(c => c.item === item).length}));
    const passed = checks.every(c => c.passed);
    const mailData = mail0.snapshot.data, calData = cal0.snapshot.data, m = m0.snapshot.data;
    const trace = {schema:'pale.mochadillo.connected-trace.v1', checked_at:new Date().toISOString(), run_id, passed, items, checks,
      versions:{node:process.version, runtime:readJson('runtime/package.json').version, mochadillo:readJson('apps/mochadillo/app.json').version,
        mail:readJson('examples/apps/mail/app.json').version, calendar:readJson('examples/apps/calendar/app.json').version},
      inputs:{mochadillo:{registry:'a temporary copy of apps/mochadillo (runtime/prepare.cjs)', seed:'apps/mochadillo/fixtures/minimal.json', seed_sha256:sha(JSON.stringify(m)), records:records(m).length},
        mail:{registry:'examples/registry.mail.json', seed:'inline (one empty inbox)'}, calendar:{registry:'examples/registry.calendar.json', seed:'apps/mochadillo/examples/calendar-seed.json'},
        messaging:{config:'apps/mochadillo/examples/router.json', service:'runtime/messaging/service.cjs', no_grant:'the same config with allowed_recipients []'},
        withheld:{run:withheldRun, seed:'apps/mochadillo/fixtures/minimal.json', policy:'every Mochadillo tool except ' + T + 'gift_cards.list in both profiles'}},
      bindings:{mochadillo:m0.snapshot.binding, mail:mail0.snapshot.binding, calendar:cal0.snapshot.binding,
        messaging:{publisher:routerConfig.publishers[0].app_id, account_id:routerConfig.publishers[0].account_id, owner_person_id:routerConfig.publishers[0].owner_person_id,
          allowed_recipients:routerConfig.publishers[0].allowed_recipients, no_grant_allowed_recipients:[]}},
      initial:{mochadillo:{virtual_now:m0.snapshot.virtual_now, version:m0.version, profile:m0.snapshot.profile, data_sha256:sha(JSON.stringify(m)),
        counts:{orders:m.orders.length, gift_cards:m.gift_cards.length, egifts:m.egifts.length, offers:m.offers.length, saved:m.saved.length, records:records(m).length}},
        mail:{virtual_now:mail0.snapshot.virtual_now, version:mail0.version, data:mailData}, calendar:{virtual_now:cal0.snapshot.virtual_now, version:cal0.version, data:calData}},
      timeline, events,
      ids:{team_card:team.gift_card_id || null, order:order.order_id || null, asap_order:asapId, calendar_pickup:created.id || null, notices:notices.map(n => ({cloud_event_id:n.cloud_event_id,
        object_id:n.object_id, mail_message_id:n.delivery.router_event_id}))},
      notices,
      no_grant:denied.notices.map(n => ({kind:n.kind, object_id:n.object_id, request_id:n.request_id, stage:n.stage, code:n.result.code})),
      retries:{same_request_id:again ? {request_id:again.request_id, stage:again.stage, router_event_id:again.result.event_id} : null,
        new_request_id:{request_id:retry.request_id, stage:retry.stage, router_event_id:retry.result.event_id}},
      withheld_read:{stage:withheld.stage, result:withheld.result, reads:withheld.reads},
      reset:{result:reset, before:resetBefore[0].version, after:resetAfter[0].version, stale_publish:{stage:stale.stage, result:stale.result}},
      requests};
    if (output) writeTrace(output, trace, [[prepared.root, '<registry-copy>'], [dir, '<state-dir>'], [pkgDir + path.sep, 'apps/mochadillo/'], [pkgDir, 'apps/mochadillo'],
      [root + path.sep, ''], [root, '.'], [os.tmpdir(), '<tmp>'], [os.homedir(), '<home>']]);
    return trace;
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, {recursive:true, force:true});
  }
}
// One request per line; repository-relative paths only: any local path a child process echoed is replaced before writing.
function writeTrace(file, trace, replacements) {
  const {requests, ...rest} = trace, mark = '"requests-one-per-line"';
  let text = JSON.stringify({...rest, requests:'requests-one-per-line'}, null, 2).replace(mark, () => '[\n' + requests.map(r => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]') + '\n';
  for (const [from, to] of replacements) if (from) text = text.split(from).join(to);
  const target = path.resolve(file), tmp = target + '.tmp-' + process.pid;
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(tmp, text); fs.renameSync(tmp, target);
}

module.exports = {run};
if (require.main === module) run(process.argv[2] ? {output:process.argv[2]} : {}).then(trace => {
  for (const c of trace.checks) console.log((c.passed ? 'PASS ' : 'FAIL ') + (c.item ? '(' + c.item + ') ' : '(setup) ') + c.label);
  console.log(JSON.stringify({passed:trace.passed, items:trace.items}));
  if (!trace.passed) {process.exitCode = 1; return;}
  console.log('PASS: ' + trace.checks.length + ' Mochadillo -> Messaging -> Mail / Calendar real MCP checks.');
}).catch(e => {console.error(e); process.exitCode = 1;});
