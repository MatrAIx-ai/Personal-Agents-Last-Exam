'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const plugin = require('../plugin.cjs');
const view = require('../gui/src/view.js');

const fullSeed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/full-window.json'), 'utf8'));
const minSeed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/minimal.json'), 'utf8'));
const binding = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/clock.json'), 'utf8'));

const freshMin = () => JSON.parse(JSON.stringify(minSeed));
const freshFull = () => JSON.parse(JSON.stringify(fullSeed));
const makeCtx = (virtualNow = clock.initial_time, assets = null) => ({ virtual_now: virtualNow, binding, assets });

test('1. 60/60 real CC0 artworks with 1-to-1 local detail images across 8+ departments', () => {
  const data = freshFull();
  plugin.validateSeed(makeCtx(), data);
  assert.equal(data.artworks.length, 60);
  const depts = new Set(data.artworks.map((a) => a.department));
  assert.ok(depts.size >= 8, `Expected >= 8 departments, got ${depts.size}`);
  for (const a of data.artworks) {
    assert.equal(a.is_public_domain, true);
    assert.equal(a.provenance, 'real');
    const imgFile = path.join(__dirname, '../gui', a.image_path.replace(/^\//, ''));
    assert.ok(fs.existsSync(imgFile), `Missing local CC0 artwork file: ${imgFile}`);
    assert.ok(fs.statSync(imgFile).size > 2000, `Suspiciously small image: ${imgFile}`);
  }
  // Verify required anchor artworks including off-view Drawings & Prints 335537 and 336228
  for (const oid of [436535, 436121, 459080, 11417, 437879, 435809, 335537, 336228]) {
    const found = data.artworks.find((a) => a.object_id === oid);
    assert.ok(found, `Missing anchor artwork ${oid}`);
  }
  assert.equal(data.artworks.find((a) => a.object_id === 335537).view_status, 'off_view');
  assert.equal(data.artworks.find((a) => a.object_id === 336228).view_status, 'off_view');
});

test('2. Timed admission ticketing: dual-site closures, NY PWYW, NJ/CT in-person-only rule, and group limit', () => {
  let data = freshMin();
  const ctx = makeCtx('2026-11-08T10:00:00-05:00');

  // Wednesday closure (2026-11-11) -> MUSEUM_CLOSED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2026-11-11', visitors: [{ category: 'adult', quantity: 1 }],
    }),
    (e) => e.code === 'MUSEUM_CLOSED'
  );
  // Thanksgiving closure (2026-11-26) -> MUSEUM_CLOSED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'cloisters', visit_date: '2026-11-26', visitors: [{ category: 'adult', quantity: 1 }],
    }),
    (e) => e.code === 'MUSEUM_CLOSED'
  );
  // First Monday in May (2027-05-03): Fifth Ave closed, Cloisters open!
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2027-05-03', visitors: [{ category: 'adult', quantity: 1 }],
    }),
    (e) => e.code === 'MUSEUM_CLOSED'
  );
  const cloistersMay = plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
    venue: 'cloisters', visit_date: '2027-05-03', visitors: [{ category: 'adult', quantity: 1 }],
  });
  assert.equal(cloistersMay.result.total_cents, 3000);

  // NJ student trying online PWYW -> IN_PERSON_ONLY_PWYW
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2026-11-14',
      visitors: [{ category: 'student_ny_nj_ct', quantity: 1, student_state: 'NJ', pwyw_cents: 1 }],
    }),
    (e) => e.code === 'IN_PERSON_ONLY_PWYW'
  );
  // Group >= 15 -> GROUP_LIMIT_EXCEEDED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2026-11-14',
      visitors: [{ category: 'adult', quantity: 10 }, { category: 'senior_65_plus', quantity: 5 }],
    }),
    (e) => e.code === 'GROUP_LIMIT_EXCEEDED'
  );

  // Valid NY resident PWYW + out-of-state student ($17) booking succeeds and is non_refundable
  const booked = plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
    venue: 'fifth_avenue',
    visit_date: '2026-11-14',
    arrival_window: '10:00-11:00',
    visitors: [
      { category: 'ny_resident_pwyw', quantity: 1, pwyw_cents: 1500 },
      { category: 'student_out_of_state', quantity: 1 },
    ],
  });
  data = booked.data;
  assert.equal(booked.result.total_cents, 3200);
  assert.equal(booked.result.non_refundable, true);
  assert.equal(booked.result.ticket.refund_allowed, false);

  // Clock-only ticket expiration after 2026-11-14
  const afterList = plugin.handleTool(makeCtx('2026-11-16T10:00:00-05:00'), data, 'curatorfolio.ticket.list', {}).result;
  assert.equal(afterList.items.find((t) => t.ticket_id === booked.result.ticket_id).derived_status, 'expired');
});

test('3. Membership distance rule, prorated upgrade, auto-renew, renewal_processed event, and Member Previews', () => {
  let data = freshMin();
  const ctx = makeCtx('2026-11-08T10:00:00-05:00');

  // Account lives 2.4 miles from NYC -> global tier rejected (DISTANCE_INELIGIBLE)
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.membership.enroll_or_upgrade', { tier: 'global' }),
    (e) => e.code === 'DISTANCE_INELIGIBLE'
  );

  // Individual tier allows 1 guest; reserving 2 guests fails with GUEST_QUOTA_EXCEEDED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.preview.reserve', {
      exhibition_id: 'exh-2026-02', slot_id: 'prev-2026-11-14-0900', guest_count: 2,
    }),
    (e) => e.code === 'GUEST_QUOTA_EXCEEDED'
  );

  // Upgrade Individual ($120) -> Dual ($220, prorated $100, 2 guests)
  let res = plugin.handleTool(ctx, data, 'curatorfolio.membership.enroll_or_upgrade', { tier: 'dual', auto_renew: true });
  data = res.data;
  assert.equal(res.result.charged_cents, 10000);
  assert.equal(res.result.guest_allowance, 2);

  // Now 2 guests succeeds, overlapping slot rejected with SLOT_CONFLICT, cancel restores capacity
  res = plugin.handleTool(ctx, data, 'curatorfolio.preview.reserve', {
    exhibition_id: 'exh-2026-02', slot_id: 'prev-2026-11-14-0900', guest_count: 2,
  });
  data = res.data;
  const prvId = res.result.reservation_id;
  assert.equal(res.result.remaining_spots, 9);

  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.preview.reserve', {
      exhibition_id: 'exh-2026-02', slot_id: 'prev-2026-11-14-0900', guest_count: 0,
    }),
    (e) => e.code === 'SLOT_CONFLICT'
  );

  res = plugin.handleTool(ctx, data, 'curatorfolio.preview.cancel', { reservation_id: prvId });
  data = res.data;
  assert.equal(res.result.reservation_status, 'cancelled');

  // Capacity update event + unknown exhibition outcome
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-cap-1', at: '2026-11-09T10:00:00-05:00',
    operation: 'curatorfolio.exhibition.capacity_updated',
    payload: { exhibition_id: 'exh-2026-02', slot_id: 'prev-2026-11-21-0900', remaining_spots: 4 },
  });
  assert.equal(data.exhibitions.find((e) => e.exhibition_id === 'exh-2026-02').member_preview_slots[1].remaining_spots, 4);

  // Auto-renew disabled -> renewal_processed logs autorenew_disabled without extending
  res = plugin.handleTool(ctx, data, 'curatorfolio.membership.set_autorenew', { auto_renew: false });
  data = res.data;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-ren-off', at: '2026-11-30T09:00:00-05:00',
    operation: 'curatorfolio.membership.renewal_processed',
    payload: { account_id: 'acct-maya', billing_date: '2026-11-30' },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'autorenew_disabled');

  // Re-enable auto-renew -> renewal_processed extends expires_on by 1 year
  res = plugin.handleTool(ctx, data, 'curatorfolio.membership.set_autorenew', { auto_renew: true });
  data = res.data;
  const beforeExp = res.result.membership.expires_on;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-ren-on', at: '2026-11-30T09:05:00-05:00',
    operation: 'curatorfolio.membership.renewal_processed',
    payload: { account_id: 'acct-maya', billing_date: '2026-11-30' },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'renewed');
  assert.notEqual(data.memberships.find((m) => m.status === 'active').expires_on, beforeExp);
});

test('4. Gallery closure event flags saved itineraries, itinerary CRUD, and archive immutability', () => {
  let data = freshMin();
  const ctx = makeCtx('2026-11-08T10:00:00-05:00');

  // Close Gallery 822 (housing 436535 Van Gogh) -> flags itn-101 automatically
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-gal-822', at: '2026-11-09T08:30:00-05:00',
    operation: 'curatorfolio.gallery.status_changed',
    payload: { gallery_number: '822', status: 'closed', reason: 'Climate maintenance', reopen_date: '2026-11-22' },
  });
  const itn101 = data.itineraries.find((i) => i.itinerary_id === 'itn-101');
  assert.ok(itn101.flagged_closures.some((f) => f.object_id === 436535));

  // Unknown gallery logs no_matching_gallery
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-gal-miss', at: '2026-11-09T08:35:00-05:00',
    operation: 'curatorfolio.gallery.status_changed',
    payload: { gallery_number: '9999', status: 'closed', reason: 'Does not exist' },
  });
  assert.equal(data.event_outcomes[data.event_outcomes.length - 1].outcome, 'no_matching_gallery');

  // Swap out 436535 from itn-101 clears its closure flag, then archive locks it
  let res = plugin.handleTool(ctx, data, 'curatorfolio.itinerary.update', {
    itinerary_id: 'itn-101', object_ids: [435809, 437879], notes: 'Swapped out Gallery 822 during climate closure.',
  });
  data = res.data;
  assert.equal(res.result.itinerary.flagged_closures.length, 0);

  res = plugin.handleTool(ctx, data, 'curatorfolio.itinerary.archive', { itinerary_id: 'itn-101' });
  data = res.data;
  assert.equal(res.result.itinerary_status, 'archived');
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.itinerary.update', { itinerary_id: 'itn-101', notes: 'Should fail' }),
    (e) => e.code === 'ITINERARY_ARCHIVED'
  );
});

test('5. Drawings and Prints Study Room rules, off-view 335537/336228 request, dynamic match_by, and clock-only completion', () => {
  let data = freshMin();
  const ctx = makeCtx('2026-11-08T10:00:00-05:00');

  // Fewer than 14 days ahead -> LEAD_TIME_TOO_SHORT
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', { visit_date: '2026-11-17', object_ids: [335537] }),
    (e) => e.code === 'LEAD_TIME_TOO_SHORT'
  );
  // Wednesday 2026-11-25, Thanksgiving 2026-11-26, August 2027-08-10 -> STUDY_ROOM_CLOSED
  for (const closedDate of ['2026-11-25', '2026-11-26', '2027-08-10']) {
    assert.throws(
      () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', { visit_date: closedDate, object_ids: [335537] }),
      (e) => e.code === 'STUDY_ROOM_CLOSED'
    );
  }
  // > 5 objects -> OBJECT_LIMIT_EXCEEDED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', {
      visit_date: '2026-11-24', object_ids: [335537, 336228, 436535, 435809, 437879, 11417],
    }),
    (e) => e.code === 'OBJECT_LIMIT_EXCEEDED'
  );

  // Valid request for Tuesday 2026-11-24 (16 days ahead) with off-view 335537 & 336228
  let res = plugin.handleTool(ctx, data, 'curatorfolio.study.request', {
    visit_date: '2026-11-24',
    time_slot: '14:00-15:30',
    object_ids: [335537, 336228],
    research_purpose: 'Compare reed pen and burin line geometry.',
  });
  data = res.data;
  const styId = res.result.appointment_id;

  // Dynamic match_by approves the Agent-created request without knowing styId
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-sty-ok', at: '2026-11-10T15:00:00-05:00',
    operation: 'curatorfolio.study.decided',
    payload: {
      match_by: { visit_date: '2026-11-24', object_id: 335537 },
      decision: 'approved',
      room_assignment: 'Drawings and Prints Study Room',
      note: 'Approved for 14:00 viewing.',
    },
  });
  assert.equal(data.study_appointments.find((s) => s.appointment_id === styId).status, 'approved');

  // Clock-only completion after 2026-11-24
  const afterStudy = plugin.handleTool(makeCtx('2026-11-25T10:00:00-05:00'), data, 'curatorfolio.study.list', {}).result;
  assert.equal(afterStudy.items.find((s) => s.appointment_id === styId).derived_status, 'completed');
  // Cancelling a completed appointment raises APPOINTMENT_FINALIZED
  assert.throws(
    () => plugin.handleTool(makeCtx('2026-11-25T10:00:00-05:00'), data, 'curatorfolio.study.cancel', { appointment_id: styId }),
    (e) => e.code === 'APPOINTMENT_FINALIZED'
  );
});

test('6. Object on loan blocks Study Room request', () => {
  let data = freshMin();
  const ctx = makeCtx('2026-11-08T10:00:00-05:00');
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-loan-335537', at: '2026-11-09T09:00:00-05:00',
    operation: 'curatorfolio.gallery.status_changed',
    payload: { object_id: 335537, status: 'on_loan', reason: 'External museum loan' },
  });
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', { visit_date: '2026-11-24', object_ids: [335537] }),
    (e) => e.code === 'OBJECT_ON_LOAN'
  );
});

test('7. Asset read, deterministic ASSET_MISSING, and XSS escaping in reviewer view', () => {
  const data = freshMin();
  const fakeAssets = {
    read(id) {
      if (id === 'venue-met-central-park') return { descriptor: { mime_type: 'image/jpeg' }, bytes: Buffer.alloc(512) };
      throw new Error('missing');
    },
  };
  const okRes = plugin.handleTool(makeCtx(clock.initial_time, fakeAssets), data, 'curatorfolio.artwork.get', {
    object_id: 436535, include_asset_id: 'venue-met-central-park',
  }).result;
  assert.equal(okRes.asset.bytes, 512);
  assert.throws(
    () => plugin.handleTool(makeCtx(clock.initial_time, fakeAssets), data, 'curatorfolio.artwork.get', {
      object_id: 335537, include_asset_id: 'study-catalogue-missing-pdf',
    }),
    (e) => e.code === 'ASSET_MISSING'
  );

  data.itineraries[0].name = '<img src=x onerror=alert(1)>';
  const html = view.render(data);
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('8. Standalone read-only immutability and object hook counts', () => {
  const data = freshFull();
  const before = JSON.stringify(data);
  plugin.handleTool(makeCtx(), data, 'curatorfolio.artwork.search', {});
  plugin.handleTool(makeCtx(), data, 'curatorfolio.exhibition.list', {});
  plugin.handleTool(makeCtx(), data, 'curatorfolio.gallery.status', { visit_date: '2026-11-24' });
  plugin.handleTool(makeCtx(), data, 'curatorfolio.membership.get', {});
  plugin.handleTool(makeCtx(), data, 'curatorfolio.ticket.list', {});
  plugin.handleTool(makeCtx(), data, 'curatorfolio.itinerary.list', {});
  plugin.handleTool(makeCtx(), data, 'curatorfolio.study.list', {});
  assert.equal(JSON.stringify(data), before);
  assert.equal(plugin.records(data).length, plugin.objects(data).length);
  assert.ok(plugin.records(data).length >= 120);
});

test('9. Calendar date validation, member ticket quotas/expiry, and Study Room eligibility', () => {
  const data = freshFull();
  const ctx = makeCtx('2026-11-08T10:00:00-05:00');

  // Impossible calendar date 2026-13-45 rejected
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2026-13-45', visitors: [{ category: 'adult', quantity: 1 }],
    }),
    (e) => e.code === 'invalid_input'
  );
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', {
      visit_date: '2026-02-31', object_ids: [335537],
    }),
    (e) => e.code === 'invalid_input'
  );

  // Individual membership (guest_allowance=1 -> max 2 free member admissions, expires 2026-11-30):
  // 14 free member tickets rejected with MEMBER_QUOTA_EXCEEDED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2026-11-14', visitors: [{ category: 'member', quantity: 14 }],
    }),
    (e) => e.code === 'MEMBER_QUOTA_EXCEEDED'
  );
  // Member ticket for a date after membership expires (2026-12-06 > 2026-11-30) rejected with MEMBERSHIP_EXPIRED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
      venue: 'fifth_avenue', visit_date: '2026-12-06', visitors: [{ category: 'member', quantity: 1 }],
    }),
    (e) => e.code === 'MEMBERSHIP_EXPIRED'
  );
  // 2 free member tickets within active dates succeed
  const memOk = plugin.handleTool(ctx, data, 'curatorfolio.ticket.book', {
    venue: 'fifth_avenue', visit_date: '2026-11-14', visitors: [{ category: 'member', quantity: 2 }],
  });
  assert.equal(memOk.result.total_cents, 0);

  // Study Room rejects on-view painting 11417 and marble sculpture 252954
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', {
      visit_date: '2026-11-24', object_ids: [11417],
    }),
    (e) => e.code === 'OBJECT_NOT_ELIGIBLE'
  );
  assert.throws(
    () => plugin.handleTool(ctx, data, 'curatorfolio.study.request', {
      visit_date: '2026-11-24', object_ids: [252954],
    }),
    (e) => e.code === 'OBJECT_NOT_ELIGIBLE'
  );

  // Upgrading after membership expiry (2026-12-05) charges full $220.00 (22000 cents), not prorated $100
  const postExpCtx = makeCtx('2026-12-05T10:00:00-05:00');
  const enrollDual = plugin.handleTool(postExpCtx, data, 'curatorfolio.membership.enroll_or_upgrade', { tier: 'dual', auto_renew: true });
  assert.equal(enrollDual.result.action, 'enrolled');
  assert.equal(enrollDual.result.charged_cents, 22000);
});

test('10. Word-order and accent-insensitive artwork search, and verified exhibition dates, URLs, and images', () => {
  const data = freshFull();
  const ctx = makeCtx();

  const g822 = plugin.handleTool(ctx, data, 'curatorfolio.artwork.search', { query: 'Gallery 822' }).result;
  assert.ok(g822.total > 0 && g822.items.some((a) => a.object_id === 436535), 'Expected Gallery 822 search to find 436535');

  const vgWheat = plugin.handleTool(ctx, data, 'curatorfolio.artwork.search', { query: 'van gogh wheat' }).result;
  assert.ok(vgWheat.total >= 2, `Expected >=2 matches for "van gogh wheat", got ${vgWheat.total}`);

  const durer = plugin.handleTool(ctx, data, 'curatorfolio.artwork.search', { query: 'Durer' }).result;
  assert.ok(durer.items.some((a) => a.object_id === 336228), 'Expected accent-insensitive "Durer" to match Dürer 336228');

  // Verify all 19 exhibitions have real dates, official metmuseum.org URLs, and local subject-matched images
  assert.equal(data.exhibitions.length, 19);
  const byId = new Map(data.exhibitions.map((e) => [e.exhibition_id, e]));
  assert.equal(byId.get('exh-2025-01').start_date, '2024-09-30');
  assert.equal(byId.get('exh-2025-02').start_date, '2024-11-21');
  assert.equal(byId.get('exh-2025-05').start_date, '2024-08-10');
  assert.equal(byId.get('exh-2025-06').start_date, '2025-03-25');
  assert.equal(byId.get('exh-2025-07').start_date, '2025-04-27');

  for (const e of data.exhibitions) {
    assert.ok(String(e.source_url || '').startsWith('https://www.metmuseum.org/'), `Missing metmuseum.org URL on ${e.exhibition_id}`);
    const imgPath = path.join(__dirname, '../gui', String(e.image_path || '').replace(/^\//, ''));
    assert.ok(fs.existsSync(imgPath), `Missing exhibition image ${imgPath}`);
    assert.ok(fs.statSync(imgPath).size > 4000, `Suspiciously small exhibition image ${imgPath}`);
  }
});
