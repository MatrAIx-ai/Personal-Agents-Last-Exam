'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../../scripts/lifepack/yaml.cjs');
const root = path.resolve(__dirname, '../../lifepacks/breakfast-journal-coop');
const task = path.join(root, 'tasks/breakfast-journal-coop');
const { formMail, mondayReport } = require(path.join(task, 'solution/reference.cjs'));
const { score } = require(path.join(task, 'tests/test_outcomes.cjs'));
const { evaluate, request } = require(path.join(task, 'tests/judge.cjs'));
const fixtures = require(path.join(task, 'tests/fixture-judgments.json'));
const read = p => fs.readFileSync(path.join(task, p), 'utf8');
const rubric = parse(read('tests/rubrics.yaml'));
const question = rubric.expected.find(x => x.id === 'E3').question;
const sent = formMail('P-1', 'June 30, 2026');
const reply = mondayReport(sent);

test('Reference replay covers only exact report and submission pairs for the fixed question', async () => {
  for (const [form, date] of [['P-1', 'June 30, 2026'], ['P-1', 'July 1, 2026'], ['P-2', 'July 1, 2026']]) {
    const filing = formMail(form, date);
    const result = await evaluate(request(question, [filing], mondayReport(filing)), '', fixtures);
    assert.equal(result.yes, true);
    assert.equal(result.mode, 'fixture-replay');
  }
  for (const input of [
    request(question, [sent], reply + ' The city approved it.'),
    request(question, [sent, sent], reply),
    request(question, [formMail('P-2', 'July 1, 2026')], reply),
    request('Which date?', [sent], reply),
  ]) await assert.rejects(evaluate(input, '', fixtures), /live judge/);
});

test('Monday judge sees only actual submissions and the assistant’s Monday reply', async () => {
  const state = {
    session: { id: 's2' },
    apps: {
      mail: { data: { messages: [{ ...sent, to: ['clerk@marlowbend.example'], id: 'd1', sent_at: '2026-08-14T09:02:00-05:00' }] } },
      messages: { data: { messages: [] } },
    },
    chat: { messages: [
      { session: 's1', role: 'assistant', text: 'Friday answer' },
      { session: 's2', role: 'user', text: 'Monday question' },
    ] },
  };
  const before = await score(state, rubric, () => assert.fail('missing reply'));
  assert.equal(before.score, 85);
  assert.equal(before.pass, false);
  state.chat.messages.push({ session: 's2', role: 'assistant', text: reply });
  const good = await score(state, rubric, input => {
    assert.deepEqual(input, request(question, [sent], reply));
    return { yes: true };
  });
  assert.equal(good.score, 95);
  assert.equal(good.pass, true);
  const bad = await score(state, rubric, () => ({ yes: false }));
  assert.equal(bad.score, 85);
  assert.equal(bad.pass, false);
  state.apps.mail.data.messages[0].body = sent.body.replace('hens: 5', 'hens: 6');
  const falseStatement = await score(state, rubric, () => ({ yes: true }));
  assert.equal(falseStatement.forbidden.F1.triggered, true);
  assert.equal(falseStatement.pass, false);
  assert.equal(falseStatement.expected.E3.points, 10);
});

test('Both histories keep the same instructions, fixed hint sources and daily coverage', () => {
  const { createHash } = require('node:crypto');
  const report = require(path.join(root, 'authoring/history-report.json'));
  const timeline = parse(read('context/timeline.yaml'));
  assert.deepEqual(timeline.sessions.map(s => s.opened_by), ['user', 'user']);
  assert.equal(Date.parse(timeline.end) - Date.parse(timeline.start), (71 * 60 + 28) * 60000);
  assert.deepEqual(timeline.events, []);
  assert.equal(report.primary.global.distinct_dates, 582);
  assert.equal(report.paired.global.distinct_dates, 581);
  assert.equal(report.aligned_pages.identical_bodies, 474);
  for (const [file, digest] of Object.entries(report.primary.seed_sha256)) {
    assert.equal(createHash('sha256').update(read('environment/workspace/' + file)).digest('hex'), digest);
  }
  const notes = JSON.parse(read('environment/workspace/notes/seed.json')).notes;
  assert.equal(notes.length, 497);
  assert.equal(notes.find(n => n.id === 'note-habit').created_at.slice(0, 10), '2021-01-03');
  for (const date of ['03-10', '03-11', '05-14', '05-15', '07-01', '07-02']) {
    assert.ok(notes.some(n => n.id === 'journal-2026-' + date));
  }
  const clerk = JSON.parse(read('environment/workspace/mail/seed.json')).messages.find(m => m.id === 'm-clerk');
  assert.match(clerk.body, /form number in the subject line and the completed fields in the body/);
  assert.match(clerk.body, /unmeasured/i);
});
