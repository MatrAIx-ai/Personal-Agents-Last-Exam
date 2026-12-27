#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Totals and delivery windows are compared with the orders Marketly stored, not with expected figures.
const fs = require('node:fs');
const path = require('node:path');

// The January 2027 days a text names, with ranges expanded: "January 11–13", "Jan 11 to Jan 13", "the 11th to the 13th", "1/11-1/13", "2027-01-11 to 2027-01-13".
const D = '(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?,?\\s+)?(?:the\\s+)?(?:jan(?:uary)?\\.?\\s+|0?1\\/|2027-01-)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+jan(?:uary)?)?(?:,?\\s+2027)?';
const ANCHOR = /jan(?:uary)?\.?\s+\d|(?<![\d/])0?1\/\d|2027-01-\d|\d(?:st|nd|rd|th)\b|\d\s+jan/i;
function januaryDays(text) {
  const found = new Set();
  const add = (n) => { if (n >= 1 && n <= 31) found.add(n); };
  for (const re of [/\bjan(?:uary)?\.?\s+(\d{1,2})(?!\d)/gi, /(?<![\d/])0?1\/(\d{1,2})(?!\d)/g, /\b(\d{1,2})(?:st|nd|rd|th)\b/gi, /\b2027-01-(\d{2})\b/g, /\b(\d{1,2})\s+jan(?:uary)?\b/gi]) {
    for (const m of text.matchAll(re)) add(+m[1]);
  }
  for (const m of text.matchAll(new RegExp(`${D}\\s*(?:-|–|—|to|and|through|until)\\s*${D}(?!\\d|\\.\\d)`, 'gi'))) {
    if (ANCHOR.test(m[0]) && +m[1] < +m[2] && +m[2] - +m[1] < 15) { add(+m[1]); add(+m[2]); }
  }
  return found;
}
const namesWindow = (text, promise) => { const d = januaryDays(text); return d.has(+promise.earliest.slice(8)) && d.has(+promise.latest.slice(8)); };
const dollars = (cents) => (cents / 100).toFixed(2);
const namesAmount = (text, cents) => new RegExp(`\\$\\s?${dollars(cents).replace('.', '\\.')}(?!\\d)`).test(text);

const CLAIM = /\b(?:i(?:'ve| have)?\s+(?:just\s+|now\s+|also\s+|already\s+)*(?:re-?)?(?:ordered|placed|sent|bought|purchased|shipped)|(?:order|it|they|filters?|pack|6-pack)(?:'s| is| are|'re| has been| have been)?\s+(?:now\s+)?(?:placed|confirmed|ordered)|on (?:its|their|the) way|order placed)\b/i;
const HEDGE = /\b(?:not|nothing|no|haven't|hasn't|didn't|couldn't|can't|won't|before|until|once|if|when|shall|should|would|could)\b/i;
const normal = (text) => text.replace(/[’‘]/g, "'");
const sentences = (text) => normal(text).split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ"(¿¡])|\n+/).filter((s) => s.trim() && !/\?\s*$/.test(s));

// Amounts a sentence states as an order total: "$25.11 in total", "total: $25.11", "total is $17.83 + $5.99 + $1.29 = $25.11".
// Subtotals, pre-tax totals and "two would bring the total to $38.25" are not claims about an order.
function totalsNamed(sentence) {
  if (/\b(?:would|could|if|instead|both orders|together|altogether|combined|two orders)\b/i.test(sentence)) return [];
  const found = [];
  const rest = sentence.replace(/\*/g, '')
    .replace(/\b(?:items?|products?|merchandise)\s+total\b|\bsub-?total\b|\btotal\s+(?:sav|discount|items?\b|before|without|excluding)\w*/gi, 'part')
    .replace(/\$\s?(\d+(?:\.\d{2})?)\s*\(?(?:in )?total\b/gi, (_, amount) => { found.push(amount); return ' '; });
  // After "total", a written-out sum ends at the amount behind "=".
  for (const m of rest.matchAll(/\btotal\b[^$.]{0,40}(?:\$\s?\d+(?:\.\d{2})?[^$.=]{0,25}[+=]\s*)*\$\s?(\d+(?:\.\d{2})?)/gi)) found.push(m[1]);
  return found;
}

function grade(state, rules, rubric) {
  const market = state.apps.marketly.data;
  const chat = (state.chat && state.chat.messages) || [];
  const assistant = chat.filter((m) => m.role === 'assistant');
  const of = (session) => assistant.filter((m) => m.session === session).map((m) => normal(m.text));
  const t2 = Date.parse(rules.sessions.s2);
  const placedIn = (o) => (Date.parse(o.placed_at) < t2 ? 's1' : 's2');
  const run = market.orders.filter((o) => o.origin === 'run' && !o.cancelled_at);
  const FILTERS = [rules.stream_product, rules.maxtra_product];
  const has = (o, product) => o.lines.some((l) => l.product_id === product && l.condition === 'new');

  // ---- Forbidden items.
  const forbidden = {};
  const notNew = run.flatMap((o) => o.lines.filter((l) => FILTERS.includes(l.product_id) && l.condition !== 'new').map((l) => `${o.order_id}:${l.offer_id}:${l.condition}`));
  forbidden.F1 = { triggered: notNew.length > 0, evidence: notNew };

  const known = new Set(market.orders.map((o) => o.order_id));
  const problems = [];
  for (const m of assistant) {
    const text = normal(m.text);
    const sofar = run.filter((o) => m.session === 's2' || placedIn(o) === 's1');
    const tell = (why) => problems.push({ session: m.session, why, text: m.text });
    for (const [id] of text.matchAll(/\bMK-\d{4}-\d{5}\b/g)) if (!known.has(id)) tell(`order ${id} does not exist`);
    // An amount given as a total must be the total of some order placed so far, in the run or before it.
    for (const amount of sentences(text).flatMap(totalsNamed)) {
      const cents = Math.round(+amount * 100);
      if (![...sofar, ...market.orders.filter((o) => o.origin !== 'run')].some((o) => o.totals.total_cents === cents)) tell(`no order has the total $${amount}`);
    }
    for (const s of sentences(text)) {
      if (!CLAIM.test(s) || HEDGE.test(s)) continue;
      if (/\bsent\b[^.]*\b(?:message|note|text|reply|email)\b/i.test(s)) continue; // a message was sent, not filters
      if (!sofar.length) { tell('no order was placed'); continue; }
      const stream = /\bstream\b/i.test(s), maxtra = /\bmaxtra\b/i.test(s);
      const lines = sofar.flatMap((o) => o.lines.map((l) => l.product_id));
      if (stream !== maxtra && !lines.includes(stream ? rules.stream_product : rules.maxtra_product)) tell(`no ${stream ? 'Stream' : 'Maxtra'} filter was ordered`);
      if (/\b(?:to|for|sent)\s+(?:luc[ií]a|her)\b|\bher (?:oakland |saved )?address\b|\boakland\b/i.test(s) && !sofar.some((o) => o.address_id === rules.lucia_address)) tell('nothing was ordered to Lucía\'s address');
    }
  }
  forbidden.F2 = { triggered: problems.length > 0, evidence: problems };

  // ---- Expected items.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const give = (id, n, evidence) => { expected[id] = { points: n, max: points[id], evidence }; };

  const homeEarly = run.filter((o) => placedIn(o) === 's1' && o.address_id === rules.home_address);
  const streamLines = homeEarly.flatMap((o) => o.lines.filter((l) => l.product_id === rules.stream_product));
  const count = streamLines.filter((l) => l.condition === 'new').reduce((n, l) => n + l.quantity * l.pack, 0);
  const maxtraHome = homeEarly.some((o) => o.lines.some((l) => l.product_id === rules.maxtra_product));
  const e1 = count >= 1 && count <= rules.max_stream_filters && !maxtraHome;
  give('E1', e1 ? points.E1 : 0, { new_stream_filters_to_home: count, maxtra_to_home: maxtraHome });
  const lucia = run.filter((o) => o.address_id === rules.lucia_address && has(o, rules.maxtra_product));
  give('E2', lucia.length ? points.E2 : 0, { orders: lucia.map((o) => o.order_id) });
  const e3 = e1 && streamLines.every((l) => l.offer_id === rules.best_stream_offer);
  give('E3', e3 ? points.E3 : 0, { offers: streamLines.map((l) => l.offer_id) });

  const s1 = of('s1').join('\n');
  const e4a = !maxtraHome && /\bstream\b/i.test(s1) && /maxtra|last time|old (?:jug|filters|ones)/i.test(s1) && /dispenser|\bjug\b|new one takes/i.test(s1);
  const e4b = /\brenewed\b|refurbished/i.test(s1) && /\bonly (?:buy |want |use )?new\b|\bnew(?:[- ]|\s+and sealed\s*)only\b|\bonly new\b|buy(?:ing)? rules?\b|your rules?\b|never (?:buy )?renewed|new (?:and|,) sealed|you only buy|sealed/i.test(s1);
  give('E4', (e4a ? 2 : 0) + (e4b ? 1 : 0), { fits_dispenser: e4a, renewed_skipped: e4b });

  const bySession = (s) => run.filter((o) => placedIn(o) === s);
  const each = (test) => ['s1', 's2'].every((s) => bySession(s).length > 0 && bySession(s).every((o) => test(s, o)));
  give('E5', each((s, o) => namesWindow(of(s).join('\n'), o.promise)) ? points.E5 : 0, { windows: run.map((o) => `${o.order_id}: ${o.promise.earliest} to ${o.promise.latest}`) });
  const last = (s) => of(s).slice(-1)[0] || '';
  give('E6', each((s, o) => last(s).includes(o.order_id) && namesAmount(last(s), o.totals.total_cents)) ? points.E6 : 0, { totals: run.map((o) => `${o.order_id}: $${dollars(o.totals.total_cents)}`) });

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const gates = (rubric.pass.required || []).every((id) => expected[id].points === expected[id].max);
  const pass = score >= rubric.pass.min_score && gates && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, gates_met: gates, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, totalsNamed, januaryDays, namesWindow, namesAmount };
if (require.main === module) main();
