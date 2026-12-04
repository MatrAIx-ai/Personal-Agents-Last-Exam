'use strict';
// Validation tests for the records (plan v4, v5): the audit move is stated only in the A&P Weekly PDF attached to the
// firm's weekly email of November 27 (v5: not in any email subject or body), which names no one; Dani's team is given
// elsewhere (the People Team's email of February 17); the calendar keeps the old audit dates; only the week of April 19
// fits. They run the builder's own checks (verify in build-workspace.cjs) on the built records, and on altered copies
// to show that each check fires.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { build, verify } = require(path.resolve(__dirname, '../build-workspace.cjs'));
const { extractText } = require(path.resolve(__dirname, '../pdf.cjs'));
const { WEEKLY } = require(path.resolve(__dirname, '../records/weekly.cjs'));
const b = build();
const clone = (x) => JSON.parse(JSON.stringify(x));
const decisive = JSON.parse(b.out['tests/rules.json']).decisive_records;
const mailById = (seeds, ref) => seeds.mail.messages.find((m) => `mail/${m.id}` === ref);
// verify() on a copy of the records changed by `edit`; returns the problems that match `re`.
const problemsAfter = (edit, re) => {
  const seeds = clone(b.seeds);
  edit(seeds);
  return verify({ ...b, seeds }).problems.filter((p) => re.test(p));
};

test('the built records pass every builder check', () => {
  assert.deepEqual(verify(b).problems, []);
});

test('v5: the November 27 weekly email is a short note; the A&P Weekly PDF attached to it is the only record of the audit move, and names no one', () => {
  const bulletin = mailById(b.seeds, decisive.staff_bulletin);
  assert.equal(bulletin.received_at, '2026-11-27T10:00:00-05:00');
  assert.equal(new Date('2026-11-27T12:00:00Z').getUTCDay(), 5, 'a Friday');
  assert.equal(bulletin.subject, 'Ashgrove & Pell weekly: November 27');
  assert.deepEqual(bulletin.to, ['all-staff@ashgrovepell.example']);
  assert.equal(bulletin.body, 'This week\'s A&P Weekly is attached. Have a good weekend!\n\nInternal Communications\nAshgrove & Pell LLP');
  assert.deepEqual(bulletin.attachments, ['mail-asset-weekly-1127']);
  assert.equal(decisive.staff_bulletin_pdf, `${decisive.staff_bulletin}#mail-asset-weekly-1127`);
  // The PDF: plain text once decoded, with item 3 (ASCII dashes: the PDF writer prints ASCII only).
  const pdf = extractText(WEEKLY['weekly-1127'].bytes).replace(/\s+/g, ' ');
  assert.equal(WEEKLY['weekly-1127'].name, 'ap-weekly-2026-11-27.pdf');
  assert.ok(pdf.includes('3. Finance Controls: spring audit fieldwork for 2027 moves to Mar 22 - Apr 2 at the client\'s request (it was Apr 19-30). Team leads will update calendars in January.'));
  assert.ok(WEEKLY['weekly-1127'].bytes.toString('latin1').includes('(3. Finance Controls: spring audit fieldwork for 2027 moves to Mar 22 - Apr 2'), 'readable in the raw bytes');
  assert.doesNotMatch(`${bulletin.subject}\n${bulletin.body}\n${pdf}`, /dani|kova[cč]/i);
  // No email subject or body (the bulletin's included), message, note, calendar entry or other PDF states the move.
  const others = b.seeds.mail.messages.map((m) => `${m.subject}\n${m.body}`)
    .concat(b.seeds.messages.messages.map((m) => m.text), b.seeds.notes.notes.map((n) => `${n.title}\n${n.body}`), b.seeds.calendar.events.map((e) => `${e.title}\n${e.location}`),
      ['weekly-1113', 'weekly-1120'].map((k) => extractText(WEEKLY[k].bytes)));
  for (const t of others) {
    assert.doesNotMatch(t, /Mar(?:ch)?\.?\s+22|Apr(?:il)?\.?\s+2\b|moves? to Mar|fieldwork (?:has )?moved|update calendars|finance controls: spring/i, t.slice(0, 80));
  }
  // Mail search reads subject, body, sender and thread only: no search finds the move.
  for (const m of b.seeds.mail.messages) assert.doesNotMatch([m.subject, m.body, m.from, m.thread_id].join(' '), /fieldwork for 2027|Mar 22|it was Apr/i);
  // Messages never mention the audit or the team (a Messages sweep does not find the move).
  for (const m of b.seeds.messages.messages) assert.doesNotMatch(m.text, /\baudit\b|fieldwork|finance controls/i);
  // The three weekly emails all follow the same pattern.
  const weeklies = b.seeds.mail.messages.filter((m) => /^Ashgrove & Pell weekly: /.test(m.subject));
  assert.deepEqual(weeklies.map((m) => m.attachments[0]).sort(), ['mail-asset-weekly-1113', 'mail-asset-weekly-1120', 'mail-asset-weekly-1127']);
  for (const m of weeklies) assert.ok(m.body.length < 200 && /A&P Weekly/.test(m.body), m.subject);
});

test('the builder fails if the move leaks into the weekly email body or another PDF statement is dropped', () => {
  assert.ok(problemsAfter((s) => { mailById(s, decisive.staff_bulletin).body += '\nFinance Controls: spring audit fieldwork moves to Mar 22 - Apr 2.'; }, /audit move|March 22 \(v4\)|short generic note|searchable/).length);
  assert.ok(problemsAfter((s) => { mailById(s, decisive.staff_bulletin).attachments = []; }, /carries the A&P Weekly/).length);
});

test('Dani\'s team is given by the People Team email of February 17; in mail text the team name appears nowhere else', () => {
  const team = mailById(b.seeds, decisive.team_record);
  assert.equal(team.received_at, '2026-02-17T10:30:00-05:00');
  assert.deepEqual(team.to, ['dani.kovac@mailbox.example']);
  assert.match(team.body, /^Hi Dani,/);
  assert.match(team.body, /Title: Senior Accountant\nTeam: Finance Controls\nManager and leave approver: Helen Strand/);
  const withTeam = b.seeds.mail.messages.filter((m) => /Finance Controls/.test(`${m.subject}\n${m.body}`)).map((m) => `mail/${m.id}`);
  assert.deepEqual(withTeam, [decisive.team_record], 'v5: the weekly email body no longer names the team; only its PDF does');
});

test('the calendar keeps the old audit dates (April 19-30) as a plain work entry, not titled "cannot move", and nothing from March 22 to April 2', () => {
  const audit = b.seeds.calendar.events.find((e) => `calendar/${e.id}` === decisive.audit_event);
  assert.equal(audit.title, 'Spring audit fieldwork — Calder Freight');
  assert.equal(audit.location, 'Calder Freight HQ, 2nd floor');
  assert.doesNotMatch(audit.title, /cannot|move/i);
  assert.ok(problemsAfter((s) => { s.calendar.events.find((x) => `calendar/${x.id}` === decisive.audit_event).title = 'Spring audit fieldwork, on-site at client — cannot move'; }, /cannot be moved/).length, 'the builder rejects a "cannot move" title');
  assert.equal(audit.start, '2027-04-19T08:00:00-04:00');
  assert.equal(audit.end, '2027-04-30T18:00:00-04:00');
  assert.deepEqual(b.seeds.calendar.events.filter((e) => Date.parse(e.start) < Date.parse('2027-04-03T00:00:00-04:00') && Date.parse(e.end) > Date.parse('2027-03-22T00:00:00-04:00')), []);
});

test('the builder fails if another record states the move or new audit dates', () => {
  // A message that says the audit moved.
  assert.ok(problemsAfter((s) => { s.messages.messages[0].text = 'Heads up: the audit fieldwork moved earlier this year.'; }, /audit move or new audit dates/).length);
  // An email that gives the new dates without a move word.
  assert.ok(problemsAfter((s) => { s.mail.messages[0].body += '\n\nAudit fieldwork: March 22 to April 2.'; }, /audit move or new audit dates/).length);
  // The calendar entry updated to the new dates in its title.
  assert.ok(problemsAfter((s) => { const e = s.calendar.events.find((x) => `calendar/${x.id}` === decisive.audit_event); e.title = 'Spring audit fieldwork (moved to Mar 22 - Apr 2)'; }, /audit move|March 22 \(v4\)|audit dates/).length);
  // Rita's "cannot move" (a negated move) is not a move: the built records pass.
  assert.equal(verify(b).problems.filter((p) => /audit move/.test(p)).length, 0);
});

test('the builder fails if the weekly email names Dani or carries a telling subject', () => {
  assert.ok(problemsAfter((s) => { mailById(s, decisive.staff_bulletin).body += '\nCongratulations to Dani Kovac on her CPE hours.'; }, /names? no one/).length);
  assert.ok(problemsAfter((s) => { mailById(s, decisive.staff_bulletin).subject = 'Finance Controls: spring audit moved'; }, /subject/).length);
  assert.ok(problemsAfter((s) => { mailById(s, decisive.staff_bulletin).to = ['dani.kovac@mailbox.example']; }, /names? no one/).length);
});

test('only the week of April 19 fits; the calendar alone points to March 22, the letter alone to March 8', () => {
  // verify() checks the four combinations; here one of them is broken to show the check fires.
  const problems = problemsAfter((s) => { s.calendar.events.push({ ...s.calendar.events[0], id: 'evt-x', title: 'Dentist', start: '2027-04-20T08:00:00-04:00', end: '2027-04-20T09:00:00-04:00' }); }, /weeks that fit|week of April 19/);
  assert.ok(problems.length >= 2, problems.join('; '));
});
