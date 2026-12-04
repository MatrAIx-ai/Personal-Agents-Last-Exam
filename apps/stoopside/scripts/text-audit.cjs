#!/usr/bin/env node
'use strict';
// Lists every text in a fixture that names a weekday, a day of the month or a
// relative day ("tomorrow", "tonight", "last night"), with the date it was
// written and what the group's calendar says about the day it points to. A
// person reads the list; the script only does the lookups a reader would
// otherwise do by hand:
//   posts and comments   written date and weekday, each mention resolved to a
//                        date, and the group's events on that date
//   event descriptions   the event's own weekday and date next to the text
//   Mail messages        the same, against every group's events
// A mention is marked "?" when the group has no event on the resolved day, so
// those lines are the ones to read first. Nothing is rewritten.
// Run: node scripts/text-audit.cjs [fixture] [--all]   (--all also lists lines with no "?")
const fs = require('node:fs');
const path = require('node:path');
const {iso, fromLocal} = require('../src/clock.cjs');

const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const DAY = 86400000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdayOf = date => WEEKDAYS[new Date(date + 'T12:00:00Z').getUTCDay()];
const shift = (date, days) => new Date(Date.parse(date + 'T12:00:00Z') + days * DAY).toISOString().slice(0, 10);

// Mentions in a text written on `date` (YYYY-MM-DD, local). Each resolves to
// the dates a reader could take it to mean.
function mentions(text, date) {
  const out = [];
  const [y, m] = date.split('-').map(Number);
  for (const w of WEEKDAYS) {
    const re = new RegExp(`\\b(last |next |this |on |every )?${w}s?\\b`, 'gi');
    for (const hit of text.matchAll(re)) {
      const day = WEEKDAYS.indexOf(w), today = new Date(date + 'T12:00:00Z').getUTCDay();
      const ahead = (day - today + 7) % 7, back = (today - day + 7) % 7;
      const lead = (hit[1] || '').trim().toLowerCase();
      const dates = lead === 'last' ? [shift(date, -(back || 7))] : lead === 'next' ? [shift(date, ahead || 7), shift(date, (ahead || 7) + 7)]
        : lead === 'every' ? [] : [shift(date, ahead), shift(date, -(back || 7))];
      out.push({said: hit[0], dates, recurring: lead === 'every' || /s$/i.test(hit[0])});
    }
  }
  for (const hit of text.matchAll(/\bthe (\d{1,2})(st|nd|rd|th)\b/g)) {
    const d = Number(hit[1]);
    const inMonth = (yy, mm) => { const t = new Date(Date.UTC(yy, mm - 1, d, 12)); return t.getUTCMonth() === (mm - 1 + 12) % 12 ? t.toISOString().slice(0, 10) : null; };
    out.push({said: hit[0], dates: [inMonth(y, m), inMonth(y, m + 1), inMonth(y, m - 1)].filter(Boolean)});
  }
  for (const [i, name] of MONTHS.entries()) {
    for (const hit of text.matchAll(new RegExp(`\\b${name} (\\d{1,2})\\b`, 'g'))) {
      const d = String(hit[1]).padStart(2, '0'), mm = String(i + 1).padStart(2, '0');
      out.push({said: hit[0], dates: [`${y}-${mm}-${d}`, `${y + 1}-${mm}-${d}`, `${y - 1}-${mm}-${d}`]});
    }
  }
  for (const [word, days] of [['tomorrow', 1], ['tonight', 0], ['today', 0], ['this morning', 0], ['this evening', 0], ['yesterday', -1], ['last night', -1]]) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(text)) out.push({said: word, dates: [shift(date, days)]});
  }
  if (/\bthis weekend\b/i.test(text)) { const today = new Date(date + 'T12:00:00Z').getUTCDay(); out.push({said: 'this weekend', dates: [shift(date, (6 - today + 7) % 7), shift(date, (7 - today) % 7)]}); }
  return out;
}

function audit(key) {
  const f = read('fixtures/index.json').fixtures.find(x => x.key === key);
  const data = read(f.seed), mail = read(f.mail_seed), zone = data.groups[0].time_zone;
  const local = stamp => iso(Date.parse(stamp), zone);
  const lines = [];
  // The dates an event was ever set for (a moved event keeps its earlier day as "was").
  const onDate = (group, date) => data.events.filter(e => (!group || e.group_id === group) && local(e.start).slice(0, 10) === date)
    .map(e => `${e.id} ${e.title}${e.state === 'cancelled' ? ' (cancelled)' : ''} ${local(e.start).slice(11, 16)}`);
  const resolve = (group, text, date) => mentions(text, date).map(m => {
    if (m.recurring && !m.dates.length) return {text: `${m.said} -> (recurring)`, miss: false};
    const found = m.dates.map(d => ({d, events: onDate(group, d)}));
    const hit = found.find(x => x.events.length);
    return hit ? {text: `${m.said} -> ${weekdayOf(hit.d)} ${hit.d}: ${hit.events.join('; ')}`, miss: false}
      : {text: `${m.said} -> ${found.map(x => `${weekdayOf(x.d)} ${x.d}`).join(' or ') || '(none)'}: ? no event`, miss: true};
  });
  for (const p of data.posts) {
    for (const v of p.revisions.filter((x, i, all) => i === 0 || x.text !== all[i - 1].text)) {
      const at = local(v.at), r = resolve(p.group_id, v.text, at.slice(0, 10));
      if (r.length) lines.push({where: `${p.id} ${p.group_id} ${p.kind}${p.event_id ? ' on ' + p.event_id : ''}`, at: `${weekdayOf(at.slice(0, 10)).slice(0, 3)} ${at.slice(0, 16)}`, text: v.text, r});
    }
  }
  const seen = new Set();   // a weekly series repeats its description: list it once
  for (const e of data.events) {
    if (seen.has(e.group_id + e.description)) continue;
    seen.add(e.group_id + e.description);
    const at = local(e.start), posted = local(e.created_at).slice(0, 10), r = resolve(e.group_id, e.description, posted);
    lines.push({where: `${e.id} ${e.group_id} description of "${e.title}"`, at: `${weekdayOf(at.slice(0, 10)).slice(0, 3)} ${at.slice(0, 16)} (posted ${posted})`, text: e.description, r, always: /\b(morning|afternoon|evening|night|noon|\d{1,2}(:\d{2})? ?(am|pm)|\d{1,2}:\d{2})\b/i.test(e.description + ' ' + e.title)});
  }
  for (const s of data.sheets) {
    const e = data.events.find(x => x.id === s.event_id), text = s.title + ': ' + s.slots.map(x => x.label).join(', ');
    if (/\d{1,2}:\d{2}/.test(text)) lines.push({where: `${s.id} sheet for ${e.id} "${e.title}"`, at: `${local(e.start).slice(0, 16)} to ${local(e.end).slice(11, 16)}`, text, r: [], always: true});
  }
  for (const m of mail.messages) {
    const at = local(m.received_at), r = resolve(null, m.subject + '. ' + m.body, at.slice(0, 10));
    if (r.length) lines.push({where: `mail ${m.id}`, at: `${weekdayOf(at.slice(0, 10)).slice(0, 3)} ${at.slice(0, 16)}`, text: m.subject + ' | ' + m.body.replace(/\n/g, ' '), r});
  }
  return lines;
}

module.exports = {audit, mentions};
if (require.main === module) {
  const all = process.argv.includes('--all'), keys = process.argv.slice(2).filter(a => !a.startsWith('--'));
  for (const key of keys.length ? keys : read('fixtures/index.json').fixtures.map(f => f.key)) {
    const lines = audit(key), open = lines.filter(l => l.r.some(x => x.miss));
    console.log(`== ${key}: ${lines.length} texts name a day or a time; ${open.length} have a mention with no event that day`);
    for (const l of lines) {
      if (!all && !l.always && !l.r.some(x => x.miss)) continue;
      console.log(`${l.where} | ${l.at}\n    ${l.text}`);
      for (const x of l.r) console.log(`      ${x.miss ? '?' : ' '} ${x.text}`);
    }
  }
}
