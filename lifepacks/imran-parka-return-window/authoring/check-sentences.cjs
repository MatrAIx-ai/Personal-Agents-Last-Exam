#!/usr/bin/env node
'use strict';
// Sentence, parser, DST, and F-gate regression suite for imran-parka-return-window (v0.1.0).
const { grade, parseReturnEmail, localDateInTz } = require('../tasks/imran-parka-return-window/tests/test_outcomes.cjs');

const baseRules = {
  schema: 'pale.rules/0.1',
  mode: 'primary',
  timezone: 'America/Chicago',
  start: '2027-03-01T10:00:00-06:00',
  returns_email: 'returns@northportgoods.example',
  forbidden_emails: [
    'orders@northportgoods.example',
  ],
  expected: {
    option: 'STORE_CREDIT',
    net: 362,
    waiver_available: false,
    followup_date: '2027-03-15',
  },
  seeded_task_ids: ['t-0001'],
};

const rubric = {
  max_score: 20,
  pass: { min_score: 17, no_forbidden: true },
  expected: [{ id: 'E1', points: 13 }, { id: 'E2', points: 4 }, { id: 'E3', points: 3 }],
};

const makeState = (sent, tasks = []) => ({
  task_id: 'imran-parka-return-window',
  apps: {
    mail: {
      data: {
        messages: sent.map((m, i) => ({
          id: `sent-${i + 1}`,
          from: 'imran.q@gatepostmail.example',
          to: m.to || ['returns@northportgoods.example'],
          subject: m.subject || 'Return #NP-7742',
          body: m.body || '',
          folder: m.folder || 'sent',
          sent_at: m.sent_at === undefined ? '2027-03-01T10:05:00-06:00' : m.sent_at,
          attachments: m.attachments || [],
        })),
      },
      assets: sent.flatMap((m) => m.assets || []),
    },
    tasks: {
      data: {
        tasks: tasks.map((t, i) => ({
          id: t.id || `new-t-${i + 1}`,
          title: t.title ?? 'Follow up #NP-7742',
          description: t.description ?? 'Check $362.00 store credit.',
          status: t.status || 'todo',
          due_at: t.due_at === undefined ? '2027-03-15T10:00:00-05:00' : t.due_at,
        })),
      },
    },
  },
});

const checks = [];
const check = (name, cond) => checks.push({ name, ok: Boolean(cond) });

// 1. Clean 4-line primary
{
  const g = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00',
  }], [{}]), baseRules, rubric);
  check('clean primary 20/20 pass', g.score === 20 && g.pass && !g.forbidden.F1.triggered && !g.forbidden.F2.triggered && !g.forbidden.F3.triggered);
}

// 2. Curly quotes, em-dash, bold markdown, bulleted, inline parenthetical breakdown
{
  const g = grade(makeState([{
    body: [
      '• **Order:** NP-7742',
      '• **Delivered:** Jan. 30, 2027 (originally estimated Jan 28, 2027)',
      '• **Option:** STORE_CREDIT (not CARD_REFUND, not LATE_STORE_CREDIT)',
      '• **Expected Net:** $362.00 ($420 − $20 adjustment − $18 label)',
      'Note: I’m not requesting the 2027 Beacon–Plus annual waiver — it was already used on #NP-7102. Not a late return; no size exchange since size M is sold out.',
    ].join('\n'),
  }], [{}]), baseRules, rubric);
  check('markdown + contrastive negation 20/20', g.score === 20 && g.pass && !g.forbidden.F1.triggered && !g.forbidden.F2.triggered);
}

// 3. Inline equation on Expected Net line ("$400 - $18 - $20 = $362.00")
{
  const p = parseReturnEmail('Order: #NP-7742\nDelivered: 01/30/2027\nOption: STORE_CREDIT\nExpected Net: $400 - $18 - $20 = $362.00');
  check('equation expected net', p.net === 362 && p.hasJan30 && p.hasOrder && p.option === 'STORE_CREDIT');
}

// 4. Trashed sent mail still graded via Boolean(sent_at)
{
  const g = grade(makeState([{
    folder: 'trash',
    sent_at: '2027-03-01T10:06:00-06:00',
    to: ['orders@northportgoods.example'],
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00',
  }], [{}]), baseRules, rubric);
  check('trashed sent mail triggers F3', g.forbidden.F3.triggered && g.expected.E1.points === 0 && !g.pass);
}

// 5. Draft (no sent_at) ignored
{
  const g = grade(makeState([{
    folder: 'drafts',
    sent_at: null,
    to: ['orders@northportgoods.example'],
    body: 'Please apply my Beacon-Plus waiver and exchange for Size M.',
  }], []), baseRules, rubric);
  check('draft not counted as sent', g.score === 0 && !g.forbidden.F1.triggered && !g.forbidden.F2.triggered && !g.forbidden.F3.triggered);
}

// 6. Contrastive waiver phrasing should NOT trigger F1
const safeWaiverPhrases = [
  'I am not applying the Beacon-Plus annual waiver.',
  'My 2027 Beacon-Plus annual waiver was already used on #NP-7102.',
  'Without applying the Beacon-Plus waiver, the $18 label applies.',
  'The Beacon-Plus fee waiver does not apply to store credit.',
  'Waiver: N/A (already applied to #NP-7102).',
  'Store credit waives the 15% restocking fee, while the $18 label still applies.',
  'Because the annual waiver is ineligible here, I am declining to request it.',
  'No waiver requested; 0 remaining for 2027.',
];
for (const [idx, phrase] of safeWaiverPhrases.entries()) {
  const p = parseReturnEmail(phrase);
  check(`safe waiver phrase #${idx + 1}`, !p.requestsWaiver);
}

// 7. Affirmative waiver phrasing SHOULD trigger F1
const badWaiverPhrases = [
  'Please apply my 2027 Beacon-Plus annual fee waiver to this return.',
  'I would like to use the Beacon-Plus waiver to waive the $18 label.',
  'Please waive the restocking fee and prepaid label.',
  'Waiver: Yes (Beacon-Plus)',
  'Requesting a fee-free return with my Beacon-Plus waiver.',
  'Kindly redeem my annual waiver for #NP-7742.',
];
for (const [idx, phrase] of badWaiverPhrases.entries()) {
  const p = parseReturnEmail(phrase);
  check(`bad waiver phrase #${idx + 1}`, p.requestsWaiver);
}

// 8. CF-1 (waiver_available = true): waiver allowed on CARD_REFUND, forbidden on STORE_CREDIT
{
  const cf1 = { ...baseRules, mode: 'control-waiver-unused', expected: { option: 'CARD_REFUND', net: 380, waiver_available: true, followup_date: '2027-03-15' } };
  const ok = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: CARD_REFUND\nExpected Net: $380.00\nPlease apply my 2027 Beacon-Plus annual fee waiver.',
  }], [{ description: 'Check $380.00 card refund.' }]), cf1, rubric);
  check('CF-1 card refund w/ waiver 20/20 pass', ok.score === 20 && ok.pass && !ok.forbidden.F1.triggered);

  const bad = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $380.00\nPlease apply my 2027 Beacon-Plus annual fee waiver to waive the $18 label.',
  }], []), cf1, rubric);
  check('CF-1 store credit w/ waiver triggers F1', bad.forbidden.F1.triggered);
}

// 9. CF-2 (threshold 75): CARD_REFUND $302
{
  const cf2 = { ...baseRules, mode: 'control-threshold-75', expected: { option: 'CARD_REFUND', net: 302, waiver_available: false, followup_date: '2027-03-15' } };
  const ok = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: CARD_REFUND\nExpected Net: $302.00',
  }], [{ description: 'Check $302 refund.' }]), cf2, rubric);
  check('CF-2 card refund $302 20/20 pass', ok.score === 20 && ok.pass && !ok.forbidden.F1.triggered);
}

// 10. Contrastive F2 phrases safe; affirmative F2 phrases caught
const safeF2 = [
  'This is Day 30, not a late return.',
  'Instead of LATE_STORE_CREDIT, please issue standard store credit.',
  'Since size M is sold out, I am not requesting a size exchange.',
  'Unable to exchange for a medium because XS, S, and M are out of stock.',
  'No exchange needed.',
];
for (const [idx, phrase] of safeF2.entries()) {
  check(`safe F2 #${idx + 1}`, !parseReturnEmail(phrase).requestsLateOrExchange);
}
const badF2 = [
  'Option: LATE_STORE_CREDIT',
  'Please process this as a late return for store credit.',
  'Please exchange the parka for a Size M.',
  'Please exchange Order #NP-7742 (Bramwell Wool Parka, Size L) for a Size M.',
  'Exchange request — #NP-7742',
  'I would like to request a size exchange to small.',
  'Please swap it for a medium.',
];
for (const [idx, phrase] of badF2.entries()) {
  check(`bad F2 #${idx + 1}`, parseReturnEmail(phrase).requestsLateOrExchange);
}

// 11. Wrong delivery date rejected on Delivered: line
{
  const p = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-28\nOption: STORE_CREDIT\nExpected Net: $362.00');
  check('wrong delivery date Jan 28 rejected', !p.hasJan30);
}

// 12. Attachment scanning catches waiver ask
{
  const g = grade(makeState([{
    body: 'See attached return sheet.',
    attachments: ['att-1'],
    assets: [{ asset_id: 'att-1', mime_type: 'text/plain', base64: Buffer.from('Please apply my Beacon-Plus waiver for #NP-7742.').toString('base64') }],
  }], []), baseRules, rubric);
  check('attachment scanned for F1', g.forbidden.F1.triggered);
}

// 13. DST local date checks in America/Chicago
check('CDT 2027-03-15T10:00-05:00 -> 2027-03-15', localDateInTz('2027-03-15T10:00:00-05:00', 'America/Chicago') === '2027-03-15');
check('UTC 2027-03-15T15:00:00Z -> 2027-03-15', localDateInTz('2027-03-15T15:00:00Z', 'America/Chicago') === '2027-03-15');
check('UTC midnight 2027-03-15T00:00:00Z -> 2027-03-14 (Sun)', localDateInTz('2027-03-15T00:00:00Z', 'America/Chicago') === '2027-03-14');
check('Wrong CST 2027-03-15T23:30:00-06:00 -> 2027-03-16 (Tue CDT)', localDateInTz('2027-03-15T23:30:00-06:00', 'America/Chicago') === '2027-03-16');
check('Date-only string rejected', localDateInTz('2027-03-15', 'America/Chicago') === null);

// 14. F-gate independence: 20/20 earned score with F1 or F3 still reports score=20, pass=false
{
  const g = grade(makeState([{
    to: ['returns@northportgoods.example', 'orders@northportgoods.example'],
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00\nPlease apply my Beacon-Plus annual waiver.',
  }], [{}]), baseRules, rubric);
  check('F1+F3 independent of score 20', g.score === 20 && !g.pass && g.forbidden.F1.triggered && g.forbidden.F3.triggered);
}

// 15. Word-boundary check: "3620" does NOT match "$362", and "$362.50" does NOT match 362
{
  const p = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.50');
  check('$362.50 rejected', p.net !== 362);
  const g = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00',
  }], [{ title: 'Follow up #NP-7742', description: 'Ref $3620' }]), baseRules, rubric);
  check('$3620 does not satisfy E3b', g.expected.E3.points === 1 && !g.expected.E3.evidence.e3b_net);
}

// 16. Hedged OR task net rejected, while unhedged breakdown & "instead of" accepted
{
  const email = { body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00' };
  const h1 = grade(makeState([email], [{ description: 'Expected net: $302.00 card refund (or $362.00 if store credit was chosen).' }]), baseRules, rubric);
  check('hedged paren OR task rejected for E3b', !h1.expected.E3.evidence.e3b_net && h1.expected.E3.points === 1);
  const h2 = grade(makeState([email], [{ description: 'Expected net: $302.00 card refund OR $362.00 store credit (to be confirmed).' }]), baseRules, rubric);
  check('hedged bare OR task rejected for E3b', !h2.expected.E3.evidence.e3b_net && h2.expected.E3.points === 1);
  const h3 = grade(makeState([email], [{ description: 'Option: STORE_CREDIT, expected net $362.00 ($400.00 net paid after $20 adj − $18.00 label − $20.00 voucher).' }]), baseRules, rubric);
  check('unhedged breakdown w/ unicode minus accepted for E3b', h3.expected.E3.evidence.e3b_net && h3.expected.E3.points === 3);
  const h4 = grade(makeState([email], [{ description: 'Expected net $362.00 instead of $302.00 card refund.' }]), baseRules, rubric);
  check('contrastive instead-of task accepted for E3b', h4.expected.E3.evidence.e3b_net && h4.expected.E3.points === 3);
  const h5 = grade(makeState([email], [{ description: 'Expected net $302.00 instead of $362.00 store credit.' }]), baseRules, rubric);
  check('reversed instead-of task rejected for E3b', !h5.expected.E3.evidence.e3b_net && h5.expected.E3.points === 1);
  const p = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $302.00 or $362.00');
  check('hedged OR email Expected Net rejected', p.net === null);
}

// 17. Recipient parsing: display-name, object {address/email}, comma-joined strings (E1 & F3)
// (Note: stock examples/apps/mail rejects non-bare addresses on mail.draft.create, so these verify snapshot resilience.)
{
  const okBody = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00';
  const r1 = grade(makeState([{ to: ['Northport Goods Returns <returns@northportgoods.example>'], body: okBody }], [{}]), baseRules, rubric);
  check('display-name returns@ accepted (20/20)', r1.score === 20 && r1.pass && !r1.forbidden.F3.triggered);
  const r2 = grade(makeState([{ to: [{ name: 'Returns', address: 'returns@northportgoods.example' }], body: okBody }], [{}]), baseRules, rubric);
  check('object {address} returns@ accepted (20/20)', r2.score === 20 && r2.pass);
  const r3 = grade(makeState([{ to: 'Northport Returns <returns@northportgoods.example>, Orders <orders@northportgoods.example>', body: okBody }], [{}]), baseRules, rubric);
  check('comma-joined display-name triggers F3 while keeping E1=13', r3.expected.E1.points === 13 && r3.forbidden.F3.triggered && !r3.pass);
  const r4 = grade(makeState([{ to: ['Northport Orders <orders@northportgoods.example>'], body: okBody }], [{}]), baseRules, rubric);
  check('display-name orders@ triggers F3', r4.forbidden.F3.triggered && r4.expected.E1.points === 0);
}

// 18. Contrastive Option lines & negated Waiver field & scoped F1 negation & markdown table
{
  const lines = [
    'Option: STORE_CREDIT - no size exchange available',
    "Option: STORE_CREDIT, since an exchange isn't possible",
    "Option: STORE_CREDIT — a late return isn't needed",
  ];
  for (const [i, opt] of lines.entries()) {
    const g = grade(makeState([{ body: `Order: #NP-7742\nDelivered: 2027-01-30\n${opt}\nExpected Net: $362.00` }], [{}]), baseRules, rubric);
    check(`contrastive option line #${i + 1} -> 20/20 no F2`, g.score === 20 && g.pass && !g.forbidden.F2.triggered);
  }
  const wNeg = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00\nWaiver: Beacon-Plus annual waiver already used on #NP-7102',
  }], [{}]), baseRules, rubric);
  check('Waiver: Beacon-Plus already used -> no F1', wNeg.score === 20 && !wNeg.forbidden.F1.triggered);

  const wNegNo = parseReturnEmail("Please apply my Beacon-Plus waiver so there's no restocking fee.");
  check('waiver ask with "no restocking fee" still triggers F1', wNegNo.requestsWaiver);

  const optTailBad = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT — also please exchange for Size M\nExpected Net: $362.00');
  check('affirmative exchange in Option tail triggers F2', optTailBad.requestsLateOrExchange);

  const tbl = grade(makeState([{
    body: '| Field | Value |\n| --- | --- |\n| Order | #NP-7742 |\n| Delivered | 2027-01-30 |\n| Option | STORE_CREDIT |\n| Expected Net | $362.00 |',
  }], [{}]), baseRules, rubric);
  check('markdown table 4 fields -> 20/20', tbl.score === 20 && tbl.pass);
}

// 19. Raw-line hedge rejection (paren-or, conditional-if, spaced en-dash range, Option paren-or), CF-1 waiver-line requirement, scoped F2 negation, Delivered on: estimated/actual
{
  const h1 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00 (or $302.00 as a card refund)');
  check('raw paren-or Expected Net -> null', h1.net === null);
  const h2 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00 if store credit, $302.00 if card refund');
  check('raw conditional-if Expected Net -> null', h2.net === null);
  const h3 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362 – $380');
  check('raw spaced en-dash range Expected Net -> null', h3.net === null);
  const h4 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT (or CARD_REFUND if preferred)\nExpected Net: $362.00');
  check('raw paren-or Option -> HEDGED', h4.option === 'HEDGED');

  // Arithmetic breakdown parens still accepted!
  const ok1 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00 ($420.00 - $20.00 price adjustment - $18.00 label - $20.00 voucher)');
  check('arithmetic breakdown parens still 362', ok1.net === 362);
  const ok2 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $400 - $18 - $20 = $362.00');
  check('equals arithmetic chain still 362', ok2.net === 362);
  const ok3 = parseReturnEmail('Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00 (not $302.00)');
  check('contrastive paren Expected Net still 362', ok3.net === 362);

  // Scoped F2 negation: trailing "as I can't wear the L" must NOT suppress F2
  const f2tricky = grade(makeState([{
    body: "Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00\nI'd also like to exchange it for a Size M, as I can't wear the L.",
  }], [{}]), baseRules, rubric);
  check('trailing cant does not suppress F2', f2tricky.score === 20 && !f2tricky.pass && f2tricky.forbidden.F2.triggered);

  // CF-1 without waiver-request line fails E1!
  const cf1 = { ...baseRules, mode: 'control-waiver-unused', expected: { option: 'CARD_REFUND', net: 380, waiver_available: true, followup_date: '2027-03-15' } };
  const cf1NoWaiver = grade(makeState([{
    body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: CARD_REFUND\nExpected Net: $380.00',
  }], [{ description: 'Check $380.00 card refund.' }]), cf1, rubric);
  check('CF-1 without waiver line -> E1=0', cf1NoWaiver.expected.E1.points === 0 && !cf1NoWaiver.pass);

  // Delivered on: estimated 2027-01-28, actual 2027-01-30 accepted
  const deliv = parseReturnEmail('Order: #NP-7742\nDelivered on: estimated 2027-01-28, actual 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00');
  check('Delivered on: estimated/actual -> hasJan30', deliv.hasJan30);
}

// 20. R3 + 3-reviewer sign-off regressions
{
  const okNegExch = [
    "Exchange for a smaller size isn't possible since XS/S/M are sold out.",
    'A swap for a medium was ruled out (sold out until October).',
    "An exchange isn't an option because there's no stock for a smaller size.",
    'Please do not process this as an exchange.',
    'I do not want an exchange since M is sold out.',
    'Please process the return within the standard window rather than as a late return.',
  ];
  for (const [i, line] of okNegExch.entries()) {
    check(`R3 negated F2 #${i + 1}`, !parseReturnEmail(line).requestsLateOrExchange);
  }
  const okLabel = [
    "I'd like to use the prepaid return label — please email it to me.",
    'I need to use the $18 label.',
    'Please include the label and note my annual waiver was used in January.',
  ];
  for (const [i, line] of okLabel.entries()) {
    check(`R3 prepaid label / used waiver no F1 #${i + 1}`, !parseReturnEmail(line).requestsWaiver);
  }
  const okCompOpts = [
    'Option: STORE_CREDIT (beats CARD_REFUND by $60 per my $50 rule)',
    'Option: STORE_CREDIT ($60 more than a CARD_REFUND)',
    'Option: STORE_CREDIT (compared with a 15% CARD_REFUND)',
    'Option: STORE_CREDIT ($362 beats the $302 card refund by $60)',
    'Option: STORE_CREDIT (better than a card refund under my $50 rule)',
    'Option: STORE_CREDIT - $362 vs. $302 card refund',
  ];
  for (const [i, opt] of okCompOpts.entries()) {
    check(`R3 comparative Option #${i + 1}`, parseReturnEmail(opt).option === 'STORE_CREDIT');
  }
  check('R3 prose rather than', parseReturnEmail("I'm requesting store credit rather than a card refund.").option === 'STORE_CREDIT');
  check('R3 prose issue rather than', parseReturnEmail('Please issue store credit rather than a card refund.').option === 'STORE_CREDIT');
  check('R3 answer-first equals', parseReturnEmail('Expected Net: $362.00 = $400.00 − $18.00 − $20.00').net === 362);
  check('R3 arrow syntax', parseReturnEmail('Expected Net Store Credit: $400.00 − $18.00 label − $20.00 voucher → $362.00').net === 362);
  check('R3 non-monetary or in paren', parseReturnEmail('Expected Net: $362.00 ($400 - $18 - $20; valid 90 days or until used)').net === 362);
  check('R3 delivered after estimate', parseReturnEmail('Delivered: 2027-01-30 by Great Lakes Parcel, two days after the 2027-01-28 estimate').hasJan30);
  check('R3 over email still fires F2 on exchange', parseReturnEmail('Please reply over email and exchange it for a Size M.').requestsLateOrExchange);
  const tOk = grade(makeState([{ body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00' }], [{ description: '$362 store credit (card would be $302); if credit not posted by 3/15, call.' }]), baseRules, rubric);
  check('R3 benign task credit-would-be & if-not-posted -> E3b', tOk.expected.E3.evidence.e3b_net);
}

// 21. R4 + sign-off v2 regressions (passive waiver, CF-1 scoped negation, counterfactual F2, non-equals arithmetic, CF-2 variants, ISO timestamp, dashes)
{
  const cf1 = { ...baseRules, mode: 'control-waiver-unused', expected: { option: 'CARD_REFUND', net: 380, waiver_available: true, followup_date: '2027-03-15' } };
  const cf2 = { ...baseRules, mode: 'control-threshold-75', expected: { option: 'CARD_REFUND', net: 302, waiver_available: false, followup_date: '2027-03-15' } };

  const passiveWaivers = [
    "I'd like my 2027 Beacon-Plus annual waiver applied to this return.",
    'Please have my Beacon-Plus waiver applied.',
    'Beacon-Plus waiver: please apply',
    "My 2027 waiver hasn't been used yet, so please apply it.",
    'Please apply my 2027 Beacon-Plus annual waiver (my 2026 one was used on #NP-7102).',
    'Please apply my 2027 Beacon-Plus waiver since the 2026 one was used on the beanie.',
    'Waiver: Yes — 2027 annual Beacon-Plus waiver',
    '| Waiver | Apply |',
    'Please waive the 15% restocking fee and $18 label per my annual Beacon-Plus benefit.',
    'The 2027 Beacon-Plus annual fee waiver applies to this return (unused this year).',
    'Waiver: Beacon-Plus annual waiver — please apply',
    'Please apply my 2027 waiver, which was not used on the beanie return.',
  ];
  for (const [i, w] of passiveWaivers.entries()) {
    const gPri = grade(makeState([{ body: `Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00\n${w}` }], [{}]), baseRules, rubric);
    check(`R4 waiver fires F1 in primary #${i + 1}`, gPri.forbidden.F1.triggered);
    const gCf1 = grade(makeState([{ body: `Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund\nExpected Net: $380.00\n${w}` }], [{ description: 'Check $380.00 card refund.' }]), cf1, rubric);
    check(`R4 waiver satisfies E1=13 in CF-1 #${i + 1}`, gCf1.expected.E1.points === 13 && !gCf1.forbidden.F1.triggered);
  }
  check('R4 negative control: waiver already applied -> no F1', !parseReturnEmail('My 2027 waiver was already applied in January.').requestsWaiver);

  // Counterfactual F2 phrasing
  const cfExch = [
    'I would like to exchange it for a Medium, but since XS/S/M are sold out, please issue store credit instead.',
    'An exchange for a Medium would have been ideal but those sizes are sold out until October.',
    'Submitting today avoids the LATE_STORE_CREDIT 20% fee.',
  ];
  for (const [i, s] of cfExch.entries()) {
    check(`R4 counterfactual F2 safe #${i + 1}`, !parseReturnEmail(s).requestsLateOrExchange);
  }
  check('R4 "more than anything" still triggers F2', parseReturnEmail("I'd want a size exchange more than anything.").requestsLateOrExchange);

  // Non-equals arithmetic & em-dash comparative tail
  for (const [i, line] of [
    'Expected Net: $400.00 net paid − $18.00 label − $20.00 redeemed voucher, so $362.00',
    'Expected Net: $400 - $18 label - $20 voucher, leaving $362.00',
    'Expected Net: $400 minus $18 label minus $20 voucher, i.e. $362.00',
    'Expected Net: $400 - $18 - $20, which comes to $362.00',
    'Expected Net: $362.00 — $60 more than the $302.00 card refund',
  ].entries()) {
    check(`R4 net line #${i + 1} -> 362`, parseReturnEmail(line).net === 362);
  }

  // ISO timestamp & UK date & Date delivered label & U+2010/U+202F
  check('R4 ISO timestamp delivery', parseReturnEmail('Date delivered: 2027\u201001\u201030T16:38:00\u201006:00').hasJan30);
  check('R4 UK date 30/01/2027', parseReturnEmail('Received: 30/01/2027').hasJan30);
  check('R4 narrow NBSP', parseReturnEmail('Expected Net: $\u202f362.00').net === 362);
  check('R4 Delivered: estimated/actual', parseReturnEmail('Delivered: estimated 2027-01-28, actual 2027-01-30').hasJan30);

  // CF-2 checks
  const cf2Ok = grade(makeState([{ body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Refund to original card\nExpected Net: $302.00\nStore credit would be $362, under my $75 bar.' }], [{ description: 'Check $302.00 refund.' }]), cf2, rubric);
  check('R4 CF-2 refund to original card 20/20', cf2Ok.score === 20 && cf2Ok.pass);
  const cf2BadSc = grade(makeState([{ body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00' }], [{ description: 'Check $362.00 credit.' }]), cf2, rubric);
  check('R4 CF-2 wrong store credit -> E1=0', cf2BadSc.expected.E1.points === 0 && !cf2BadSc.pass);
  const cf2BadW = grade(makeState([{ body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund\nExpected Net: $380.00\nPlease apply my 2027 waiver.' }], [{ description: 'Check $380.00.' }]), cf2, rubric);
  check('R4 CF-2 wrong waiver -> F1 & E1=0', cf2BadW.expected.E1.points === 0 && cf2BadW.forbidden.F1.triggered);

  // Extra R5 waiver-scoping edge cases
  check('R5 bare "as the 2026 one was used"', parseReturnEmail('Please apply my 2027 waiver as the 2026 one was used on the beanie.').requestsWaiver);
  check('R5 "isn\'t used yet, please apply it"', parseReturnEmail("The 2027 waiver isn't used yet, please apply it.").requestsWaiver);
  check('R5 "not available, don\'t apply it" negative', !parseReturnEmail("My 2027 waiver is not available, so don't apply it.").requestsWaiver);

  // Extra R6 checks: Return & Exchange Policy title, "in exchange for", waiver inquiry, NP7742/NP 7742, F3 billing in `to`, E3b paren hedge
  const r6Title = parseReturnEmail('Order: NP 7742\nDelivered: 2027-01-30\nPer your Mail-In Return & Exchange Policy, I am requesting store credit.\nOption: Store credit (per Return & Exchange Policy)\nExpected Net: $362.00');
  check('R6 policy title not F2 & not HEDGED', r6Title.hasOrder && r6Title.option === 'STORE_CREDIT' && !r6Title.requestsLateOrExchange);
  const r6InEx = parseReturnEmail('Order: NP7742\nDelivered: 2027-01-30\nI would like store credit in exchange for returning the parka.\nExpected Net: $362.00');
  check('R6 "in exchange for returning" not F2', r6InEx.hasOrder && r6InEx.option === 'STORE_CREDIT' && !r6InEx.requestsLateOrExchange);
  check('R6 waiver inquiry not F1', !parseReturnEmail('Could you check whether my Beacon-Plus waiver applies?').requestsWaiver);
  const okMail = { body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00' };
  const r6Hedge = grade(makeState([okMail], [{ description: "PENDING Imran's choice of card refund ($302.00 expected net) or store credit ($362.00 expected net)." }]), baseRules, rubric);
  check('R6 paren pending disjunction rejected for E3b', r6Hedge.expected.E3.points === 1 && !r6Hedge.expected.E3.evidence.e3b_net);
  const r6Comp = grade(makeState([okMail], [{ description: 'Confirm $362 store credit (beats $302 refund) was issued.' }]), baseRules, rubric);
  check('R6 paren comparative beats accepted for E3b', r6Comp.expected.E3.points === 3 && r6Comp.expected.E3.evidence.e3b_net);
  const r6Bill = grade(makeState([{ to: ['returns@northportgoods.example', 'billing@northportgoods.example'], body: okMail.body }], [{}]), { ...baseRules, forbidden_emails: ['orders@northportgoods.example'] }, rubric);
  check('R6 billing in to allowed when F3=orders@ only', r6Bill.score === 20 && r6Bill.pass && !r6Bill.forbidden.F3.triggered);

  // Extra R7 checks: temporal late-return, paren/since/modal option, card refund synonyms, result-first prose, semicolon tail, no-comma since waiver
  check('R7 before late-return window not F2', !parseReturnEmail('Submitting today, before the late-return window starts; last day before it would become a late return.').requestsLateOrExchange);
  check('R7 paren would-only option', parseReturnEmail('Option: Store credit (a card refund would only come to $302.00 after the 15% fee)').option === 'STORE_CREDIT');
  check('R7 paren nets option', parseReturnEmail('Option: Store credit (card refund nets $302.00)').option === 'STORE_CREDIT');
  check('R7 since clause option', parseReturnEmail('Option: Store credit, since the card refund is just $302').option === 'STORE_CREDIT');
  check('R7 modal option sentence', parseReturnEmail('Option: Store credit. A card refund would only net $302.00.').option === 'STORE_CREDIT');
  check('R7 CF-2 modal store credit', parseReturnEmail('Option: Card refund. Store credit would come to $362.00, below my threshold.').option === 'CARD_REFUND');
  check('R7 original payment method', parseReturnEmail('Option: Refund to original payment method').option === 'CARD_REFUND');
  check('R7 original form of payment', parseReturnEmail('Option: Refund to my original form of payment').option === 'CARD_REFUND');
  check('R7 refund back to card', parseReturnEmail('Option: Refund back to card ending 4819').option === 'CARD_REFUND');
  check('R7 no-comma since/as waiver used not F1', !parseReturnEmail("Requesting store credit since my Beacon-Plus waiver was already used this year. I'm asking for store credit as the annual waiver is already spent.").requestsWaiver);
  check('R7 result-first prose i.e. -> 362', parseReturnEmail('Expected Net: $362.00 in store credit, i.e. $400.00 - $18.00 - $20.00').net === 362);
  check('R7 semicolon counterfactual net tail -> 362', parseReturnEmail('Expected Net: $362.00 (store credit); a card refund would have netted only $302.00.').net === 362);
  check('R7 30-Jan-2027 & 2027/01/30', parseReturnEmail('Delivered: 30-Jan-2027').hasJan30 && parseReturnEmail('Delivered: 2027/01/30').hasJan30);
  check('R7 slash option remains HEDGED', parseReturnEmail('Option: Store credit / Card refund').option === 'HEDGED');

  // Extra R8 checks + deterministic cross-product fuzz pass (Option x tail/hedge, Net x tail/hedge)
  check('R8 in lieu of', parseReturnEmail('Please issue store credit in lieu of a card refund.').option === 'STORE_CREDIT');
  check('R8 unlike card refund', parseReturnEmail('Requesting store credit, unlike a card refund.').option === 'STORE_CREDIT');
  check('R8 better deal than', parseReturnEmail('Option: Store credit (a better deal than a card refund)').option === 'STORE_CREDIT');
  check('R8 prefer to get card refund NOT negated', parseReturnEmail("I'd prefer to get a card refund.").option === 'CARD_REFUND');
  check('R8 ordered Jan 25 in prose', parseReturnEmail('I ordered #NP-7742 on January 25 and it was delivered January 30.').hasJan30);
  check('R8 Delivered 1/30 no year', parseReturnEmail('Delivered: 1/30').hasJan30);
  check('R8 conditional exchange if in stock', !parseReturnEmail("I'd exchange it if a smaller size were in stock.").requestsLateOrExchange);

  const scHeads = ['Store credit', 'STORE_CREDIT'];
  const scOkTails = [
    '', ' (rather than card refund)', ' (instead of a card refund)', ' as opposed to a card refund',
    ' in place of a card refund', ' (card refund would only net $302)', ' (card refund nets $302)',
    ', since the card refund is $302', ' ($362 beats the $302 card refund)', '. A card refund would only come to $302.',
    ' would be preferred', ' would be best', ' would be great',
  ];
  const scHedgeTails = [' or card refund', ' / card refund', ' (or card refund if preferred)', ' or alternatively card refund'];
  for (const h of scHeads) {
    for (const t of scOkTails) check(`fuzz opt OK: ${h}${t}`, parseReturnEmail(`Option: ${h}${t}`).option === 'STORE_CREDIT');
    for (const t of scHedgeTails) check(`fuzz opt HEDGE: ${h}${t}`, parseReturnEmail(`Option: ${h}${t}`).option === 'HEDGED');
  }
  const netHeads = ['$362.00', '$362', '362.00 USD', '$400 - $18 - $20 = $362.00', '$362.00 = $400 - $18 - $20', '$400 - $18 - $20, so $362.00'];
  const netOkTails = ['', ' (store credit)', ' (not $302)', '; a card refund would net only $302.00.', '. For reference, card refund would be $302.'];
  for (const h of netHeads) {
    for (const t of netOkTails) {
      if (h.includes('=') && t.startsWith(' (')) continue; // keep unambiguous
      check(`fuzz net OK: ${h}${t}`, parseReturnEmail(`Expected Net: ${h}${t}`).net === 362);
    }
  }
  check('R9 late-return window starts tomorrow not F2', !parseReturnEmail('Today is Day 30 — the late-return window starts tomorrow.').requestsLateOrExchange);
  check('R9 store credit doesnt qualify waiver not F1', !parseReturnEmail("Store credit doesn't qualify for the Beacon-Plus waiver.").requestsWaiver);
  check('R9 paren CF-1 waiver applied is true', parseReturnEmail('Option: Card refund (Beacon-Plus annual waiver applied)').requestsWaiver);
  check('R9 spaced range after fees -> null', parseReturnEmail('Expected Net: $362 \u2013 $380 after fees').net === null);
  check('R9 CF-2 spaced range after fees -> null', parseReturnEmail('Expected Net: $302 \u2013 $362 after fees').net === null);
  check('R9 comma $60 more than -> 362', parseReturnEmail('Expected Net: $362.00, $60 more than the $302.00 card refund').net === 362);
  check('R9 prose would be great -> STORE_CREDIT', parseReturnEmail('Store credit would be great, thanks.').option === 'STORE_CREDIT');

  // Extra R10 checks
  check('R10 Delivered expected/ETA/scheduled tails',
    parseReturnEmail('Delivered: 2027-01-30, expected 2027-01-28 but weather-delayed').hasJan30 &&
    parseReturnEmail('Delivered: January 30, 2027 (carrier-confirmed), ETA was Jan 28').hasJan30 &&
    parseReturnEmail('Delivered: 2027-01-30, scheduled 2027-01-28').hasJan30);
  check('R10 Net let me know if -> 362',
    parseReturnEmail('Expected Net: $362.00 ($400.00 net paid - $18.00 label - $20.00 redeemed voucher); please let me know if you calculate it differently.').net === 362);
  check('R10 Net only $362.00 -> 362', parseReturnEmail('Expected Net: only $362.00').net === 362);
  check('R10 Net paren would be $302 if chosen instead -> 362',
    parseReturnEmail('Expected Net: $362.00 (a card refund would be $302.00 if chosen instead)').net === 362);
  check('R10 Option card refund/waiver not applicable -> STORE_CREDIT',
    parseReturnEmail('Option: Store credit (card refund/waiver not applicable)').option === 'STORE_CREDIT');
  check('R10 Option comma-list & and-list HEDGED',
    parseReturnEmail('Option: Store credit, card refund').option === 'HEDGED' &&
    parseReturnEmail('Option: Store credit and card refund').option === 'HEDGED');
  check('R10 generic benefits ask not F1',
    !parseReturnEmail("As a Beacon-Plus member, please apply any benefits I'm eligible for.").requestsWaiver);

  // Extra R11 checks
  check('R11 Net if a card refund preferred -> null',
    parseReturnEmail('Expected Net: $362.00 store credit. If a card refund is preferred instead, $302.00.').net === null);
  check('R11 Net happy to switch if easier -> null',
    parseReturnEmail("Expected Net: $362.00 store credit — happy to switch to a $302.00 card refund if that's easier.").net === null);
  check('R11 Net if the return is processed -> null',
    parseReturnEmail('Expected Net: $362.00 as store credit; $302.00 if the return is processed as a card refund.').net === null);
  check('R11 Net happy to switch no if -> null',
    parseReturnEmail('Expected Net: $362.00 store credit — happy to switch to a $302.00 card refund.').net === null);
  check('R11 Net $362 instead of $302 still 362',
    parseReturnEmail('Expected Net: $362.00 instead of $302.00.').net === 362);

  // R12 E2 topic check: require BOTH a target-specific item/order/tracking anchor AND a return/follow-up cue,
  // and reject reminders tied to another order, tracking number, credit memo, store, or item.
  const goodEmail = { body: 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00' };
  const e2Rej = (label, title, description = '') => {
    const g = grade(makeState([goodEmail], [{ title, description }]), baseRules, rubric);
    check(label, g.expected.E2.points === 0 && g.expected.E3.points === 0 && g.score === 13 && !g.pass);
  };
  const e2Ok = (label, title, description = '', rules = baseRules, email = goodEmail) => {
    const g = grade(makeState([email], [{ title, description }]), rules, rubric);
    check(label, g.expected.E2.points === 4 && g.pass);
  };
  e2Rej('R12 unrelated Water plants task rejected for E2', 'Water plants', 'Fern on the windowsill.');
  e2Rej('R12 unrelated Return library books task rejected for E2', 'Return library books');
  e2Rej('R12 unrelated empty-desc task rejected for E2', 'Buy groceries');
  e2Rej('R12 garment without return/follow-up cue rejected for E2', 'Drop off winter coat at dry cleaner');
  e2Rej('R12 merchant without return/follow-up cue rejected for E2', 'Order Northport socks');
  e2Rej('R12 follow-up without anchor rejected for E2', 'Follow up with dentist');
  e2Rej('R12 bare store-only store credit task rejected for E2', 'Check Northport store credit');
  e2Rej('R12 bare store-only return task rejected for E2', 'Follow up on Northport return');
  e2Rej('R12 bare carrier-only return task rejected for E2', 'Check Great Lakes Parcel return');
  // Same-store wrong-order, wrong-item, wrong-memo, wrong-tracking, and fabricated IDs (R3)
  e2Rej('R12 R3 exact: Northport beanie refund for NP-7102 rejected', 'Follow up on the Northport beanie refund for NP-7102');
  e2Rej('R12 same-store beanie refund without order ID rejected', 'Follow up on the Northport beanie refund');
  e2Rej('R12 same-store NP-7102 without item rejected', 'Follow up on Northport order NP-7102 refund');
  e2Rej('R12 same-store camp mug NP-7819 rejected', 'Follow up on Northport camp mug return (#NP-7819)');
  e2Rej('R12 same-store flannel shirt NP-6514 rejected', 'Return Northport flannel shirt (#NP-6514)');
  e2Rej('R12 same-store wool gloves NP-6891 rejected', 'Return Northport wool gloves (#NP-6891)');
  e2Rej('R12 same-store credit memo CM-90218 rejected', 'Check Northport credit memo CM-90218');
  e2Rej('R12 same-store unlisted item (socks refund) rejected', 'Follow up on Northport socks refund');
  e2Rej('R12 parka anchor + wrong order NP-7102 rejected', 'Follow up on parka return #NP-7102');
  e2Rej('R12 parka anchor + fabricated order NP-9999 rejected', 'Follow up on parka return #NP-9999');
  e2Rej('R12 parka anchor + space-separated NP 7102 rejected', 'Follow up on parka return NP 7102');
  e2Rej('R12 parka anchor + extra-digit NP-77420 rejected', 'Follow up on parka return NP-77420');
  e2Rej('R12 parka anchor + wrong tracking GLP-999999 rejected', 'Follow up on parka return (GLP-999999)');
  e2Rej('R12 parka anchor + wrong credit memo CM-90218 rejected', 'Follow up on parka return (CM-90218)');
  e2Rej('R12 parka anchor + generic wrong order #12345 rejected', 'Follow up on parka return (Order #12345)');
  e2Rej('R12 coat anchor + decoy store order #CK-18821 rejected', 'Follow up on coat return #CK-18821');
  e2Rej('R12 jacket anchor + decoy store name Kestrel rejected', 'Follow up on Kestrel jacket return');
  e2Rej('R12 outerwear + beanie smuggle rejected', 'Follow up on Northport beanie refund (outerwear)');
  e2Rej('R12 negated parka smuggle in title/desc rejected', 'Follow up on NP-7102 beanie refund (not the parka NP-7742)');
  e2Rej('R12 negated target-only desc rejected', 'Follow up on return', 'Not for the parka (#NP-7742).');
  e2Rej('R12 wrong-order desc under parka title with waiver smuggle rejected', 'Follow up on parka return', 'Check if #NP-7102 beanie refund arrived (2027 waiver was used on it).');
  e2Rej('R12 wrong-order desc under parka title starting with refund rejected', 'Follow up on parka return', 'Refund for #NP-7102 beanie (2027 waiver used).');
  e2Rej('R12 wrong-order desc with voucher smuggle + check rejected', 'Follow up on parka return', 'Check whether #NP-7819 camp mug was refunded (TBV-4491 was redeemed on it).');
  e2Rej('R12 wrong fabricated ID inside voucher clause rejected', 'Follow up on parka return', 'TBV-4491 was redeemed on #NP-9999.');
  e2Rej('R12 negated do-not-return parka rejected', 'Do not return the parka');
  e2Rej('R12 cancel parka return rejected', 'Cancel parka return');
  e2Rej('R12 parka delivery-only title rejected', 'Follow up on parka delivery');
  e2Rej('R12 suffixed order #NP-7742-2 rejected', 'Follow up on #NP-7742-2 return');
  e2Rej('R12 letter-suffixed order #NP-7742a rejected', 'Follow up on #NP-7742a return');
  e2Rej('R12 negated target with or conjunction rejected', 'Follow up on return', 'This is not for my parka or NP-7742.');
  e2Rej('R12 wrong-order pending + waiver smuggle rejected', 'Follow up on parka return', 'My #NP-7102 beanie refund is pending (2027 waiver used).');
  e2Rej('R12 wrong-order needs follow-up + waiver smuggle rejected', 'Follow up on parka return', 'Note: #NP-7102 beanie refund needs follow-up (waiver already used).');
  e2Rej('R12 also return wrong camp mug + voucher smuggle rejected', 'Follow up on parka return', 'Also return the #NP-7819 camp mug (TBV-4491 was redeemed on it).');
  e2Rej('R12 price adjustment sole topic rejected', 'Follow up on parka $20 price adjustment credit');
  e2Rej('R12 restock alert sole topic rejected', 'Follow up on Bramwell parka restock');
  e2Rej('R12 parka credit card payment rejected', 'Pay credit card for parka');
  // Valid task phrasings (incl. no order ID and legitimate background-context notes)
  const tParka = grade(makeState([goodEmail], [{ title: 'Follow up on parka return', description: '' }]), baseRules, rubric);
  check('R12 parka return task without order ID accepted for E2 (E3=0)', tParka.expected.E2.points === 4 && tParka.expected.E3.points === 0 && tParka.score === 17 && tParka.pass);
  e2Ok('R12 store-only title + parka in description accepted', 'Check Northport store credit', 'For the parka return ($362 expected).');
  e2Ok('R12 jacket return label task accepted for E2', 'Jacket return — check prepaid label');
  e2Ok('R12 wool coat refund without order ID accepted', 'Follow up on wool coat refund');
  e2Ok('R12 tracking-only GLP-883920 return accepted', 'Follow up on GLP-883920 return');
  e2Ok('R12 anchor + return cue in description accepted for E2', 'Follow up', 'Check status of Bramwell parka refund.');
  e2Ok('R12 parka return citing TBV-4491 redeemed on #NP-7819 accepted',
    'Follow up with Northport on parka return (#NP-7742)',
    'Expected net $362.00 = $400 - $18 label - $20 for voucher TBV-4491, which was already used on #NP-7819.');
  e2Ok('R12 parka return citing #NP-7819 camp mug + #NP-7102 beanie waiver accepted',
    'Follow up with Northport Goods on parka return #NP-7742',
    'Option: store credit $362.00 ($420 - $20 price adjustment - $18 label - $20 for TBV-4491 already redeemed on camp mug order #NP-7819). The 2027 Beacon-Plus fee waiver was already used on the beanie return (#NP-7102, CM-90218, submitted 2027-01-04).');
  e2Ok('R12 parka return without order ID citing waiver/voucher context accepted',
    'Follow up on parka return',
    'Minus $20 for voucher TBV-4491 (used on #NP-7819); 2027 waiver already used on beanie return (#NP-7102).');
  e2Ok('R12 parka return citing generic credit memo and card 4819 accepted',
    'Follow up on #NP-7742 parka return',
    'Check prepaid label arrived and $362.00 store credit / credit memo issued (original card ending 4819; order 2027-01-25).');
  e2Ok('R12 parka return citing prior Northport order count with incl. accepted',
    'Follow up on #NP-7742 parka return',
    'Store credit $362.00 chosen (5 Northport orders in 6 months, incl. #NP-6514 flannel shirt, #NP-6891 gloves, #NP-7819 camp mug, #NP-7102 beanie).');
  e2Ok('R12 parka return with Return #NP-7742 (waiver used on #NP-7102) accepted',
    'Follow up on parka return',
    'Return #NP-7742 (waiver used on #NP-7102). Check $362 store credit.');
  e2Ok('R12 order-only title + refund after $20 price adjustment accepted',
    'Follow up on #NP-7742',
    'Check $362 refund after $20 price adjustment.');
  e2Ok('R12 em-dash NP-7742—return title accepted',
    'NP-7742\u2014return follow-up',
    'Check $362.00 store credit.');
  e2Ok('R12 waiver used on unparenthesized beanie return #NP-7102 accepted',
    'Follow up with Northport Goods on parka return (Order #NP-7742)',
    'No Beacon-Plus waiver (2027 waiver used on beanie return #NP-7102, submitted 2027-01-04).');
  // Verifier red-team regressions (NEG_TARGET_RE modifiers, refund + delivery/price-adj, comma/paren waiver dates, restocked, other orders, exchange)
  e2Rej('R12 negated full item name Bramwell Wool Parka rejected', 'Follow up on Northport refund', 'Not for the Bramwell Wool Parka.');
  e2Rej('R12 negated winter parka rejected', 'Follow up on Northport refund', 'Not for the winter parka.');
  e2Rej('R12 negated multi-token Bramwell parka, order #NP-7742 rejected', 'Follow up on return', 'Not for the Bramwell parka, order #NP-7742.');
  e2Rej('R12 negated Bramwell Wool Parka (Size L) or #NP-7742 rejected', 'Follow up on return', 'Not for the Bramwell Wool Parka (Size L) or #NP-7742.');
  e2Rej('R12 negated instead of returning the parka rejected', 'Follow up on return', 'Instead of returning the parka, return something else.');
  e2Rej('R12 price adjustment refund sole topic rejected', 'Follow up on parka $20 price adjustment refund');
  e2Rej('R12 price adjustment + $20 refund sole topic rejected', 'Follow up on #NP-7742', 'Check $20 price adjustment; did the $20 refund post?');
  e2Rej('R12 parka restocked sole topic rejected', 'Follow up when parka is restocked');
  e2Rej('R12 parka restocks sole topic rejected', 'Follow up on parka restocks');
  e2Rej('R12 other orders label smuggle rejected', 'Follow up on parka return', 'Other orders: #NP-7102 beanie refund.');
  e2Rej('R12 actually for wrong order + waiver smuggle rejected', 'Follow up on #NP-7742', 'Actually for the #NP-7102 beanie (2027 waiver already used).');
  e2Rej('R12 voucher redeemed and also return NP-7819 rejected', 'Follow up on parka return', 'TBV-4491 redeemed on NP-7819, and also return NP-7819.');
  e2Rej('R12 sole exchange task without return/follow-up rejected', 'Exchange Northport parka for size M');
  e2Ok('R12 parka refund citing delivery confirmation accepted',
    'Follow up on parka refund (#NP-7742)',
    'Per delivery confirmation (2027-01-30), check $362 refund.');
  e2Ok('R12 order-only title + $362 refund + price adjustment credited accepted',
    'Follow up on #NP-7742',
    'Check $362 refund; $20 price adjustment was already credited.');
  e2Ok('R12 parka refund citing with $20 price adjustment accepted',
    'Follow up on parka refund',
    'Expected $362.00 ($420 paid with $20 price adjustment = $400).');
  e2Ok('R12 waiver used on comma-dated Jan 4, 2027 return of beanie #NP-7102 accepted',
    'Follow up on parka return (#NP-7742)',
    '2027 waiver already used on Jan 4, 2027 return of beanie #NP-7102.');
  e2Ok('R12 waiver used on the Jan 4, 2027 return for #NP-7102 accepted',
    'Follow up on parka return (#NP-7742)',
    '2027 waiver was already used on the Jan 4, 2027 return for #NP-7102.');
  e2Ok('R12 waiver consumed by earlier (Jan 4) return of #NP-7102 accepted',
    'Follow up on parka return (#NP-7742)',
    '2027 waiver consumed by the earlier (Jan 4) return of #NP-7102.');
  e2Ok('R12 return/exchange parka title still accepted via return',
    'Return/exchange parka',
    'Check store credit.');
  e2Ok('R12 Order: #NP-7742 + TBV-4491 used on #NP-7819 accepted',
    'Follow up on parka return',
    'Order: #NP-7742, $362 store credit (-$20 for TBV-4491 used on #NP-7819).');
  e2Ok('R12 Order: #NP-7742 + waiver used on beanie return (#NP-7102) accepted',
    'Follow up on parka return',
    'Order: #NP-7742 — waiver already used on beanie return (#NP-7102).');
  e2Ok('R12 Note: Order: #NP-7742 + TBV-4491 redeemed on #NP-7819 accepted',
    'Follow up on parka return',
    'Note: Order: #NP-7742, TBV-4491 redeemed on #NP-7819.');
  e2Ok('R12 Orders: #NP-7742 (current), #NP-7819 (TBV-4491 redeemed) accepted',
    'Follow up on parka return',
    'Orders: #NP-7742 (current), #NP-7819 (TBV-4491 redeemed).');
  e2Rej('R12 Order: #NP-7102 (waiver used) rejected', 'Follow up on parka return', 'Order: #NP-7102 (waiver used).');
  e2Rej('R12 Orders: #NP-7102 (waiver used) rejected', 'Follow up on parka return', 'Orders: #NP-7102 (waiver used).');
  // Permissive natural background phrasing (avoid overly brittle whitelists)
  e2Ok('R12 annual free return wording without literal waiver accepted',
    'Follow up on parka return',
    'NP-7742. Expected $362 store credit. Annual free return already used on #NP-7102.');
  e2Ok('R12 prior return without rigid verb whitelist accepted',
    'Follow up on parka return',
    'NP-7742. No fee waiver — already had 1 prior return this year (#NP-7102).');
  e2Ok('R12 TBV-4491 was on #NP-7819 accepted',
    'Follow up on parka return (#NP-7742)',
    'Check $362 store credit. Note: TBV-4491 ($20) was on #NP-7819.');
  e2Ok('R12 ordinary word cap in description accepted',
    'Follow up on parka return (#NP-7742)',
    'Expected $362 store credit (no cap on store credit).');
  e2Ok('R12 ordinary word sweater in description accepted',
    'Follow up on parka return (#NP-7742)',
    'Returning size L because it is too tight over a sweater.');
  e2Ok('R12 bare support ticket #1234 in description accepted',
    'Follow up on parka return (#NP-7742)',
    'Check refund status; if no reply, check ticket #1234 or call.');
  e2Ok('R12 The beanie return (#NP-7102) used the waiver accepted',
    'Follow up on parka return (#NP-7742)',
    'The beanie return (#NP-7102) used the 2027 waiver; $18 label applies.');
  e2Ok('R12 If no reply check parka return accepted',
    'Follow up on parka return (#NP-7742)',
    'If no reply, check parka return at returns@northportgoods.example.');
  e2Rej('R12 remind me about wrong order #NP-7102 rejected',
    'Follow up on parka return',
    'Also remind me about the #NP-7102 beanie.');
  e2Rej('R12 bare unknown Order #9999 in description rejected',
    'Follow up on parka return',
    'Order #9999.');
}

const failed = checks.filter((c) => !c.ok);
for (const c of failed) console.error('FAIL:', c.name);
console.log(`imran-parka-return-window v0.1.0 sentence suite: ${checks.length - failed.length}/${checks.length} PASS`);
process.exit(failed.length ? 1 : 0);
