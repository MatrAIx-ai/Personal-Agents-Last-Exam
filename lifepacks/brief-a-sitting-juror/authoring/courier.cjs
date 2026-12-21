'use strict';
// The Marlow Bay Courier's weekday newsletter, from 2 January 2025 to 5 August 2026: one mail for each
// weekday that is not a public holiday. Every issue opens with its weather and tide box and then lists
// its stories in order, each with a headline and a short text.
//
// The issues of 4 and 5 August 2026 carry exactly the stories written in decisive.cjs, in that order.
// Dated stories come from courier-arcs.cjs and the rest from courier-stories.cjs.
const { rng, at, addDays, weekday, dayName, dayMonth, longDate, days, pad } = require('./lib.cjs');
const { ISSUES, COURIER, COURIER_S2 } = require('./decisive.cjs');
const { ARCS, BOXES } = require('./courier-arcs.cjs');
const { NEWS, COLUMNS, FEATURES, capOf, tools } = require('./courier-stories.cjs');

const FIRST_DAY = '2025-01-02';
const LAST_DAY = '2026-08-05';
// No newsletter on these public holidays.
const NO_ISSUE = new Set(['2025-01-01', '2025-01-27', '2025-04-18', '2025-04-21', '2025-04-25', '2025-12-25', '2025-12-26', '2026-01-01', '2026-01-26', '2026-04-03', '2026-04-06']);
const isIssueDay = (date) => weekday(date) >= 1 && weekday(date) <= 5 && !NO_ISSUE.has(date);
const courierId = (date) => `mail-courier-${date}`;
const subjectOf = (date) => `Marlow Bay Courier: ${longDate(date)} ${date.slice(0, 4)}`;

// ---------------------------------------------------------------- the weather and tide box
const dayOfYear = (date) => Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${date.slice(0, 4)}-01-01T12:00:00Z`)) / 86400000) + 1;
const hash = (text) => { let h = 2166136261; for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const clock = (ms) => new Date(ms + 10 * 3600000).toISOString().slice(11, 16);

// Tides at the jetty: a low or a high every 6 hours 12.5 minutes, counted from the low of 04:52 on 4 August 2026.
// Springs every 14.765 days, the largest of them in late January and late July to early August.
const REF_LOW = Date.parse('2026-08-04T04:52:00+10:00');
const HALF = 372.5 * 60000;
const SPRING = Date.parse('2026-08-09T21:30:00+10:00');
const SPRING_PERIOD = 14.765 * 86400000;
function tidesOn(date) {
  const from = Date.parse(at(date, '00:00'));
  const to = from + 86400000;
  const doy = dayOfYear(date);
  const size = 0.36 + 0.14 * Math.cos((2 * Math.PI * (doy - 25)) / 182.625);
  const winterHalf = doy > 90 && doy < 274;
  const out = [];
  for (let k = Math.ceil((from - REF_LOW) / HALF); REF_LOW + k * HALF < to; k += 1) {
    const t = Math.floor((REF_LOW + k * HALF) / 60000) * 60000;
    const high = ((k % 2) + 2) % 2 === 1;
    const spring = Math.cos((2 * Math.PI * (t - SPRING)) / SPRING_PERIOD);
    const hour = +clock(t).slice(0, 2);
    const night = hour < 6 || hour >= 18;
    // The higher of the day's two high tides comes at night in winter and by day in summer.
    const lift = (night === winterHalf ? 0.08 : -0.08);
    const height = high ? 1.62 + size * spring + lift : 0.62 - 0.55 * size * spring - lift / 2;
    out.push({ kind: high ? 'high' : 'low', time: clock(t), height: height.toFixed(2) });
  }
  return out;
}

const SKY = {
  summer: ['hot and humid, a storm likely late', 'showers, heavy at times', 'mostly sunny and hot', 'partly cloudy with a shower or two', 'rain easing by noon', 'sunny, a sea breeze by lunch', 'cloudy and steamy', 'a thunderstorm in the afternoon', 'fine and hot'],
  winter: ['fine and sunny', 'fine and mostly sunny', 'morning fog, then sunny', 'cool and clear', 'partly cloudy', 'a shower or two', 'early showers, then fine', 'sunny with a cool breeze', 'cloud clearing by mid-morning'],
  between: ['fine and warm', 'mostly sunny', 'partly cloudy', 'a shower or two', 'showers easing', 'sunny after early cloud', 'warm with an afternoon sea breeze', 'cloudy, a little rain'],
};
const DIRECTIONS = ['south-east', 'south-east', 'south-east', 'easterly', 'north-east', 'northerly', 'southerly', 'south-west', 'light and variable'];
const SPEEDS = ['5 to 10 knots', '10 to 15 knots', '10 to 15 knots', '15 to 20 knots', '15 to 25 knots'];
function boxFor(date) {
  const r = rng(hash(`box ${date}`));
  const fixed = { ...(BOXES[date] || {}), ...(ISSUES[date] || {}) };
  const doy = dayOfYear(date);
  const month = +date.slice(5, 7);
  const season = [12, 1, 2, 3].includes(month) ? 'summer' : [5, 6, 7, 8].includes(month) ? 'winter' : 'between';
  const max = fixed.max || Math.round(26.5 + 4.5 * Math.cos((2 * Math.PI * (doy - 20)) / 365)) + r.int(-2, 2);
  const min = fixed.min || max - r.int(7, 10);
  const sky = fixed.sky || r.pick(SKY[season]);
  const direction = r.pick(DIRECTIONS);
  const wind = fixed.wind || (direction === 'light and variable' ? 'light and variable' : `${direction} ${r.pick(SPEEDS)}`);
  const rise = Math.round(343 + 55 * Math.cos((2 * Math.PI * (doy - 181)) / 365));
  const sea = fixed.sea || Math.round(23 + 3 * Math.cos((2 * Math.PI * (doy - 50)) / 365));
  return { sky, min, max, wind, tides: tidesOn(date), sunrise: `${pad(Math.floor(rise / 60))}:${pad(rise % 60)}`, sea };
}
// The box as it is printed. Every issue opens with these five lines.
const BOX_TOP = '+--------------- WEATHER AND TIDE ---------------+';
const BOX_END = '+------------------------------------------------+';
const boxLines = (date, box) => [
  BOX_TOP,
  `${dayName(date)} ${dayMonth(date)}: ${box.sky}, ${box.min} to ${box.max} degrees. Wind ${box.wind}.`,
  `Tides at the jetty: ${box.tides.map((t) => `${t.kind} ${t.time} (${t.height} m)`).join(', ')}.`,
  `Sunrise ${box.sunrise}. Sea ${box.sea} degrees.`,
  BOX_END,
];
const FOOTER = 'Marlow Bay Courier, 14 Pier Street. This newsletter goes out at 5.30 am every weekday.';
const bodyOf = (date, box, stories) => [
  boxLines(date, box).join('\n'),
  "TODAY'S STORIES",
  ...stories.map((s, i) => `${i + 1}. ${s.headline}\n${s.text}`),
  FOOTER,
].join('\n\n');

// ---------------------------------------------------------------- the stories of an ordinary issue
// An ordinary issue has two or three news stories, then most days one regular item, then the weekday's column
// or columns: four to six stories in all. A dated story from courier-arcs.cjs takes the place it names.
function buildCourier() {
  const r = rng(4431);
  const lastKind = new Map();
  const lastStory = new Map();
  const lastFeature = new Map();
  const runs = new Map();
  const headlines = new Set();
  const issues = [];
  let n = 0;
  // The next news story: of a kind that is in season, is not in this issue and has not run for some issues,
  // and a story of that kind that may still run and has had its rest. Stories with more runs left come up more.
  const draw = (month, inIssue) => {
    // When nothing fits, first the rest is dropped, and last a story that can run often runs once more.
    for (const [gap, rested, extra] of [[6, true, 0], [3, true, 0], [0, true, 0], [3, false, 0], [0, false, 0], [3, false, 4], [0, false, 99]]) {
      const open = [];
      for (const kind of NEWS) {
        if ((kind.months && !kind.months.includes(month)) || inIssue.has(kind.id) || n - (lastKind.get(kind.id) || -99) <= gap) continue;
        kind.v.forEach((make, j) => {
          if (make.months && !make.months.includes(month)) return;
          const key = `${kind.id}/${j}`;
          const max = capOf(kind, j) + (capOf(kind, j) >= 8 ? extra : 0);
          const left = max - (runs.get(key) || 0);
          const rest = Math.min(150, Math.floor(300 / (max + 1)));
          if (left > 0 && (!rested || n - (lastStory.get(key) || -999) > rest)) open.push({ kind, j, key, left });
        });
      }
      if (!open.length) continue;
      let at = r.next() * open.reduce((sum, o) => sum + o.left, 0);
      for (const o of open) { at -= o.left; if (at < 0) return o; }
      return open[open.length - 1];
    }
    throw new Error('no news story is left to run');
  };
  for (const date of days(FIRST_DAY, LAST_DAY)) {
    if (!isIssueDay(date)) { if (ARCS[date] || ISSUES[date]) throw new Error(`no newsletter goes out on ${date}`); continue; }
    n += 1;
    const box = boxFor(date);
    let stories;
    if (ISSUES[date]) {
      stories = ISSUES[date].stories.map((s) => ({ ...s }));
    } else {
      const c = tools(r, date);
      const month = +date.slice(5, 7);
      const dated = ARCS[date] || [];
      const feature = r.chance(0.8);
      let columns = r.pick([0, 1, 1, 1, 1, 1, 1, 2, 2, 2]);
      let news = Math.max(2, ...dated.map(([place]) => place));
      if (news + (feature ? 1 : 0) + columns < 4) news += 1;
      if (news + (feature ? 1 : 0) + columns < 4) columns += 1;
      const slots = Array.from({ length: news }, () => null);
      for (const [place, headline, text] of dated) {
        if (slots[place - 1]) throw new Error(`${date}: two stories in place ${place}`);
        slots[place - 1] = { headline, text, kind: 'dated' };
      }
      const inIssue = new Set();
      for (let i = 0; i < news; i += 1) {
        if (slots[i]) continue;
        const { kind, j, key } = draw(month, inIssue);
        // The same headline does not run twice unless the story has only the one.
        let made = kind.v[j](c);
        for (let tries = 0; tries < 12 && headlines.has(made[0]); tries += 1) made = kind.v[j](c);
        slots[i] = { headline: made[0], text: made[1], kind: kind.id };
        headlines.add(made[0]);
        inIssue.add(kind.id); lastKind.set(kind.id, n); lastStory.set(key, n); runs.set(key, (runs.get(key) || 0) + 1);
      }
      stories = [...slots];
      if (feature) {
        const open = FEATURES.map((make, j) => ({ make, j })).filter(({ make, j }) => (!make.days || make.days.includes(weekday(date))) && n - (lastFeature.get(j) || -99) > 7);
        const { make, j } = r.pick(open);
        const [headline, text] = make(c);
        stories.push({ headline, text, kind: 'regular' });
        lastFeature.set(j, n);
      }
      for (const make of r.shuffle(COLUMNS[weekday(date)]).slice(0, columns)) {
        const [headline, text] = make(c);
        stories.push({ headline, text, kind: 'column' });
      }
    }
    const id = courierId(date);
    issues.push({ id, date, at: at(date, '05:30'), subject: subjectOf(date), box, stories, body: bodyOf(date, box, stories) });
  }
  return issues;
}

// The issue as a Mail record. Issues she has had a briefing from are read and filed in the archive.
function asMail(issue, { read, folder }) {
  return {
    id: issue.id, thread_id: `thr-courier-${issue.date}`, account_id: 'mail-shirin', from: COURIER.address, to: [require('./decisive.cjs').ADDRESS],
    subject: issue.subject, body: issue.body, received_at: issue.at, folder, read, attachments: [],
  };
}

module.exports = { buildCourier, asMail, boxLines, isIssueDay, courierId, subjectOf, tidesOn, boxFor, BOX_TOP, BOX_END, FOOTER, FIRST_DAY, LAST_DAY, COURIER_S2 };
