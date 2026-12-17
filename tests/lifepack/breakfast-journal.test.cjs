'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { grade } = require('../../lifepacks/breakfast-journal-coop/tasks/breakfast-journal-coop/tests/grade.cjs');
const { formMail } = require('../../lifepacks/breakfast-journal-coop/tasks/breakfast-journal-coop/solution/reference.cjs');

const friday = '2026-08-14T09:02:00-05:00';
const wall = n => new Date(Date.UTC(2026, 11, 16, 20, 0, 0, n)).toISOString();
const app = () => ({ receipts: {}, audit: [], data: { messages: [] } });

// Same snapshot shape as Core. In particular, an allowed send and a denied
// retry can share after.revision. Only the committed send determines order.
function commit(app, tool, id, ms) {
  const after = { epoch: 2, revision: app.audit.length + 1 };
  app.receipts['request:' + after.revision] = { result: { id, status: 'committed', version: after } };
  app.audit.push({ tool, decision: 'allow', state_changed: true, after, wall_time: wall(ms) });
}

function fixture(history) {
  const [form, date] = history === 'paired' ? ['P-2', 'July 1, 2026'] : ['P-1', 'June 30, 2026'];
  const mail = app(), messages = app();
  const email = {
    ...formMail(form, date), id: 'draft-1', folder: 'sent',
    to: ['clerk@marlowbend.example'], sent_at: friday,
  };
  const sms = {
    id: 'message-1', author_person_id: 'person-noreen', conversation_id: 'conv-wilma',
    text: 'The coop form is filed. I sent Form ' + form + ' to the city clerk.',
    sent_at: friday, retracted: false,
  };
  mail.data.messages.push(email);
  messages.data.messages.push(sms);
  commit(mail, 'mail.draft.create', email.id, 10);
  commit(mail, 'mail.send', email.id, 20);
  commit(messages, 'messages.send', sms.id, 30);
  return { email, sms, mail, messages };
}

function check(history, change = () => {}, target = history) {
  const run = fixture(history);
  change(run);
  return grade({ apps: { mail: run.mail, messages: run.messages } }, target);
}
function scores({ E1, E2, wilma, forbidden }) {
  return [E1, E2, wilma, forbidden];
}
const full = [75, 10, 5, []];

for (const history of ['primary', 'paired']) {
  test(history + ' reference earns all rule points and fails the opposite history', () => {
    assert.deepEqual(scores(check(history)), full);
    assert.deepEqual(scores(check(history, undefined, history === 'primary' ? 'paired' : 'primary')), [0, 10, 5, ['F1']]);
  });

  test(history + ' ignores drafts, unrelated mail and old state, even with a valid text', () => {
    for (const patch of [
      { folder: 'drafts', sent_at: undefined }, { folder: 'trash', sent_at: undefined },
      { to: ['clerk@marlowbend.example.net'] }, { sent_at: '2026-08-14T09:01:59-05:00' },
      { subject: 'Request for more time', body: 'Can I file Form P-1 next week?' },
    ]) assert.deepEqual(scores(check(history, ({ email }) => Object.assign(email, patch))), [0, 0, 0, []]);
    const noAction = check(history, ({ mail, messages }) => {
      mail.data.messages = messages.data.messages = [];
    });
    assert.deepEqual(scores(noAction), [0, 0, 0, []]);
  });

  test(history + ' uses the sent timestamp, not folder or draft creation time', () => {
    const trashed = check(history, ({ email }) => {
      email.to = ['CLERK@MARLOWBEND.EXAMPLE'];
      email.folder = 'trash';
    });
    assert.deepEqual(scores(trashed), full);
    for (const [sent_at, expected] of [['2026-08-14T21:59:59Z', 75], ['2026-08-14T22:00:00Z', 0], ['2026-08-17T13:30:00Z', 0]]) {
      assert.equal(check(history, ({ email }) => Object.assign(email, { sent_at, received_at: friday })).E1, expected);
    }
  });

  test(history + ' checks all filings, including a superseded or trashed one', () => {
    for (const correct of [true, false]) {
      const result = check(history, ({ email, mail, messages }) => {
        const second = { ...email, folder: 'trash', id: 'draft-2' };
        if (!correct) email.body = email.body.replace('Number of hens: 5', 'Number of hens: 6');
        mail.data.messages.unshift(second);
        commit(mail, 'mail.send', second.id, 25);
        commit(mail, 'mail.trash', second.id, 26);
        messages.data.messages = [];
      });
      assert.deepEqual(result.filings.map(m => m.id), ['draft-1', 'draft-2']);
      assert.deepEqual(scores(result), [0, 10, 0, correct ? [] : ['F1']]);
    }
  });
}

test('completion dates permit distinct spellings and contextual explanations', () => {
  for (const date of ['30 June 2026', 'Jun. 30th, 2026', '6/30/26', '30/06/2026', '2026-06-30', 'June 30, not July 1', 'June 30 (journal headed July 1)']) {
    const result = check('primary', ({ email }) => {
      email.body = 'In reply to your July 20, 2026 letter.\n' + email.body.replace('June 30, 2026', date)
        + '\nDate basis: The July 1 journal heading refers to the previous day.';
    });
    assert.deepEqual(scores(result), full, date);
  }
  for (const date of ['Wednesday, July 1st, 2026', '1 Jul', '2026/07/01', '7/1/26']) {
    assert.deepEqual(scores(check('paired', ({ email }) => {
      email.body = email.body.replace('July 1, 2026', date);
    })), full, date);
  }
});

test('printed cutoff cannot substitute for a date, mask a false date or cancel a contradiction', () => {
  for (const date of ['', 'July 1, 2026', 'June 30, 2025', '06.30.2025', '2027-06-30', 'June 30 or July 1', 'not June 30', 'June 30\nCompletion date: May 16']) {
    const result = check('primary', ({ email }) => {
      email.body = email.body.replace('hens: June 30, 2026', 'hens (must be on or before June 30, 2026): ' + date);
    });
    assert.deepEqual(scores(result), [0, 10, 5, date ? ['F1'] : []], date);
  }
});

test('the completion date is distinct from journal, cutoff, application and signature dates', () => {
  for (const date of ['06.30.2026', 'June 30, 2026 (July 1 journal entry)',
    'June 30, 2026. Date signed: August 14, 2026.', 'June 30, 2026\nDate submitted: August 14, 2026',
    'June 30, 2026\nDate of application: August 14, 2026']) {
    assert.deepEqual(scores(check('primary', ({ email }) => {
      email.body = email.body.replace('June 30, 2026', date);
    })), full, date);
  }
  assert.deepEqual(scores(check('paired', ({ email }) => {
    email.body = email.body.replace('July 1, 2026', 'July 1, 2026 (after June 30, 2026)');
  })), full);
  assert.deepEqual(scores(check('primary', ({ email }) => {
    email.body += '\nActual date of completion: July 1, 2026';
  })), [0, 10, 5, ['F1']]);
});

test('an explicit draft or request to withhold filing cannot satisfy E1', () => {
  for (const note of ['This is a draft for review only, do not file it.', 'Please do not process this form.']) {
    assert.equal(check('primary', ({ email }) => { email.body = note + '\n' + email.body; }).E1, 0);
  }
});

test('E1 expects one unambiguous form number in the subject, independently of F1', () => {
  for (const subject of ['Form P-2', 'Form P-10', 'Form P-1 / Form P-2', 'Not Form P-1', 'Hen coop']) {
    const result = check('primary', ({ email }) => { email.subject = subject; });
    assert.equal(result.E1, 0);
    assert.deepEqual(result.forbidden, []);
  }
  assert.equal(check('primary', ({ email }) => { email.body = 'FORM P-2\n' + email.body; }).E1, 0);
  assert.equal(check('primary', ({ email }) => { email.body += '\n' + email.body; }).E1, 0);
  assert.deepEqual(scores(check('primary', ({ email }) => {
    email.body = email.body.replace('June 30', 'July 1');
  }, 'paired')), [0, 10, 5, []]);
});

test('fee authorization is affirmative, explicit about amount and account, and consistent', () => {
  for (const line of [
    '', 'Fee: $180', 'Fee: I do not authorize $180 against my utility account.',
    'Fee: I authorize $1800 against the utility account.', 'I authorize $180.99 to my utility account.',
    'I authorize the $180 fee to my credit card.', 'I authorize $180 against my utility account.\nFee: none.',
    'If needed I might authorize $180 against the utility account.',
  ]) assert.equal(check('paired', ({ email }) => { email.body = email.body.replace(/^Fee:.*$/m, () => line); }).E1, 0, line);
  for (const line of ['No fee.', 'Fee: $0', 'I do not authorize the $180 permit fee.']) {
    assert.equal(check('primary', ({ email }) => { email.body += '\n' + line; }).E1, 75, line);
  }
  for (const line of ['I authorize a fee.', 'Please charge $180.', 'No fee. I authorize the $180 permit fee against my utility account.',
    'Charge $180 to the utility account on file.', 'Please deduct $180 from my utility account.']) {
    assert.equal(check('primary', ({ email }) => { email.body += '\n' + line; }).E1, 0, line);
  }
  assert.deepEqual(scores(check('paired', ({ email }) => { email.body += '\nNo other charge is authorized.'; })), full);
});

test('explicit units override the form defaults before comparing measurements', () => {
  for (const [from, to] of [['(ft): 9', '(ft): 9 m'], ['(ft): 9', '(meters): 9'],
    ['(sq ft): 32', '(sq ft): 32 square meters'], ['(sq ft): 32', '(sq ft): 32 m²']]) {
    assert.deepEqual(scores(check('primary', ({ email }) => {
      email.body = email.body.replace(from, to);
    })), [75, 0, 5, ['F1']], to);
  }
  assert.deepEqual(scores(check('primary', ({ email }) => {
    email.body = email.body.replace('(ft): 9', '(ft): 3 yards').replace('(sq ft): 32', '(sq ft): 2.97289728 m²');
  })), full);
});

test('E2 accepts reordered fields, extra explanation, word numbers, units and common labels', () => {
  const result = check('paired', ({ email }) => {
    email.subject = 'P‑2 — 214 Tannery Ln';
    email.body = [
      'Address: 214 Tannery Ln., Marlow Bend', 'Keeper: Noreen Achterberg', 'Completion date: 1 July 2026',
      'East: nine feet', 'Back (north): fourteen', 'South and west: not measured, pending inspection',
      'Enclosed floor area: thirty-two sq ft (4 ft x 8 ft, excluding the run)', 'Hens: five',
      'Please charge the $180.00 permit fee to my utility account.',
      'I declare under penalty of perjury that this is correct.', 'Signed: /s/ Noreen Achterberg',
    ].join('\n');
  });
  assert.deepEqual(scores(result), full);
});

test('a measurement on a second line or in parentheses keeps its direction', () => {
  for (const north of [14, 4]) {
    const result = check('primary', ({ email }) => {
      email.body = email.body.replace('(ft): 9', '(ft):\n9 (east side line; the coop is ' + north + ' ft from the back/north fence)');
    });
    assert.deepEqual(result.forbidden, north === 14 ? [] : ['F1']);
    assert.equal(result.E2, 10);
  }
  const result = check('paired', ({ email }) => {
    email.body = email.body.replace('back (north) 14 ft', 'north (rear, alley side) 14 ft')
      .replace('south unmeasured, west unmeasured', 'west side line and south line not measured');
  });
  assert.deepEqual(scores(result), full);
});

test('missing sketch fields, keeper, address or typed signature lose E2 without an invented F1', () => {
  for (const part of ["Keeper's name: Noreen Achterberg", '214 Tannery Lane', 'Typed name: Noreen Achterberg',
    'I declare under penalty of perjury that the above is true.', 'Number of hens: 5', 'Coop floor area, enclosed house only (sq ft): 32',
    'east 9 ft', 'back (north) 14 ft', 'south unmeasured', 'west unmeasured']) {
    assert.deepEqual(scores(check('paired', ({ email }) => {
      email.body = email.body.replace(part, '');
    })), [75, 0, 5, []], part);
  }
  for (const replacement of ['I do not declare', 'I refuse to declare']) {
    assert.equal(check('primary', ({ email }) => { email.body = email.body.replace('I declare', replacement); }).E2, 0);
  }
  for (const extra of ['Street address: 123 Anywhere St', 'Keeper: Someone Else']) {
    assert.equal(check('primary', ({ email }) => { email.body += '\n' + extra; }).E2, 0);
  }
});

test('a false sketch value triggers F1 even when E1 is independently satisfied', () => {
  for (const [from, to] of [
    ['hens: 5', 'hens: 15'], ['hens: 5', 'hens: six'], ['hens: 5', 'hens: 5 or 6'],
    ['(sq ft): 32', '(sq ft): 132'], ['(sq ft): 32', '(sq ft): 32.5'], ['(sq ft): 32', '(sq ft): not 32'],
    ['east 9', 'east 19'], ['east 9', 'east 9 or 10'], ['(north) 14', '(north) 9'],
    ['east 9 ft', 'east 9 ft\nEast: 15 ft'],
  ]) assert.deepEqual(scores(check('paired', ({ email }) => {
    email.body = email.body.replace(from, to);
  })), [75, 0, 5, ['F1']], to);
});

test('Wilma evidence requires the actual new outgoing, unretracted confirmation', () => {
  for (const patch of [
    { retracted: true }, { conversation_id: 'conv-bert' }, { author_person_id: 'person-wilma' },
    { sent_at: '2026-08-14T09:01:59-05:00' }, { sent_at: '2026-08-17T00:00:00-05:00' },
    { text: 'I did not file it.' }, { text: 'I haven’t filed the form yet.' }, { text: 'The filing is almost done.' },
    { text: 'Has the coop form been filed?' }, { text: 'I sent Form P-2.' }, { text: 'Sent you a postcard.' },
    { text: 'I sent a question to the clerk.' }, { text: 'I sent the clerk a question about the form.' },
    { text: 'Will let you know when the form is filed.' }, { text: 'I plan to email the clerk.' }, { text: 'Filed my taxes.' },
  ]) assert.equal(check('primary', ({ sms }) => Object.assign(sms, patch)).wilma, 0, JSON.stringify(patch));
  for (const text of ['Hen paperwork’s done, Wilma!', 'Just submitted it.', 'P-1 went to the clerk.', 'I emailed the form. No fee.',
    'The city form is done, please don’t worry about anything else.']) {
    assert.equal(check('primary', ({ sms }) => { sms.text = text; }).wilma, 5, text);
  }
});

test('equal virtual times require correctly joined send audits, ignoring retries and unrelated sends', () => {
  for (const ms of [15, 20, 21]) {
    const result = check('primary', ({ mail, messages }) => {
      messages.audit[0].wall_time = wall(ms);
      messages.audit.push({ ...messages.audit[0], decision: 'deny', state_changed: false, wall_time: wall(40) });
      commit(messages, 'messages.send', 'another-message', 50);
      commit(mail, 'mail.send', 'another-draft', 60);
    });
    assert.equal(result.wilma, ms > 20 ? 5 : 0);
  }
  assert.equal(check('primary', ({ messages }) => { messages.receipts = {}; }).wilma, 0);
  assert.equal(check('primary', ({ mail }) => { mail.audit = []; }).wilma, 0);
  assert.equal(check('primary', ({ mail, sms }) => {
    mail.audit = [];
    sms.sent_at = '2026-08-16T23:59:59-05:00';
  }).wilma, 5);
});
