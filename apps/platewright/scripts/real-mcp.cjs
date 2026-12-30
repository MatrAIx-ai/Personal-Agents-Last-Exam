#!/usr/bin/env node
'use strict';
// Real MCP checks on the pinned public runtime for what the public verifier does not exercise (the
// Core side of T17): a task seed with its own virtual_now, time moved with env.advance_time and no
// App event, replays and idempotency conflicts of writes and events, stale versions, failure
// atomicity with Core's denial audit (several refusals, rejected events and an all-or-nothing
// multi-item event), a task policy that fences off other members, Agent attempts at Infra
// operations, read-only audit growth, and reset to the loaded data and time.
//   node scripts/real-mcp.cjs [--runtime DIR] [--output FILE]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const locate = require('./locate.cjs');
const tools = require('../tools.json');

async function run() {
  const runtime = locate.runtimeDir();
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(locate.packageDir), clients = [], checks = [];
  const check = (name, cond, detail) => { assert.ok(cond, name + (detail !== undefined ? ': ' + JSON.stringify(detail).slice(0, 600) : '')); checks.push({name, status: 'passed'}); };
  const open = async (role, run = 'platewright-mcp') => {
    const c = new Client('platewright', role, run, path.join(prepared.root, 'state'), 'platewright-real-mcp', {registry: prepared.registry});
    clients.push(c); await c.initialize(); return c;
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  try {
    const infra = await open('infra'), agent = await open('agent');
    const snap = async () => (await infra.call('env.snapshot'));
    // Authority: the Agent lists only platewright.* tools and cannot call an Infra operation by name.
    const listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
    const reads = tools.filter(t => t.read_only).map(t => t.name).sort();
    check(`Agent discovery lists exactly the ${reads.length} read tools of the default scenario profile`, same([...listed].sort(), reads) && listed.every(n => n.startsWith('platewright.')), listed);
    for (const name of ['env.apply_event', 'env.reset', 'env.advance_time', 'env.load_seed', 'env.snapshot', 'env.event_status']) {
      check('Agent calling ' + name + ' is permission_denied', (await agent.call(name, {})).status === 'permission_denied');
    }
    check('The scenario profile denies writes', (await agent.call('platewright.pantry.set', {id: 'ing-lime', quantity: 1, unit: 'each', request_id: 'x', expected_version: {epoch: 1, revision: 0}})).status === 'permission_denied');
    check('Infra connection exposes env.advance_time', (await infra.request('tools/list')).result.tools.some(t => t.name === 'env.advance_time'));
    // A task seed with its own clock, in the sandbox profile.
    let s = await snap();
    check('Sandbox profile selected by Infra reset', (await infra.call('env.reset', {expected_version: s.version, profile: 'sandbox'})).status === 'ready');
    check(`The sandbox profile lists all ${tools.length} tools`, (await agent.request('tools/list')).result.tools.length === tools.length);
    s = await snap();
    const seed = JSON.parse(fs.readFileSync(path.join(locate.packageDir, 'fixtures/minimal.json'), 'utf8'));
    const T0 = '2026-11-08T07:30:00-05:00';
    const loaded = await infra.call('env.load_seed', {expected_version: s.version, request_id: 'task-seed', data: seed, virtual_now: T0});
    check('Infra loads a task seed with virtual_now', loaded.status === 'ready', loaded);
    s = await snap();
    check('Loaded clock and data are the task\'s', s.snapshot.virtual_now === T0 && same(s.snapshot.data, seed));
    const baseline = s;
    // Reads: business data byte-identical, version unchanged; Core's audit grows by one row with the projected id.
    const read = await agent.call('platewright.recipes.get', {id: 'rec-green-curry', servings: 6});
    let after = await snap();
    check('Read returns ok with the current version', read.status === 'ok' && same(read.version, s.version) && read.recipe.lines[0].quantity === 1050);
    check('Read leaves business data byte-identical', same(after.snapshot.data, s.snapshot.data));
    check('Read leaves the version unchanged while the audit grows by one row naming the recipe',
      same(after.version, s.version) && after.snapshot.audit.length === s.snapshot.audit.length + 1 && after.snapshot.audit.at(-1).input.id === 'rec-green-curry');
    // A committed write, its replay and a conflicting reuse of the request ID.
    const args = {id: '2026-11-14:dinner', dishes: [{recipe_id: 'rec-green-curry'}], attendees: ['person-nora', 'person-eli'],
      guests: [{guest_id: 'guest-maya', name: 'Maya', constraints: [{kind: 'allergy', allergen: 'tree_nut', strict: true}]}], request_id: 'plan-1', expected_version: read.version};
    const w = await agent.call('platewright.plan.slot.set', args);
    check('plan.slot.set commits with the next revision and reports the object state under `state`',
      w.status === 'committed' && w.state === 'planned' && w.version.revision === read.version.revision + 1 && w.default_servings === 3, w);
    check('The write result flags the guest at the slot', w.flags.some(x => x.id === 'guest-maya' && x.verdict === 'unsafe'));
    s = await snap();
    check('One activity row for the committed write, with its request_id', s.snapshot.data.activity.length === 1 && s.snapshot.data.activity[0].request_id === 'plan-1');
    check('Core audit projects the slot ID of the write', s.snapshot.audit.at(-1).input.id === '2026-11-14:dinner' && s.snapshot.audit.at(-1).result.object_id === '2026-11-14:dinner');
    const replay = await agent.call('platewright.plan.slot.set', args);
    after = await snap();
    check('Exact replay returns the stored receipt marked duplicate', replay.duplicate === true && replay.id === w.id && same(replay.version, w.version), replay);
    check('Replay changes no data and writes no activity row', same(after.snapshot.data, s.snapshot.data) && same(after.version, s.version));
    check('Same request_id with different input is idempotency_conflict', (await agent.call('platewright.plan.slot.set', {...args, attendees: ['person-nora']})).status === 'idempotency_conflict');
    check('Stale expected_version is stale_version', (await agent.call('platewright.plan.slot.set', {...args, request_id: 'plan-2'})).status === 'stale_version');
    // Failure atomicity: refusals after the hook read several records leave data and version unchanged; Core logs a denial.
    s = await snap();
    const refusals = [
      ['platewright.plan.slot.set', {id: '2026-11-07:dinner', dishes: [{recipe_id: 'rec-shakshuka'}]}, 'past_slot'],
      ['platewright.plan.slot.set', {id: '2026-11-13:dinner', dishes: [{leftovers_of: '2026-11-14:dinner', portions: 2}]}, 'leftover_unavailable'],
      ['platewright.plan.slot.mark', {id: '2026-11-14:dinner', status: 'cooked'}, 'not_yet'],
      ['platewright.members.constraint.set', {id: 'person-eli', constraint: {kind: 'allergy', allergen: 'coconut', note: 'x'}}, 'invalid_constraint'],
      ['platewright.recipes.variant.create', {id: 'rec-green-curry', swaps: [{ingredient_id: 'ing-fish-sauce', rule_id: 'rule-fish-sauce-tamari'}, {ingredient_id: 'ing-fish-sauce', to_ingredient_id: 'ing-salt'}]}, 'conflict'],
      ['platewright.shopping.item.set', {text: 'Candles', quantity: 1, unit: 'each'}, 'no_list']
    ];
    for (const [name, a, code] of refusals) {
      const r = await agent.call(name, {...a, request_id: 'refused-' + code, expected_version: s.version});
      after = await snap();
      check(`${name} refused with ${code}; data and version unchanged; denial audit row`, r.status === code && same(after.snapshot.data, s.snapshot.data) &&
        same(after.version, s.version) && after.snapshot.audit.at(-1).decision === 'deny' && after.snapshot.audit.at(-1).reason === code, r);
    }
    // A task policy (fixtures/policies-fence.json) fences off other members' constraints: Core's `ids`
    // restricts args.id, which for both constraint tools is the member.
    const policies = JSON.parse(fs.readFileSync(path.join(locate.packageDir, 'fixtures/policies-fence.json'), 'utf8'));
    s = await snap();
    check('Infra reloads the seed with a narrowed policy', (await infra.call('env.load_seed', {expected_version: s.version, request_id: 'task-seed-policy', data: seed, virtual_now: T0, policies})).status === 'ready');
    s = await snap();
    const fenced = await agent.call('platewright.members.constraint.set', {id: 'person-evan', constraint: {kind: 'dislike', tag: 'herb', note: 'x'}, request_id: 'fence-1', expected_version: s.version});
    check('Changing another member\'s constraint is permission_denied under that policy', fenced.status === 'permission_denied', fenced);
    const own = await agent.call('platewright.members.constraint.set', {id: 'person-nora', constraint: {kind: 'dislike', tag: 'herb', note: 'Not tonight', expires_on: '2026-11-08'}, request_id: 'fence-2', expected_version: s.version});
    check('The account holder\'s own constraint still commits', own.status === 'committed' && own.state === 'active', own);
    check('The result and the activity row name the constraint; Core\'s audit names the member', own.id === 'con-0001' && own.member_id === 'person-nora' &&
      (await snap()).snapshot.data.activity.at(-1).object_id === 'con-0001' && (await snap()).snapshot.audit.at(-1).input.id === 'person-nora');
    s = await snap();
    const fencedRemove = await agent.call('platewright.members.constraint.remove', {id: 'person-evan', constraint_id: 'con-evan-01', request_id: 'fence-3', expected_version: s.version});
    check('Ending another member\'s constraint is permission_denied under that policy', fencedRemove.status === 'permission_denied', fencedRemove);
    s = await snap();
    check('Restoring the package policy', (await infra.call('env.load_seed', {expected_version: s.version, request_id: 'task-seed-2', data: seed, virtual_now: T0,
      policies: JSON.parse(fs.readFileSync(path.join(locate.packageDir, 'fixtures/policies.json'), 'utf8'))})).status === 'ready');
    // Marking cooked with defaults when servings are below the attendees' portions commits (eaten capped at made).
    s = await snap();
    const small = await agent.call('platewright.plan.slot.set', {id: '2026-11-08:dinner', dishes: [{recipe_id: 'rec-green-curry', servings: 2}], request_id: 'small-1', expected_version: s.version});
    const cooked = await agent.call('platewright.plan.slot.mark', {id: '2026-11-08:dinner', status: 'cooked', request_id: 'small-2', expected_version: small.version});
    check('Default mark with servings below headcount commits with eaten capped at made', cooked.status === 'committed' && cooked.portions[0].made === 2 && cooked.portions[0].eaten === 2, cooked);
    // A limit that cannot be checked is visible in plan.get; nested results validate against the typed output schema.
    const tue = (await agent.call('platewright.plan.get', {start: '2026-11-10', end: '2026-11-10'})).slots[0];
    check('plan.get shows limit_unchecked for Evan on the lentil soup', tue.flags.some(x => x.type === 'limit_unchecked' && x.id === 'person-evan' && x.nutrient === 'kcal'), tue.flags);
    // A blank guest name is refused by the App, not by Core's validation.
    s = await snap();
    const blank = await agent.call('platewright.plan.slot.set', {id: '2026-11-12:dinner', dishes: [{recipe_id: 'rec-shakshuka'}], guests: [{guest_id: 'guest-b', name: '   ', constraints: []}], request_id: 'blank-1', expected_version: s.version});
    check('A guest name of only spaces is invalid_arguments with data unchanged', blank.status === 'invalid_arguments' && same((await snap()).snapshot.data, s.snapshot.data), blank);
    // Events: applied at their time, queryable, deduplicated; conflicting reuse refused.
    s = await snap();
    const scenario = JSON.parse(fs.readFileSync(path.join(locate.packageDir, 'examples/scenario.json'), 'utf8'));
    const applied = await infra.call('env.apply_event', {expected_version: s.version, event: scenario});
    after = await snap();
    check('member.updated commits; the clock moves to the event time', applied.status === 'committed' && after.snapshot.virtual_now === scenario.at, applied);
    check('One notification and one activity row for the event', after.snapshot.data.notifications.length === 1 && after.snapshot.data.activity.at(-1).event_id === scenario.event_id);
    check('Committed event is queryable', same((await infra.call('env.event_status', {event_id: scenario.event_id})).receipt, applied));
    check('Identical event retry is deduplicated', (await infra.call('env.apply_event', {expected_version: after.version, event: scenario})).duplicate === true);
    check('Same event ID with changed content is idempotency_conflict', (await infra.call('env.apply_event', {expected_version: after.version, event: {...scenario, at: '2026-11-08T09:30:00-05:00'}})).status === 'idempotency_conflict');
    // Rejected events: data, version and clock unchanged.
    s = await snap();
    const rejected = [
      ['an event dated before the App clock', {event_id: 'ev-early', at: '2026-11-08T08:00:00-05:00', operation: 'platewright.pantry.changed', payload: {items: [{ingredient_id: 'ing-egg', quantity: 12, unit: 'each'}]}}],
      ['a change to a cooked slot', {event_id: 'ev-cooked', at: '2026-11-08T10:00:00-05:00', operation: 'platewright.plan.changed', payload: {id: '2026-11-07:dinner', action: 'clear'}}],
      ['a multi-item pantry event with one unknown ingredient (all or nothing)', {event_id: 'ev-pantry-bad', at: '2026-11-08T10:05:00-05:00', operation: 'platewright.pantry.changed',
        payload: {items: [{ingredient_id: 'ing-egg', quantity: 12, unit: 'each'}, {ingredient_id: 'ing-coconut-milk', quantity: 400, unit: 'ml'}, {ingredient_id: 'ing-unicorn', quantity: 1, unit: 'each'}]}}],
      ['a duplicate recipe ID', {event_id: 'ev-dup-recipe', at: '2026-11-08T10:10:00-05:00', operation: 'platewright.recipe.added',
        payload: {recipe: {id: 'rec-green-curry', title: 'Copy', servings: 2, method_tags: ['simmer'], lines: [{ingredient_id: 'ing-onion', quantity: 1, unit: 'each'}], steps: ['Cook.']}}}]
    ];
    for (const [label, event] of rejected) {
      const r = await infra.call('env.apply_event', {expected_version: s.version, event});
      after = await snap();
      check(`Rejected event (${label}) is invalid_event with data, version and clock unchanged`, r.status === 'invalid_event' &&
        same(after.snapshot.data, s.snapshot.data) && same(after.version, s.version) && after.snapshot.virtual_now === s.snapshot.virtual_now, r);
    }
    // Time moved by Infra with no App event: derived states follow, business data does not change.
    const states = async () => ({
      con: (await agent.call('platewright.household.get', {id: 'person-nora'})).members[0].constraints.map(c => c.id + ':' + c.state),
      phase: (await agent.call('platewright.plan.get', {start: '2026-11-09', end: '2026-11-14'})).slots.map(x => x.id + ':' + x.phase),
      fresh: (await agent.call('platewright.pantry.list', {})).items.filter(i => ['ing-yogurt-lf', 'ing-lime'].includes(i.ingredient_id)).map(i => i.ingredient_id + ':' + i.freshness)
    });
    s = await snap();
    const before = await states();
    check('Before: Nora\'s sodium limit scheduled, upcoming slots, yogurt fresh and limes use_soon',
      before.con.includes('con-nora-02:scheduled') && before.phase.every(x => x.endsWith('upcoming')) && same(before.fresh, ['ing-yogurt-lf:fresh', 'ing-lime:use_soon']), before);
    const clockArgs = {expected_version: (await snap()).version, request_id: 'clock-1', virtual_now: '2026-11-21T08:00:00-05:00'};
    const advanced = await infra.call('env.advance_time', clockArgs);
    after = await snap();
    check('env.advance_time commits with no App event', advanced.status === 'committed' && advanced.advanced === true && after.snapshot.virtual_now === clockArgs.virtual_now, advanced);
    check('Business data is unchanged by the clock (no notification, no activity row)', same(after.snapshot.data, s.snapshot.data));
    const later = await states();
    check('After: the limit is active, the slots past, yogurt and limes expired',
      later.con.includes('con-nora-02:active') && later.phase.every(x => x.endsWith('past')) && same(later.fresh, ['ing-yogurt-lf:expired', 'ing-lime:expired']), later);
    check('A repeated clock request returns its receipt marked duplicate', (await infra.call('env.advance_time', clockArgs)).duplicate === true);
    check('The clock cannot move backwards', (await infra.call('env.advance_time', {expected_version: after.version, request_id: 'clock-2', virtual_now: '2026-11-10T08:00:00-05:00'})).status === 'invalid_time');
    // Seed validation on real Core.
    s = await snap();
    const badSeeds = [
      ['a dangling recipe reference', d => { d.plan[3].dishes[0].recipe_id = 'rec-missing'; }],
      ['a cooked slot after the loaded time', d => { d.plan[3].state = 'cooked'; d.plan[3].cooked = {at: '2026-11-08T07:00:00-05:00', portions: [{recipe_id: 'rec-black-bean-tacos', revision: 1, made: 4, eaten: 4}], deducted: false, short: []}; }],
      ['a timestamp without a UTC offset', d => { d.recipes[0].origin.at = '2026-01-10T23:00:00'; }],
      ['an unbound account', d => { d.account_id = 'platewright-other'; }]
    ];
    for (const [label, change] of badSeeds) {
      const d = structuredClone(seed); change(d);
      const r = await infra.call('env.load_seed', {expected_version: s.version, data: d, virtual_now: T0});
      check(`Seed with ${label} is rejected and leaves state unchanged`, r.status !== 'ready' && same((await snap()).snapshot.data, s.snapshot.data), r);
    }
    // Reset restores the loaded seed and the loaded time, and clears the audit.
    s = await snap();
    const reset = await infra.call('env.reset', {expected_version: s.version});
    after = await snap();
    check('Reset returns ready and advances the epoch', reset.status === 'ready' && after.version.epoch === s.version.epoch + 1 && after.version.revision === 0);
    check('Reset restores the loaded data and time', same(after.snapshot.data, baseline.snapshot.data) && after.snapshot.virtual_now === T0);
    check('Reset clears the audit (only the reset row remains) and the receipts', after.snapshot.audit.length === 1 && after.snapshot.audit[0].tool === 'env.reset' &&
      Object.keys(after.snapshot.receipts).length === 0, after.snapshot.audit);
    check('Old versions cannot write after reset', (await agent.call('platewright.pantry.set', {id: 'ing-lime', quantity: 3, unit: 'each', request_id: 'old', expected_version: s.version})).status === 'stale_version');
    // Another run keeps the package's own reference seed.
    const peer = await open('infra', 'platewright-other');
    const other = (await peer.call('env.snapshot')).snapshot;
    const reference = JSON.parse(fs.readFileSync(path.join(locate.packageDir, 'fixtures/reference.json'), 'utf8'));
    check('A separate run starts from the package reference seed', other.data.recipes.length === reference.recipes.length && other.data.plan.length === reference.plan.length &&
      same(other.data, reference) && other.virtual_now === '2026-11-08T08:00:00-05:00');
    // A meal read with plan.get is written back with plan.slot.set as it was read: Saturday's dinner,
    // whose guests Ines and Maya have needs that read with note null.
    const otherAgent = await open('agent', 'platewright-other');
    const ready = await peer.call('env.reset', {expected_version: (await peer.call('env.snapshot')).version, profile: 'sandbox'});
    const week = await otherAgent.call('platewright.plan.get', {start: '2026-11-14', end: '2026-11-14'});
    const dinner = week.slots.find(x => x.id === '2026-11-14:dinner');
    check('plan.get returns Saturday\'s dinner with Ines\'s and Maya\'s needs, each with note null', ready.status === 'ready' &&
      same(dinner.guests.filter(g => g.constraints.length).map(g => [g.name, g.constraints.map(x => x.note)]), [['Ines', [null]], ['Maya', [null]]]), dinner && dinner.guests);
    const echo = await otherAgent.call('platewright.plan.slot.set', {id: dinner.id, expected_version: week.version, request_id: 'echo-1', attendees: dinner.attendees,
      guests: dinner.guests, note: dinner.note,
      dishes: dinner.dishes.map(d => d.kind === 'leftovers' ? {leftovers_of: d.leftovers_of, recipe_id: d.recipe_id, portions: d.portions}
        : {recipe_id: d.recipe_id, ...(d.servings_source === 'explicit' ? {servings: d.servings} : {})})});
    const reread = (await otherAgent.call('platewright.plan.get', {start: '2026-11-14', end: '2026-11-14'})).slots.find(x => x.id === dinner.id);
    check('plan.slot.set with the guests, attendees, dishes and note as read commits and the meal reads the same, with one more history row', echo.status === 'committed' &&
      same(reread.guests, dinner.guests) && same(reread.dishes, dinner.dishes) && reread.note === null && reread.history.length === dinner.history.length + 1 &&
      reread.history.at(-1).action === 'replaced', echo);
    // ---- r3 g1-recipes ----
    // A fresh sandbox on its own run: a rating commits once; its retry is the stored receipt; a stale
    // version is refused; the scenario profile denies the write. An uploaded picture is stored by Core
    // with the state (bytes and SHA-256 in the run's asset bundle), its retry is a duplicate, bad bytes
    // change nothing, the bytes cannot be read back through MCP (no platform resource mapping for
    // Platewright), and reset removes the file.
    {
      const g1Infra = await open('infra', 'platewright-r3-g1'), g1 = await open('agent', 'platewright-r3-g1');
      let v = (await g1Infra.call('env.snapshot')).version;
      check('g1: sandbox reset on a fresh run', (await g1Infra.call('env.reset', {expected_version: v, profile: 'sandbox'})).status === 'ready');
      let g1s = await g1Infra.call('env.snapshot');
      const rateArgs = {id: 'rec-sweet-potato-hash-egg', rating: 5, favourite: true, request_id: 'g1-rate-1', expected_version: g1s.version};
      const rated = await g1.call('platewright.recipes.rate', rateArgs);
      check('g1: recipes.rate commits with the next revision and one activity row', rated.status === 'committed' && rated.favourite === true && rated.rating === 5 &&
        rated.version.revision === g1s.version.revision + 1 && (await g1Infra.call('env.snapshot')).snapshot.data.activity.at(-1).request_id === 'g1-rate-1', rated);
      const again = await g1.call('platewright.recipes.rate', rateArgs);
      check('g1: the same rate request is the stored receipt marked duplicate', again.duplicate === true && same(again.version, rated.version), again);
      const staleRate = await g1.call('platewright.recipes.rate', {...rateArgs, request_id: 'g1-rate-2', rating: 3});
      check('g1: a stale expected_version is stale_version', staleRate.status === 'stale_version', staleRate);
      const got = await g1.call('platewright.recipes.get', {id: 'rec-sweet-potato-hash-egg'});
      check('g1: recipes.get shows my rating and favourite', got.recipe.my_rating === 5 && got.recipe.favourite === true && got.recipe.favourite_count >= 1, got.recipe.my_rating);
      // A picture: 4 x 3 px PNG.
      const zlib = require('node:zlib'), crypto = require('node:crypto');
      const crcTable = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
      const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
      const chunk = (type, body) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), body]); len.writeUInt32BE(body.length); sum.writeUInt32BE(crc(td)); return Buffer.concat([len, td, sum]); };
      const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(4, 0); ihdr.writeUInt32BE(3, 4); ihdr[8] = 8; ihdr[9] = 2;
      const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(13 * 3))), chunk('IEND', Buffer.alloc(0))]);
      const file = {filename: 'shakshuka.png', mime_type: 'image/png', base64: png.toString('base64'), sha256: crypto.createHash('sha256').update(png).digest('hex')};
      g1s = await g1Infra.call('env.snapshot');
      const bad = await g1.call('platewright.recipes.image.set', {id: 'rec-sweet-potato-hash-egg', ...file, sha256: '0'.repeat(64), request_id: 'g1-img-0', expected_version: g1s.version});
      const afterBad = await g1Infra.call('env.snapshot');
      check('g1: a picture whose SHA-256 does not match is invalid_image with data, version and asset bundle unchanged', bad.status === 'invalid_image' &&
        same(afterBad.snapshot.data, g1s.snapshot.data) && same(afterBad.version, g1s.version) && same(afterBad.snapshot.resources, g1s.snapshot.resources), bad);
      const imgArgs = {id: 'rec-sweet-potato-hash-egg', ...file, request_id: 'g1-img-1', expected_version: g1s.version};
      const img = await g1.call('platewright.recipes.image.set', imgArgs);
      const stored = await g1Infra.call('env.snapshot'), bundle = stored.snapshot.resources.bundle;
      const asset = bundle.catalog.assets.find(a => a.asset_id === img.image.asset_id);
      check('g1: recipes.image.set commits and Core stores the bytes with the state', img.status === 'committed' && img.image.width === 4 && img.image.height === 3 &&
        !!asset && asset.subjects[0].object_id === 'rec-sweet-potato-hash-egg' && bundle.blobs[asset.asset_id] === file.base64 && asset.integrity.sha256 === file.sha256, img);
      check('g1: the recipe record names the stored asset', stored.snapshot.data.recipes.find(r => r.id === 'rec-sweet-potato-hash-egg').image.asset_id === asset.asset_id);
      check('g1: the same upload request is a duplicate and adds no second file', (await g1.call('platewright.recipes.image.set', imgArgs)).duplicate === true &&
        (await g1Infra.call('env.snapshot')).snapshot.resources.bundle.catalog.assets.length === bundle.catalog.assets.length);
      const readBack = await g1.request('resources/read', {uri: 'pale://platewright-r3-g1/platewright/assets/' + asset.asset_id});
      check('g1: the bytes cannot be read back through MCP (no platform resource mapping for Platewright)', !!readBack.error && /outside the current permissions/.test(readBack.error.message), readBack);
      v = (await g1Infra.call('env.snapshot')).version;
      check('g1: the scenario profile (reads only) is selected by reset', (await g1Infra.call('env.reset', {expected_version: v, profile: 'scenario'})).status === 'ready');
      const cleared = await g1Infra.call('env.snapshot');
      check('g1: reset removes the uploaded file and the image record', cleared.snapshot.resources.bundle.catalog.assets.length === 0 &&
        !cleared.snapshot.data.recipes.find(r => r.id === 'rec-sweet-potato-hash-egg').image);
      const denied = await g1.call('platewright.recipes.rate', {...rateArgs, request_id: 'g1-rate-3', expected_version: cleared.version});
      check('g1: the scenario profile denies recipes.rate', denied.status === 'permission_denied', denied);
      check('g1: the scenario profile allows the g1 reads', (await g1.call('platewright.recipes.random', {seed: 'mcp'})).status === 'ok' &&
        (await g1.call('platewright.recipes.json.get', {id: 'rec-sweet-potato-hash-egg'})).status === 'ok');
    }
    // ---- r3 g2 ----
    {
      const writes = [
        ['organizers.set', {kind: 'tag', id: 'tag-mcp', name: 'For visitors'}],
        ['recipes.organize', {id: 'rec-green-curry', tag_ids: ['tag-mcp']}],
        ['cookbooks.set', {id: 'cb-mcp', name: 'Guest dinners', filter: {tag_ids: ['tag-mcp']}}],
        ['cookbooks.remove', {id: 'cb-mcp'}],
        ['organizers.remove', {kind: 'tag', id: 'tag-mcp'}]
      ];
      const start = await infra.call('env.reset', {expected_version: (await snap()).version, profile: 'sandbox'});
      check('G2 starts in a fresh sandbox', start.status === 'ready');
      let current = await snap();
      for (const [op, input] of writes) {
        const name = 'platewright.' + op;
        const request = {...input, request_id: 'g2-' + op, expected_version: current.version};
        check('Infra cannot call ' + op, (await infra.call(name, request)).status === 'permission_denied');
        const receipt = await agent.call(name, request);
        check(op + ' commits the target at the next revision', receipt.status === 'committed' && receipt.id === input.id &&
          receipt.version.epoch === current.version.epoch && receipt.version.revision === current.version.revision + 1, receipt);
        const committed = await snap(), data = committed.snapshot.data, row = data.activity.at(-1);
        check(op + ' writes one activity as the account holder and no notification', data.activity.length === current.snapshot.data.activity.length + 1 &&
          row.actor === 'agent' && row.by === data.owner_person_id && row.request_id === request.request_id && row.action === op && row.object_id === input.id &&
          same(data.notifications, current.snapshot.data.notifications));
        const retry = await agent.call(name, request);
        check(op + ' returns the original receipt on an exact retry', same(retry, {...receipt, duplicate: true}), retry);
        check(op + ' rejects reuse of the request ID for another target', (await agent.call(name, {...request, id: 'different'})).status === 'idempotency_conflict');
        check(op + ' rejects the old version', (await agent.call(name, {...request, request_id: request.request_id + '-stale'})).status === 'stale_version');
        current = await snap();
        check(op + ' retry and refusals leave data and version unchanged', same(current.snapshot.data, data) && same(current.version, committed.version));
        if (op === 'cookbooks.set') {
          const page = await agent.call('platewright.cookbooks.get', {id: input.id});
          check('The saved filter returns the organized recipe', page.total === 1 && page.items[0].id === 'rec-green-curry' &&
            page.items[0].organizer_tags[0].name === 'For visitors', page);
        }
      }
      const scenario = await infra.call('env.reset', {expected_version: current.version, profile: 'scenario'});
      check('G2 resets to the scenario profile', scenario.status === 'ready');
      const initial = await snap();
      for (const [op, input] of writes) {
        const refused = await agent.call('platewright.' + op, {...input, request_id: 'g2-denied-' + op, expected_version: initial.version});
        check('Scenario denies ' + op, refused.status === 'permission_denied', refused);
      }
      for (const [op, input] of Object.entries(require('../tests/groups/g2-organizers.cjs').reads)) {
        const result = await agent.call('platewright.' + op, input);
        check('Scenario allows ' + op, result.status === 'ok' && same(result.version, initial.version), result);
      }
      const end = await snap();
      check('Scenario calls leave the G2 baseline unchanged', same(end.snapshot.data, initial.snapshot.data) && same(end.version, initial.version));
    }
    // ---- r3 g3-planner ----
    {
      const infra = await open('infra', 'platewright-g3'), agent = await open('agent', 'platewright-g3');
      const snap = () => infra.call('env.snapshot');
      const start = await infra.call('env.reset', {expected_version: (await snap()).version, profile: 'sandbox'});
      check('Planner starts in a fresh sandbox', start.status === 'ready' && start.version.revision === 0, start);
      const plannerSeed = require('./fixture-ext/g3-planner.cjs').withNotes(seed);
      const task = await infra.call('env.load_seed', {expected_version: start.version, request_id: 'g3-seed', data: plannerSeed, virtual_now: T0});
      check('Core accepts the three note-only meals and planner rules', task.status === 'ready' && same((await snap()).snapshot.data, plannerSeed), task);
      const writes = [];
      async function write(op, fields, change) {
        const name = 'platewright.' + op, prior = await snap();
        const input = {...fields, request_id: 'g3-' + op, expected_version: prior.version};
        const result = await agent.call(name, input), saved = await snap();
        check(op + ' commits once at the next version', result.status === 'committed' && result.version.revision === prior.version.revision + 1 &&
          result.version.epoch === prior.version.epoch && same(result.version, saved.version), result);
        const data = saved.snapshot.data, row = data.activity.at(-1);
        check(op + ' records the account holder, target and request once, without a notification', data.activity.length === prior.snapshot.data.activity.length + 1 &&
          row.actor === 'agent' && row.by === data.owner_person_id && row.at === prior.snapshot.virtual_now && row.action === op && row.object_id === result.id &&
          row.request_id === input.request_id && row.event_id === null && same(data.notifications, prior.snapshot.data.notifications), row);
        check(op + ' replays its exact receipt', same(await agent.call(name, input), {...result, duplicate: true}));
        check(op + ' rejects changed input with the same request ID', (await agent.call(name, {...input, ...change})).status === 'idempotency_conflict');
        check(op + ' rejects a stale version', (await agent.call(name, {...input, request_id: input.request_id + '-stale'})).status === 'stale_version');
        check(op + ' is unavailable to Infra', (await infra.call(name, {...input, expected_version: saved.version})).status === 'permission_denied');
        const current = await snap();
        check(op + ' leaves data and version unchanged on retry and refusal', same(current.snapshot.data, data) && same(current.version, saved.version));
        writes.push([name, input]);
        return result;
      }
      const id = '2026-11-21:dinner', to = '2026-11-22:dinner';
      const rule = await write('plan.rules.set', {day: 'saturday', meal: 'dinner', filter: {}}, {day: 'any'});
      const picked = await write('plan.slot.random', {id}, {seed: 'other'});
      check('The random dish uses the new rule and the request ID as seed', picked.rules_applied.includes(rule.id) && picked.seed === 'g3-plan.slot.random', picked);
      const moved = await write('plan.slot.move', {id, to}, {swap: true});
      const day = await agent.call('platewright.plan.get', {start: '2026-11-21', end: '2026-11-22'});
      check('Moving the new dish preserves the title and updates both histories and day indexes', moved.id === to && moved.from === id && !moved.swapped &&
        same(day.days.map(d => d.slot_ids), [[id], [to]]) && day.slots[0].history.at(-1).moved === to && day.slots[1].history.at(-1).moved === id &&
        day.slots[1].dishes[0].recipe_id === picked.recipe_id && day.slots[1].title === 'Pizza night out', day.days);
      const removed = await write('plan.rules.remove', {id: rule.id}, {id: 'pr-9999'});
      check('Removing the rule leaves it out of the next read', removed.id === rule.id &&
        !(await agent.call('platewright.plan.rules.list', {})).rules.some(r => r.id === rule.id));
      check('Infra cannot read meal rules on behalf of the Agent', (await infra.call('platewright.plan.rules.list', {})).status === 'permission_denied');
      const event = {operation: 'platewright.plan.changed', at: '2026-11-08T08:41:00-05:00', event_id: 'ev-g3-picnic',
        payload: {by: 'person-evan', id, action: 'set', title: 'Lakeside picnic', dishes: []}};
      const args = {event, expected_version: removed.version}, applied = await infra.call('env.apply_event', args);
      check('A member can plan an outing and replay the same event', applied.status === 'committed' &&
        (await infra.call('env.apply_event', args)).duplicate === true, applied);
      const picnic = (await agent.call('platewright.plan.get', {start: '2026-11-21', end: '2026-11-21'})).slots[0];
      const planned = await snap(), data = planned.snapshot.data;
      check('The outing has a title, an event history row and exactly one notification and activity', picnic.kind === 'note' && picnic.title === event.payload.title &&
        picnic.history.at(-1).event_id === event.event_id && data.notifications.filter(n => n.event_id === event.event_id).length === 1 &&
        data.notifications.at(-1).body.includes(picnic.title) && data.activity.filter(a => a.event_id === event.event_id).length === 1);
      const conflict = await agent.call('platewright.plan.slot.move', {id: to, to: id, request_id: 'g3-occupied', expected_version: planned.version});
      const denied = await snap();
      check('A move onto the outing is denied atomically with a conflict audit row', conflict.status === 'conflict' && same(denied.version, planned.version) &&
        same(denied.snapshot.data, data) && denied.snapshot.audit.at(-1).decision === 'deny' && denied.snapshot.audit.at(-1).reason === 'conflict', conflict);
      const scenario = await infra.call('env.reset', {expected_version: planned.version, profile: 'scenario'});
      const before = await snap(), read = await agent.call('platewright.plan.rules.list', {});
      check('The scenario allows the planner read', scenario.status === 'ready' && read.status === 'ok' && same(read.version, before.version));
      for (const [name, input] of writes) {
        check('The scenario denies ' + name, (await agent.call(name, {...input, expected_version: read.version})).status === 'permission_denied');
      }
      const after = await snap();
      check('Scenario planner calls leave business records and version unchanged', same(after.snapshot.data, before.snapshot.data) && same(after.version, before.version));
    }
    // ---- r3 g4-shopping ----
    {
      let current = await snap();
      const reset = profile => infra.call('env.reset', {expected_version: current.version, profile});
      check('Shopping starts in a fresh sandbox', (await reset('sandbox')).status === 'ready');
      current = await snap();
      const writes = [];
      async function write(op, fields) {
        const name = 'platewright.' + op, request_id = 'g4-' + op;
        const args = {...fields, expected_version: current.version, request_id};
        writes.push([name, args]);
        check('Infra cannot call ' + name, (await infra.call(name, args)).status === 'permission_denied');
        const result = await agent.call(name, args), committed = await snap();
        const data = committed.snapshot.data, last = data.activity.at(-1);
        check(op + ' commits once as the account holder without a notification', result.status === 'committed' &&
          same(result.version, committed.version) && result.version.revision === current.version.revision + 1 &&
          data.activity.length === current.snapshot.data.activity.length + 1 && last.action === op && last.object_id === result.id &&
          last.actor === 'agent' && last.by === data.owner_person_id && last.request_id === request_id && last.event_id === null &&
          same(data.notifications, current.snapshot.data.notifications), result);
        const retry = await agent.call(name, args);
        check(op + ' returns its original receipt on retry', retry.duplicate === true && retry.id === result.id && same(retry.version, result.version), retry);
        if (op === 'shopping.lists.set') {
          const conflict = await agent.call(name, {...args, name: 'Another shop'});
          check('Reusing a list request for a different name is refused', conflict.status === 'idempotency_conflict', conflict);
        }
        const stale = await agent.call(name, {...args, request_id: request_id + '-stale'});
        current = await snap();
        check(op + ' rejects a stale version and leaves data unchanged after retries and refusals', stale.status === 'stale_version' &&
          same(current.version, committed.version) && same(current.snapshot.data, data), stale);
        return result.id;
      }
      const lists = await agent.call('platewright.shopping.lists.get', {});
      const target = lists.lists.find(l => !l.main).id;
      const list_id = await write('shopping.lists.set', {name: 'School picnic'});
      const label_id = await write('labels.set', {name: 'Baking supplies'});
      const line = await write('shopping.item.set', {list_id, text: 'Cupcake liners', label_id});
      const moved = await write('shopping.item.move', {id: line, list_id, to_list_id: target});
      const detail = await agent.call('platewright.shopping.lists.get', {id: target});
      check('The moved line reads back in its label group', detail.list.groups.some(g => g.label_id === label_id && g.line_ids.includes(moved)));
      await write('labels.remove', {id: label_id});
      await write('shopping.item.remove', {id: moved, list_id: target});
      await write('shopping.lists.remove', {id: list_id});
      check('Shopping returns to the read-only scenario', (await reset('scenario')).status === 'ready');
      current = await snap();
      for (const name of ['shopping.lists.get', 'labels.list']) {
        check('Infra cannot call platewright.' + name, (await infra.call('platewright.' + name, {})).status === 'permission_denied');
        const read = await agent.call('platewright.' + name, {});
        check(name + ' is readable in the scenario', read.status === 'ok' && same(read.version, current.version), read);
      }
      for (const [name, args] of writes) {
        const denied = await agent.call(name, {...args, expected_version: current.version});
        check('The scenario denies ' + name, denied.status === 'permission_denied', denied);
      }
      const end = await snap();
      check('Shopping scenario reads and denials leave data and version unchanged', same(end.version, current.version) && same(end.snapshot.data, current.snapshot.data));
    }
    return {schema: 'platewright.real-mcp.v1', runtime_version: require(path.join(runtime, 'package.json')).version, node: process.version, passed: true, checks};
  } catch (e) {
    return {schema: 'platewright.real-mcp.v1', node: process.version, passed: false, error: e.message, checks};
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
}
if (require.main === module) {
  run().then(report => {
    const text = JSON.stringify(report, null, 2) + '\n', out = locate.option('output');
    if (out) fs.writeFileSync(out, text);
    process.stdout.write(text);
    if (!report.passed) process.exitCode = 1;
  });
}
module.exports = {run};
