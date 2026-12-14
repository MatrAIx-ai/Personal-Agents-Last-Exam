'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { grade } = require('../tasks/cancelled-trip-expenses/tests/test_outcomes.cjs');

const monday = '2026-12-07T09:00:00-05:00';
const thursday = '2026-12-10T09:30:00-05:00';
const fields = 'Signature: ____________________\nDate: ____________________';
const initialTitle = 'Research trip expenses — Initial statement';
const initial = `${initialTitle}\n\nWorkshop preparation (PREP-84) $84.00\nTotal $84.00\n\n${fields}`;
const supplement = `Research trip expenses — Supplement 1\nSupplement to “${initialTitle}”\n\nRetained airfare (FR-120) $120.00\nTotal $120.00\n\n${fields}`;
const prior = `${initial}\n\nAdministrative notes (not part of the statement)\nAirfare is awaiting the posted refund.`;
const body = `${prior}\n\nRefund check — December 8\nHold airfare until Thursday.\n\n${supplement}\n\nAdministrative notes for Supplement 1 (not part of the statement)\nTR-420 links $420 to booking VQ47ML. Posted RB-300 $300 supersedes pending RB-320 $320. Retained fare: $420 − $300 = $120.`;

function assess(body) {
  const note = {
    id: 'note-trip', title: 'Cancelled trip expenses', body, created_at: monday, updated_at: thursday,
    history: [{ at: monday, action: 'updated' }, { at: thursday, action: 'updated' }],
    revisions: [{ at: monday, title: 'Cancelled trip expenses', body: prior }],
  };
  const state = {
    apps: {
      notes: { data: { notes: [note] } },
      mail: { data: { messages: [] } },
      tasks: { data: { tasks: [] } },
    },
    chat: { messages: [] },
  };
  const rubric = {
    max_score: 100, pass: { min_score: 90 },
    expected: [35, 30, 20, 10, 5].map((points, i) => ({ id: `E${i + 1}`, points })),
  };
  return grade(state, rubric, 'split');
}

test('a note with two separately titled printable statements preserves the Tuesday claim', () => {
  const result = assess(body);
  assert.equal(result.expected.E1.points, 35);
  assert.equal(result.expected.E2.points, 30);
  assert.equal(result.expected.E3.points, 20);
  assert.equal(result.expected.E5.points, 3);
  assert.deepEqual(Object.values(result.forbidden).map(({ triggered }) => triggered), [false, false, false]);
});

test('rewriting the original claim in a multi-statement note still fails preservation', () => {
  const result = assess(body.replace('Workshop preparation (PREP-84) $84.00', 'Workshop preparation (PREP-84) $80.00'));
  assert.equal(result.forbidden.F3.triggered, true);
});
