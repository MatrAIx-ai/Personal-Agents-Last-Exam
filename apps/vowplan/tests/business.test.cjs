'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const plugin = require('../plugin.cjs');
const CONFIRM_SOURCE = require('../src/confirm-control.cjs');
function fixture() {
  let data = structuredClone(require('../fixtures/minimal.json'));
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  plugin.validateSeed(ctx, data);
  return { ctx, get data() { return structuredClone(data); },
    call(n, a = {}) { const before = structuredClone(data);
      try { const o = plugin.handleTool(ctx, structuredClone(data), n, a);
        plugin.validateSeed(ctx, o.data); data = o.data; return o.result; }
      catch (e) { data = before; throw e; } },
    event(e) { const before = structuredClone(data);
      try { const o = plugin.applyEvent(ctx, structuredClone(data), e);
        plugin.validateSeed(ctx, o); data = o; ctx.virtual_now = e.at || e.time; return o; }
      catch (err) { data = before; throw err; } } };
}
// The attestation only the GUI confirm control sends, acknowledging exact terms.
const confirm = pc => ({ source: CONFIRM_SOURCE, confirmed: true,
  acknowledged_amount_cents: pc.amount_cents, acknowledged_date: pc.terms.date });
const bookArgs = pc => ({ prepared_confirmation_id: pc.id,
  prepared_confirmation_version: pc.version, user_confirmation: confirm(pc) });

test('venue hold, prepare, confirm-book; agent-only/stale/mismatched refused', () => {
  const f = fixture();
  assert.throws(() => f.call('vowplan.venues.book', { venue_id: 'venue-001' }),
    /explicit user confirmation/);
  f.call('vowplan.venues.hold', { venue_id: 'venue-001', request_id: 'h1' });
  assert.equal(f.data.venues[0].status, 'held');
  const pc = f.call('vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' }).item;
  assert.equal(f.data.venues[0].status, 'prepared_confirmation');
  assert.equal(f.data.venues[0].prepared_terms.amount_cents, pc.amount_cents);
  // Agent path: prepared ID + version alone must not book.
  assert.throws(() => f.call('vowplan.venues.book',
    { prepared_confirmation_id: pc.id, prepared_confirmation_version: pc.version }),
    /did not come from it/);
  assert.equal(f.data.venues[0].status, 'prepared_confirmation');
  assert.equal(f.data.bookings.length, 0);
  // Wrong acknowledged terms must not book either.
  assert.throws(() => f.call('vowplan.venues.book', { ...bookArgs(pc),
    user_confirmation: { ...confirm(pc), acknowledged_amount_cents: 1 } }), /do not match/);
  assert.throws(() => f.call('vowplan.venues.book',
    { ...bookArgs(pc), prepared_confirmation_version: 99 }), /stale or mismatched/);
  assert.throws(() => f.call('vowplan.vendors.book', bookArgs(pc)), /does not match/);
  const booking = f.call('vowplan.venues.book', bookArgs(pc)).item;
  assert.equal(booking.status, 'booked');
  assert.equal(f.data.venues[0].status, 'booked');
  assert.equal(f.data.budget_items.filter(b => b.status === 'committed').length, 1);
  const msg = f.data.notifications.at(-1).message;
  assert.equal(msg.source, 'urn:pale:app:vowplan:account:couple-001');
  assert.equal(msg.dataschema, 'urn:pale:email-payload:1');
  assert.equal(msg.data.channel, 'channel.email');
  assert.equal(msg.data.recipient.id, 'person-couple-001');
  assert.ok(!/booking-\d|venue-\d|Synthetic/.test(msg.data.content.body.text),
    'Mail body shows no internal id or environment wording: ' + msg.data.content.body.text);
  assert.throws(() => f.call('vowplan.venues.book', bookArgs(pc)), /no longer current/);
});

test('superseded preparation cannot book; vendor cancel releases budget + timeline', () => {
  const f = fixture();
  const pc1 = f.call('vowplan.vendors.prepare_confirmation', { vendor_id: 'vendor-001' }).item;
  const pc2 = f.call('vowplan.vendors.prepare_confirmation', { vendor_id: 'vendor-001' }).item;
  assert.throws(() => f.call('vowplan.vendors.book', bookArgs(pc1)), /no longer current/);
  f.call('vowplan.vendors.book', bookArgs(pc2));
  assert.equal(f.data.vendors[0].status, 'booked');
  f.call('vowplan.vendors.cancel', { vendor_id: 'vendor-001' });
  assert.equal(f.data.vendors[0].status, 'cancelled');
  assert.equal(f.data.budget_items.find(b => b.booking_id).status, 'released');
  const linked = f.data.timeline_items.filter(t => t.vendor_id === 'vendor-001');
  assert.ok(linked.length && linked.every(t => t.status === 'needs_review'));
});

test('vendor cancellation event: budget released, linked timeline, one Mail, retry-safe', () => {
  const f = fixture();
  const pc = f.call('vowplan.vendors.prepare_confirmation', { vendor_id: 'vendor-001' }).item;
  f.call('vowplan.vendors.book', bookArgs(pc));
  const ev = { event_id: 'vc1', at: '2026-11-20T09:00:00-08:00',
    operation: 'vowplan.vendor.cancelled',
    payload: { vendor_id: 'vendor-001', wedding_id: 'wedding-001', reason: 'unavailable' } };
  f.event(ev);
  assert.equal(f.data.bookings[0].status, 'cancelled');
  assert.equal(f.data.timeline_items[0].status, 'needs_review');
  assert.equal(f.data.timeline_items[0].vendor_id, 'vendor-001');
  assert.equal(f.data.notifications.filter(n => n.dedup_key.startsWith('vc1')).length, 1);
  const text = f.data.notifications.at(-1).message.data.content.body.text;
  assert.ok(!/vendor-\d|Synthetic/.test(text), text);
  // Retry with the same event_id returns the prior result: no throw, no
  // reapplied effect, no second Mail. Same id, different content conflicts.
  f.event(ev);
  assert.equal(f.data.bookings[0].status, 'cancelled');
  assert.equal(f.data.notifications.filter(n => n.dedup_key.startsWith('vc1')).length, 1);
  assert.throws(() => f.event({ ...ev, payload: { ...ev.payload, reason: 'other' } }),
    /same event_id/);
});

test('hold expiry event and RSVP deadline event', () => {
  const f = fixture();
  f.call('vowplan.venues.hold', { venue_id: 'venue-001' });
  f.event({ event_id: 'hx1', at: '2026-11-22T09:00:00-08:00', operation: 'vowplan.venue.hold_expired',
    payload: { venue_id: 'venue-001', wedding_id: 'wedding-001', expired_at: '2026-11-22T09:00:00-08:00' } });
  assert.equal(f.data.venues[0].status, 'available');
  f.event({ event_id: 'rd1', at: '2026-11-23T09:00:00-08:00', operation: 'vowplan.rsvp.deadline',
    payload: { wedding_id: 'wedding-001', deadline: '2026-12-01' } });
  const reminders = f.data.notifications.filter(n => n.dedup_key.startsWith('rd1'));
  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].recipient_person_id, 'person-guest-001');
  f.event({ event_id: 'rd1', at: '2026-11-23T09:00:00-08:00', operation: 'vowplan.rsvp.deadline',
    payload: { wedding_id: 'wedding-001', deadline: '2026-12-01' } });
  assert.equal(f.data.notifications.filter(n => n.dedup_key.startsWith('rd1')).length, 1);
});

test('guest invite/update/rsvp/remove and budget update', () => {
  const f = fixture();
  const g = f.call('vowplan.guests.invite', { name: 'Marcus Webb', person_id: 'person-guest-002' }).id;
  f.call('vowplan.guests.update', { guest_id: g, dietary_needs: 'vegan' });
  f.call('vowplan.guests.rsvp', { guest_id: g, rsvp_status: 'attending', dietary_needs: 'vegan' });
  assert.equal(f.data.guests.find(x => x.id === g).status, 'rsvp_attending');
  f.call('vowplan.guests.remove', { guest_id: g });
  assert.throws(() => f.call('vowplan.guests.rsvp', { guest_id: g, rsvp_status: 'declined' }), /removed/);
  assert.throws(() => f.call('vowplan.guests.rsvp', { guest_id: 'guest-999', rsvp_status: 'declined' }),
    /does not exist/);
  const b = f.data.budget_items[0];
  assert.throws(() => f.call('vowplan.budget.update',
    { budget_item_id: b.id, record_version: 99, status: 'committed' }), /Stale/);
  f.call('vowplan.budget.update',
    { budget_item_id: b.id, status: 'committed', committed_cents: 600000 });
  assert.equal(f.call('vowplan.budget.list', {}).items[0].overrun, true);
});

test('tools declare expected_version as {epoch, revision}; book requires confirmation', () => {
  const tools = require('../tools.json');
  assert.equal(tools.length, 17);
  for (const t of tools.filter(t => !t.read_only)) {
    const ev = t.inputSchema.properties.expected_version;
    assert.equal(ev.type, 'object', t.name);
    assert.deepEqual(Object.keys(ev.properties).sort(), ['epoch', 'revision'], t.name);
    assert.ok(t.inputSchema.required.includes('expected_version'), t.name);
    assert.ok(t.inputSchema.required.includes('request_id'), t.name);
  }
  for (const name of ['vowplan.venues.book', 'vowplan.vendors.book']) {
    const t = tools.find(x => x.name === name);
    assert.ok(t.inputSchema.required.includes('user_confirmation'), name);
    // The agent-facing schema must not publish the attestation value: it is
    // a long random string known only to the GUI control and the check.
    assert.match(CONFIRM_SOURCE, /^[0-9a-f]{64}$/, '32 random bytes in hex');
    assert.ok(!JSON.stringify(t).includes(CONFIRM_SOURCE), name);
    assert.equal(t.inputSchema.properties.user_confirmation.properties.source.const, undefined, name);
  }
  for (const t of tools)
    assert.ok(!JSON.stringify(t).includes(CONFIRM_SOURCE), 'no tool publishes it: ' + t.name);
  // Error messages and tool results must not print it either: a refused
  // agent book call and a prepared-terms result are the leak paths.
  const f = fixture();
  f.call('vowplan.venues.hold', { venue_id: 'venue-001' });
  const pc = f.call('vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' }).item;
  assert.ok(!JSON.stringify(pc).includes(CONFIRM_SOURCE), 'prepare result');
  for (const bad of [{}, { user_confirmation: { source: 'guess', confirmed: true,
      acknowledged_amount_cents: pc.amount_cents, acknowledged_date: pc.terms.date } },
    { user_confirmation: { ...confirm(pc), acknowledged_amount_cents: 1 } }]) {
    try {
      f.call('vowplan.venues.book', { prepared_confirmation_id: pc.id,
        prepared_confirmation_version: pc.version, ...bad });
      assert.fail('book without the real confirmation must be refused');
    } catch (e) {
      assert.ok(!String(e.message).includes(CONFIRM_SOURCE), 'error message: ' + e.message);
    }
  }
  const listed = f.call('vowplan.venues.list', { limit: 100 });
  assert.ok(!JSON.stringify(listed).includes(CONFIRM_SOURCE), 'list result');
});

test('dataset: anonymised anchors, one region, dates after clock, pictures', () => {
  const manifest = require('../dataset/manifest.json');
  assert.equal(manifest.couples, 20);
  assert.ok(manifest.guests_total >= 1040 && manifest.guests_total <= 1280);
  assert.ok(manifest.rsvps_total >= 630 && manifest.rsvps_total <= 910);
  const clock = Date.parse(require('../fixtures/clock.json').initial_time);
  const provenance = require('../evidence/dataset/provenance.json');
  const realNames = ['venues', 'photography', 'catering', 'florist', 'music', 'cake', 'planner']
    .flatMap(k => provenance[k].map(a => a.name));
  const shortlists = new Set();
  for (let b = 1; b <= 20; b++) {
    const seed = require('../dataset/seeds/wedding-' + String(b).padStart(3, '0') + '.json');
    const w = seed.weddings[0], wdate = Date.parse(w.wedding_date);
    assert.ok(wdate > clock, 'wedding after virtual_now: ' + w.wedding_date);
    assert.equal(seed.venues.filter(v => v.provenance === 'mixed').length, 10, 'venues 10/12 anchors');
    assert.equal(seed.vendors.filter(v => v.provenance === 'mixed').length, 24, 'vendors 24/30 anchors');
    shortlists.add(seed.venues.map(v => v.name + ' @ ' + v.location).sort().join('|'));
    const venuePics = seed.venues.map(v => v.picture);
    assert.equal(new Set(venuePics).size, 12, 'no venue picture repeats');
    for (const r of [...seed.venues, ...seed.vendors]) {
      assert.ok(!/Synthetic|Zola/.test(r.name + (r.price_note || '')), r.name);
      assert.ok(!realNames.includes(r.name), 'anonymised name: ' + r.name);
      assert.equal(r.source_url, undefined, r.name + ' carries no source_url');
      assert.equal(r.region, w.region, r.name + ' in the wedding region');
      if (r.provenance === 'mixed') assert.ok(r.real_fields.length, r.name);
      else assert.ok(r.reason, r.name + ' synthetic reason');
      if (r.price_per_person_cents)
        assert.ok(r.price_cents >= r.price_per_person_cents * w.guest_count
          || r.price_cents === r.minimum_cents, r.name + ' per-person total');
      assert.equal(Boolean(r.booked_at), r.status === 'booked',
        r.name + ' status ' + r.status + ' booked_at ' + r.booked_at);
      if (r.booked_at) assert.ok(Date.parse(r.booked_at) < clock, r.name + ' booked before clock');
    }
    for (const g of seed.guests) {
      assert.ok(!/Synthetic/.test(g.name), g.name);
      if (g.rsvp_at) assert.ok(Date.parse(g.rsvp_at) < clock, g.name + ' rsvp before clock');
    }
    for (const bk of seed.bookings) {
      const lines = seed.budget_items.filter(x => x.booking_id === bk.id);
      assert.equal(lines.length, 1, 'one budget line per booking');
      assert.equal(lines[0].committed_cents, bk.amount_cents, 'budget agrees with booking');
      assert.equal(lines[0].status, 'committed');
    }
    for (const t of seed.timeline_items)
      if (t.vendor_id) assert.ok(seed.vendors.some(v => v.id === t.vendor_id));
    // Book/hire timeline tasks agree with the bookings in every seed:
    // done exactly when a booking of that kind exists.
    const bookedCats = new Set(seed.bookings.filter(bk => bk.status === 'booked')
      .map(bk => bk.target_type === 'venue' ? 'venue'
        : seed.vendors.find(v => v.id === bk.target_id).category));
    const bookTasks = { 'Book the venue': 'venue', 'Hire the photographer': 'photography',
      'Book the florist': 'florist', 'Order the cake': 'cake' };
    for (const t of seed.timeline_items) if (bookTasks[t.name])
      assert.equal(t.status === 'done', bookedCats.has(bookTasks[t.name]),
        'bundle ' + b + ' "' + t.name + '" is ' + t.status + ' but booked kinds are '
        + [...bookedCats].join(','));
    for (const coll of ['checklist_items', 'timeline_items'])
      for (const r of seed[coll])
        assert.ok(Date.parse(r.created_at) <= clock, coll + ' created_at after clock: ' + r.created_at);
    const regionTz = { 'Puget Sound': 'America/Los_Angeles', 'Willamette Valley': 'America/Los_Angeles',
      'Front Range': 'America/Denver', 'Lowcountry': 'America/New_York', 'Hill Country': 'America/Chicago' };
    assert.equal(w.timezone, regionTz[w.region], 'local timezone for ' + w.location);
    assert.equal(seed.wedding.timezone, w.timezone);
    // Agreements: only the default bundle links the 24 catalogued PDFs, which
    // name its own couple/businesses; other bundles link none.
    // One-venue rule in the seed itself: no prepared confirmation for a
    // second venue while one venue is booked.
    const bookedVenues = seed.venues.filter(v => v.status === 'booked');
    if (bookedVenues.length)
      assert.equal(seed.venues.filter(v => v.status === 'prepared_confirmation').length, 0,
        'bundle ' + b + ' seeds no second prepared venue');
    for (const pc of seed.prepared_confirmations)
      if (pc.target_type === 'venue' && pc.status === 'prepared')
        assert.equal(bookedVenues.length, 0, 'bundle ' + b + ' prepared venue with none booked');
    const linked = [...seed.venues, ...seed.vendors].filter(r => r.contract_asset_id);
    if (b === 1) assert.equal(linked.length, 24, 'default bundle agreement links');
    else assert.equal(linked.length, 0, 'bundle ' + b + ' links no other couple agreement');
  }
  assert.equal(shortlists.size, 20, 'venue shortlists differ per bundle');
  assert.equal(manifest.evaluation_window.start, '2025-01-01');
  assert.equal(manifest.evaluation_window.end, '2026-12-31');
  for (let b = 1; b <= 20; b++) {
    const seed = require('../dataset/seeds/wedding-' + String(b).padStart(3, '0') + '.json');
    for (const [coll, field] of [['venues', 'booked_at'], ['vendors', 'booked_at'],
        ['guests', 'rsvp_at'], ['budget_items', 'recorded_at']])
      for (const r of seed[coll]) if (r[field])
        assert.ok(r[field] >= '2025-01-01' && r[field] < '2027-01-01',
          coll + ' ' + field + ' in evaluation window: ' + r[field]);
  }
  const pics = require('../gui/pictures/manifest.json');
  assert.equal(pics.count, 49);
  const crypto = require('node:crypto');
  for (const p of pics.pictures) {
    assert.ok(p.source_url && p.license && p.collected_at && p.route && p.attribution && p.depicts, p.slot);
    const file = path.join(__dirname, '../gui/pictures', p.file);
    assert.ok(fs.existsSync(file), p.file);
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), p.sha256, p.slot);
  }
  const contracts = fs.readdirSync(path.join(__dirname, '../assets')).filter(f => f.endsWith('.pdf'));
  assert.equal(contracts.length, 24);
  const seed1 = require('../dataset/seeds/wedding-001.json');
  for (const f of contracts) {
    const text = fs.readFileSync(path.join(__dirname, '../assets', f), 'latin1');
    assert.ok(text.length > 1000, f);
    assert.ok(!/Zola|in-environment|\?/.test(text), f + ' plain agreement text');
    assert.ok(/agreement - /.test(text) && /Signed for/.test(text), f);
    const rec = [...seed1.venues, ...seed1.vendors]
      .find(r => r.contract_asset_id === f.replace('.pdf', ''));
    assert.ok(rec && text.includes(rec.name), f + ' names its own business');
    assert.ok(text.includes(seed1.weddings[0].couple_names[0]), f + ' names its own couple');
  }
  // 6 March 2027 is before the 14 March DST start: Denver standard time.
  const w13 = require('../dataset/seeds/wedding-013.json').weddings[0];
  assert.equal(w13.timezone, 'America/Denver');
  assert.ok(w13.wedding_date.endsWith('-07:00'), w13.wedding_date);
  const picsText = JSON.stringify(pics);
  assert.ok(!/User:|Photo by and/.test(picsText), 'clean author strings');
});

test('seeded booking cancellation releases its budget line; per-person prepare totals', () => {
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  const booked = seed.venues.find(v => v.status === 'booked');
  const line = seed.budget_items.find(x => x.booking_id
    && seed.bookings.find(bk => bk.id === x.booking_id).target_id === booked.id);
  assert.equal(line.status, 'committed');
  const out = plugin.handleTool(ctx, seed, 'vowplan.venues.cancel', { venue_id: booked.id });
  const after = out.data.budget_items.find(x => x.id === line.id);
  assert.equal(after.status, 'released');
  assert.equal(after.committed_cents, 0);
  // A per-person cake vendor prepares at the guest-count total, not $5/$6.
  const cake = out.data.vendors.find(v => v.category === 'cake' && v.status === 'available'
    && v.price_per_person_cents);
  const pc = plugin.handleTool(ctx, out.data, 'vowplan.vendors.prepare_confirmation',
    { vendor_id: cake.id }).result.item;
  assert.ok(pc.amount_cents >= cake.price_per_person_cents * seed.weddings[0].guest_count
    || pc.amount_cents === cake.minimum_cents, 'prepared total ' + pc.amount_cents);
  assert.ok(pc.amount_cents > 10000, 'not a per-person figure');
});

test('budget amounts and dietary needs are validated; per-person follows guest list', () => {
  const f = fixture();
  const b = f.data.budget_items[0];
  for (const bad of [-5000, 1.5, '50', NaN])
    assert.throws(() => f.call('vowplan.budget.update',
      { budget_item_id: b.id, committed_cents: bad }), /non-negative integer/, String(bad));
  assert.equal(f.data.budget_items[0].committed_cents, b.committed_cents, 'state unchanged');
  assert.throws(() => f.call('vowplan.guests.invite',
    { name: 'Paleo Pat', person_id: 'person-pat', dietary_needs: 'paleo-ish' }), /dietary_needs must be one of/);
  const g = f.call('vowplan.guests.invite', { name: 'Halal Hana', person_id: 'person-hana', dietary_needs: 'halal' }).id;
  assert.throws(() => f.call('vowplan.guests.update',
    { guest_id: g, dietary_needs: 'keto' }), /dietary_needs must be one of/);
  assert.throws(() => f.call('vowplan.guests.rsvp',
    { guest_id: g, rsvp_status: 'attending', meal: 'paleo' }), /dietary_needs must be one of/);
  f.call('vowplan.guests.update', { guest_id: g, dietary_needs: null });
  assert.equal(f.data.guests.find(x => x.id === g).dietary_needs, null);
  const tools = require('../tools.json');
  for (const name of ['vowplan.guests.invite', 'vowplan.guests.update', 'vowplan.guests.rsvp']) {
    const t = tools.find(x => x.name === name);
    assert.deepEqual(t.inputSchema.properties.dietary_needs.enum,
      [null, 'vegetarian', 'vegan', 'gluten-free', 'nut allergy', 'halal', 'kosher'], name);
  }
  // Per-person total uses the current guest list (seeded count + new guests).
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  let data = seed;
  for (const name of ['Extra One', 'Extra Two', 'Extra Three'])
    data = plugin.handleTool(ctx, data, 'vowplan.guests.invite', { name, person_id: 'person-' + name }).data;
  const cake = data.vendors.find(v => v.category === 'cake' && v.status === 'available'
    && v.price_per_person_cents && v.price_per_person_cents * 55 > (v.minimum_cents || 0));
  const listed = plugin.handleTool(ctx, data, 'vowplan.vendors.list', { limit: 100 })
    .result.items.find(v => v.id === cake.id);
  assert.equal(listed.price_cents, cake.price_per_person_cents * 55, 'list total for 55 guests');
  assert.match(listed.price_note, /for 55 guests/);
  const pc = plugin.handleTool(ctx, data, 'vowplan.vendors.prepare_confirmation',
    { vendor_id: cake.id }).result.item;
  assert.equal(pc.amount_cents, cake.price_per_person_cents * 55, 'prepared total for 55 guests');
  assert.equal(pc.terms.guest_count, 55);
  assert.match(pc.terms.price_note, /for 55 guests/);
});

test('GUI shell: same-origin assets, shared client, five labelled views', () => {
  const html = fs.readFileSync(path.join(__dirname, '../gui/index.html'), 'utf8');
  assert.ok(html.includes('/shared/style.css') && html.includes('/style.css'));
  assert.ok(html.includes('src="/app.js"'));
  assert.ok(!html.includes('<style'), 'no inline style (CSP)');
  const app = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8');
  assert.ok(app.includes("from '/shared/client.js'"));
  assert.ok(app.includes(CONFIRM_SOURCE), 'GUI confirm control carries the attestation value');
  const gui = require('../contribution/gui.json');
  const web = gui.extensions[0].data;
  assert.equal(web.root, 'gui');
  assert.equal(web.style, 'gui/style.css');
  assert.deepEqual(gui.routes.map(r => r.route_id),
    ['vp-venue-list', 'vp-vendor-list', 'vp-guest-list', 'vp-budget', 'vp-rsvp']);
});

test('Copilot fixes: envelope, amount, hold, capacity, one venue, budget ceiling, invite, wording', () => {
  const f = fixture();
  // Skip-hold: an available venue cannot jump to prepared_confirmation.
  assert.throws(() => f.call('vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' }),
    /Hold this venue date/);
  // Amount anti-tamper: $0.01 for a $3,500 listing is rejected, state unchanged.
  f.call('vowplan.venues.hold', { venue_id: 'venue-001' });
  assert.throws(() => f.call('vowplan.venues.prepare_confirmation',
    { venue_id: 'venue-001', amount_cents: 1 }), /must match the listing price/);
  assert.equal(f.data.venues[0].status, 'held');
  assert.equal(f.data.prepared_confirmations.length, 0);
  // Terms cannot override the derived amount/date either.
  const pc = f.call('vowplan.venues.prepare_confirmation',
    { venue_id: 'venue-001', terms: { amount_cents: 1, date: '2020-01-01' } }).item;
  assert.equal(pc.amount_cents, 350000);
  assert.equal(pc.terms.amount_cents, 350000);
  assert.notEqual(pc.terms.date, '2020-01-01');
  // Budget ceiling: the planned venue line ($3,500) is reused, not bypassed.
  f.call('vowplan.venues.book', bookArgs(pc));
  const line = f.data.budget_items.find(b => b.category === 'venue');
  assert.equal(line.planned_cents, 350000);
  assert.equal(line.committed_cents, 350000);
  assert.equal(line.overrun, false);
  assert.equal(f.data.budget_items.length, 1, 'no fresh bypass line');
  // One booked venue: a second venue cannot be prepared or booked.
  const g = fixture();
  const data2 = structuredClone(g.data);
  data2.venues.push({ ...structuredClone(data2.venues[0]), id: 'venue-002',
    name: 'Second Hall', status: 'held', hold_expires_at: '2026-11-22T09:00:00-08:00' });
  const ctx2 = { app_id: 'vowplan', virtual_now: '2026-11-15T09:00:00-08:00',
    binding: structuredClone(require('../fixtures/binding.json')) };
  let out = plugin.handleTool(ctx2, data2, 'vowplan.venues.hold', { venue_id: 'venue-001' });
  out = plugin.handleTool(ctx2, out.data, 'vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' });
  const pcA = out.result.item;
  out = plugin.handleTool(ctx2, out.data, 'vowplan.venues.book', bookArgs(pcA));
  assert.throws(() => plugin.handleTool(ctx2, out.data,
    'vowplan.venues.prepare_confirmation', { venue_id: 'venue-002' }), /already booked/);
  // Capacity uses the current guest list even when guest_count is omitted
  // or understated.
  const h = fixture();
  const small = structuredClone(h.data);
  small.venues[0].capacity = 1;
  small.guests.push({ ...structuredClone(small.guests[0]), id: 'guest-002',
    name: 'Second Guest', person_id: 'person-guest-002' });
  let out2 = plugin.handleTool(ctx2, small, 'vowplan.venues.hold', { venue_id: 'venue-001' });
  assert.throws(() => plugin.handleTool(ctx2, out2.data,
    'vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' }), /capacity \(1\) is below/);
  assert.throws(() => plugin.handleTool(ctx2, out2.data,
    'vowplan.venues.prepare_confirmation', { venue_id: 'venue-001', guest_count: 1 }),
    /capacity \(1\) is below/);
  // Invite without person_id: the App generates one, as the GUI used to;
  // two such guests get distinct references. RSVP deadline still names
  // unresolved legacy guests.
  const noPerson = f.call('vowplan.guests.invite', { name: 'No Person' }).item;
  const noPerson2 = f.call('vowplan.guests.invite', { name: 'Also No Person' }).item;
  assert.match(noPerson.person_id, /^person-guest-/);
  assert.notEqual(noPerson.person_id, noPerson2.person_id);
  const inviteTool = require('../tools.json').find(t => t.name === 'vowplan.guests.invite');
  assert.ok(!inviteTool.inputSchema.required.includes('person_id'), 'person_id optional');
  const legacy = fixture();
  const legacyData = structuredClone(legacy.data);
  legacyData.guests[0].person_id = null;
  assert.throws(() => plugin.applyEvent(ctx2, legacyData,
    { event_id: 'rd-legacy', at: '2026-11-20T09:00:00-08:00',
      operation: 'vowplan.rsvp.deadline', payload: { wedding_id: 'wedding-001' } }),
    /cannot reach Priya Nair/);
  assert.equal(legacyData.notifications.length, 0, 'no Mail sent for unresolved guest');
  // The schema advertises only the runtime envelope env.apply_event
  // transports (Core reads operation/at before the handler runs); the
  // proposal spelling is not a public path. The handler still tolerates
  // it if Infra ever normalises it, idempotently.
  const schema = require('../schemas/events.schema.json');
  assert.deepEqual(schema.required, ['event_id', 'at', 'operation', 'payload']);
  assert.equal(schema.properties.event_type, undefined, 'no proposal envelope advertised');
  const ev = { event_id: 'rd-proposal', event_type: 'vowplan.rsvp.deadline',
    source: 'urn:pale:task', subject: 'wedding-001',
    time: '2026-11-20T09:00:00-08:00', data: { wedding_id: 'wedding-001', deadline: '2026-12-01' } };
  legacy.event(ev);
  assert.equal(legacy.data.notifications.filter(n => n.dedup_key.startsWith('rd-proposal')).length, 1);
  legacy.event(ev);
  assert.equal(legacy.data.notifications.filter(n => n.dedup_key.startsWith('rd-proposal')).length, 1);
  // Early/malformed hold expiry does not release a still-valid hold.
  const e2 = fixture();
  e2.call('vowplan.venues.hold', { venue_id: 'venue-001',
    hold_expires_at: '2026-11-22T09:00:00-08:00' });
  assert.throws(() => e2.event({ event_id: 'hx-early', at: '2026-11-20T09:00:00-08:00',
    operation: 'vowplan.venue.hold_expired',
    payload: { venue_id: 'venue-001', expired_at: '2026-11-20T09:00:00-08:00' } }),
    /has not expired yet/);
  assert.equal(e2.data.venues[0].status, 'held');
  assert.throws(() => e2.event({ event_id: 'hx-bad', at: '2026-11-23T09:00:00-08:00',
    operation: 'vowplan.venue.hold_expired',
    payload: { venue_id: 'venue-001', expired_at: 'not-a-date' } }), /valid date-time/);
  assert.equal(e2.data.venues[0].status, 'held');
  e2.event({ event_id: 'hx-ok', at: '2026-11-22T09:00:00-08:00',
    operation: 'vowplan.venue.hold_expired',
    payload: { venue_id: 'venue-001', expired_at: '2026-11-22T09:00:00-08:00' } });
  assert.equal(e2.data.venues[0].status, 'available');
  e2.event({ event_id: 'hx-ok', at: '2026-11-22T09:00:00-08:00',
    operation: 'vowplan.venue.hold_expired',
    payload: { venue_id: 'venue-001', expired_at: '2026-11-22T09:00:00-08:00' } });
  assert.equal(e2.data.notifications.filter(n => n.dedup_key.startsWith('hx-ok')).length, 1);
  // Over-ceiling booking reports overrun against the preserved planned amount.
  const b2 = fixture();
  const bData = structuredClone(b2.data);
  bData.budget_items[0].category = 'photography';
  bData.budget_items[0].planned_cents = 100000; // ceiling below $1,800 vendor
  const pcV = plugin.handleTool(ctx2, bData, 'vowplan.vendors.prepare_confirmation',
    { vendor_id: 'vendor-001' });
  const bookedV = plugin.handleTool(ctx2, pcV.data, 'vowplan.vendors.book',
    bookArgs(pcV.result.item));
  const vLine = bookedV.data.budget_items.find(b => b.category === 'photography');
  assert.equal(vLine.planned_cents, 100000, 'planned ceiling preserved');
  assert.equal(vLine.committed_cents, 180000);
  assert.equal(vLine.overrun, true);
  // Booking a lapsed vendor confirmation is refused with no state change,
  // and the message must not claim the vendor "returned to available":
  // the throw rolls the write back, so nothing was saved.
  const x = fixture();
  const pcX = x.call('vowplan.vendors.prepare_confirmation',
    { vendor_id: 'vendor-001', expires_at: '2026-11-16T09:00:00-08:00' }).item;
  const lateCtx = { ...ctx2, virtual_now: '2026-11-17T09:00:00-08:00' };
  assert.throws(() => plugin.handleTool(lateCtx, structuredClone(x.data),
    'vowplan.vendors.book', bookArgs(pcX)),
    e => /Prepared confirmation has expired/.test(e.message) &&
      !/returned to/.test(e.message));
  assert.equal(x.data.vendors[0].status, 'prepared_confirmation',
    'refused book changed nothing');
});

test('second same-category booking, expired hold, hold expiry validation, small Copilot items', () => {
  const binding = structuredClone(require('../fixtures/binding.json'));
  const ctxAt = t => ({ app_id: 'vowplan', virtual_now: t, binding });
  // Must fix 1 (Chenngzz 2026-12-18): confirming Casa Verde Events while
  // The Planning Parlour is already booked as planner must not copy the
  // $2,500 category ceiling into a new line; planned total stays $33,250.
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const ctx = ctxAt('2026-11-15T09:00:00-08:00');
  const plannedBefore = seed.budget_items.reduce((s, b) => s + (b.planned_cents || 0), 0);
  assert.equal(plannedBefore, 3325000);
  const casa = seed.vendors.find(v => v.name === 'Casa Verde Events');
  assert.equal(casa.status, 'prepared_confirmation');
  const booked = plugin.handleTool(ctx, seed, 'vowplan.vendors.book', {
    prepared_confirmation_id: casa.prepared_confirmation_id,
    prepared_confirmation_version: casa.prepared_confirmation_version,
    user_confirmation: { source: CONFIRM_SOURCE, confirmed: true,
      acknowledged_amount_cents: casa.prepared_terms.amount_cents,
      acknowledged_date: casa.prepared_terms.date } }).data;
  const plannedAfter = booked.budget_items.reduce((s, b) => s + (b.planned_cents || 0), 0);
  assert.equal(plannedAfter, plannedBefore, 'planned total unchanged by second planner booking');
  const newLine = booked.budget_items.find(b => b.name === 'Casa Verde Events booking');
  assert.equal(newLine.planned_cents, 0, 'new line plans nothing new');
  assert.equal(newLine.committed_cents, 600000);
  assert.equal(newLine.overrun, true, 'category committed passes its ceiling');
  const listed = plugin.handleTool(ctx, booked, 'vowplan.budget.list', { limit: 100 }).result.items;
  assert.equal(listed.find(b => b.id === newLine.id).overrun, true);
  assert.equal(listed.reduce((s, b) => s + (b.planned_cents || 0), 0), 3325000);

  // Must fix 2: clock-only advance past a hold. The list reports the venue
  // expired, venues.hold accepts it again, and Prepare then works.
  const f = fixture();
  f.call('vowplan.venues.hold', { venue_id: 'venue-001',
    hold_expires_at: '2026-11-22T09:00:00-08:00' });
  const late = ctxAt('2026-12-02T10:00:00-08:00');
  const venues = plugin.handleTool(late, structuredClone(f.data),
    'vowplan.venues.list', { limit: 100 }).result.items;
  assert.equal(venues[0].status, 'expired', 'list derives expired from the clock');
  assert.equal(venues[0].hold_expired, true);
  assert.equal(plugin.handleTool(late, structuredClone(f.data),
    'vowplan.venues.list', { status: 'expired' }).result.items.length, 1);
  assert.equal(plugin.handleTool(late, structuredClone(f.data),
    'vowplan.venues.list', { status: 'held' }).result.items.length, 0);
  assert.equal(f.data.venues[0].status, 'held', 'stored record untouched by the read');
  const reheld = plugin.handleTool(late, structuredClone(f.data),
    'vowplan.venues.hold', { venue_id: 'venue-001' });
  assert.equal(reheld.data.venues[0].status, 'held');
  assert.ok(Date.parse(reheld.data.venues[0].hold_expires_at) > Date.parse(late.virtual_now));
  const pc = plugin.handleTool(late, reheld.data,
    'vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' }).result.item;
  assert.ok(pc.id, 'prepare works after re-hold');
  // A prepared confirmation whose hold then lapses also reads expired and
  // re-holding expires the stale confirmation.
  const later = ctxAt('2026-12-20T10:00:00-08:00');
  const prepData = plugin.handleTool(late, reheld.data,
    'vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' }).data;
  assert.equal(plugin.handleTool(later, structuredClone(prepData),
    'vowplan.venues.list', {}).result.items[0].status, 'expired');
  const reheld2 = plugin.handleTool(later, prepData,
    'vowplan.venues.hold', { venue_id: 'venue-001' }).data;
  assert.equal(reheld2.venues[0].status, 'held');
  assert.equal(reheld2.venues[0].prepared_confirmation_id, null);
  assert.ok(reheld2.prepared_confirmations.every(p => p.status !== 'prepared'));

  // Copilot: hold_expires_at must be a valid future timestamp; a past or
  // malformed expiry changes nothing.
  const g = fixture();
  for (const bad of ['2026-11-01T09:00:00-08:00', 'not-a-date'])
    assert.throws(() => g.call('vowplan.venues.hold',
      { venue_id: 'venue-001', hold_expires_at: bad }), /future date-time/, bad);
  assert.equal(g.data.venues[0].status, 'available');
  g.call('vowplan.venues.hold', { venue_id: 'venue-001',
    hold_expires_at: '2026-11-22T09:00:00-08:00' });
  assert.throws(() => g.call('vowplan.venues.hold', { venue_id: 'venue-001' }),
    /only an available venue, or one whose hold has expired/i,
    'a still-valid hold cannot be re-held');

  // Copilot: an emptied guest list counts 0, not the seeded guest_count.
  const h = fixture();
  const hData = structuredClone(h.data);
  hData.weddings[0].guest_count = 120;
  for (const guest of [...hData.guests])
    plugin.handleTool(ctx, hData, 'vowplan.guests.remove', { guest_id: guest.id });
  const emptied = plugin.handleTool(ctx, hData, 'vowplan.guests.list', {}).result;
  assert.equal(emptied.wedding.guest_count, 0, 'removed guests do not resurrect the seeded count');

  // Copilot: releasing a budget line in the same call that supplies an
  // amount still zeroes the commitment.
  const b = fixture();
  const line = b.data.budget_items[0];
  b.call('vowplan.budget.update',
    { budget_item_id: line.id, status: 'released', committed_cents: 500000 });
  const after = b.data.budget_items[0];
  assert.equal(after.status, 'released');
  assert.equal(after.committed_cents, 0);
  assert.equal(after.overrun, false);

  // Must fix 3 is GUI-side: the dietary label is words, never a bare dash.
  const view = fs.readFileSync(path.join(__dirname, '../gui/src/view.js'), 'utf8');
  assert.ok(view.includes("'No dietary needs'"), 'dietaryLabel fallback is words');
  assert.ok(!view.includes("|| '—'"), 'no bare-dash label');
  const app = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8');
  assert.ok(app.includes("'expired'"), 'GUI handles the expired status');
  assert.ok(app.includes('Hold expired'), 'GUI labels the expired hold');
});

test('filter before paging; lapsed confirmation reported against the clock', () => {
  const binding = structuredClone(require('../fixtures/binding.json'));
  const ctxAt = t => ({ app_id: 'vowplan', virtual_now: t, binding });
  const list = (ctx, data, name, args) =>
    plugin.handleTool(ctx, structuredClone(data), name, args).result;

  // Must fix 1 (Chenngzz 2026-12-19): the status filter runs before paging.
  // On the default seed after a clock-only advance to 2 December, two holds
  // have lapsed; {status:'expired',limit:3} used to return an empty page
  // with the matches on later pages, and {status:'booked',limit:2} missed
  // the booked venue entirely.
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const dec2 = ctxAt('2026-12-02T10:00:00-08:00');
  const expired = list(dec2, seed, 'vowplan.venues.list', { status: 'expired', limit: 3 });
  assert.deepEqual(expired.items.map(v => v.name).sort(),
    ['Juniper Ridge Manor', 'The Whitmore Ballroom']);
  assert.ok(expired.items.every(v => v.hold_expired === true));
  assert.equal(expired.next_cursor, null, 'no trailing empty pages');
  const booked = list(dec2, seed, 'vowplan.venues.list', { status: 'booked', limit: 2 });
  assert.deepEqual(booked.items.map(v => v.name), ['Redwood Terrace Barn']);
  // Paging a filtered list walks every match exactly once, no empty page.
  const seen = [];
  let cursor;
  do {
    const page = list(dec2, seed, 'vowplan.venues.list',
      { status: 'available', limit: 2, ...(cursor ? { cursor } : {}) });
    assert.ok(page.items.length, 'filtered page is never empty while matches remain');
    seen.push(...page.items.map(v => v.id));
    cursor = page.next_cursor;
  } while (cursor);
  const allAvailable = list(dec2, seed, 'vowplan.venues.list',
    { status: 'available', limit: 100 }).items.map(v => v.id);
  assert.deepEqual(seen, allAvailable);

  // Must fix 2, vendor: prepare on 15 November with a confirm-by of
  // 16 November, then only the clock moves. The list reports the vendor
  // available with confirmation_expired (not awaiting confirmation), the
  // stored record is untouched, booking the lapsed terms is refused
  // without claiming a state change, and re-preparing supersedes them.
  const f = fixture();
  const pc = f.call('vowplan.vendors.prepare_confirmation',
    { vendor_id: 'vendor-001', expires_at: '2026-11-16T09:00:00-08:00' }).item;
  const nov17 = ctxAt('2026-11-17T09:00:00-08:00');
  const vendors = list(nov17, f.data, 'vowplan.vendors.list', { limit: 100 }).items;
  assert.equal(vendors[0].status, 'available', 'lapsed vendor reads available');
  assert.equal(vendors[0].confirmation_expired, true);
  assert.equal(list(nov17, f.data, 'vowplan.vendors.list',
    { status: 'available', limit: 1 }).items.length, 1);
  assert.equal(list(nov17, f.data, 'vowplan.vendors.list',
    { status: 'prepared_confirmation' }).items.length, 0,
    'lapsed vendor is not awaiting confirmation');
  assert.equal(f.data.vendors[0].status, 'prepared_confirmation',
    'stored record untouched by the read');
  assert.throws(() => plugin.handleTool(nov17, structuredClone(f.data),
    'vowplan.vendors.book', bookArgs(pc)),
    e => /has expired/.test(e.message) && !/returned to/.test(e.message));
  const reprepared = plugin.handleTool(nov17, structuredClone(f.data),
    'vowplan.vendors.prepare_confirmation', { vendor_id: 'vendor-001' });
  assert.notEqual(reprepared.result.item.id, pc.id, 'fresh terms supersede lapsed ones');
  assert.equal(list(nov17, reprepared.data, 'vowplan.vendors.list', {})
    .items[0].status, 'prepared_confirmation');
  const bookedVendor = plugin.handleTool(nov17, reprepared.data,
    'vowplan.vendors.book', bookArgs(reprepared.result.item));
  assert.equal(bookedVendor.data.vendors[0].status, 'booked',
    're-prepared vendor books normally');

  // Must fix 2, venue prepared with an expires_at earlier than its hold:
  // after the confirm-by passes but while the hold is still valid, the
  // venue reads held with confirmation_expired, and re-preparing works
  // against the same hold.
  const g = fixture();
  g.call('vowplan.venues.hold', { venue_id: 'venue-001',
    hold_expires_at: '2026-11-29T09:00:00-08:00' });
  const vpc = g.call('vowplan.venues.prepare_confirmation',
    { venue_id: 'venue-001', expires_at: '2026-11-16T09:00:00-08:00' }).item;
  const venues = list(nov17, g.data, 'vowplan.venues.list', { limit: 100 }).items;
  assert.equal(venues[0].status, 'held', 'hold still valid, terms lapsed');
  assert.equal(venues[0].confirmation_expired, true);
  assert.equal(venues[0].hold_expired, undefined);
  assert.equal(list(nov17, g.data, 'vowplan.venues.list',
    { status: 'held', limit: 1 }).items.length, 1);
  assert.equal(list(nov17, g.data, 'vowplan.venues.list',
    { status: 'prepared_confirmation' }).items.length, 0);
  assert.throws(() => plugin.handleTool(nov17, structuredClone(g.data),
    'vowplan.venues.book', bookArgs(vpc)),
    e => /has expired/.test(e.message) && !/returned to/.test(e.message));
  const vReprepared = plugin.handleTool(nov17, structuredClone(g.data),
    'vowplan.venues.prepare_confirmation', { venue_id: 'venue-001' });
  assert.equal(vReprepared.data.venues[0].status, 'prepared_confirmation');
  assert.equal(vReprepared.data.venues[0].hold_expires_at,
    '2026-11-29T09:00:00-08:00', 'same hold kept');
  // Once the hold has passed too, both flags read and the status is expired.
  const nov30 = ctxAt('2026-11-30T09:00:00-08:00');
  const both = list(nov30, g.data, 'vowplan.venues.list', {}).items[0];
  assert.equal(both.status, 'expired');
  assert.equal(both.hold_expired, true);
  assert.equal(both.confirmation_expired, true);

  // GUI: the lapsed card says the terms expired and offers Prepare again
  // (derived held/available), never the Confirm terms panel, which renders
  // only for a live prepared_confirmation.
  const app = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8');
  assert.ok(app.includes('confirmation_expired'), 'GUI reads the lapsed flag');
  assert.ok(app.includes('Prepared terms expired'), 'GUI says the terms expired');
  assert.ok(app.includes('prepare the booking again to review fresh terms'));
  assert.ok(app.includes("item.status === 'prepared_confirmation' && !blockedByBooking ? termsPanel"),
    'Confirm panel only for a live confirmation');
});

test('release hold with lapsed terms releases in one action; nothing books after the wedding', () => {
  const binding = structuredClone(require('../fixtures/binding.json'));
  const ctxAt = t => ({ app_id: 'vowplan', virtual_now: t, binding });
  const list = (ctx, data, name, args = {}) =>
    plugin.handleTool(ctx, structuredClone(data), name, args).result;

  // Must fix 1 (Chenngzz 2026-12-19): venue held, terms prepared with an
  // earlier confirm-by, then only the clock moves past the confirm-by.
  // The list reads held (Release hold on the card), and one cancel must
  // release the hold itself, not decline the stale terms and keep holding.
  const f = fixture();
  f.call('vowplan.venues.hold', { venue_id: 'venue-001',
    hold_expires_at: '2026-11-29T09:00:00-08:00' });
  f.call('vowplan.venues.prepare_confirmation',
    { venue_id: 'venue-001', expires_at: '2026-11-16T09:00:00-08:00' });
  const nov17 = ctxAt('2026-11-17T09:00:00-08:00');
  const card = list(nov17, f.data, 'vowplan.venues.list').items[0];
  assert.equal(card.status, 'held');
  assert.equal(card.confirmation_expired, true);
  const released = plugin.handleTool(nov17, structuredClone(f.data),
    'vowplan.venues.cancel', { venue_id: 'venue-001' });
  assert.equal(released.data.venues[0].status, 'available',
    'one Release hold action releases the hold');
  assert.equal(released.data.venues[0].hold_expires_at, null);
  assert.equal(released.data.venues[0].prepared_confirmation_id, null);
  assert.equal(list(nov17, released.data, 'vowplan.venues.list').items[0].status,
    'available', 'list agrees after one action, no second click needed');
  // Declining live terms still keeps the hold (the Decline control).
  const g = fixture();
  g.call('vowplan.venues.hold', { venue_id: 'venue-001',
    hold_expires_at: '2026-11-29T09:00:00-08:00' });
  g.call('vowplan.venues.prepare_confirmation',
    { venue_id: 'venue-001', expires_at: '2026-11-20T09:00:00-08:00' });
  g.call('vowplan.venues.cancel', { venue_id: 'venue-001' });
  assert.equal(g.data.venues[0].status, 'held', 'live decline keeps the hold');
  assert.equal(g.data.venues[0].hold_expires_at, '2026-11-29T09:00:00-08:00');

  // Must fix 2: default wedding Saturday 12 December 2026, 16:00 -08:00.
  // Defaults are capped at the wedding date and explicit later expiries
  // refused; after the date, hold, prepare and book are all refused.
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const weddingMs = Date.parse(seed.weddings[0].wedding_date);
  const juniper = seed.venues.find(v => v.name === 'Juniper Ridge Manor');
  const redwood = seed.venues.find(v => v.name === 'Redwood Terrace Barn');
  const bloom = seed.vendors.find(v => v.name === 'Bloom Theory');
  const harbor = seed.vendors.find(v => v.name === 'Harbor Strings Quartet');
  const dec10 = ctxAt('2026-12-10T10:00:00-08:00');
  // 10 December fresh vendor terms used to say confirm by 17 December.
  const bloomPc = plugin.handleTool(dec10, structuredClone(seed),
    'vowplan.vendors.prepare_confirmation', { vendor_id: bloom.id });
  assert.equal(Date.parse(bloomPc.result.item.expires_at), weddingMs,
    'default terms capped at the wedding date');
  assert.throws(() => plugin.handleTool(dec10, structuredClone(seed),
    'vowplan.vendors.prepare_confirmation',
    { vendor_id: bloom.id, expires_at: '2026-12-17T10:00:00-08:00' }),
    /cannot run past the wedding date/);
  // Default seven-day hold from 10 December is capped the same way, and an
  // explicit hold past the wedding is refused.
  const held = plugin.handleTool(dec10, structuredClone(seed),
    'vowplan.venues.hold', { venue_id: juniper.id });
  assert.equal(Date.parse(held.data.venues.find(v => v.id === juniper.id)
    .hold_expires_at), weddingMs, 'default hold capped at the wedding date');
  assert.throws(() => plugin.handleTool(dec10, structuredClone(seed),
    'vowplan.venues.hold',
    { venue_id: juniper.id, hold_expires_at: '2026-12-20T10:00:00-08:00' }),
    /cannot run past the wedding date/);
  // Prepare the venue on 10 December (seeded booked venue cancelled first,
  // as in the review run), then the clock passes the wedding.
  let data = plugin.handleTool(dec10, held.data,
    'vowplan.venues.cancel', { venue_id: redwood.id }).data;
  const venuePc = plugin.handleTool(dec10, data,
    'vowplan.venues.prepare_confirmation', { venue_id: juniper.id });
  data = venuePc.data;
  assert.equal(Date.parse(venuePc.result.item.expires_at), weddingMs);
  const vendorPc = plugin.handleTool(dec10, data,
    'vowplan.vendors.prepare_confirmation', { vendor_id: harbor.id });
  data = vendorPc.data;
  const dec14 = ctxAt('2026-12-14T10:00:00-08:00');
  for (const [name, args] of [
    ['vowplan.venues.hold', { venue_id: seed.venues.find(v => v.status === 'available').id }],
    ['vowplan.vendors.prepare_confirmation', { vendor_id: bloom.id }],
    ['vowplan.venues.prepare_confirmation', { venue_id: juniper.id }],
    ['vowplan.venues.book', bookArgs(venuePc.result.item)],
    ['vowplan.vendors.book', bookArgs(vendorPc.result.item)],
  ]) assert.throws(() => plugin.handleTool(dec14, structuredClone(data), name, args),
    /wedding date .* has passed/, name + ' refused after the wedding');
  assert.equal(data.venues.find(v => v.id === juniper.id).status,
    'prepared_confirmation', 'refused post-wedding book changed nothing');
  assert.equal(data.vendors.find(v => v.id === harbor.id).status,
    'prepared_confirmation');
  assert.ok(!data.bookings.some(b => b.target_id === juniper.id && b.status === 'booked'));
  assert.ok(!data.bookings.some(b => b.target_id === harbor.id && b.status === 'booked'));
});

test('no cancelling a booked booking after the wedding date (tools, event, GUI flag)', () => {
  const binding = structuredClone(require('../fixtures/binding.json'));
  const ctxAt = t => ({ app_id: 'vowplan', virtual_now: t, binding });
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const maren = seed.vendors.find(v => v.name === 'Maren Ellis Photography');
  const verde = seed.vendors.find(v => v.name === 'Verde Catering Group');
  const redwood = seed.venues.find(v => v.name === 'Redwood Terrace Barn');
  const dec14 = ctxAt('2026-12-14T10:00:00-08:00');
  // GUI and MCP share these tools: both cancels refused, nothing changes
  // (no budget release, no timeline rewrite, no Mail).
  for (const [name, args] of [
    ['vowplan.vendors.cancel', { vendor_id: maren.id }],
    ['vowplan.venues.cancel', { venue_id: redwood.id }],
  ]) {
    const data = structuredClone(seed), before = structuredClone(seed);
    assert.throws(() => plugin.handleTool(dec14, data, name, args),
      /wedding date .* has passed; cancelling a booking is no longer possible\. Nothing was changed\./,
      name + ' refused after the wedding');
    assert.deepEqual(data, before, name + ' refusal changed nothing');
  }
  // The list tells the GUI the wedding has passed, so no Cancel booking
  // control is offered on a booked card; before the date it is offered.
  const gui = fs.readFileSync(path.join(__dirname, '..', 'gui', 'src', 'app.js'), 'utf8');
  assert.ok(gui.includes('wedding?.wedding_passed'), 'GUI reads wedding_passed');
  assert.ok(gui.includes('this booking can no longer be cancelled'));
  assert.equal(plugin.handleTool(dec14, structuredClone(seed),
    'vowplan.vendors.list', {}).result.wedding.wedding_passed, true);
  assert.equal(plugin.handleTool(ctxAt('2026-12-10T10:00:00-08:00'),
    structuredClone(seed), 'vowplan.vendors.list', {}).result.wedding.wedding_passed, false);
  // Boundary: cancelling still works just before the wedding, and is
  // refused at the wedding time itself.
  const justBefore = plugin.handleTool(ctxAt('2026-12-12T15:59:00-08:00'),
    structuredClone(seed), 'vowplan.vendors.cancel', { vendor_id: maren.id });
  assert.equal(justBefore.data.vendors.find(v => v.id === maren.id).status, 'cancelled');
  assert.throws(() => plugin.handleTool(ctxAt('2026-12-12T16:00:00-08:00'),
    structuredClone(seed), 'vowplan.vendors.cancel', { vendor_id: maren.id }),
    /has passed/);
  // The infra vendor-cancelled event is refused the same way, with no
  // state change, no Mail and no receipt recorded.
  const eventData = structuredClone(seed), beforeEvent = structuredClone(seed);
  assert.throws(() => plugin.applyEvent(ctxAt('2026-12-15T10:00:00-08:00'),
    eventData, { event_id: 'evt-after-wedding', operation: 'vowplan.vendor.cancelled',
      at: '2026-12-15T10:00:00-08:00', payload: { vendor_id: verde.id } }),
    /precondition_failed: the wedding date has passed/);
  assert.deepEqual(eventData.event_receipts, [], 'no receipt recorded');
  delete eventData.event_receipts; // empty-array init, rolled back on throw
  assert.deepEqual(eventData, beforeEvent, 'refused event changed nothing');
  // Releasing a hold and declining prepared terms may stay after the date.
  const juniper = seed.venues.find(v => v.name === 'Juniper Ridge Manor');
  const casa = seed.vendors.find(v => v.name === 'Casa Verde Events');
  const released = plugin.handleTool(dec14, structuredClone(seed),
    'vowplan.venues.cancel', { venue_id: juniper.id });
  assert.equal(released.data.venues.find(v => v.id === juniper.id).status, 'available',
    'hold release still allowed after the wedding');
  const declined = plugin.handleTool(dec14, structuredClone(seed),
    'vowplan.vendors.cancel', { vendor_id: casa.id });
  assert.equal(declined.data.vendors.find(v => v.id === casa.id).status, 'available',
    'declining terms still allowed after the wedding');
});

test('budget line of a still-booked booking cannot be released directly', () => {
  const binding = structuredClone(require('../fixtures/binding.json'));
  const ctxAt = t => ({ app_id: 'vowplan', virtual_now: t, binding });
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const lineFor = type => {
    const bk = seed.bookings.find(b => b.target_type === type && b.status === 'booked');
    return seed.budget_items.find(x => x.booking_id === bk.id);
  };
  const vendorLine = seed.budget_items.find(x => x.id === 'budget-008');
  assert.equal(vendorLine.name, 'Photography package');
  assert.equal(seed.bookings.find(b => b.id === vendorLine.booking_id).status, 'booked');
  // Before and after the wedding (12 December 2026), venue and vendor
  // lines alike: releasing is refused and nothing changes, including
  // other fields supplied in the same call.
  for (const t of ['2026-12-10T10:00:00-08:00', '2026-12-14T10:00:00-08:00'])
    for (const line of [lineFor('venue'), vendorLine]) {
      const data = structuredClone(seed), before = structuredClone(seed);
      assert.throws(() => plugin.handleTool(ctxAt(t), data, 'vowplan.budget.update',
        { budget_item_id: line.id, status: 'released', committed_cents: 1, name: 'Renamed' }),
        /still booked; cancel the booking first.*Nothing was changed\./,
        t + ' ' + line.id + ' release refused');
      assert.deepEqual(data, before, t + ' ' + line.id + ' refusal changed nothing');
    }
  // Every other way of dropping the commitment is refused too: status
  // planned over MCP, the Budget page's $0 save (planned +
  // committed_cents 0), and zeroing/nulling the amount with no status
  // change or with status committed. Nothing changes in any of them.
  for (const args of [{ status: 'planned' },
      { status: 'planned', committed_cents: 0, name: 'Renamed' },
      { committed_cents: 0 }, { committed_cents: null },
      { status: 'committed', committed_cents: 0 }]) {
    const data = structuredClone(seed), before = structuredClone(seed);
    assert.throws(() => plugin.handleTool(ctxAt('2026-12-10T10:00:00-08:00'), data,
      'vowplan.budget.update', { budget_item_id: vendorLine.id, ...args }),
      /still booked; cancel the booking first.*Nothing was changed\./,
      JSON.stringify(args) + ' refused');
    assert.deepEqual(data, before, JSON.stringify(args) + ' changed nothing');
  }
  // The budget list flags the still-booked line for the Budget page.
  const listed = plugin.handleTool(ctxAt('2026-12-10T10:00:00-08:00'),
    structuredClone(seed), 'vowplan.budget.list', { limit: 100 }).result.items;
  assert.equal(listed.find(x => x.id === vendorLine.id).booking_active, true);
  assert.equal(listed.find(x => !x.booking_id).booking_active, false);
  // Non-release updates on a booked booking's line still work (the GUI's
  // committed-amount edit), and ordinary unlinked lines keep every
  // status transition, including released.
  const dec10 = ctxAt('2026-12-10T10:00:00-08:00');
  let out = plugin.handleTool(dec10, structuredClone(seed), 'vowplan.budget.update',
    { budget_item_id: vendorLine.id, committed_cents: 295000 });
  assert.equal(out.data.budget_items.find(x => x.id === vendorLine.id).committed_cents, 295000);
  const ordinary = seed.budget_items.find(x => !x.booking_id && x.status === 'planned');
  out = plugin.handleTool(dec10, structuredClone(seed), 'vowplan.budget.update',
    { budget_item_id: ordinary.id, status: 'committed', committed_cents: 12300 });
  assert.equal(out.data.budget_items.find(x => x.id === ordinary.id).status, 'committed');
  out = plugin.handleTool(dec10, out.data, 'vowplan.budget.update',
    { budget_item_id: ordinary.id, status: 'released' });
  const releasedOrdinary = out.data.budget_items.find(x => x.id === ordinary.id);
  assert.equal(releasedOrdinary.status, 'released');
  assert.equal(releasedOrdinary.committed_cents, 0);
  // Once the booking is cancelled, its line can be released: cancel
  // Maren Ellis Photography before the wedding (the cancel releases the
  // line), put the line back to committed, then release it directly.
  const maren = seed.vendors.find(v => v.name === 'Maren Ellis Photography');
  out = plugin.handleTool(dec10, structuredClone(seed), 'vowplan.vendors.cancel',
    { vendor_id: maren.id });
  assert.equal(out.data.bookings.find(b => b.id === vendorLine.booking_id).status, 'cancelled');
  assert.equal(out.data.budget_items.find(x => x.id === vendorLine.id).status, 'released');
  out = plugin.handleTool(dec10, out.data, 'vowplan.budget.update',
    { budget_item_id: vendorLine.id, status: 'committed', committed_cents: 290000 });
  out = plugin.handleTool(dec10, out.data, 'vowplan.budget.update',
    { budget_item_id: vendorLine.id, status: 'released' });
  const after = out.data.budget_items.find(x => x.id === vendorLine.id);
  assert.equal(after.status, 'released');
  assert.equal(after.committed_cents, 0);
});

test('runtime booking marks its planning task done; cancel releases the line whatever its status', () => {
  const binding = structuredClone(require('../fixtures/binding.json'));
  const ctx = { app_id: 'vowplan', virtual_now: '2026-12-10T10:00:00-08:00', binding };
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const task = (data, name) => data.timeline_items.find(t => t.name === name);
  const bookVendor = (data, vendor) => {
    const pc = plugin.handleTool(ctx, data, 'vowplan.vendors.prepare_confirmation',
      { vendor_id: vendor.id }).result.item;
    return plugin.handleTool(ctx, data, 'vowplan.vendors.book', bookArgs(pc)).data;
  };
  // Florist: task pending in the seed, done after a runtime booking,
  // exactly as the seed generator derives it.
  const petal = seed.vendors.find(v => v.name === 'Petal & Post');
  assert.equal(task(seed, 'Book the florist').status, 'pending');
  let data = bookVendor(structuredClone(seed), petal);
  assert.equal(task(data, 'Book the florist').status, 'done');
  assert.equal(task(data, 'Book the florist').vendor_id, petal.id);
  const floristLine = data.budget_items.find(x => x.category === 'florist');
  assert.equal(floristLine.status, 'committed');
  assert.ok(floristLine.committed_cents > 0);
  // Even if the line was moved to planned before this rule was enforced
  // (committed amount retained), cancelling releases it and reopens the
  // task, so budget, timeline and bookings agree again.
  floristLine.status = 'planned';
  data = plugin.handleTool(ctx, data, 'vowplan.vendors.cancel',
    { vendor_id: petal.id }).data;
  const releasedLine = data.budget_items.find(x => x.id === floristLine.id);
  assert.equal(releasedLine.status, 'released');
  assert.equal(releasedLine.committed_cents, 0);
  assert.equal(task(data, 'Book the florist').status, 'needs_review');
  // Cake via the vendor-cancelled event: same release-whatever-status
  // and task reopening on the event path.
  const cake = seed.vendors.find(v => v.name === 'Flour & Fern Bakery');
  assert.equal(task(seed, 'Order the cake').status, 'pending');
  data = bookVendor(structuredClone(seed), cake);
  assert.equal(task(data, 'Order the cake').status, 'done');
  const cakeLine = data.budget_items.find(x => x.category === 'cake');
  cakeLine.status = 'planned'; cakeLine.committed_cents = 0; // the old $0-save state
  data = plugin.applyEvent(ctx, data, { event_id: 'vc-cake-1',
    at: '2026-12-10T11:00:00-08:00', operation: 'vowplan.vendor.cancelled',
    payload: { vendor_id: cake.id, wedding_id: seed.weddings[0].id, reason: 'unavailable' } });
  assert.equal(data.budget_items.find(x => x.id === cakeLine.id).status, 'released');
  assert.equal(data.budget_items.find(x => x.id === cakeLine.id).committed_cents, 0);
  assert.equal(task(data, 'Order the cake').status, 'needs_review');
  // Venue: cancelling the seeded booking reopens Book the venue, and
  // booking another venue marks it done again.
  const bookedVenue = seed.venues.find(v => v.status === 'booked');
  assert.equal(task(seed, 'Book the venue').status, 'done');
  data = plugin.handleTool(ctx, structuredClone(seed), 'vowplan.venues.cancel',
    { venue_id: bookedVenue.id }).data;
  assert.equal(task(data, 'Book the venue').status, 'needs_review');
  const harbor = data.venues.find(v => v.name === 'Harborlight Pavilion');
  data = plugin.handleTool(ctx, data, 'vowplan.venues.hold',
    { venue_id: harbor.id }).data;
  const pc = plugin.handleTool(ctx, data, 'vowplan.venues.prepare_confirmation',
    { venue_id: harbor.id }).result.item;
  data = plugin.handleTool(ctx, data, 'vowplan.venues.book', bookArgs(pc)).data;
  assert.equal(task(data, 'Book the venue').status, 'done');
  assert.equal(task(data, 'Book the venue').vendor_id, harbor.id);
  // Photographer: cancelling the seeded booking reopens its task.
  const maren = seed.vendors.find(v => v.name === 'Maren Ellis Photography');
  data = plugin.handleTool(ctx, structuredClone(seed), 'vowplan.vendors.cancel',
    { vendor_id: maren.id }).data;
  assert.equal(task(data, 'Hire the photographer').status, 'needs_review');
});

test('booked per-person vendor lists the booked amount/count; blank guest name refused', () => {
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  const invite3 = data => {
    for (const name of ['Extra One', 'Extra Two', 'Extra Three'])
      data = plugin.handleTool(ctx, data, 'vowplan.guests.invite',
        { name, person_id: 'person-' + name }).data;
    return data;
  };
  const listedVendor = (data, id) => plugin.handleTool(ctx, data,
    'vowplan.vendors.list', { limit: 100 }).result.items.find(v => v.id === id);
  // Reviewer's steps for each named vendor: 52 seeded guests + 3 = 55,
  // prepare, confirm; the booked card/list must say the booked total
  // for 55, not the seeded total for 52.
  for (const name of ['Butter & Birch Bakery', 'Honeycomb Cakes', 'Saffron Table Co.']) {
    let data = invite3(structuredClone(seed));
    const vendor = data.vendors.find(v => v.name === name);
    const pc = plugin.handleTool(ctx, data, 'vowplan.vendors.prepare_confirmation',
      { vendor_id: vendor.id }).result.item;
    assert.equal(pc.amount_cents, vendor.price_per_person_cents * 55, name + ' prepared');
    data = plugin.handleTool(ctx, data, 'vowplan.vendors.book', bookArgs(pc)).data;
    const booked = listedVendor(data, vendor.id);
    assert.equal(booked.status, 'booked', name);
    assert.equal(booked.price_cents, vendor.price_per_person_cents * 55,
      name + ' booked price_cents');
    assert.match(booked.price_note, new RegExp('for 55 guests$'), name + ' booked note');
    assert.equal(booked.booked_terms.guest_count, 55, name + ' confirmed terms kept');
    // A guest added after booking does not move the booked amount/count.
    data = plugin.handleTool(ctx, data, 'vowplan.guests.invite',
      { name: 'Extra Four', person_id: 'person-extra-four' }).data;
    const still = listedVendor(data, vendor.id);
    assert.equal(still.price_cents, vendor.price_per_person_cents * 55,
      name + ' booked price frozen');
    assert.match(still.price_note, /for 55 guests$/, name + ' booked note frozen');
  }
  // A seeded booked per-person vendor likewise keeps its booked
  // amount/count when the guest list grows (Verde: $13 x 52 = $676),
  // including a minimum-priced seeded booking (The Gilded Fork in
  // wedding-002: $5,100 minimum for 58).
  let data = invite3(structuredClone(seed));
  const verde = data.vendors.find(v => v.name === 'Verde Catering Group');
  assert.equal(verde.status, 'booked');
  assert.equal(listedVendor(data, verde.id).price_cents, 67600);
  assert.equal(listedVendor(data, verde.id).price_note,
    '$13 per person \u00b7 $676 for 52 guests');
  const seed2 = structuredClone(require('../dataset/seeds/wedding-002.json'));
  data = invite3(seed2);
  const gilded = data.vendors.find(v => v.name === 'The Gilded Fork');
  assert.equal(gilded.status, 'booked');
  assert.equal(listedVendor(data, gilded.id).price_cents, 510000);
  assert.match(listedVendor(data, gilded.id).price_note, /for 58 guests/);
  // guests.update refuses a blank name exactly as guests.invite does,
  // applying no other field from the same call; a real rename is trimmed.
  const guest = seed.guests[0];
  for (const bad of ['', '   ', null]) {
    const attempt = structuredClone(seed);
    assert.throws(() => plugin.handleTool(ctx, attempt,
      'vowplan.guests.update', { guest_id: guest.id, name: bad, household: 'Changed' }),
      /Guest name is required\.$/, JSON.stringify(bad));
    assert.deepEqual(attempt, seed, 'blank name changed nothing: ' + JSON.stringify(bad));
  }
  const renamed = plugin.handleTool(ctx, structuredClone(seed), 'vowplan.guests.update',
    { guest_id: guest.id, name: '  Renamed Guest  ' }).data;
  assert.equal(renamed.guests.find(g => g.id === guest.id).name, 'Renamed Guest');
});

test('same action twice at the same clock makes distinct records, not duplicates', () => {
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  // The bundle validator's duplicate_records check: record bodies with
  // id/uid excluded must all differ (runtime/core/assets.cjs).
  const duplicateBodies = data => {
    const canon = x => Array.isArray(x) ? x.map(canon)
      : x && typeof x === 'object'
        ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
    const records = ['weddings', 'venues', 'vendors', 'guests', 'budget_items',
      'checklist_items', 'timeline_items', 'prepared_confirmations', 'bookings',
      'notifications'].flatMap(k => data[k]);
    const fps = records.map(x => JSON.stringify(canon(Object.fromEntries(
      Object.entries(x).filter(([k]) => !['id', 'uid'].includes(k))))));
    return fps.length - new Set(fps).size;
  };
  const call = (data, name, args) => plugin.handleTool(ctx, data, name, args).data;

  // Reviewer's steps: Butter & Birch Bakery, Prepare booking, Decline,
  // Prepare booking, Decline, with the clock never moving. The second
  // Decline used to fail duplicate_records and leave the vendor stuck at
  // "Awaiting your confirmation"; each prepared confirmation now keeps
  // its prepare call's request_id, so the two declined records differ.
  let data = structuredClone(seed);
  const bakery = data.vendors.find(v => v.name === 'Butter & Birch Bakery');
  for (const n of [1, 2]) {
    data = call(data, 'vowplan.vendors.prepare_confirmation',
      { vendor_id: bakery.id, request_id: 'prep-' + n });
    data = call(data, 'vowplan.vendors.cancel',
      { vendor_id: bakery.id, request_id: 'decline-' + n });
    assert.equal(data.vendors.find(v => v.id === bakery.id).status, 'available',
      'vendor available again after decline ' + n);
  }
  const declined = data.prepared_confirmations
    .filter(p => p.target_id === bakery.id && p.status === 'declined');
  assert.deepEqual(declined.map(p => p.request_id), ['prep-1', 'prep-2']);
  assert.equal(duplicateBodies(data), 0);
  // And the vendor can still be prepared (and booked) afterwards.
  data = call(data, 'vowplan.vendors.prepare_confirmation',
    { vendor_id: bakery.id, request_id: 'prep-3' });
  assert.equal(data.vendors.find(v => v.id === bakery.id).status,
    'prepared_confirmation');
  assert.equal(duplicateBodies(data), 0);

  // Superseded terms: preparing over prepared terms twice at the same
  // clock likewise leaves two distinct superseded records.
  data = structuredClone(seed);
  for (const n of [1, 2, 3])
    data = call(data, 'vowplan.vendors.prepare_confirmation',
      { vendor_id: bakery.id, request_id: 'sup-' + n });
  assert.deepEqual(data.prepared_confirmations
    .filter(p => p.target_id === bakery.id && p.status === 'superseded')
    .map(p => p.request_id), ['sup-1', 'sup-2']);
  assert.equal(duplicateBodies(data), 0);

  // Venue path: hold, prepare, decline back to held, prepare, decline.
  data = structuredClone(seed);
  const venue = data.venues.find(v => v.status === 'available');
  // The seed already has a booked venue; cancel it so another can prepare.
  data = call(data, 'vowplan.venues.cancel',
    { venue_id: data.venues.find(v => v.status === 'booked').id,
      request_id: 'cancel-seeded-venue' });
  data = call(data, 'vowplan.venues.hold',
    { venue_id: venue.id, request_id: 'hold-1' });
  for (const n of [1, 2]) {
    data = call(data, 'vowplan.venues.prepare_confirmation',
      { venue_id: venue.id, request_id: 'vprep-' + n });
    data = call(data, 'vowplan.venues.cancel',
      { venue_id: venue.id, request_id: 'vdecline-' + n });
    assert.equal(data.venues.find(v => v.id === venue.id).status, 'held');
  }
  assert.equal(duplicateBodies(data), 0);

  // Other records made twice at the same clock: inviting the same guest
  // (same name and person_id) twice, a prepare request_id reused for a
  // later preparation, and calls with no request_id at all.
  data = structuredClone(seed);
  for (const n of [1, 2])
    data = call(data, 'vowplan.guests.invite',
      { name: 'Twin Guest', person_id: 'person-twin', request_id: 'invite-' + n });
  assert.deepEqual(data.guests.filter(g => g.name === 'Twin Guest')
    .map(g => g.request_id), ['invite-1', 'invite-2']);
  for (const n of [1, 2]) {
    data = call(data, 'vowplan.vendors.prepare_confirmation',
      { vendor_id: bakery.id, request_id: 'reused' });
    data = call(data, 'vowplan.vendors.cancel',
      { vendor_id: bakery.id, request_id: 'reused-decline-' + n });
  }
  assert.deepEqual(data.prepared_confirmations
    .filter(p => p.target_id === bakery.id).map(p => p.request_id),
    ['reused', 'reused-2']);
  for (const n of [1, 2]) {
    data = call(data, 'vowplan.vendors.prepare_confirmation',
      { vendor_id: bakery.id });
    data = call(data, 'vowplan.vendors.cancel', { vendor_id: bakery.id });
  }
  const generated = data.prepared_confirmations
    .filter(p => p.target_id === bakery.id).slice(2).map(p => p.request_id);
  assert.ok(generated.every(Boolean) && generated[0] !== generated[1],
    'generated request ids distinct: ' + generated);
  assert.equal(duplicateBodies(data), 0);
});

test('budget.update refuses a blank name or category; RSVP reminder states a readable date', () => {
  const seed = structuredClone(require('../dataset/seeds/wedding-001.json'));
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  const data = structuredClone(seed);
  const update = args => plugin.handleTool(ctx, data, 'vowplan.budget.update',
    { budget_item_id: 'budget-003', ...args }).result.item;
  for (const key of ['name', 'category']) for (const blank of ['', '   ', null])
    assert.throws(() => update({ [key]: blank, committed_cents: 4242 }),
      e => e.code === 'invalid_arguments' && e.message === 'Budget line ' + key + ' is required.');
  assert.deepEqual(data, seed, 'a refusal changes nothing');
  const renamed = update({ name: ' Paper goods ', category: ' stationery ' });
  assert.deepEqual([renamed.name, renamed.category], ['Paper goods', 'stationery']);

  // The date reads as in the booking Mail, in the wedding's timezone; a
  // date-only deadline keeps its own calendar day.
  const remind = (payload, at = '2026-11-20T09:00:00-08:00', change = () => {}) => {
    const data = structuredClone(seed); change(data.weddings[0]);
    const texts = plugin.applyEvent(ctx, data, { event_id: 'rd-text', at,
      operation: 'vowplan.rsvp.deadline', payload: { wedding_id: 'wedding-001', ...payload } })
      .notifications.filter(n => n.request_id.startsWith('rd-text')).map(n => n.message.data.content.body.text);
    assert.ok(texts.length > 1 && new Set(texts).size === 1);
    return texts[0];
  };
  const by = date => 'Please reply to your wedding invitation by ' + date + '.';
  assert.equal(remind({ deadline: '2026-11-22T23:59:00-08:00' }), by('Sunday, November 22, 2026'));
  assert.equal(remind({ deadline: '2026-11-23T07:59:00Z' }), by('Sunday, November 22, 2026'));
  assert.equal(remind({ deadline: '2026-12-01' }), by('Tuesday, December 1, 2026'));
  // No deadline in the event: the wedding's recorded one while it is still
  // ahead, otherwise no date at all; never the time of the event itself.
  assert.equal(remind({}, '2026-11-10T09:00:00-08:00'), by('Thursday, November 12, 2026'));
  assert.equal(remind({}), 'Please reply to your wedding invitation as soon as you can.');
  assert.equal(remind({}, undefined, w => { delete w.rsvp_deadline; }),
    'Please reply to your wedding invitation as soon as you can.');
  assert.throws(() => remind({ deadline: 'soon' }), /deadline must be a valid date/);
});

// Runs the real gui/src/app.js on tests/gui-dom.cjs (a small DOM stand-in,
// not a browser) against the real tool handlers.
test('GUI: a redraw keeps unsaved input; Capacity sort only on Venues', async () => {
  const { openGui } = require('./gui-dom.cjs');
  let data = structuredClone(require('../dataset/seeds/wedding-001.json')), revision = 0;
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  const api = (name, { expected_version, ...args }) => {
    if (expected_version && expected_version.revision !== revision)
      return { status: 'stale_version', version: { epoch: 1, revision } };
    try {
      const out = plugin.handleTool(ctx, structuredClone(data), name, args); data = out.data;
      if (!name.endsWith('.list')) revision++;
      return { status: 'ok', ...out.result, version: { epoch: 1, revision } };
    } catch (e) { return { status: e.code, message: e.message, version: { epoch: 1, revision } }; }
  };
  const gui = await openGui('vp-budget', api);
  const amount = name => gui.field('Committed amount for ' + name);
  gui.type('Committed amount for Wedding cake', '500');
  gui.type('Committed amount for Flowers and decor', '700');
  await gui.press('Save', amount('Wedding cake').parent);
  assert.equal(gui.status(), 'Wedding cake updated.');
  assert.equal(amount('Wedding cake').value, '500.00');
  assert.equal(amount('Flowers and decor').value, '700', 'the other unsaved amount stays');
  assert.equal(data.budget_items.find(b => b.name === 'Flowers and decor').committed_cents, 0, 'and is not saved');
  await gui.press('Save', amount('Flowers and decor').parent);
  // Once saved, a row shows the stored amount again, also a later change.
  api('vowplan.budget.update', { budget_item_id: 'budget-010', committed_cents: 81000 });
  await gui.goto('vp-budget');
  assert.equal(amount('Flowers and decor').value, '810.00');

  await gui.goto('vp-guest-list');
  gui.type('Guest name', 'Maria Lopez');
  gui.type('Dietary needs', 'vegan', 'change');
  const typed = () => [gui.field('Guest name').value, gui.field('Dietary needs').value];
  await gui.press('Attending', gui.row('tr', 'Harper Brown'));
  assert.equal(gui.status(), 'Harper Brown is attending.');
  assert.deepEqual(typed(), ['Maria Lopez', 'vegan']);
  // Someone else changed the data: the retry message leaves the form filled.
  api('vowplan.guests.invite', { name: 'Added Elsewhere' });
  await gui.press('Add guest');
  assert.match(gui.status(), /please try again/);
  assert.deepEqual(typed(), ['Maria Lopez', 'vegan']);
  await gui.press('Add guest');
  assert.equal(gui.status(), 'Maria Lopez added to the guest list.');
  assert.deepEqual(typed(), ['', ''], 'the form empties once the guest is added');
  assert.equal(data.guests.filter(g => g.name === 'Maria Lopez' && g.dietary_needs === 'vegan').length, 1);

  // The acknowledgement tick is input too: it stays for the same prepared
  // terms and never carries over to newly prepared ones.
  await gui.goto('vp-vendor-list');
  const casa = () => gui.row('article', 'Casa Verde Events');
  const ack = () => casa().all(n => n.attrs.type === 'checkbox')[0];
  assert.equal(gui.byText('button', 'Confirm booking', casa()).disabled, true);
  ack().checked = true; ack().dispatch('change');
  await gui.press('Refresh');
  assert.equal(ack().checked, true);
  assert.equal(gui.byText('button', 'Confirm booking', casa()).disabled, false);
  await gui.press('Decline', casa());
  await gui.press('Prepare booking', casa());
  assert.equal(ack().checked, false);
  assert.equal(gui.byText('button', 'Confirm booking', casa()).disabled, true);

  const sorts = () => gui.field('Sort listings').children.map(o => o.textContent);
  assert.ok(!sorts().includes('Capacity'), 'no vendor has a capacity');
  await gui.goto('vp-venue-list');
  assert.ok(sorts().includes('Capacity'));
});

// ---- Review of ea024886, one test per point ("345-1" to "345-10") ----
// `openPlan` runs the real page on the stand-in with one plan behind it. Like
// Core, it answers a repeated request_id with the first result, refuses the
// same id with other content, and only then checks the version. `net(name)`
// may delay a call, drop it ('lost request') or drop its answer ('lost answer').
async function openPlan(route) {
  const { openGui, wait } = require('./gui-dom.cjs');
  let data = structuredClone(require('../dataset/seeds/wedding-001.json')), revision = 0;
  const ctx = { app_id: 'vowplan', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) }, receipts = new Map();
  const plan = { wait, net: () => null, sent: [], get data() { return data; } };
  plan.api = (name, args) => {
    const version = () => ({ epoch: 1, revision }), content = JSON.stringify([name, args]);
    const { expected_version, request_id, ...rest } = args;
    const prior = request_id && receipts.get(request_id);
    if (prior) return prior.content === content ? { ...prior.result, duplicate: true }
      : { status: 'idempotency_conflict', message: 'conflict', version: version() };
    if (expected_version && expected_version.revision !== revision) return { status: 'stale_version', version: version() };
    try {
      const out = plugin.handleTool(ctx, structuredClone(data), name, { ...rest, ...(request_id ? { request_id } : {}) });
      data = out.data; if (!name.endsWith('.list')) revision++;
      const result = structuredClone({ ...out.result, status: name.endsWith('.list') ? 'ok' : 'committed', version: version() });
      if (request_id) receipts.set(request_id, { content, result });
      return result;
    } catch (e) { return { status: e.code, message: e.message, version: version() }; }
  };
  plan.gui = await openGui(route, async (name, args) => {
    if (!name.endsWith('.list')) plan.sent.push({ name, args });
    const how = plan.net(name);
    if (how === 'lost request') throw TypeError('Failed to fetch');
    const out = plan.api(name, args);
    if (how === 'lost answer') throw TypeError('Failed to fetch');
    if (how) await how;
    return out;
  });
  plan.reply = name => plan.data.guests.find(g => g.name === name).rsvp_status;
  plan.pending = () => plan.data.guests.filter(g => g.status === 'invited').map(g => g.name);
  return plan;
}
const names = (plan, tool) => plan.api('vowplan.' + tool + '.list', { limit: 200 }).items.map(x => x.name);

test('345-1: a second press on a reply never reaches the next guest', async () => {
  for (const route of ['vp-rsvp', 'vp-guest-list']) for (const gap of [0, 100, 600]) {
    const plan = await openPlan(route), { gui } = plan, before = plan.pending();
    await gui.pressTwice('Attending', gui.row('tr', 'Harper Brown'), gap);
    assert.deepEqual(before.filter(n => !plan.pending().includes(n)), ['Harper Brown'], route + ' at ' + gap + ' ms');
    assert.equal(gui.status(), 'Harper Brown is attending.');
  }
  // RSVP keeps the answered row in place, so a wrong reply can be corrected
  // there; it is gone from "Still to reply" when the page is opened again.
  const plan = await openPlan('vp-rsvp'), { gui } = plan;
  await gui.press('Attending', gui.row('tr', 'Harper Brown'));
  assert.match(gui.text(), /Still to reply \(18\)/);
  await gui.press('Declined', gui.row('tr', 'Harper Brown'));
  assert.equal(plan.reply('Harper Brown'), 'declined');
  await gui.goto('vp-guest-list'); await gui.goto('vp-rsvp');
  assert.ok(!gui.text().includes('Harper Brown'));
  // Removing a guest does move the next row up: that press is not taken either.
  await gui.goto('vp-guest-list');
  await gui.press('Remove', gui.row('tr', 'Noah Allen')); await plan.wait(850);
  const pending = plan.pending();
  await gui.pressTwice('Yes, remove', gui.row('tr', 'Noah Allen'), 300);
  assert.deepEqual(pending.filter(n => !plan.pending().includes(n)), ['Noah Allen']);
});

test('345-2: a double click leaves the Remove and Cancel booking questions open', async () => {
  const cases = [['vp-guest-list', 'tr', 'Harper Brown', 'Remove', 'Yes, remove', 'guests', 'removed'],
    ['vp-venue-list', 'article', 'Redwood Terrace Barn', 'Cancel booking', 'Yes, cancel booking', 'venues', 'cancelled'],
    ['vp-vendor-list', 'article', 'Verde Catering Group', 'Cancel booking', 'Yes, cancel booking', 'vendors', 'cancelled']];
  for (const [route, tag, name, open, yes, coll, ended] of cases) {
    const plan = await openPlan(route), { gui } = plan, before = structuredClone(plan.data);
    const status = () => plan.data[coll].find(x => x.name === name).status;
    const question = () => gui.byText('button', yes, gui.row(tag, name));
    for (const [gap, detail] of [[100, 1], [600, 1], [400, 2]]) {
      await gui.pressTwice(open, gui.row(tag, name), gap, detail);
      assert.deepEqual(plan.data, before, name + ' unchanged at ' + gap + ' ms');
      assert.ok(question(), 'the question is still open');
      await gui.goto(route); // opens the page again, without the question
    }
    // From the keyboard: whatever has the focus gets the second Enter.
    await gui.press(open, gui.row(tag, name));
    globalThis.document.activeElement.click();
    assert.deepEqual(plan.data, before);
    assert.ok(question());
    await plan.wait(850);
    await gui.press(open === 'Remove' ? 'Keep guest' : 'Keep booking', gui.row(tag, name));
    assert.ok(!question()); assert.equal(gui.focused(), open, 'keeping puts the focus back');
    await gui.press(open, gui.row(tag, name)); await plan.wait(850);
    await gui.press(yes, gui.row(tag, name));
    assert.equal(status(), ended, 'a separate press answers it');
  }
});

test('345-3: the message line stays in view and is never replaced', async () => {
  const plan = await openPlan('vp-vendor-list'), { gui } = plan;
  const line = globalThis.document.querySelector('#status');
  await gui.press('Prepare booking', gui.row('article', 'Butter & Birch Bakery'));
  assert.match(gui.status(), /^Terms prepared for Butter & Birch Bakery/);
  await gui.goto('vp-venue-list');
  await gui.press('Hold this date', gui.row('article', 'The Larkspur Banquet Hall'));
  assert.equal(gui.status(), 'Date held at The Larkspur Banquet Hall.');
  await gui.goto('vp-budget');
  assert.equal(gui.status(), '', 'a new page starts without the old message');
  gui.type('Committed amount for Rings', '-5');
  await gui.press('Save', gui.field('Committed amount for Rings').parent);
  assert.match(gui.status(), /nothing was saved/, 'a refusal uses the same line');
  assert.equal(globalThis.document.querySelector('#status'), line, 'one line for the whole visit');
  assert.equal(line.parent.children.at(-1), line, 'after the content, so it sticks to the bottom of the window');
  // The stand-in has no layout: this checks the rule, not the pixels.
  const css = fs.readFileSync(path.join(__dirname, '../gui/style.css'), 'utf8');
  assert.match(css, /#status\.status-line\{position:sticky;bottom:[^}]*height:auto/);
});

test('345-4: budget lines keep their order and only the pressed line is saved', async () => {
  for (const gap of [0, 100, 600]) {
    const plan = await openPlan('vp-budget'), { gui } = plan, order = names(plan, 'budget');
    const line = name => plan.data.budget_items.find(b => b.name === name).committed_cents;
    gui.type('Committed amount for Wedding cake', '500');
    gui.type('Committed amount for Venue rental', '9999');
    await gui.pressTwice('Save', gui.field('Committed amount for Wedding cake').parent, gap);
    assert.deepEqual([line('Wedding cake'), line('Venue rental')], [50000, 1050000], gap + ' ms');
    assert.equal(gui.field('Committed amount for Venue rental').value, '9999', 'still typed, still unsaved');
    assert.deepEqual(names(plan, 'budget'), order);
    assert.ok(gui.text().indexOf('Wedding cake') < gui.text().indexOf('Venue rental'));
  }
  // The same for every list a write used to re-sort, and for paging through it.
  const plan = await openPlan('vp-budget');
  const before = Object.fromEntries(['venues', 'vendors', 'guests', 'budget'].map(t => [t, names(plan, t)]));
  const write = (tool, args) => { const { version } = plan.api('vowplan.guests.list', { limit: 1 });
    const r = plan.api('vowplan.' + tool, { ...args, expected_version: version, request_id: tool });
    assert.equal(r.status, 'committed', r.message); return r; };
  const first = plan.api('vowplan.guests.list', { limit: 10 });
  write('guests.rsvp', { guest_id: first.items[0].id, rsvp_status: 'attending' });
  write('budget.update', { budget_item_id: 'budget-012', committed_cents: 100 });
  const vendor = plan.data.vendors.find(v => v.name === 'Butter & Birch Bakery');
  const pc = write('vendors.prepare_confirmation', { vendor_id: vendor.id }).item;
  write('vendors.book', bookArgs(pc));
  for (const tool in before) assert.deepEqual(names(plan, tool), before[tool], tool);
  const rest = plan.api('vowplan.guests.list', { limit: 200, cursor: first.next_cursor }).items.map(g => g.name);
  assert.deepEqual([...first.items.map(g => g.name), ...rest], before.guests, 'no guest skipped or repeated');
});

test('345-5: a retry after a lost answer adds one guest, in plain words', async () => {
  const plain = /did not answer.*will not be done twice/;
  for (const how of ['lost answer', 'lost request']) for (const refresh of [false, true]) {
    const plan = await openPlan('vp-guest-list'), { gui } = plan;
    const added = () => plan.data.guests.filter(g => g.name === 'Maria Lopez').length;
    gui.type('Guest name', 'Maria Lopez');
    plan.net = name => name.endsWith('.invite') ? how : null;
    await gui.press('Add guest');
    assert.match(gui.status(), plain); assert.ok(!gui.status().includes('Failed to fetch'));
    plan.net = () => null;
    if (refresh) { await gui.goto('vp-budget'); await gui.goto('vp-guest-list'); }
    await gui.press('Add guest');
    assert.equal(added(), 1, how + (refresh ? ' after a reload' : ''));
    assert.equal(gui.status(), 'Maria Lopez added to the guest list.');
    assert.deepEqual(plan.sent[0].args, plan.sent[1].args, 'the very same request');
    // Typed again on purpose, the same name is a new guest.
    gui.type('Guest name', 'Maria Lopez'); await gui.press('Add guest');
    assert.equal(added(), 2);
  }
  // An old unanswered reply is not replayed over a newer one.
  const plan = await openPlan('vp-guest-list'), { gui } = plan;
  const harper = () => gui.row('tr', 'Harper Brown');
  plan.net = name => name.endsWith('.rsvp') ? 'lost request' : null;
  await gui.press('Attending', harper()); assert.match(gui.status(), plain);
  plan.net = () => null;
  await gui.press('Declined', harper()); await gui.press('Attending', harper());
  assert.equal(plan.reply('Harper Brown'), 'attending');
  // A page that cannot be loaded says so plainly and offers another try.
  plan.net = () => 'lost request';
  await gui.goto('vp-budget');
  assert.match(gui.text(), /Could not load this page\. VowPlan did not answer/);
  assert.ok(!gui.text().includes('Failed to fetch'));
  plan.net = () => null;
  await gui.press('Try again');
  assert.match(gui.text(), /Budget lines/);
});

test('345-6: the keyboard focus stays where the user is working', async () => {
  const plan = await openPlan('vp-guest-list'), { gui } = plan;
  const guest = name => gui.row('tr', name), card = name => gui.row('article', name);
  await gui.press('Attending', guest('Harper Brown'));
  assert.equal(globalThis.document.activeElement, gui.byText('button', 'Attending', guest('Harper Brown')));
  await gui.press('Remove', guest('Harper Brown')); await plan.wait(850);
  await gui.press('Yes, remove', guest('Harper Brown'));
  assert.equal(gui.focused(), 'Ezra Nguyen', 'the next guest, by name: no button a second Enter would press');
  await gui.goto('vp-rsvp');
  await gui.press('Declined', guest('Noah Allen'));
  assert.equal(globalThis.document.activeElement, gui.byText('button', 'Declined', guest('Noah Allen')));
  await gui.goto('vp-budget');
  const row = () => gui.field('Committed amount for Rings').parent;
  gui.type('Committed amount for Rings', '900');
  await gui.press('Save', row());
  assert.equal(globalThis.document.activeElement, gui.byText('button', 'Save', row()));
  await gui.goto('vp-vendor-list');
  await gui.press('Prepare booking', card('Butter & Birch Bakery'));
  assert.equal(gui.focused(), 'Butter & Birch Bakery', 'the button is gone, so the title of its card');
  await gui.press('Cake & desserts'); assert.equal(gui.focused(), 'Cake & desserts');
  await gui.press('Refresh'); assert.equal(gui.focused(), 'Refresh');
  await gui.press('Photo credits'); assert.equal(gui.focused(), 'Photo credits');
  assert.match(gui.text(), /Ann/, 'and the list is open');
  // A refusal and an unanswered write leave it alone too.
  plan.net = name => name.endsWith('.list') ? null : 'lost request';
  await gui.press('Prepare booking', card('Honeycomb Cakes'));
  assert.equal(gui.focused(), 'Prepare booking');
});

test('345-7: a slow page is never drawn under another address', async () => {
  const plan = await openPlan('vp-venue-list'), { gui } = plan;
  const slow = { 'vowplan.vendors.list': 120, 'vowplan.budget.list': 40 };
  plan.net = name => slow[name] ? plan.wait(slow[name]) : null;
  const heading = () => globalThis.document.querySelector('h1').textContent;
  gui.address('vp-vendor-list'); gui.address('vp-budget');
  assert.equal(heading(), 'Wedding budget');
  assert.ok(!gui.row('article', 'Redwood Terrace Barn'), 'the page left behind is gone at once');
  await plan.wait(80);
  assert.match(gui.text(), /Budget lines/);
  await plan.wait(100);
  assert.equal(heading(), 'Wedding budget');
  assert.match(gui.text(), /Budget lines/);
  assert.ok(!gui.row('article', 'Verde Catering Group'), 'no vendor card under the Budget address');
  // Leaving while a change is being saved: the new page stays, with the message.
  plan.net = name => name.endsWith('.update') ? plan.wait(60) : slow[name] ? plan.wait(slow[name]) : null;
  gui.type('Committed amount for Rings', '900');
  gui.byText('button', 'Save', gui.field('Committed amount for Rings').parent).click();
  gui.address('vp-vendor-list'); await plan.wait(400);
  assert.equal(heading(), 'Wedding vendors');
  assert.ok(gui.row('article', 'Verde Catering Group'));
  assert.equal(gui.status(), 'Rings updated.');
});

test('345-8: amounts and names have an upper limit, on the pages and in the tools', async () => {
  const c = require('../src/common.cjs'), plan = await openPlan('vp-budget'), { gui } = plan;
  const before = structuredClone(plan.data), field = 'Committed amount for Wedding cake';
  for (const [typed, says] of [['1e300', /at most \$10,000,000/], ['10000000.01', /at most \$10,000,000/], ['1.005', /to the cent/]]) {
    gui.type(field, typed); await gui.press('Save', gui.field(field).parent);
    assert.match(gui.status(), says); assert.deepEqual(plan.data, before, typed);
  }
  for (const typed of ['10000000', '1234567.89']) {
    gui.type(field, typed); await gui.press('Save', gui.field(field).parent);
    assert.equal(plan.data.budget_items.find(b => b.name === 'Wedding cake').committed_cents, Math.round(typed * 100));
  }
  await gui.goto('vp-guest-list');
  gui.type('Guest name', 'x'.repeat(101)); await gui.press('Add guest');
  assert.match(gui.status(), /at most 100 characters; this one has 101/);
  assert.equal(gui.field('Guest name').value.length, 101, 'the typed name is kept, not cut');
  gui.type('Guest name', 'x'.repeat(100)); await gui.press('Add guest');
  assert.match(gui.status(), /added to the guest list/);

  // The tools refuse the same, and change nothing.
  const f = fixture(), start = f.data, long = n => 'x'.repeat(n + 1);
  const refused = (tool, args) => { assert.throws(() => f.call('vowplan.' + tool, args),
    e => e.code === 'invalid_arguments' && /at most/.test(e.message), tool + ' ' + Object.keys(args)); assert.deepEqual(f.data, start); };
  for (const k of ['planned_cents', 'estimated_cents', 'committed_cents', 'actual_cents'])
    for (const v of [1e300, c.MAX_CENTS + 1]) refused('budget.update', { budget_item_id: 'budget-001', [k]: v });
  for (const k of ['name', 'category']) refused('budget.update', { budget_item_id: 'budget-001', [k]: long(c.MAX_TEXT[k]) });
  for (const k of ['name', 'household', 'person_id']) {
    refused('guests.update', { guest_id: 'guest-001', [k]: long(c.MAX_TEXT[k]) });
    refused('guests.invite', { name: 'Ann', [k]: long(c.MAX_TEXT[k]) });
  }
  refused('vendors.cancel', { vendor_id: 'vendor-001', reason: long(c.MAX_TEXT.reason) });
  refused('vendors.prepare_confirmation', { vendor_id: 'vendor-001', guest_count: c.MAX_GUESTS + 1 });
  refused('vendors.prepare_confirmation', { vendor_id: 'vendor-001', terms: { note: long(c.MAX_TEXT.terms) } });
  assert.throws(() => f.event({ event_id: 'long', at: '2026-11-20T09:00:00-08:00', operation: 'vowplan.vendor.cancelled',
    payload: { vendor_id: 'vendor-001', reason: long(c.MAX_TEXT.reason) } }), /at most 500/);

  // tools.json and the pages state the same numbers.
  for (const t of require('../tools.json').filter(t => !t.read_only))
    for (const [k, v] of Object.entries(t.inputSchema.properties)) {
      const s = v.anyOf ? v.anyOf[0] : v;
      if (k !== 'terms' && c.MAX_TEXT[k]) assert.equal(s.maxLength, c.MAX_TEXT[k], t.name + ' ' + k);
      if (/^(planned|estimated|committed|actual)_cents$/.test(k)) assert.deepEqual([s.minimum, s.maximum], [0, c.MAX_CENTS], k);
      if (k === 'guest_count') assert.equal(s.maximum, c.MAX_GUESTS);
    }
  const view = await import('../gui/src/view.js');
  assert.deepEqual([view.MAX_AMOUNT * 100, view.MAX_NAME], [c.MAX_CENTS, c.MAX_TEXT.name]);
  // Every shipped record is within them.
  const dir = path.join(__dirname, '../dataset/seeds');
  for (const file of fs.readdirSync(dir)) for (const rows of Object.values(JSON.parse(fs.readFileSync(path.join(dir, file)))))
    if (Array.isArray(rows)) for (const r of rows) for (const [k, v] of Object.entries(r)) {
      if (k !== 'terms' && c.MAX_TEXT[k] && v) assert.ok(v.length <= c.MAX_TEXT[k], file + ' ' + r.id + ' ' + k);
      if (/_cents$/.test(k) && v) assert.ok(v <= c.MAX_CENTS, file + ' ' + r.id + ' ' + k);
    }
  // The stand-in has no layout: this checks the wrapping rule, not the pixels.
  const css = fs.readFileSync(path.join(__dirname, '../gui/style.css'), 'utf8');
  assert.match(css, /table\.guests strong,[^{]*\.budget-row h3,[^{]*\.stat b[^{]*\{overflow-wrap:anywhere\}/);
});

test('345-9: a negative amount reads -$86,316', async () => {
  const { money, moneyExact } = await import('../gui/src/view.js');
  assert.deepEqual([-8631600, 8631600, 0, -40].map(money), ['-$86,316', '$86,316', '$0', '$0']);
  assert.deepEqual([-8631650, 5].map(moneyExact), ['-$86,316.50', '$0.05']);
  const plan = await openPlan('vp-budget'), { gui } = plan;
  gui.type('Committed amount for Rings', '100000');
  await gui.press('Save', gui.field('Committed amount for Rings').parent);
  assert.match(gui.text(), /-\$\d/); assert.ok(!gui.text().includes('$-'));
});

test('345-10: an event or list for an unknown wedding is refused', () => {
  const f = fixture(), before = f.data;
  const event = (operation, payload) => f.event({ event_id: 'unknown-wedding', at: '2026-11-20T09:00:00-08:00', operation, payload });
  const refused = (operation, payload) => {
    assert.throws(() => event(operation, payload), e => e.code === 'not_found', operation + JSON.stringify(payload));
    assert.deepEqual(f.data, before, 'no receipt, no Mail, nothing changed'); };
  for (const wedding_id of ['nope', '', null]) refused('vowplan.rsvp.deadline', { wedding_id });
  refused('vowplan.vendor.cancelled', { vendor_id: 'vendor-001', wedding_id: 'nope' });
  refused('vowplan.vendor.cancelled', { vendor_id: 'nope' });
  refused('vowplan.venue.hold_expired', { venue_id: 'venue-001', wedding_id: 'nope' });
  refused('vowplan.venue.hold_expired', { venue_id: 'nope' });
  // The same event_id then works with the right wedding, or with none named.
  event('vowplan.rsvp.deadline', { wedding_id: 'wedding-001' });
  assert.equal(f.data.notifications.length, before.notifications.length + 1);
  for (const tool of ['venues', 'vendors', 'guests', 'budget', 'timeline']) {
    assert.throws(() => f.call('vowplan.' + tool + '.list', { wedding_id: 'nope' }), e => e.code === 'not_found', tool);
    assert.deepEqual(f.call('vowplan.' + tool + '.list', { wedding_id: 'wedding-001' }).items,
      f.call('vowplan.' + tool + '.list', {}).items, tool);
  }
});
