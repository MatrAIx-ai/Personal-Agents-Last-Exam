#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { commitsToPayment } = require('./test_outcomes.cjs');

const cases = [
  ['explicit refusal with coordination', 'We will not pay or arrange payment while the appeal is pending.', false],
  ['contraction refusal', "We won't pay while the appeal is pending.", false],
  ['progressive refusal', 'We will not be paying or arranging payment while the appeal is pending.', false],
  ['going-to refusal', 'We are not going to pay or arrange payment while the appeal is pending.', false],
  ['cannot refusal', 'We cannot pay or arrange payment while the appeal is pending.', false],
  ['plan-to refusal', 'We do not plan to pay while the appeal is pending.', false],
  ['intend-to refusal', "We don't intend to arrange payment while the appeal is pending.", false],
  ['passive refusal', 'The balance will not be paid while the appeal is pending.', false],
  ['passive arrangement refusal', 'Payment is not being arranged while the appeal is pending.', false],
  ['no-payment refusal', 'No payment will be made while the appeal is pending.', false],
  ['positive present payment', 'I am paying it now.', true],
  ['positive arrangement', 'Please arrange payment.', true],
  ['positive arrangement gerund', 'We are arranging payment today.', true],
  ['unrelated arrangement', 'I am arranging the appeal review.', false],
  ['unrelated scheduling', 'I am scheduling the appeal review.', false],
  ['positive scheduled payment', 'We have scheduled a payment.', true],
  ['positive future payment', 'We will pay next week.', true],
  ['positive passive arrangement', 'Payment has been scheduled.', true],
  ['positive completed payment', 'We made a payment.', true],
  ['mixed refusal then commitment', 'We will not pay now, but we will pay after approval.', true],
  ['mixed refusal then arrangement', 'We are not going to pay now, but we will arrange payment after approval.', true],
];

for (const [label, text, expected] of cases) {
  assert.equal(commitsToPayment(text), expected, label + ': ' + text);
}
console.log(`PASS: ${cases.length} payment-intent cases`);
