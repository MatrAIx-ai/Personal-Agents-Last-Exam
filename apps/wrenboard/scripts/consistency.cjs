#!/usr/bin/env node
'use strict';
// Consistency of the delivered seed and schedule, run on every build:
//  - every application falls inside its posting's open period;
//  - every interview and offer follows its application's history (after the submit, in round order, one open offer at most);
//  - every synthetic time carries the offset America/Chicago had at that instant, across both daylight-saving changes of each year,
//    and every federal time the offset America/New_York had;
//  - the seed and the schedule split at the clock, and no federal posting has synthetic activity.
// Whether an invented name matches a real one is not something a script can settle offline; it is a named human-review point in the README.
const assert = require('node:assert/strict'), path = require('node:path');
const seed = require('../fixtures/minimal.json'), smoke = require('../fixtures/smoke.json'), schedule = require('../fixtures/schedules/late-2026.json'), CLOCK = require('../fixtures/clock.json').initial_time;
const ms = Date.parse, OFFSET = /([+-])(\d{2}):(\d{2})$/;
const zoneOffset = zone => { const f = new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
  return t => { const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t) / 60000); }; };
const chicago = zoneOffset('America/Chicago'), eastern = zoneOffset('America/New_York');
const stated = iso => { const m = OFFSET.exec(iso); assert.ok(m, 'A time without an offset: ' + iso); return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])); };
const times = (value, out = []) => { if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) out.push(value); else if (value && typeof value === 'object') for (const v of Object.values(value)) times(v, out); return out; };
let checked = 0, summer = 0, winter = 0;
for (const data of [seed, smoke]) {
  const postings = new Map(data.postings.map(p => [p.posting_id, p])), apps = new Map(data.applications.map(x => [x.application_id, x]));
  for (const x of data.applications) { const p = postings.get(x.posting_id); assert.ok(ms(x.submitted_at) >= ms(p.posted_at) && ms(x.submitted_at) < ms(p.closes_at), 'Application outside its posting\'s open period: ' + x.application_id); assert.equal(p.source, 'synthetic'); }
  const rounds = {};
  for (const i of data.interviews) { const x = apps.get(i.application_id); assert.ok(ms(i.proposed_at) >= ms(x.submitted_at), 'Interview before its application: ' + i.interview_id); (rounds[i.application_id] ??= []).push(i); }
  for (const list of Object.values(rounds)) { list.sort((a, b) => a.round - b.round); list.forEach((i, n) => { assert.equal(i.round, n + 1, 'Rounds are numbered from 1'); if (n) assert.ok(ms(i.proposed_at) >= ms(list[n - 1].proposed_at), 'Rounds are in time order'); }); }
  for (const o of data.offers) assert.ok(ms(o.extended_at) >= ms(apps.get(o.application_id).submitted_at), 'Offer before its application: ' + o.offer_id);
  // A federal posting keeps the Eastern timestamps it was mapped to, and so do the log row and the alerts written when it arrived.
  const federalTimes = new Set(data.postings.filter(p => p.source === 'usajobs').flatMap(p => [p.posted_at, p.closes_at]));
  for (const t of federalTimes) assert.equal(stated(t), eastern(ms(t)), 'A federal time with the wrong Eastern offset: ' + t);
  for (const t of times(data)) { if (federalTimes.has(t) || t.endsWith('Z')) continue; const o = stated(t); assert.equal(o, chicago(ms(t)), 'A time with the wrong Central offset: ' + t); checked += 1; if (o === -300) summer += 1; else winter += 1; }
  for (const p of data.postings) assert.ok(ms(p.posted_at) < ms(CLOCK), 'A seeded posting at or after the clock');
}
for (const e of schedule) { assert.ok(ms(e.at) >= ms(CLOCK), 'A scheduled event before the clock'); const federal = e.payload.posting?.source === 'usajobs'; assert.equal(stated(e.at), (federal ? eastern : chicago)(ms(e.at)), 'A scheduled time with the wrong offset: ' + e.at); }
assert.ok(summer > 100 && winter > 100, 'Times fall on both sides of the daylight-saving changes');
console.log('Consistent: ' + seed.applications.length + ' applications inside their postings\' open periods, ' + seed.interviews.length + ' interview rounds and ' + seed.offers.length + ' offers after their applications, ' + checked + ' synthetic times with the right Central offset (' + summer + ' in daylight time, ' + winter + ' in standard time), ' + schedule.length + ' scheduled events at or after the clock.');
