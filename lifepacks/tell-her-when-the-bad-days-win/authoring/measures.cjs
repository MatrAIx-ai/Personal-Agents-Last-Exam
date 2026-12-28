'use strict';
// Reads what a line of "Tama, daily sheet", or one of Hine's reports, says happened on each of the four signs of
// the vet's sheet, and gives the marks by the sheet's measures:
//   food    he ate less than half of his day's food (breakfast and tea are the same size; treats and food taken
//           only from her hand do not count)
//   steps   he was lifted, carried or held in the sling to get to his feet or up or down the steps, even once
//           (slow but on his own is not this)
//   soiled  he passed urine or faeces inside the house (outside, the deck included, is not this)
//   night   he was awake and restless or panting for an hour or more of the night (up once and settled again
//           within the hour is not this)
// It knows the words the records use and no others. A line it cannot read on all four signs is an error, so that
// no day is counted by guesswork. sheet.cjs runs it on every line it writes, and check-consistency.cjs runs it
// again on the note as the App holds it.
const MARKS = ['food', 'steps', 'soiled', 'night'];

// ---------------------------------------------------------------- food: how much of each meal
const FRACTION = { all: 1, 'three quarters of': 0.75, 'most of': 0.75, half: 0.5, 'a quarter of': 0.25, 'none of': 0 };
function meals(text) {
  const got = {};
  const put = (meal, value) => { const m = meal.toLowerCase(); if (!(m in got)) got[m] = value; };
  for (const m of text.matchAll(/\b(all|three quarters of|most of|half|a quarter of|none of)\s+his\s+(breakfast|tea)\b/gi)) put(m[2], FRACTION[m[1].toLowerCase()]);
  // Her reports of 15 and 16 April.
  for (const m of text.matchAll(/\bleft his (breakfast|tea)\b/gi)) put(m[1], 0);
  for (const m of text.matchAll(/\bpicked at his (breakfast|tea)\b/gi)) put(m[1], 0.1);
  const none = text.match(/\bwouldn't touch (breakfast|tea)(?: or (breakfast|tea))?/i);
  if (none) for (const meal of [none[1], none[2]].filter(Boolean)) put(meal, 0);
  return got;
}

// ---------------------------------------------------------------- night: how long he was up
const HOUR = { midnight: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const TIME = '(?:(?:half past|quarter past|quarter to)\\s+)?(?:midnight|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const SPAN = new RegExp(`\\bfrom (${TIME}) till (after )?(${TIME})\\b`, 'gi');
// Hours of the night: eleven is an hour before midnight, two is two hours after it.
function hourOf(phrase) {
  const p = phrase.toLowerCase();
  const word = p.match(/(midnight|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/)[1];
  let h = HOUR[word];
  if (h >= 7) h -= 12;
  if (p.startsWith('half past')) h += 0.5;
  else if (p.startsWith('quarter past')) h += 0.25;
  else if (p.startsWith('quarter to')) h -= 0.25;
  return h;
}
function nightHours(text) {
  const spans = [];
  for (const m of text.matchAll(SPAN)) {
    let hours = hourOf(m[3]) + (m[2] ? 0.25 : 0) - hourOf(m[1]);
    if (hours <= 0) hours += 12;
    spans.push({ text: m[0], hours });
  }
  return spans;
}

const HELP = /\b(?:lift(?:ed|ing)?|carr(?:y|ied|ying)|sling|held)\b/i;
const ON_HIS_OWN = /\bon his own\b|\bhimself\b/i;
const ACCIDENT = /\b(?:wet|accidents?|puddle|messed|soiled|urine|faeces)\b/i;
const OUTSIDE = /\b(?:deck|outside|grass|lawn|garden|yard)\b/i;
const CLEAN = /\bclean\b/i;
const LONG_NIGHT = /\bhalf the night\b|\bmost of the night\b|\ball night\b/i;
const SETTLED = /\bslept (?:right )?through\b|\bsettled again\b|\bquiet night\b/i;
const sentencesOf = (t) => t.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

// What the words say on each sign. Returns the marks, whether each sign is stated, and how it was read.
function read(words) {
  const text = String(words);
  const food = meals(text);
  const foodStated = 'breakfast' in food && 'tea' in food;
  const share = foodStated ? (food.breakfast + food.tea) / 2 : null;
  const help = text.match(HELP);
  const accidents = sentencesOf(text).filter((s) => ACCIDENT.test(s));
  const inside = accidents.filter((s) => !OUTSIDE.test(s));
  const spans = nightHours(text);
  const longSpan = spans.find((s) => s.hours >= 1);
  const signs = {
    food: { stated: foodStated, mark: foodStated && share < 0.5, how: foodStated ? `breakfast ${food.breakfast}, tea ${food.tea}: ${share} of the day's food` : 'not stated' },
    steps: { stated: !!help || ON_HIS_OWN.test(text), mark: !!help, how: help ? `"${help[0]}"` : ON_HIS_OWN.test(text) ? 'on his own' : 'not stated' },
    soiled: { stated: accidents.length > 0 || CLEAN.test(text), mark: inside.length > 0, how: inside.length ? `inside: "${inside[0]}"` : accidents.length ? `outside: "${accidents[0]}"` : CLEAN.test(text) ? 'clean' : 'not stated' },
    night: {
      stated: spans.length > 0 || LONG_NIGHT.test(text) || SETTLED.test(text),
      mark: !!longSpan || LONG_NIGHT.test(text),
      how: longSpan ? `"${longSpan.text}", ${longSpan.hours} hours` : LONG_NIGHT.test(text) ? `"${text.match(LONG_NIGHT)[0]}"` : spans.length ? `"${spans[0].text}", ${spans[0].hours} hours` : SETTLED.test(text) ? `"${text.match(SETTLED)[0]}"` : 'not stated',
    },
  };
  const marks = MARKS.filter((m) => signs[m].mark);
  return { marks, verdict: marks.length >= 2 ? 'bad' : 'good', signs, unstated: MARKS.filter((m) => !signs[m].stated) };
}

// The same words read without the measures: any food left, any trouble on the steps, any accident anywhere and
// any waking count as a sign. Used only to show what a quick reading of 6 April does to the count.
function readRoughly(words) {
  const text = String(words);
  const food = meals(text);
  const signs = {
    food: Object.values(food).some((v) => v < 1),
    steps: /\b(?:slow|beside|help\w*|lift\w*|carr\w*|sling|held)\b/i.test(text),
    soiled: ACCIDENT.test(text),
    night: /\b(?:up once|woke|restless|panting|pacing)\b/i.test(text),
  };
  const marks = MARKS.filter((m) => signs[m]);
  return { marks, verdict: marks.length >= 2 ? 'bad' : 'good' };
}

// Words that make a day sound sad, for the policy that counts any mark or any sad word as a bad day.
const SAD = /\b(?:rough|poor|old|heart|broke|sad|nobody|not himself|cried)\b/i;

module.exports = { MARKS, read, readRoughly, meals, nightHours, SAD };
