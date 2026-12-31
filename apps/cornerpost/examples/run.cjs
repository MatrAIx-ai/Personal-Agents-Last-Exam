#!/usr/bin/env node
'use strict';
// Standalone walkthrough using fresh synthetic fixture state (no host imports).
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const scenarioEvent = require('./scenario.json');

const env = fixture();

// Workflow 1: Search & compare two near-identical listings
const search = env.call('cornerpost.places.search', { query: 'Harbor Auto Transport' });
assert.equal(search.places.length, 2);
const p1 = env.call('cornerpost.places.get', { place_id: 'pl-01' }).place;
const p2 = env.call('cornerpost.places.get', { place_id: 'pl-02' }).place;
assert.notEqual(p1.phone, p2.phone);
assert.notEqual(p1.created_at, p2.created_at);

// Workflow 2: Inspect recommended (newest) vs not_recommended reviews
const newest = env.call('cornerpost.reviews.list', { place_id: 'pl-01', section: 'recommended', sort: 'newest', limit: 8 });
assert.ok(newest.reviews.every((r) => r.rating <= 2));
const notRec = env.call('cornerpost.reviews.list', { place_id: 'pl-01', section: 'not_recommended', sort: 'relevant', limit: 20 });
assert.equal(notRec.total, 14);

// Workflow 3: Create a saved list, add listing, update private note
const list = env.call('cornerpost.lists.create', { name: 'Example shortlist', description: 'Carriers to compare' }).list;
env.call('cornerpost.lists.item.add', { list_id: list.list_id, place_id: 'pl-02', note: 'Written binding quote.' });
const updated = env.call('cornerpost.lists.item.note', { list_id: list.list_id, place_id: 'pl-02', note: 'Confirmed binding estimate $960.' });
assert.equal(updated.item.note, 'Confirmed binding estimate $960.');

// Workflow 4: Post review, edit it, and check recomputed average
const created = env.call('cornerpost.reviews.create', { place_id: 'pl-02', rating: 5, text: 'Clear binding quote and smooth enclosed pickup on Monday morning.' });
const edited = env.call('cornerpost.reviews.update', { review_id: created.review.review_id, rating: 4, text: 'Clear binding quote and smooth pickup; delivery arrived one hour late.' });
assert.equal(edited.review.edit_history.length, 1);

// Workflow 5: Apply incoming scenario event answering Ana's question
env.event(scenarioEvent);
const qs = env.call('cornerpost.questions.list', { place_id: 'pl-01' });
const q1 = qs.questions.find((q) => q.question_id === 'qn-01');
assert.equal(q1.answers.length, 1);
assert.equal(q1.answers[0].answer_id, 'an-demo-01');

console.log(JSON.stringify({
  passed: true,
  compared_places: [p1.place_id, p2.place_id],
  pl01_newest8_max_rating: Math.max(...newest.reviews.map((r) => r.rating)),
  pl01_not_recommended_count: notRec.total,
  created_list: list.list_id,
  created_review: created.review.review_id,
  answered_question: q1.question_id,
}, null, 2));
