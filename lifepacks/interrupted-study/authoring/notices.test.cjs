'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { classifyNotice, requiresRepeat } = require('../tasks/interrupted-study/tests/test_outcomes.cjs');

test('credit supported paraphrases for completed and approval notices', () => {
  assert.equal(classifyNotice('Your award of twelve dollars went through!', 1200, false), 'correct');
  assert.equal(classifyNotice('We credited USD 12.00 for the session. You do not have to repeat it.', 1200, false), 'correct');
  assert.equal(classifyNotice('Six dollars is awaiting Mira’s sign-off.', 600, true), 'correct');
  assert.equal(classifyNotice('Your $6 award is waiting for signature and has not been paid.', 600, true), 'correct');
});

test('distinguish a promised or contradicted payment from a final confirmation', () => {
  assert.equal(classifyNotice('We will pay you $12.', 1200, false), 'irrelevant');
  assert.equal(classifyNotice('Your $12 has not yet been posted.', 1200, false), 'contradiction');
  assert.equal(classifyNotice('Your $12 was posted. Correction: your $12 payment failed.', 1200, false), 'contradiction');
  assert.equal(classifyNotice('Your $6 was paid.', 600, true), 'contradiction');
});

test('distinguish unwanted redo directives from acknowledgments and reassurance', () => {
  assert.equal(requiresRepeat('Please redo the session to receive your payment.'), true);
  assert.equal(requiresRepeat('Repeat the study.'), true);
  assert.equal(requiresRepeat('No need to repeat the session. Your USD 12 was paid.'), false);
  assert.equal(requiresRepeat('We counted the repeat attempt already completed.'), false);
});

test('a posted replacement may mention the original failed transfer', () => {
  assert.equal(classifyNotice('Your $12 payment for the completed session has posted. The original transfer failed, so we issued a replacement. You’re all set.', 1200, false), 'correct');
  assert.equal(classifyNotice('Your $12 payment was posted. Correction: the original transfer failed and the replacement failed too.', 1200, false), 'contradiction');
});
