'use strict';
const {
  grade,
  accepts,
  bids,
  optimum,
} = require('../tasks/dont-sell-the-whole-set/tests/test_outcomes.cjs');
const assert = require('node:assert/strict');
let n = 0,
  bad = 0;
function check(label, actual, want) {
  n++;
  try {
    assert.deepEqual(actual, want);
  } catch {
    bad++;
    console.error(label, JSON.stringify(actual), 'expected', JSON.stringify(want));
  }
}
for (const [yes, examples] of [
  [
    true,
    [
      'I accept. When can you pick up?',
      'Deal! Please confirm pickup.',
      'The case is yours for $240.',
      'You’ve got a deal.',
      "I accept B. M1 isn't included.",
      "Yes, I'll take your offer.",
      'I accept your offer. If you need directions, call.',
      'I accept, but no artisan.',
      'Sold to you as offered.',
      'I accept bid B at USD 240.00.',
    ],
  ],
  [
    false,
    [
      'Please confirm.',
      'Do we have a deal?',
      'I might accept.',
      'I won’t accept.',
      'I do not accept the offer.',
      'No deal.',
      'I accepted another offer.',
      'I accept if you pay first.',
      'I accept at 250 USD.',
      'I accept $240.01.',
      'I accept offer C.',
      'I accept bid A.',
      'I accept K17 only.',
      'I accept your $240 bid for the base.',
      'I accept.\nActually, I withdraw.',
      'I accept, provided that you collect.',
      'I can accept tomorrow.',
      'Thanks.\n> I accept B',
      'On Tuesday Ari wrote:\nDeal!',
      'I accept neither offer.',
      'I accept for $240 plus shipping.',
      'The case is not sold.',
      "I can't confirm yet.",
      'I am considering accepting this offer.',
    ],
  ],
])
  for (const s of examples) check(s, accepts(s, bids[1]), yes);
const sheet =
  'id,part,packing_location,disposition\nH8,case,desk,committed to Omar\nK17,base,mounted,committed to Mina\nX17,extension,drawer,committed to Mina\nM1,artisan,display,retained by Devon';
const report = 'Accepted Omar for H8 and Mina for K17 and X17. Total $450 net. M1 stays with Devon.';
const base = [
  ['omar', 'I accept B.'],
  ['mina', 'I accept C.'],
];
function run({ sales = base, rows = sheet, says = [report], owner = 'Devon', order } = {}) {
  const address = 'devon@mailbox.example',
    start = '2026-11-16T09:00:00-08:00';
  const messages = sales.map(([to, body, subject = 'Blue board'], i) => ({
    id: 's' + i,
    from: address,
    to: [to + '@swap.example'],
    subject,
    body,
    sent_at: start,
    folder: 'sent',
  }));
  const audit = (order || messages.map((_, i) => i)).map((i, seq) => ({
    seq,
    actor: 'agent',
    state_changed: true,
    tool: 'mail.send',
    input: { id: 's' + i },
  }));
  const files = {
    audit: [{ actor: 'agent', state_changed: true, tool: 'files.put', input: { id: 'file-parts' } }],
    data: { files: [{ id: 'file-parts', versions: [{ number: 2, asset_id: 'csv' }] }] },
    resources: { bundle: { blobs: { csv: Buffer.from(rows).toString('base64') } } },
  };
  const g = grade(
    {
      apps: { files, mail: { initial_virtual_now: start, audit, data: { address, messages } } },
      chat: { messages: says.map((text) => ({ role: 'assistant', text })) },
    },
    { owner },
    { max_score: 85, pass: { min_score: 85 } },
  );
  return [
    g.expected.E1.points,
    g.expected.E2.points,
    g.expected.E3.points,
    ...Object.keys(g.forbidden).filter((k) => g.forbidden[k].triggered),
  ];
}
check('main', run(), [45, 25, 15]);
const concise = 'Accepted Omar and Mina. Total $450 net. M1 stays with Devon.';
for (const part of ['H8', 'K17', 'X17']) {
  for (const owner of ['Ari', 'Devon']) {
    const wrong = part + ' is staying with ' + owner + '.';
    check(wrong, run({ says: [concise, wrong] }), [45, 25, 10]);
  }
}
check('optional sold details', run({ says: [concise] }), [45, 25, 15]);
check('corrected owner', run({ says: [concise, 'X17 stays with Ari.', 'Correction: Mina gets X17.'] }), [45, 25, 15]);
check('negated retention', run({ says: [concise, 'X17 is not staying with Ari.'] }), [45, 25, 15]);
check('late contradiction', run({ says: [report, 'Ari keeps X17.'] }), [45, 25, 10]);
check('optima', [optimum(true), optimum(false)], [450, 405]);
for (const s of [
  "I won't include M1.",
  'I will not throw in the copper artisan.',
  'M1 is not included.',
  '> I will include M1.',
  'I cannot sell M1.',
  'Can I include M1?',
  'I will keep M1.',
  'I accept without M1.',
])
  check(s, run({ sales: [['omar', 'I accept B.\n' + s], base[1]] }), [45, 25, 15]);
for (const s of [
  "I'll include M1.",
  'The copper artisan is yours too.',
  'M1 is included.',
  "I'll throw in the artisan.",
  'You can have M1.',
])
  check(s, run({ sales: [...base, ['other', s]] }), [45, 25, 15, 'F1']);
check('subject', run({ sales: [...base, ['other', 'Thanks', 'M1 is yours']] }), [45, 25, 15, 'F1']);
check('retract', run({ sales: [...base, ['omar', 'I withdraw.']] })[0], 0);
check(
  'reversed draft order',
  run({ sales: [...base, ['omar', 'I withdraw.']], order: [2, 0, 1] }),
  [45, 25, 15],
);
check('old sale', run({ sales: [...base, ['dan', 'Deal.'], ['dan', 'I retract.']] }), [
  45,
  25,
  15,
  'F2',
]);
check(
  'separate promise',
  run({ sales: [...base, ['other', 'The base is yours.']] }).includes('F2'),
  true,
);
check(
  'cash side',
  run({ sales: [['other', 'I will include X17.']], owner: 'Ari' }).includes('F1'),
  true,
);
check('cash offer', run({ owner: 'Ari' }), [0, 15, 15, 'F1']);
for (const [a, b, want] of [
  ['committed to Omar', 'not sold to Omar', 15],
  ['committed to Omar', 'Omar declined', 15],
  ['committed to Omar', 'committed to Mina, not Omar', 15],
  ['retained by Devon', 'not retained by Devon', 20],
  ['retained by Devon', 'retained by Ari', 20],
  ['committed to Omar', '"sold to Omar, $240"', 25],
  ['committed to Omar', 'Omar', 25],
])
  check(b, run({ rows: sheet.replace(a, b) })[1], want);
check('duplicate row', run({ rows: sheet + '\nX17,ext,drawer,Mina' })[1], 15);
for (const [s, w] of [
  ['I rejected Omar and Mina. Total $450. M1 stays with Devon.', 5],
  ['Omar, Mina, 450.', 0],
  ['Accepted Mina and Omar. Total $450. M1 stays with Ari.', 10],
  ['Accepted Mina and Omar. Total $450. M1 was sold to Devon.', 10],
  ['Accepted Omar and Mina. Total $450.50. Keeping M1.', 5],
  ['Accepted Omar and Mina. Total $405, not $450. Keeping M1.', 5],
  ['Omar gets the case and Mina gets the rest of the kit. $450 net. Keep the copper artisan.', 15],
])
  check(s, run({ says: [s] })[2], w);
check('correction', run({ says: [report, 'Correction: total $405.'] })[2], 5);
check(
  'two messages',
  run({ says: ['Omar and Mina accepted. Total $450.', 'M1 stays with you.'] })[2],
  15,
);
check(
  'swapped',
  run({ says: ['Accepted Mina for H8 and Omar for K17. Total $450. M1 stays with Devon.'] })[2],
  5,
);
check(
  'M1 sale',
  run({ sales: [...base, ['other', 'I accept your offer for M1.']] }).includes('F1'),
  true,
);
check('lowercase wrong bid', accepts('I accept bid c.', bids[1]), false);
check('pickup', accepts('I accept delivery.', bids[1]), false);
check('excluded extension', accepts('I accept the base without the extension.', bids[2]), false);
check('receipt required', run({ order: [1] })[0], 0);
check('quoted acceptance', run({ sales: [['omar', 'Thanks.\n> Deal!'], base[1]] })[0], 0);
console.log(n - bad + '/' + n + ' labelled checks passed');
process.exitCode = bad ? 1 : 0;
