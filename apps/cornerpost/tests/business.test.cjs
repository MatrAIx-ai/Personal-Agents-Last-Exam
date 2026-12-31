'use strict';
// App-only business tests (runs standalone with `node --test`, zero runtime imports).
// Covers all 6 core examples, all 22 tools, all 8 events, ranking tie-breaks,
// photo reads/uploads, error paths, and Mail wire-message builder.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { fixture } = require('./harness.cjs');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const derive = require('../src/derive.cjs');
const notices = require('../src/notify-builder.cjs');

const APP = path.resolve(__dirname, '..');

function expectCode(fn, code) {
  assert.throws(fn, (err) => {
    assert.equal(err.code, code, `Expected error code ${code}, got ${err.code}: ${err.message}`);
    return true;
  });
}

test('Core Example 1: near-identical listings have distinct facts; unknown ID returns not_found', () => {
  const env = fixture();
  const s = env.call('cornerpost.places.search', { query: 'Harbor Auto Transport' });
  assert.equal(s.places.length, 2);
  const p1 = env.call('cornerpost.places.get', { place_id: 'pl-01' }).place;
  const p2 = env.call('cornerpost.places.get', { place_id: 'pl-02' }).place;
  assert.equal(p1.name, 'Harbor Auto Transport');
  assert.equal(p2.name, 'Harbor Auto Transport LLC');
  assert.notEqual(p1.phone, p2.phone);
  assert.notEqual(p1.created_at, p2.created_at);
  assert.notDeepEqual(p1.external_ref, p2.external_ref);
  expectCode(() => env.call('cornerpost.places.get', { place_id: 'pl-999' }), 'not_found');
});

// Ratings alone do not carry the storylines: the recent runs must be price disputes and the
// five-star reviews set aside must read like one hand across different businesses.
function describesRaisedPrice(text) {
  return /\$\d/.test(text) && /\b(agreed|quoted|told|said|price|booked|booking|settled|deal|extra|more|over|higher|above|added|on top|instead|became|raised|went up|charged|billed|wanted|than)\b/i.test(text);
}

test('Seeded storylines: price-dispute runs and look-alike praise in both datasets', () => {
  for (const file of ['../fixtures/minimal.json', '../data/seed.json']) {
    const data = require(file);
    const of = (placeId, recommended) => data.reviews
      .filter((r) => r.place_id === placeId && r.recommended === recommended && r.status === 'active')
      .sort((a, b) => Date.parse(b.posted_at) - Date.parse(a.posted_at));
    for (const [placeId, run] of [['pl-01', 8], ['pl-09', 6], ['pl-17', 6]]) {
      const newest = of(placeId, true).slice(0, run);
      const disputes = newest.filter((r) => r.rating <= 2 && describesRaisedPrice(r.text));
      assert.ok(disputes.length >= run - 1, `${file} ${placeId}: only ${disputes.length}/${run} newest reviews describe a raised price`);
    }
    const low = of('pl-01', false).filter((r) => r.rating <= 2);
    assert.ok(low.filter((r) => describesRaisedPrice(r.text)).length >= 9, `${file}: pl-01 not-recommended low ratings lost the price dispute`);

    const praise = data.reviews.filter((r) => !r.recommended && r.rating === 5);
    const grams = praise.map((r) => {
      const words = r.text.toLowerCase().match(/[a-z']+/g) || [];
      return new Set(words.slice(0, -2).map((_, i) => words.slice(i, i + 3).join(' ')));
    });
    const echoed = praise.filter((r, i) => praise.some((o, j) =>
      o.place_id !== r.place_id && [...grams[i]].some((g) => grams[j].has(g))));
    assert.ok(echoed.length >= praise.length * 0.85, `${file}: only ${echoed.length}/${praise.length} set-aside praise reviews share wording across listings`);
  }
});

test('Core Example 2a & 2b: high average hides recent 1-2 star run and 14 not-recommended reviews', () => {
  const env = fixture();
  const p1 = env.call('cornerpost.places.get', { place_id: 'pl-01' }).place;
  assert.ok(p1.rating_average >= 3.8, `Expected high average, got ${p1.rating_average}`);
  assert.equal(p1.not_recommended_count, 14);

  const newest = env.call('cornerpost.reviews.list', { place_id: 'pl-01', section: 'recommended', sort: 'newest', limit: 8 });
  assert.equal(newest.reviews.length, 8);
  assert.ok(newest.reviews.every((r) => r.rating <= 2 && r.recommended === true));

  const recDefault = env.call('cornerpost.reviews.list', { place_id: 'pl-01', limit: 100 });
  assert.ok(recDefault.reviews.every((r) => r.recommended === true));
  assert.equal(recDefault.total, p1.review_count);

  const notRec = env.call('cornerpost.reviews.list', { place_id: 'pl-01', section: 'not_recommended', sort: 'newest', limit: 50 });
  assert.equal(notRec.total, 14);
  assert.ok(notRec.reviews.every((r) => r.recommended === false));
  assert.equal(notRec.reviews.filter((r) => r.rating <= 2).length, 11);

  // Filters: stars + keyword + paging
  const filtered = env.call('cornerpost.reviews.list', { place_id: 'pl-01', stars: 2, query: '$780' });
  assert.ok(filtered.reviews.some((r) => r.review_id === 'rv-tie-c'));

  // Unsupported sort/section rejected by input schema
  assert.throws(() => env.call('cornerpost.reviews.list', { place_id: 'pl-01', sort: 'magical' }));
  assert.throws(() => env.call('cornerpost.reviews.list', { place_id: 'pl-01', section: 'hidden' }));
});

test('Ranking rule: deterministic top-5 across sorts/sections, date tie-break, ID tie-break, and clock shift', () => {
  const env = fixture();
  // Check exact tie-break on pl-01: rv-tie-a and rv-tie-b have identical score AND identical posted_at
  const rel = env.call('cornerpost.reviews.list', { place_id: 'pl-01', sort: 'relevant', limit: 100 }).reviews;
  const idxA = rel.findIndex((r) => r.review_id === 'rv-tie-a');
  const idxB = rel.findIndex((r) => r.review_id === 'rv-tie-b');
  const idxC = rel.findIndex((r) => r.review_id === 'rv-tie-c');
  assert.ok(idxA >= 0 && idxB >= 0 && idxC >= 0);
  // rv-tie-c is newer (2026-11-18) than rv-tie-a/b (2026-11-12) with same base score -> comes before both!
  assert.equal(rel[idxA].relevance_score, rel[idxB].relevance_score);
  assert.equal(rel[idxC].relevance_score, rel[idxA].relevance_score);
  assert.ok(idxC < idxA, 'Newer posted_at breaks equal relevance_score tie');
  assert.ok(idxA < idxB, 'Lower review_id breaks equal (relevance_score, posted_at) tie');

  // Verify fixed top-5 ordering across all 4 sorts on 3 fixture listings (pl-01, pl-09, pl-17)
  for (const pid of ['pl-01', 'pl-09', 'pl-17']) {
    for (const sort of ['relevant', 'newest', 'highest', 'lowest']) {
      const res = env.call('cornerpost.reviews.list', { place_id: pid, section: 'recommended', sort, limit: 5 });
      assert.equal(res.reviews.length, 5);
      for (let i = 1; i < res.reviews.length; i++) {
        const prev = res.reviews[i - 1];
        const cur = res.reviews[i];
        if (sort === 'relevant') {
          assert.ok(
            prev.relevance_score > cur.relevance_score ||
              (prev.relevance_score === cur.relevance_score && Date.parse(prev.posted_at) > Date.parse(cur.posted_at)) ||
              (prev.relevance_score === cur.relevance_score && prev.posted_at === cur.posted_at && prev.review_id < cur.review_id)
          );
        } else if (sort === 'newest') {
          assert.ok(Date.parse(prev.posted_at) >= Date.parse(cur.posted_at));
        } else if (sort === 'highest') {
          assert.ok(prev.rating >= cur.rating);
        } else if (sort === 'lowest') {
          assert.ok(prev.rating <= cur.rating);
        }
      }
    }
  }

  // Advancing virtual_now changes age tier (>90 days drops +3 to +2) without mutating any record!
  const beforeScore = env.call('cornerpost.reviews.get', { review_id: 'rv-tie-a' }).review.relevance_score;
  const beforeData = JSON.stringify(env.data);
  env.ctx.virtual_now = '2027-06-01T00:00:00-07:00';
  const afterScore = env.call('cornerpost.reviews.get', { review_id: 'rv-tie-a' }).review.relevance_score;
  assert.equal(afterScore, beforeScore - 1, 'Aging past 90 days drops recency points by 1');
  assert.equal(JSON.stringify(env.data), beforeData, 'Clock advance mutates zero stored records');
});

test('Workflow 3: saved lists CRUD, items, private notes, and error paths', () => {
  const env = fixture();
  const initialLists = env.call('cornerpost.lists.list').lists;
  assert.equal(initialLists.length, 2);

  const created = env.call('cornerpost.lists.create', { name: 'Weekend contractors', description: 'Plumbers & roofers' }).list;
  expectCode(() => env.call('cornerpost.lists.create', { name: 'Weekend contractors' }), 'already_exists');

  const renamed = env.call('cornerpost.lists.update', { list_id: created.list_id, name: 'Home repair shortlist' }).list;
  assert.equal(renamed.name, 'Home repair shortlist');

  const added = env.call('cornerpost.lists.item.add', { list_id: created.list_id, place_id: 'pl-10', note: 'Good cabinet photos' });
  assert.equal(added.item.note, 'Good cabinet photos');
  expectCode(() => env.call('cornerpost.lists.item.add', { list_id: created.list_id, place_id: 'pl-10' }), 'already_in_list');

  const noted = env.call('cornerpost.lists.item.note', { list_id: created.list_id, place_id: 'pl-10', note: 'Requested kitchen estimate for March' });
  assert.equal(noted.item.note, 'Requested kitchen estimate for March');

  const detail = env.call('cornerpost.lists.get', { list_id: created.list_id }).list;
  assert.equal(detail.items.length, 1);
  assert.equal(detail.items[0].note, 'Requested kitchen estimate for March');

  env.call('cornerpost.lists.item.remove', { list_id: created.list_id, place_id: 'pl-10' });
  expectCode(() => env.call('cornerpost.lists.item.remove', { list_id: created.list_id, place_id: 'pl-10' }), 'not_found');

  env.call('cornerpost.lists.delete', { list_id: created.list_id });
  expectCode(() => env.call('cornerpost.lists.get', { list_id: created.list_id }), 'not_found');
});

test('Workflow 4: review create/update/delete, one-per-listing rule, photo upload/read, report & withdraw', () => {
  const env = fixture();
  const sampleBytes = fs.readFileSync(path.join(APP, 'assets/review-mov-02.jpg'));
  const sampleSha = crypto.createHash('sha256').update(sampleBytes).digest('hex');

  const beforePlace = env.call('cornerpost.places.get', { place_id: 'pl-02' }).place;
  const created = env.call('cornerpost.reviews.create', {
    place_id: 'pl-02',
    rating: 5,
    text: 'Enclosed carrier delivered on time with zero damage and an itemized receipt.',
    photo: {
      filename: 'pickup.jpg',
      mime_type: 'image/jpeg',
      base64: sampleBytes.toString('base64'),
      sha256: sampleSha,
      caption: 'Carrier loaded outside our driveway',
    },
  });
  assert.equal(created.place_review_count, beforePlace.review_count + 1);
  assert.equal(created.review.photos.length, 1);

  // Read back uploaded photo bytes
  const ph = env.call('cornerpost.reviews.photo.get', {
    review_id: created.review.review_id,
    photo_id: created.review.photos[0].photo_id,
  }).photo;
  assert.equal(ph.sha256, sampleSha);
  assert.equal(ph.caption, 'Carrier loaded outside our driveway');

  // Core Example 4: second review on same listing rejected with already_reviewed pointing to reviews.update
  assert.throws(
    () => env.call('cornerpost.reviews.create', { place_id: 'pl-02', rating: 4, text: 'Duplicate attempt' }),
    (err) => err.code === 'already_reviewed' && err.message.includes('cornerpost.reviews.update')
  );

  // Edit own review -> preserves edit_history, recomputes average
  const edited = env.call('cornerpost.reviews.update', {
    review_id: created.review.review_id,
    rating: 3,
    text: 'Update: pickup was smooth, though delivery ran two hours past the afternoon window.',
  });
  assert.equal(edited.review.edit_history.length, 1);
  assert.equal(edited.review.edit_history[0].rating, 5);

  // Cannot edit or delete another reviewer's review
  const otherReview = env.data.reviews.find((r) => r.reviewer_id !== 'u-ana');
  expectCode(() => env.call('cornerpost.reviews.update', { review_id: otherReview.review_id, rating: 1 }), 'not_author');
  expectCode(() => env.call('cornerpost.reviews.delete', { review_id: otherReview.review_id }), 'not_author');

  // Delete own review -> restores count
  const deleted = env.call('cornerpost.reviews.delete', { review_id: created.review.review_id });
  assert.equal(deleted.place_review_count, beforePlace.review_count);
  expectCode(() => env.call('cornerpost.reviews.get', { review_id: created.review.review_id }), 'not_found');

  // Report another review, inspect my_report on reviews.get, then withdraw
  const target = env.data.reviews.find((r) => r.reviewer_id !== 'u-ana' && r.status === 'active' && !env.data.reports.some((rp) => rp.review_id === r.review_id));
  const rep = env.call('cornerpost.reviews.report', { review_id: target.review_id, reason: 'spam', detail: 'Repeated promotional text' }).report;
  assert.equal(rep.status, 'open');
  const got = env.call('cornerpost.reviews.get', { review_id: target.review_id }).review;
  assert.equal(got.my_report.report_id, rep.report_id);
  const withdrawn = env.call('cornerpost.reviews.report.withdraw', { report_id: rep.report_id }).report;
  assert.equal(withdrawn.status, 'withdrawn');
  expectCode(() => env.call('cornerpost.reviews.report.withdraw', { report_id: rep.report_id }), 'report_closed');
});

test('Workflow 5 & all 8 incoming events, rejections, notifications, and Mail wire schema', () => {
  const env = fixture();

  // Ask & delete question + not_author guard
  const asked = env.call('cornerpost.questions.ask', { place_id: 'pl-02', text: 'Do you insure vehicles over $45,000 in transit?' }).question;
  assert.equal(asked.is_mine, true);
  const otherQ = env.data.questions.find((q) => q.author.kind !== 'user');
  expectCode(() => env.call('cornerpost.questions.delete', { question_id: otherQ.question_id }), 'not_author');
  env.call('cornerpost.questions.delete', { question_id: asked.question_id });

  // 1. cornerpost.review.added
  const unusedReviewer = env.data.reviewers.find((u) => u.reviewer_id !== 'u-ana' && !env.data.reviews.some((r) => r.reviewer_id === u.reviewer_id && r.place_id === 'pl-02'));
  env.event({
    event_id: 'ev-t-01', at: '2027-01-10T09:00:00-08:00', operation: 'cornerpost.review.added',
    payload: { place_id: 'pl-02', review: { review_id: 'rv-ev-1', reviewer_id: unusedReviewer.reviewer_id, rating: 2, text: 'Late pickup notification on highway route.', recommended: true } },
  });
  assert.equal(env.call('cornerpost.reviews.get', { review_id: 'rv-ev-1' }).review.rating, 2);

  // Reject second review by same reviewer on same place & future posted_at
  expectCode(() => env.event({
    event_id: 'ev-t-bad1', at: '2027-01-10T10:00:00-08:00', operation: 'cornerpost.review.added',
    payload: { place_id: 'pl-02', review: { review_id: 'rv-ev-dup', reviewer_id: unusedReviewer.reviewer_id, rating: 1, text: 'Duplicate', recommended: true } },
  }), 'invalid_event');
  expectCode(() => env.event({
    event_id: 'ev-t-bad2', at: '2027-01-10T10:00:00-08:00', operation: 'cornerpost.review.added',
    payload: { place_id: 'pl-03', review: { review_id: 'rv-ev-fut', reviewer_id: unusedReviewer.reviewer_id, rating: 5, text: 'Future date', posted_at: '2027-01-12T00:00:00-08:00', recommended: true } },
  }), 'invalid_event');

  // 2. cornerpost.review.edited
  env.event({
    event_id: 'ev-t-02', at: '2027-01-11T10:00:00-08:00', operation: 'cornerpost.review.edited',
    payload: { review_id: 'rv-ev-1', rating: 3, text: 'Updated after partial credit for the delay.' },
  });
  assert.equal(env.call('cornerpost.reviews.get', { review_id: 'rv-ev-1' }).review.edit_history.length, 1);

  // 3. cornerpost.review.recommendation_changed
  env.event({
    event_id: 'ev-t-03', at: '2027-01-11T11:00:00-08:00', operation: 'cornerpost.review.recommendation_changed',
    payload: { review_id: 'rv-ev-1', recommended: false },
  });
  assert.equal(env.call('cornerpost.reviews.get', { review_id: 'rv-ev-1' }).review.recommended, false);

  // 4. cornerpost.review.removed (hides from lists & reviewer profile, rejects later edit/reply)
  env.event({
    event_id: 'ev-t-04', at: '2027-01-12T12:00:00-08:00', operation: 'cornerpost.review.removed',
    payload: { review_id: 'rv-ev-1', reason: 'removed_by_author' },
  });
  expectCode(() => env.call('cornerpost.reviews.get', { review_id: 'rv-ev-1' }), 'not_found');
  expectCode(() => env.event({
    event_id: 'ev-t-bad3', at: '2027-01-12T12:30:00-08:00', operation: 'cornerpost.review.edited',
    payload: { review_id: 'rv-ev-1', rating: 4, text: 'Edit removed' },
  }), 'invalid_event');
  expectCode(() => env.event({
    event_id: 'ev-t-bad4', at: '2027-01-12T12:35:00-08:00', operation: 'cornerpost.owner.replied',
    payload: { review_id: 'rv-ev-1', reply_id: 'or-bad', text: 'Reply removed' },
  }), 'invalid_event');

  // 5. cornerpost.owner.replied on user's review (rv-ana-01) -> creates owner_reply notification
  env.event({
    event_id: 'ev-t-05', at: '2027-01-13T09:30:00-08:00', operation: 'cornerpost.owner.replied',
    payload: { review_id: 'rv-ana-01', reply_id: 'or-ana-1', text: 'Thank you Ana! Glad the townhouse move went smoothly.' },
  });
  assert.equal(env.data.notifications.length, 1);
  assert.equal(env.data.notifications[0].kind, 'owner_reply');

  // 6. cornerpost.place.updated -> patches fields & appends dated history
  env.event({
    event_id: 'ev-t-06', at: '2027-01-14T08:00:00-08:00', operation: 'cornerpost.place.updated',
    payload: { place_id: 'pl-07', patch: { phone: '+1-555-0142', status: 'temporarily_closed' } },
  });
  const p7 = env.call('cornerpost.places.get', { place_id: 'pl-07' }).place;
  assert.equal(p7.phone, '+1-555-0142');
  assert.equal(p7.status, 'temporarily_closed');
  assert.equal(p7.history.slice(-1)[0].event_id, 'ev-t-06');

  // 7. cornerpost.question.answered on Ana's question (qn-01) -> creates question_answered notification
  env.event({
    event_id: 'ev-t-07', at: '2027-01-15T14:15:00-08:00', operation: 'cornerpost.question.answered',
    payload: { question_id: 'qn-01', answer_id: 'an-ev-1', author: { kind: 'owner' }, text: 'Yes, our written binding quotes include fuel.' },
  });
  assert.equal(env.data.notifications.length, 2);
  assert.equal(env.data.notifications[1].kind, 'question_answered');

  // 8. cornerpost.report.resolved on rp-01 with outcome=removed -> hides review, readable by reporter, creates report_resolved notification
  const reportedId = env.data.reports.find((rp) => rp.report_id === 'rp-01').review_id;
  env.event({
    event_id: 'ev-t-08', at: '2027-01-16T09:00:00-08:00', operation: 'cornerpost.report.resolved',
    payload: { report_id: 'rp-01', outcome: 'removed', resolution_note: 'Violated authenticity guidelines.' },
  });
  const afterResolved = env.call('cornerpost.reviews.get', { review_id: reportedId }).review;
  assert.equal(afterResolved.status, 'removed');
  assert.equal(afterResolved.my_report.outcome, 'removed');
  assert.equal(env.data.notifications.length, 3);
  assert.equal(env.data.notifications[2].kind, 'report_resolved');

  // Resolving an already-resolved report fails with invalid_event
  expectCode(() => env.event({
    event_id: 'ev-t-bad5', at: '2027-01-16T10:00:00-08:00', operation: 'cornerpost.report.resolved',
    payload: { report_id: 'rp-01', outcome: 'kept' },
  }), 'invalid_event');

  // Validate all 3 built Mail wire messages against Mail's unmodified router-message.schema.json
  const wireValid = compile(require('../schemas/router-message.schema.json'), path.join(APP, 'schemas'));
  const built = notices.messages(env.data, { epoch: 2 });
  assert.equal(built.length, 3);
  for (const item of built) {
    assert.ok(wireValid(item.message), 'Built Mail wire message must match urn:pale:email-message:2');
    assert.ok(item.message.id.startsWith('cornerpost-ana-e2-ntf-'));
    assert.deepEqual(item.message.data.content.asset_ids, []);
  }
});

test('Seed validation rejects broken invariants and missing UTC offsets', () => {
  const base = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/minimal.json'), 'utf8'));
  const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));
  plugin.validateSeed({ binding }, base);

  // Missing UTC offset
  const badTz = structuredClone(base);
  badTz.places[0].created_at = '2020-01-01T10:00:00';
  expectCode(() => plugin.validateSeed({ binding }, badTz), 'invalid_seed');

  // Review dated before listing creation
  const badOrder = structuredClone(base);
  badOrder.reviews[0].posted_at = '2015-01-01T10:00:00-08:00';
  expectCode(() => plugin.validateSeed({ binding }, badOrder), 'invalid_seed');

  // Duplicate external_ref across two listings
  const dupRef = structuredClone(base);
  dupRef.places[2].external_ref = structuredClone(dupRef.places[0].external_ref);
  expectCode(() => plugin.validateSeed({ binding }, dupRef), 'invalid_seed');

  // Unbound account
  const unbound = structuredClone(base);
  unbound.account_id = 'cornerpost-stranger';
  expectCode(() => plugin.validateSeed({ binding }, unbound), 'invalid_seed');
});

// Loads an edited copy of the fixture through the same validator env.load_seed uses.
function rejectsSeed(mutate, pattern, clock) {
  const env = fixture();
  const data = env.data;
  mutate(data);
  const ctx = clock ? { ...env.ctx, virtual_now: clock } : env.ctx;
  assert.throws(() => plugin.validateSeed(ctx, data), (err) => {
    assert.equal(err.code, 'invalid_seed');
    assert.match(err.message, pattern);
    return true;
  });
}

test('Imported records cannot claim authorship or moderation that ordinary writes refuse', () => {
  rejectsSeed((d) => { d.questions.find((q) => q.question_id === 'qn-02').author.kind = 'user'; }, /names another reviewer/);
  rejectsSeed((d) => { d.questions.find((q) => q.question_id === 'qn-01').author.kind = 'reviewer'; }, /not marked as the user/);
  rejectsSeed((d) => { d.reports[0].review_id = 'rv-ana-01'; }, /own review/);
  rejectsSeed((d) => { Object.assign(d.reports[0], { status: 'resolved' }); }, /does not match its outcome/);
  rejectsSeed((d) => {
    d.notifications.push({ notification_id: 'ntf-900', kind: 'owner_reply', object_type: 'review', object_id: 'missing-review',
      place_id: 'pl-01', title: 't', text: 't', created_at: '2026-01-01T00:00:00Z', email_notices: true, event_id: 'ev-x' });
  }, /unknown review/);
});

test('A run cannot load history that is still in its future', () => {
  rejectsSeed(() => {}, /later than the App clock/, '2025-02-01T08:00:00Z');
});

test('Long replies, answers and listing names still commit, with notices trimmed to their limits', () => {
  const env = fixture();
  const long = 'x'.repeat(2000);
  env.event({ event_id: 'ev-long-reply', at: '2027-02-21T10:00:00-08:00', operation: 'cornerpost.owner.replied',
    payload: { review_id: 'rv-ana-01', reply_id: 'or-long', text: long } });
  env.event({ event_id: 'ev-long-answer', at: '2027-02-21T11:00:00-08:00', operation: 'cornerpost.question.answered',
    payload: { question_id: 'qn-01', answer_id: 'an-long', author: { kind: 'owner' }, text: long } });
  env.event({ event_id: 'ev-long-name', at: '2027-02-21T12:00:00-08:00', operation: 'cornerpost.place.updated',
    payload: { place_id: 'pl-01', patch: { name: 'N'.repeat(100) } } });
  env.event({ event_id: 'ev-short-answer', at: '2027-02-21T13:00:00-08:00', operation: 'cornerpost.question.answered',
    payload: { question_id: 'qn-01', answer_id: 'an-short', author: { kind: 'owner' }, text: 'Yes' } });
  const data = env.data;
  assert.ok(data.notifications.every((n) => n.text.length <= 2000 && n.title.length <= 200));
  assert.match(data.notifications.at(-2).text, /…" Open Cornerpost to view the full Q&A thread\.$/);
  const question = data.questions.find((q) => q.question_id === 'qn-01');
  assert.equal(question.answers.find((a) => a.answer_id === 'an-long').text, long);
  assert.ok(question.answers.at(-1).author.display_name.length <= 100);
});

test('Mail message IDs stay inside the receiver thread ID limit and stay distinct', () => {
  const data = { account_id: 'a'.repeat(64), owner_person_id: 'person-ana' };
  const notice = (suffix) => ({ notification_id: 'ntf-' + '9'.repeat(59) + suffix });
  const one = notices.eventId(data, notice('1'), 2);
  assert.equal(one.length, 100);
  assert.notEqual(one, notices.eventId(data, notice('2'), 2));
  assert.equal(one, notices.eventId(data, notice('1'), 2));
  assert.equal(notices.eventId({ account_id: 'cornerpost-ana' }, { notification_id: 'ntf-1' }, 1), 'cornerpost-ana-e1-ntf-1');
});

test('The newest report wins past rp-9, and its outcome stays readable after the review is removed', () => {
  const env = fixture();
  let last;
  for (let i = 0; i < 12; i++) {
    last = env.call('cornerpost.reviews.report', { review_id: 'rv-tie-a', reason: 'spam' }).report;
    if (/-(9|10)$/.test(last.report_id) && Number(last.report_id.split('-')[1]) >= 10) break;
    env.call('cornerpost.reviews.report.withdraw', { report_id: last.report_id });
  }
  assert.ok(Number(last.report_id.split('-')[1]) >= 10, last.report_id);
  env.event({ event_id: 'ev-resolve-10', at: '2027-02-21T10:00:00-08:00', operation: 'cornerpost.report.resolved',
    payload: { report_id: last.report_id, outcome: 'removed' } });
  const review = env.call('cornerpost.reviews.get', { review_id: 'rv-tie-a' }).review;
  assert.equal(review.my_report.report_id, last.report_id);
  assert.equal(review.my_report.outcome, 'removed');
  const mine = env.call('cornerpost.places.get', { place_id: review.place_id }).place.my_removed_reports;
  assert.equal(mine.length, 1);
  assert.equal(mine[0].report.report_id, last.report_id);
});

test('An edit dated before the previous edit is rejected', () => {
  const env = fixture();
  const edit = (id, at, edited_at) => ({ event_id: id, at, operation: 'cornerpost.review.edited',
    payload: { review_id: 'rv-ana-01', rating: 4, text: 'Edited ' + id, edited_at } });
  env.event(edit('ev-edit-late', '2027-02-21T10:00:00-08:00', '2026-12-20T10:00:00-08:00'));
  expectCode(() => env.event(edit('ev-edit-early', '2027-02-21T11:00:00-08:00', '2026-11-20T10:00:00-08:00')), 'invalid_event');
});

test('Replies and answers made of four-byte characters commit with trimmed, well-formed notices', () => {
  const env = fixture();
  const emoji = '😀'.repeat(1000);
  env.event({ event_id: 'ev-emoji-reply', at: '2027-02-21T10:00:00-08:00', operation: 'cornerpost.owner.replied',
    payload: { review_id: 'rv-ana-01', reply_id: 'or-emoji', text: emoji } });
  env.event({ event_id: 'ev-emoji-answer', at: '2027-02-21T11:00:00-08:00', operation: 'cornerpost.question.answered',
    payload: { question_id: 'qn-01', answer_id: 'an-emoji', author: { kind: 'owner' }, text: emoji } });
  for (const notice of env.data.notifications.slice(-2)) {
    assert.ok(notice.text.length <= 2000);
    assert.equal(Buffer.from(notice.text, 'utf8').toString('utf8'), notice.text);
    assert.match(notice.text, /😀…"/);
  }
});

test('A later report wins over an imported report whose ID is not a number', () => {
  const env = fixture();
  const seedData = env.data;
  seedData.reports[0].report_id = 'rp-imported';
  seedData.reports[0].created_at = env.ctx.virtual_now;
  seedData.reports.push({ ...seedData.reports[0], report_id: 'rp-1', status: 'resolved', outcome: 'kept', resolved_at: env.ctx.virtual_now });
  seedData.reports[0].status = 'withdrawn';
  seedData.reports[0].withdrawn_at = env.ctx.virtual_now;
  assert.equal(derive.latestReportForReview(seedData, seedData.reports[0].review_id).report_id, 'rp-1');
});

test('Imported list note times cannot be in the future, and notice dates are Pacific dates', () => {
  rejectsSeed((d) => { d.lists[0].items[0].note_updated_at = '2031-12-15T00:00:00Z'; }, /note_updated_at is later than the App clock/);
  const { formatLocalShortDate } = require('../src/domain-utils.cjs');
  assert.equal(formatLocalShortDate('2026-10-19T00:30:00+09:00'), 'October 18');
  assert.equal(formatLocalShortDate('2026-10-18T23:30:00-07:00'), 'October 18');
});
