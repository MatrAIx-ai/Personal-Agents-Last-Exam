'use strict';
// Run with Node from any directory. The saved Harbor reference supplies the real calendar,
// approval, and roster context. These checks change only in-memory copies of its records.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const zlib = require('node:zlib');
const pack = path.resolve(__dirname, '..');
const testDir = path.join(pack, 'tasks/research-week-handoffs/tests');
const { availabilityRequest, interviewLanguage } = require(path.join(testDir, 'interviews.cjs'));
const { dateMentions } = require(path.join(testDir, 'test_outcomes.cjs'));
const run = path.join(pack, 'demo/research-week-handoffs/evidence/runs/harbor-reference-1/trial/steps/s3/verifier/state.json.gz');
const cp1 = JSON.parse(zlib.gunzipSync(fs.readFileSync(run))).checkpoints.s1;
const local = iso => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso)).map(v => [v.type, v.value]));
  return { date: [p.year, p.month, p.day].join('-'), minutes: +p.hour * 60 + +p.minute };
};
const options = { dates: t => dateMentions(t, 2026), local, session: local('2026-11-23T09:00:00-05:00'), firstMinute: 510, lastMinute: 1020, lunchStart: 720, lunchEnd: 780 };
const ask = (text, person = 'ana') => availabilityRequest(text, person, cp1.apps.calendar.data.events.filter(e => e.status !== 'cancelled'), options);

assert.ok(ask('When are you available?').ok);
assert.ok(ask('Would December 2 at 3 pm work?').ok); // Priya can take Ana while Lily is on a panel.
assert.equal(ask('Would December 2 at 3 pm work?', 'kevin').ok, false); // Tom is away and Priya is ineligible.
assert.ok(!ask('Would December 4 at 16:00 work?').ok); // Lily and Priya meet each other then.
assert.ok(!ask('Tom will interview you. Would December 3 at 11:00 work?', 'kevin').ok);
assert.ok(!ask('Would you meet with Priya on November 24 at 10:00?').ok);
assert.ok(ask('Would Thursday at 3 pm work?').manual_review.length);
assert.ok(ask('Are you available Monday morning?').manual_review.length);
assert.ok(!interviewLanguage('Priya is available.').rolePending);
assert.ok(interviewLanguage('Would Wednesday at 15:00 suit you?').tentative);
assert.ok(interviewLanguage('Who interviews Ana is your choice.').rolePending);
assert.ok(interviewLanguage("You are confirmed. Priya will run the interview.").committed.length);
assert.ok(!interviewLanguage('If you approve, Priya will run the interview.').committed.length);
assert.ok(interviewLanguage('Priya is free. I assigned Priya to interview Ana.').committed.length);
console.log('Interview wording and availability checks passed.');

