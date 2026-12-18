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
  assert.equal(pics.count, 48);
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
  // Vendor confirmation expiry wording names the vendor, not the venue.
  const x = fixture();
  const pcX = x.call('vowplan.vendors.prepare_confirmation',
    { vendor_id: 'vendor-001', expires_at: '2026-11-16T09:00:00-08:00' }).item;
  const lateCtx = { ...ctx2, virtual_now: '2026-11-17T09:00:00-08:00' };
  assert.throws(() => plugin.handleTool(lateCtx, structuredClone(x.data),
    'vowplan.vendors.book', bookArgs(pcX)), /vendor returned to available/);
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
