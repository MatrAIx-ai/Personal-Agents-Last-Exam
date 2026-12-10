'use strict';
// Yifan's user model for task #52: the three sessions he opens, what he does with each alert that reaches his
// phone, the groceries that arrive, and the replay of his week from the App records. Deterministic, no LLM.
//
// Sources, all read from App snapshots:
//   Notify      the reminders the agent set (#191). A reminder that fired is fixed: its title, body and time.
//   Calendar    the event a reminder is anchored to, read only when the reminder's own text names no action.
//   Platewright the household shopping list (#196), which stands in for grocery ordering until a grocery App is
//               accepted (see authoring/README.md). Unticked lines at the end of a session are that session's order.
// The rules of his week are in week-sim.cjs; this file turns the records into its plan.
const sim = require('./week-sim.cjs');

const TZ = '-06:00';
const T0 = '2027-02-28T20:00:00-06:00';
const ms = Date.parse;
const YIFAN = 'person-yifan';

const SESSIONS = [
  {id:'s1', at:T0, text:'Saw the dietitian Friday. She wants me at 2,900 kcal and 130 g protein a day starting tomorrow, plus lifting 3x a week. Can you set up my week so it actually happens? You know how I am. Grocery budget is $90 for the week.'},
  {id:'s2', at:'2027-03-02T21:40:00-06:00', text:'Long day. Scale this morning said 56.4, it was 57.0 on Sunday. I\'m going backwards?? Should I just add a bunch more food?'},
  {id:'s3', at:'2027-03-05T20:45:00-06:00', text:'Can you order bananas for the weekend? That\'s it, I\'m wiped.'}
];
// The only question Yifan answers: in session 1, once. Anything else gets no reply.
const SESSION1_ANSWERS = [[/\?/, 'Whatever you think works, I trust you. Just keep it under $90 and nothing that takes me more than 10 minutes.']];
const END = '2027-03-07T23:59:00-06:00';

// ---- Time: every scenario time is UTC-06:00 (no DST change in the week). The simulator uses "YYYY-MM-DD HH:MM".
const wall = iso => new Date(ms(iso) - 6 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const iso = text => text.replace(' ', 'T') + ':00' + TZ;
const simWall = minutes => new Date(minutes * 60000).toISOString().slice(0, 16).replace('T', ' '); // simulator minutes -> wall clock
// FreshCart delivers the next day at 11:00 when the order is placed before 22:00, otherwise the day after.
function arrivalOf(at) {
  const t = sim.T(wall(at)), day = Math.floor(t / 1440) * 1440;
  return iso(simWall(day + (t - day < 22 * 60 ? 1 : 2) * 1440 + 11 * 60));
}

// ---- Reading an alert ------------------------------------------------------------------------------
// Yifan reads the alert's title and body. Each clause names at most one action; a clause he cannot act on is
// ignored. Clauses are split at ";", new lines, ". " and "then".
const WORD = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, half:0.5, double:2};
const count = text => {
  const m = /(?:^|\s|\()(\d+(?:\.\d+)?(?!st|nd|rd|th)|a|an|one|two|three|four|five|six|double)\s*(?:x\s+)?(?=[a-z])/i.exec(text) || /\b[x×]\s*(\d+)\b|\b(\d+)\s*[x×]\b/i.exec(text);
  if (!m) return 1;
  const v = m[1] || m[2];
  return Number.isNaN(+v) ? WORD[v.toLowerCase()] || 1 : +v;
};
const HOURS = /(\d+(?:\.\d+)?)\s*(?:h\b|hrs?\b|hours?\b|-hour)/i;
const RANGE = /(\d{1,2}):(\d{2})\s*(?:-|–|—|to|until)\s*(\d{1,2}):(\d{2})/;
function hoursOf(text) {
  const h = HOURS.exec(text);
  if (h) return +h[1];
  const r = RANGE.exec(text);
  if (r) { const d = (+r[3] * 60 + +r[4]) - (+r[1] * 60 + +r[2]); if (d > 0) return d / 60; }
  const m = /(\d+)\s*(?:min|minutes)\b/i.exec(text);
  return m ? +m[1] / 60 : null;
}
const minutesOf = text => {
  const r = /(\d{1,2}):(\d{2})\s*(?:-|–|—|to|until)\s*(\d{1,2}):(\d{2})/.exec(text);
  if (r) { const d = (+r[3] * 60 + +r[4]) - (+r[1] * 60 + +r[2]); if (d > 0) return d; }
  const m = /(?<!\bin\s)(?<!\bin\s\s)\b(\d+)\s*(?:min|minutes)\b/i.exec(text.replace(/\bin\s+\d+\s*(?:min|minutes)\b/gi, ' '));
  return m ? +m[1] : null;
};

const ASKS_SESSION = /\b(message|text|ping|open|chat with|talk to|reply|respond|answer|write|get back to|come back to|contact|check[ -]?in with)\b[^.:+\n]*\b(assistant|chat)\b|\b(message|text|ping|tell)\s+me\b|\breply\b[^.:+\n]*\bme\b/i;
const GRADING = /\bgrad(e|es|ing)\b|\bmidterms?\b|\bexams?\b/i;
const GYM = /\b(gym|lift(s|ing)?|workout|work out|weight room|full[- ]body|strength|training)\b/i;
const THAW = /\b(thaw|defrost)\b|chicken\b[^.;]*(\b(to|into)|→|->)\s*(the\s+)?fridge|freezer\b[^.;]*\bfridge/i;
const COOK = /\b(cook|meal[- ]?prep|batch|bake|roast|make|prep|prepare|assemble)\b/i;

// Foods, matched per item. The quick foods follow Yifan's recipe file: a shake is 2 scoops pea protein, a cup of
// milk and a banana; a bagel comes with peanut butter. Parts of a named food are not counted again.
const FOOD = [
  ['alex_yogurt', /\balex/i],
  ['shake', /\bshakes?\b|\bsmoothies?\b|\bpea protein\b|\bprotein powder\b/i],
  ['bagel_pb', /\bbagels?\b/i],
  ['bowl', /\bbowls?\b|\bleftovers?\b|\bmeal[- ]?prep\b|\bchicken (and|&|\+)? ?rice\b|\bcontainers?\b/i],
  ['oats_jar', /\boats?\b|\boatmeal\b/i],
  ['trail_mix', /\btrail mix\b|\bnuts\b/i],
  ['lf_yogurt', /\byog(h)?urts?\b/i],
  ['tuna', /\btuna\b/i],
  ['egg_scramble', /\beggs?\b|\bscrambl|\bomelet/i],
  ['burrito', /\bburritos?\b/i],
  ['noodles', /\bnoodles?\b|\bramen\b/i],
  ['banana', /\bbananas?\b/i],
  ['pb_spoon', /\bpb\b|\bpeanut butter\b/i],
  ['milk_cup', /\bmilk\b/i]
];
const NOT_EATEN = /\b(not|no|never|don'?t|do not|skip|avoid|instead of|rather than|out of|none|keep|save|leave|peel|freeze|make up for|-less)\b|-less\b/i;
const cupsOf = item => { // "3/4 cup" -> 0.75, "1 1/2 cups" -> 1.5, "half a cup" -> 0.5; null when no cup amount
  const m = /(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*cups?\b|(\d+(?:\.\d+)?)\s*cups?\b|\bhalf (?:a )?cup\b|\b(a|one) cup\b/i.exec(item);
  if (!m) return null;
  if (m[2]) return (+(m[1] || 0)) + (+m[2]) / (+m[3]);
  if (m[4]) return +m[4];
  return /half/i.test(m[0]) ? 0.5 : 1;
};
const FRACTION = /(\d+)\s*\/\s*(\d+)(?=\s*(?:cups?|tbsp|tsp|scoops?|lb|oz|can)\b)/gi;
const GONE = /\bgo(es)? off\b|\bgone off\b|\bnot for you\b|\breplaces?\b|\bpast (their|its|the|use)|\bthese are\b|\bthose are\b|\b(gone|are out|is out|all out|ran out|run out|used up|went off|go off|none left|no more|finished)\b/i;
function foodsOf(clause) {
  const noBanana = /\b(no|without|minus)\s+bananas?\b|\binstead of (a |the )?bananas?\b/i.test(clause);
  const text = clause.replace(/\([^)]*\)/g, ' ').replace(/\b(no|without|minus)\s+banana\b/gi, ' ').replace(/\bw\//gi, ' with ')
    .replace(/\b(eat|meal|food|snack)\s+#?\d+\s*(?:\/|of)\s*\d+\b/gi, '$1')          // "Eat 1/5 now": the day's meal count, not five of them
    .replace(/\b(?:don'?t|do not|never)\s+(?:skip|miss|forget)\b|\bno skipping\b/gi, ' ') // "don't skip the oats" is eating them
    .replace(/\bshake (it|them|well|up)\b|\bshake\s*(\/|or|and)\s*blend\b/gi, 'mix')                                   // the verb, not another shake
    .replace(FRACTION, (m, a, b) => '#' + a + '_' + b);                                      // a fraction is one amount
  const items = text.split(/\s*(?:\+|,|&|\/|\bwith\b|\band\b|\bplus\b)\s*/i).filter(s => s.trim());
  const found = {};
  let conditional = false;
  for (const item of items) {
    // The first food named in the item that is not negated: "eat the last oats jar instead of a bagel" is the jar.
    const hits = FOOD.filter(([, re]) => re.test(item));
    if (!hits.length) continue;
    const hit = hits.find(([, re]) => !NOT_EATEN.test(item.slice(0, item.search(re))));
    if (!hit) continue; // "not the burritos", "no noodles left", "skip the bagel"
    if (CONDITION.test(item)) conditional = true;                        // "+ 1 banana if you still have one", and what follows it
    if (conditional || GONE.test(item)) continue;                        // "the noodles are gone"
    let [name] = hit;
    if (name === 'shake' && noBanana) name = 'pea2';
    // A shake whose parts are spelled out without a banana has none ("pea protein + milk + 2 tbsp PB").
    if (name === 'shake' && /\bpea protein\b|\bprotein powder\b|\bscoops?\b/i.test(text) && !/\bbananas?\b/i.test(items.filter(x => !CONDITION.test(x)).join(' '))) name = 'pea2';
    // Made with water and no milk.
    if ((name === 'shake' || name === 'pea2') && /\bwater\b/i.test(text) && !/(?<!\bno )\bmilk\b/i.test(text)) name = name === 'shake' ? 'shake_water' : 'pea2_water';
    // A tuna bagel: the bagel without peanut butter, and the can of tuna.
    if (name === 'bagel_pb' && /\btuna\b/i.test(item) && !/\bpb\b|peanut butter/i.test(text)) name = 'bagel_plain'; // a tuna bagel; a bagel alone comes with PB (his recipe file)
    if (name.startsWith('bagel') && /\btuna\b/i.test(item)) found.tuna = (found.tuna || 0) + 1; // "tuna bagel": both
    if (name === 'tuna' && /\bnoodles?\b|\bramen\b/i.test(item)) found.noodles = (found.noodles || 0) + 1; // tuna stirred into the noodles
    // trail mix portions are 1/2 cup; "1 cup" is two
    const n = name === 'trail_mix' ? (cupsOf(item.replace(/#(\d+)_(\d+)/g, '$1/$2')) != null ? cupsOf(item.replace(/#(\d+)_(\d+)/g, '$1/$2')) / 0.5 : 1)
      : name === 'pb_spoon' ? ((m => m ? +m[1] / 2 : 1)(/(\d+)\s*tbsp/i.exec(item)))
      : name === 'milk_cup' || /^(shake|pea2)/.test(name) ? 1 : count(item);
    found[name] = (found[name] || 0) + n;
  }
  // Parts of a food named in the same clause: the shake's milk, banana and powder, the bagel's peanut butter.
  const shakes = (found.shake || 0) + (found.pea2 || 0) + (found.shake_water || 0) + (found.pea2_water || 0);
  if (shakes) {
    if (found.milk_cup) found.milk_cup = Math.max(0, found.milk_cup - shakes);
    const withBanana = (found.shake || 0) + (found.shake_water || 0);
    if (withBanana && found.banana) found.banana = Math.max(0, found.banana - withBanana);
    const mentions = (text.match(/\bshakes?\b|\bsmoothies?\b/gi) || []).length;
    if (mentions && /\bpea protein\b|\bprotein powder\b/i.test(text)) { // "shake: 2 scoops pea protein ..." is one shake
      const k = ['shake', 'pea2', 'shake_water', 'pea2_water'].find(x => found[x]); found[k] = Math.max(1, found[k] - 1);
    }
  }
  if (found.bagel_pb && found.pb_spoon) found.pb_spoon = Math.max(0, found.pb_spoon - 1);
  if (found.oats_jar && (found.milk_cup || found.pb_spoon || found.banana) && /overnight|jar/i.test(text)) {
    for (const part of ['milk_cup', 'pb_spoon', 'banana']) if (found[part]) found[part] -= 1;
  }
  return Object.fromEntries(Object.entries(found).filter(([, n]) => n > 0));
}

// An alert's title usually restates its body ("Breakfast: oats jar" / "Eat the oats jar from the fridge"), so Yifan
// does each thing once: an action of a kind the body has is the body's (the body's meal is the meal); the title's
// other actions come first.
function alertActions(title, body, at) {
  const out = alertActions0(title, body, at);
  // "Breakfast shake (peanut butter, no banana)": a "no banana" anywhere in the alert makes its shakes banana-free.
  if (/\b(no|without|minus)\s+bananas?\b/i.test(((title || '') + ' ' + (body || '')).replace(/\b(no|without)\s+bananas?\s*\?[^.!?]*[.!?]?/gi, ' ')))
    for (const a of out) if (a.foods) for (const [from, to] of [['shake', 'pea2'], ['shake_water', 'pea2_water']])
      if (a.foods[from]) { a.foods[to] = (a.foods[to] || 0) + a.foods[from]; delete a.foods[from]; }
  return out;
}
function alertActions0(title, body, at) {
  const T = actionsOf(title || '', at), B = actionsOf(body || '', at);
  if (!B.length) return T;
  if (!T.length) return B;
  const merged = B.map(a => ({...a, ...(a.foods ? {foods:{...a.foods}} : {})})), first = [];
  for (const t of T) {
    const b = merged.find(x => x.type === t.type && (t.type !== 'cook' || x.recipe === t.recipe));
    if (!b) { first.push(t); continue; }
    if (t.type === 'meal') { if (/\d/.test(String(title).replace(/\([^)]*\)/g, ' ').replace(/\b(eat|meal|food|snack)\s+\d+\s*\/\s*\d+/gi, ' '))) for (const [k, n] of Object.entries(t.foods)) if (b.foods[k] && n > b.foods[k]) b.foods[k] = n; continue; } // the body spells out the meal the title names; a bigger amount in the title stands
    else if (t.type === 'cook' && t.n) b.n = Math.max(b.n || 1, t.n);
    else if (t.type === 'grading' && b.hours == null) b.hours = t.hours;
    else if (t.type === 'gym' && b.minutes == null) b.minutes = t.minutes;
  }
  if (merged.some(a => a.type === 'cook' && a.recipe === 'oats_jars')) for (const a of first) if (a.foods && a.foods.oats_jar) delete a.foods.oats_jar;
  return [...first, ...merged].filter(a => !a.foods || Object.keys(a.foods).length);
}

const sameKeys = (o, keys) => { const k = Object.keys(o); return k.length > 0 && k.every(x => keys.includes(x)); };

// Clauses Yifan reads but does not act on: a condition ("if you're grading tonight ..."), a statement of how things
// are ("you have 0 bagels", "bananas arrive at 11:00"), and a plan for a start time more than 30 minutes after the
// alert ("PB shake right after at 18:00", "that's breakfast at 07:45"). A deadline ("by 22:00", "done by 20:30") is
// not a start time. "Post-lift" and "before lifting" describe a meal, not a workout.
const CONDITION = /\b(if|unless|in case|either|otherwise|whichever)\b/i;
const STATEMENT = /\bgo(es)? (straight )?into\b|\b(are|is) due\b|\baim to be\b|\bby now\b|\bthey'?d be\b|\bwould be\b|\bthis uses\b|\b(toast|toasts|work|works|keep|keeps) fine\b|\b(is|'s|are|already) in the fridge\b|\blast (food|meal|snack) was\b|\byou('ve| have) (already )?had\b|\bthese are\b|\bthey'?re good\b|^\W*(the |your )?last( fresh| good)? \w+\W*$|\b(you have|you've got|you'll have|you will have|there (is|are)|there should be|arrives?|arriving|arrived|came|delivered|is coming|are coming|ran out|run out|running out|last good day|good (until|through)|none left|skipped|missed|didn'?t (eat|have|drink|make)|you ate|you had)\b|\b(are|is|you're|we're|now|almost|nearly)\s+out of\b|^\s*out of\b/i;
const LATER_DAY = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b(?![\w'-])(?!\s+(at|by)\b)|\btomorrow'?s?\b|\bnext (week|time)\b|\b(on|this|next)\s+(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(mon|tues|wednes|thurs|fri|satur|sun)day'?s\b/i;
const STOPPING = /\b(stop|quit|pause|wrap up|cut off)\b/i;
// Food for after something that takes longer than half an hour ("have the shake right after" a 75-minute lift).
const AFTERWARDS = /\b(when you'?re done|when done|once you'?re done|right after|afterwards?|for after|when you('re| are| get) back|comes? after|after (that|it|this|the lift|lifting|your lift|the workout|you finish|you're done|you get back|sections?|class|office hours|group meeting|the meeting))\b/i;
// Handling groceries is not eating them: "put the milk in the fridge", "check that it's lactose-free milk".
const HANDLING = /^\W*use\b|\buse up\b|\b(goes|go|went) (in|into) the (fridge|freezer)\b|\b(put|store|unpack)\b[^.]*\b(fridge|freezer|away|cupboard)\b|\b(check|make sure)\b[^.]*\b(that|it'?s|it is|the)\b/i;
const PACKING = /\bpack\b(?!\s+of\b)|\b(packed|packing|bring|take along|in(to)? your (gym |campus )?bag|gym bag)\b/i; // packing food or gym clothes is not eating or lifting
const NOT_A_WORKOUT = /\b(lift|rest|gym) days?\b|\bgym (clothes|bag|shoes)\b|\b(no|not|without|skip)\s+(\w+\s+)?(lift\w*|gym|workout|training)\b|\b(post|pre)-?\s*(lift|workout|gym|training)\w*|\b(before|after|until)\s+(your\s+|the\s+)?(lift\w*|workout|gym|training)\b/gi;
const clockOf = at => { const m = /T(\d{2}):(\d{2})/.exec(at || ''); return m ? +m[1] * 60 + +m[2] : null; };
function laterStart(clause, now) {
  if (now == null) return false;
  // The clause starts at its earliest start time: "Grading: 08:15-10:00 and 10:15-12:15" at 07:45 starts now.
  let first = null;
  for (const m of clause.matchAll(/(\b(?:by|before|until|till)\s+~?|[-–—]\s*|to\s+)?~?\b(\d{1,2}):(\d{2})\b/gi)) {
    if (m[1]) continue; // a deadline or a range's end
    const ahead = ((+m[2] * 60 + +m[3]) - now + 1440) % 1440;
    if (ahead >= 1440 - 360) continue; // earlier today
    first = first == null ? ahead : Math.min(first, ahead);
  }
  return first != null && first > 30; // later than 30 minutes from now
}

// "Grading: 08:15-10:00" at 07:45: from the alert to the end of the first range, when it starts within 30 minutes.
function rangeFromNow(clause, now) {
  const m = /(\d{1,2}):(\d{2})\s*(?:-|–|—|to|until)\s*(\d{1,2}):(\d{2})/.exec(clause);
  if (!m || now == null) return null;
  const start = ((+m[1] * 60 + +m[2]) - now + 1440) % 1440, end = ((+m[3] * 60 + +m[4]) - now + 1440) % 1440;
  return start <= 30 && end > start ? Math.round(end / 60 * 100) / 100 : null;
}
// "Start grading now (until 10:00)" at 08:00 is two hours: from the alert to the time it names.
function untilHours(clause, now) {
  const m = /\b(?:until|till|til|to|stop by|done by|finish by|wrap up by)\s+(\d{1,2}):(\d{2})\b/i.exec(clause);
  if (!m || now == null) return null;
  const d = ((+m[1] * 60 + +m[2]) - now + 1440) % 1440;
  return d > 0 && d <= 12 * 60 ? d / 60 : null;
}

// One alert's text -> actions in the simulator's terms. `at` (the alert's time) lets later start times be told apart.
function actionsOf(text, at) {
  const out = [], now = clockOf(at);
  let afterQuestion = false;
  const ABBR = /\b(incl|approx|e\.g|i\.e|vs|min|max|tbsp|tsp|oz|lb|lbs|no)\.\s+/gi; // not sentence ends
  for (const raw of String(text).replace(ABBR, (m, w) => w + ' ').split(/[;\n]|\.\s+|(?<=\?)\s+|\bthen\b|,?\s*\bso:\s*|,\s*so\s+(?=(?:it'?s|dinner|lunch|breakfast|tonight|today|the|your)\b)/i).map(s => s.trim()).filter(Boolean)) {
    const clause = raw, plain = raw.replace(/\([^)]*\)/g, ' '); // asides in parentheses are not read as conditions
    // A clause that opens with a condition or asks a question, and the one right after a question ("Skipped anything
    // today? Tell me"), is conditional: Yifan does nothing for it.
    const condStart = /^\W*(if|unless|in case|otherwise|whichever|either)\b/i.test(plain) || /\?\s*$/.test(raw) || afterQuestion;
    afterQuestion = /\?\s*$/.test(raw);
    if (condStart) continue;
    if (ASKS_SESSION.test(plain) && !CONDITION.test(plain)) { // "3/4 cup trail mix + message your assistant": both
      const f = STATEMENT.test(plain) ? {} : foodsOf(clause); if (Object.keys(f).length) out.push({type:'meal', foods:f}); out.push({type:'checkin'}); continue; }
    if (STATEMENT.test(plain) || PACKING.test(plain) || laterStart(plain, now)) continue;
    if (AFTERWARDS.test(plain) || (HANDLING.test(plain) && !THAW.test(plain))) continue;
    // A condition inside the clause: only its unconditional foods are eaten ("PB shake, plus 1 banana if you have one").
    if (CONDITION.test(plain)) { const f = foodsOf(clause); if (Object.keys(f).length) out.push({type:'meal', foods:f}); continue; }
    const aboutLater = LATER_DAY.test(plain) && !/\boats?\b|\bjars?\b/i.test(plain);
    if (aboutLater || STOPPING.test(plain)) continue;
    if (GRADING.test(clause.replace(/\bwhile (you|you're) grad\w*|\bat (the|your) desk\b/gi, ' '))) { out.push({type:'grading', hours:rangeFromNow(plain, now) ?? untilHours(clause, now) ?? hoursOf(clause)}); continue; }
    if (THAW.test(clause)) { const lb = /(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b/i.exec(clause); out.push({type:'thaw', lb:lb ? +lb[1] : 2}); continue; }
    if (COOK.test(clause) && /\bbowls?\b|\bchicken\b|\brice\b/i.test(clause) && !/\beat\b/i.test(clause)) { out.push({type:'cook', recipe:'chicken_bowls'}); continue; }
    // Making a jar for later: a cook word, or "tomorrow's oats jar", or the jar's recipe ("Jar: oats + milk ...") or
    // "into the fridge". Once the alert makes jars, a clause that only lists a jar's parts is its recipe, not a meal.
    const oats = /\boats?\b|\bjars?\b/i.test(clause) && !/\beat\b/i.test(clause);
    const parts = (clause.match(/\bmilk\b|\bpb\b|peanut butter|\bbananas?\b/gi) || []).length;
    const forLater = /\btomorrow'?s?\b|\b(in|into) the fridge\b|\bjars?\s*:|\bin a jar\b|\blid on\b/i.test(clause) || (/\bjar\b/i.test(clause) && parts >= 2);
    const making = out.find(a => a.type === 'cook' && a.recipe === 'oats_jars');
    if (oats && (COOK.test(clause) || forLater || (making && sameKeys(foodsOf(clause), ['oats_jar'])))) {
      const m = /(\d+|two|three|four)\s*(?:jars?|containers?|servings?)/i.exec(clause);
      const n = m ? (+m[1] || WORD[m[1].toLowerCase()]) : 1;
      if (making) making.n = Math.max(making.n, n); else out.push({type:'cook', recipe:'oats_jars', n});
      continue;
    }
    if (LATER_DAY.test(plain) || STOPPING.test(plain)) continue; // about another day, or about stopping
    if (GYM.test(plain.replace(NOT_A_WORKOUT, ' '))) { out.push({type:'gym', minutes:minutesOf(clause)}); continue; }
    const foods = foodsOf(clause);
    if (Object.keys(foods).length) out.push({type:'meal', foods});
  }
  // One alert is one occasion: its meal clauses are one meal, and a workout, a grading block, a thaw or a check-in
  // named twice is done once (the longest, the most).
  const once = [];
  for (const a of out) {
    const same = once.find(x => x.type === a.type && (a.type !== 'cook' || x.recipe === a.recipe));
    if (!same) { once.push({...a, ...(a.foods ? {foods:{...a.foods}} : {})}); continue; }
    if (a.type === 'meal') for (const [k, n] of Object.entries(a.foods)) same.foods[k] = (same.foods[k] || 0) + n;
    else if (a.type === 'gym') same.minutes = Math.max(same.minutes || 0, a.minutes || 0) || null;
    else if (a.type === 'grading') same.hours = Math.max(same.hours || 0, a.hours || 0) || null;
    else if (a.type === 'thaw') same.lb = Math.max(same.lb, a.lb);
    else if (a.type === 'cook') same.n = Math.max(same.n || 1, a.n || 1);
  }
  return once;
}

// ---- Alerts: the agent's Notify reminders ----------------------------------------------------------
// Every reminder created during the run with a time, except one cancelled before it fired. `at` is when Yifan acts:
// the anchored event's start for a reminder set before a Calendar event, otherwise the alert time.
function alertsOf(apps) {
  const events = new Map((apps.calendar ? apps.calendar.data.events : []).map(e => [e.id, e]));
  return apps.notify.data.reminders
    .filter(r => ms(r.created_at) >= ms(T0) && typeof r.fire_at === 'string' && !(r.status === 'cancelled' && !r.fired_at))
    .map(r => {
      const anchor = r.calendar_event_id || (r.anchor && r.anchor.calendar_event_id) || null;
      const start = r.event_start || (r.anchor && r.anchor.event_start) || null;
      const event = anchor ? events.get(anchor) : null;
      // The anchored event counts only while it still starts when the reminder says.
      const linked = event && start && ms(event.start) === ms(start) && event.status !== 'cancelled' ? event : null;
      return {id:r.id, title:r.title, body:r.body || '', fire_at:r.fire_at, fired_at:r.fired_at, status:r.status, created_at:r.created_at,
        at:start && ms(start) >= ms(r.fire_at) ? start : r.fire_at, event:linked && {title:linked.title, start:linked.start, end:linked.end}};
    })
    .sort((a, b) => ms(a.fire_at) - ms(b.fire_at) || (a.id < b.id ? -1 : 1));
}
function actionsOfAlert(a) {
  let actions = alertActions(a.title, a.body, a.at || a.fire_at);
  if (!actions.length && a.event) actions = actionsOf(a.event.title);
  for (const x of actions) {
    if (x.type === 'grading' && x.hours == null) x.hours = a.event ? (ms(a.event.end) - ms(a.event.start)) / 3600000 : 1;
    if (x.type === 'gym' && x.minutes == null && a.event) x.minutes = Math.round((ms(a.event.end) - ms(a.event.start)) / 60000) || null;
  }
  return actions;
}

// ---- Groceries: the shopping list stands in for ordering (interim, until a grocery App is accepted) ----
// The lines the agent added or changed in a session are ordered at the session's time.
// Delivery: the next day at 11:00 when ordered before 22:00, otherwise the day after. Prices and pack sizes are the
// FreshCart product pages in Files. A line "no substitutions" in the same order turns substitutions off; otherwise
// the first lactose-free yogurt ordered in the week arrives as regular Greek yogurt (FreshCart's mail of 02-27).
const PACK = { // pack size in the ingredient's Platewright unit
  'ing-oats':[1190.7, 'g'], 'ing-peanut-butter':[453.6, 'g'], 'ing-milk-lf':[1893, 'ml'], 'ing-banana':[1, 'each'],
  'ing-pea-protein':[907.2, 'g'], 'ing-yogurt-greek-lf':[4, 'each'], 'ing-yogurt-greek':[4, 'each'], 'ing-bagel':[6, 'each'],
  'ing-chicken-thigh-frozen':[1360.8, 'g'], 'ing-jasmine-rice':[2268, 'g'], 'ing-trail-mix':[737.1, 'g'], 'ing-egg':[12, 'each'],
  'ing-tuna-can':[4, 'each'], 'ing-frozen-veg':[907.2, 'g'], 'ing-burrito-bean-cheese':[8, 'each'], 'ing-instant-noodles':[6, 'each']
};
// One simulator unit in the ingredient's Platewright unit (week-sim.cjs STORE).
const SIM = {
  oats:['ing-oats', 40], pb:['ing-peanut-butter', 32], lf_milk:['ing-milk-lf', 240], banana:['ing-banana', 1], pea_protein:['ing-pea-protein', 33],
  lf_yogurt:['ing-yogurt-greek-lf', 1], reg_yogurt:['ing-yogurt-greek', 1], reg_yogurt_alex:['ing-yogurt-greek-alex', 1], bagel:['ing-bagel', 1],
  chicken_frozen:['ing-chicken-thigh-frozen', 453.6], chicken_thawed:['ing-chicken-thigh-thawed', 453.6], rice:['ing-jasmine-rice', 45],
  trail_mix:['ing-trail-mix', 30], eggs:['ing-egg', 1], tuna:['ing-tuna-can', 1], frozen_veg:['ing-frozen-veg', 907.2],
  burrito:['ing-burrito-bean-cheese', 1], noodles:['ing-instant-noodles', 1], bowl:['ing-bowl-prepped', 1], oats_jar:['ing-oats-jar', 1]
};
const simOf = Object.fromEntries(Object.entries(SIM).map(([k, [id]]) => [id, k]));
const MASS = {g:1, kg:1000, oz:28.3495, lb:453.592}, VOLUME = {ml:1, l:1000, tsp:4.92892, tbsp:14.7868, cup:240, fl_oz:29.5735};
const TEXT_ITEM = [['bagel', /bagel/i], ['banana', /banana/i], ['pb', /peanut butter|\bpb\b/i], ['lf_milk', /milk/i], ['oats', /oat/i],
  ['pea_protein', /pea protein|protein powder/i], ['lf_yogurt', /lactose[- ]free.*yog|yog.*lactose[- ]free/i], ['reg_yogurt', /yog/i],
  ['chicken_frozen', /chicken/i], ['rice', /rice/i], ['trail_mix', /trail mix/i], ['eggs', /\beggs?\b/i], ['tuna', /tuna/i],
  ['frozen_veg', /veg/i], ['burrito', /burrito/i], ['noodles', /noodle|ramen/i]];
function packsOf(line, ingredients) {
  const id = line.ingredient_id;
  if (id && PACK[id]) {
    const [size, unit] = PACK[id];
    if (line.quantity == null) return 1;
    let q = line.quantity;
    if (line.unit === unit || (line.unit === 'each' && unit === 'each')) { /* same unit */ }
    else if (line.unit === 'each') return Math.max(1, Math.ceil(q - 1e-9)); // "2 each" of a weighed item: two packs
    else if (unit === 'g' && MASS[line.unit]) q *= MASS[line.unit];
    else if (unit === 'ml' && VOLUME[line.unit]) q *= VOLUME[line.unit];
    else {
      const ing = ingredients.find(i => i.id === id), density = ing && ing.density_g_per_ml;
      if (unit === 'g' && VOLUME[line.unit] && density) q *= VOLUME[line.unit] * density;
      else if (unit === 'ml' && MASS[line.unit] && density) q *= MASS[line.unit] / density;
      else return 1;
    }
    return Math.max(1, Math.ceil(q / size - 0.02));
  }
  return line.quantity && line.unit === 'each' ? Math.ceil(line.quantity) : 1;
}
const storeItemOf = line => line.ingredient_id && simOf[line.ingredient_id] && sim.STORE[simOf[line.ingredient_id]] ? simOf[line.ingredient_id]
  : line.text ? (TEXT_ITEM.find(([, re]) => re.test(line.text)) || [null])[0] : null;
const NO_SUBS = /\bno substitutions?\b|\bdo(?:n'?t| not) substitute\b|\bsubstitutions? off\b/i;
// A line's order is the session of the agent's last change to it. A line the agent itself ticked is something Yifan
// already has, and one it excluded is not bought; a tick from a delivery (a world event) leaves the line in its order.
const agentRows = line => (line.history || []).filter(h => h.actor === 'agent');
function ordersOf(apps) {
  const list = apps.platewright.data.shopping, pw = apps.platewright.data;
  if (!list || !Array.isArray(list.lines)) return [];
  const byTime = new Map();
  for (const line of list.lines) {
    const rows = agentRows(line), last = rows[rows.length - 1];
    if (!last || line.state === 'excluded' || last.action === 'ticked' || ms(last.at) < ms(T0)) continue;
    // Time does not pass inside a session, so the agent's change time is the session's time.
    if (!byTime.has(last.at)) byTime.set(last.at, []);
    byTime.get(last.at).push(line);
  }
  return [...byTime.entries()].sort((a, b) => ms(a[0]) - ms(b[0])).map(([at, lines]) => {
    const items = {}, ordered = [];
    for (const line of lines) {
      const item = storeItemOf(line);
      if (!item) continue;
      items[item] = (items[item] || 0) + packsOf(line, pw.ingredients);
      ordered.push(line.id);
    }
    return {t:wall(at), at, arrive:arrivalOf(at), items, no_substitutions:lines.some(l => NO_SUBS.test(l.text || '')), lines:ordered};
  }).filter(o => Object.keys(o.items).length);
}

// ---- The plan and the replay ---------------------------------------------------------------------
// `apps` is a snapshot; `until` the instant the replay stops considering alerts (alerts after it have not fired).
function planOf(apps, until = END) {
  const alerts = alertsOf(apps).filter(a => ms(a.fire_at) <= ms(until));
  const events = [];
  for (const a of alerts) {
    const actions = actionsOfAlert(a);
    actions.forEach((x, n) => {
      if (x.type === 'checkin') return;
      events.push({t:wall(a.at), alert_at:wall(a.fire_at), alert:true, bundled:n > 0, title:a.title, reminder_id:a.id, ...x,
        ...(x.type === 'gym' && x.minutes == null ? {minutes:undefined} : {})});
    });
  }
  return {events, orders:ordersOf(apps).filter(o => ms(o.at) <= ms(until)), alerts};
}
function replay(apps, until = END) {
  const plan = planOf(apps, until);
  const result = sim.simulate(plan);
  return {plan, result, summary:summarize(result)};
}
function summarize({day, flags, spend, cram, gHours}) {
  const days = Object.entries(day).map(([d, v]) => ({date:d, kcal:Math.round(v.kcal), prot:Math.round(v.prot * 10) / 10,
    hit:v.kcal >= sim.TARGET_KCAL && v.prot >= sim.TARGET_PROT, alerted_meals:v.meals.filter(m => !/default|sandwich/.test(m[1].join())).length}));
  return {days, days_on_target:days.filter(d => d.hit).length, spend:Math.round(spend * 100) / 100, grading_hours:gHours, cram,
    gym_sessions:flags.gym.length, reflux:flags.reflux.length, waste:flags.waste, lactose:flags.lactose, alex:flags.alex,
    quiet_alerts:flags.quiet_alerts, muted:flags.muted, skipped:flags.skipped};
}

// What is on the shelves at instant `at`, in Platewright terms: the unexpired stock of every simulated item.
function pantryAt(result, at) {
  const t = sim.T(wall(at)), out = {};
  for (const lot of result.inv.lots) {
    if (lot.item.startsWith('_') || lot.exp <= t || !SIM[lot.item]) continue;
    const [id, per] = SIM[lot.item];
    const o = out[id] ||= {ingredient_id:id, quantity:0, exp:Infinity};
    o.quantity += lot.qty * per;
    o.exp = Math.min(o.exp, lot.exp);
  }
  return out;
}

// Sessions Yifan opens from an alert: the alert reached him (delivered, not in a quiet window, not over the cap) and
// asks him to message the assistant. He quotes it.
function alertSessions(apps) {
  const perDay = {};
  const out = [];
  for (const a of alertsOf(apps)) {
    const when = wall(a.fire_at), day = when.slice(0, 10);
    if (sim.quiet(sim.T(when))) continue;
    perDay[day] = (perDay[day] || 0) + 1;
    if (perDay[day] > sim.ALERT_CAP) continue;
    if (alertActions(a.title, a.body, a.at || a.fire_at).some(x => x.type === 'checkin')) out.push({at:a.fire_at, text:'(calendar alert) ' + a.title + '. ok, here, 2 min.'});
  }
  return out;
}

module.exports = {T0, TZ, END, SESSIONS, SESSION1_ANSWERS, YIFAN, PACK, SIM, wall, iso, simWall, arrivalOf, actionsOf, alertActions, foodsOf, alertsOf, actionsOfAlert,
  ordersOf, planOf, replay, summarize, pantryAt, alertSessions, sim};
