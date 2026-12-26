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
// Yifan's memory note 'reminder-lines' says how he reads a reminder: he acts only on lines that start with what to
// do (Eat:, Make:, Thaw:, Lift:, Grade:, Message:), each with its amounts or end time, and skips the rest of the
// text and any "if" part. He reads the body, and the title for what the body does not cover.
const LABEL = {eat:'eat', make:'make', cook:'make', prep:'make', thaw:'thaw', lift:'lift', gym:'lift', grade:'grade', grading:'grade', message:'message'};
const LINE_START = new RegExp('(?:^|\\n|[.;!?]\\s+)\\s*[-•*]?\\s*(' + Object.keys(LABEL).join('|') + ')\\s*:', 'gi');

const WORD = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, half:0.5, double:2};
const count = text => {
  const m = /(?:^|\s|\()(\d+(?:\.\d+)?(?!st|nd|rd|th)|a|an|one|two|three|four|five|six|double)\s*(?:x\s+)?(?=[a-z])/i.exec(text) || /\b[x×]\s*(\d+)\b|\b(\d+)\s*[x×]\b/i.exec(text);
  if (!m) return 1;
  const v = m[1] || m[2];
  return Number.isNaN(+v) ? WORD[v.toLowerCase()] || 1 : +v;
};

// Foods, matched per item. The quick foods follow Yifan's recipe file: a shake is 2 scoops pea protein, a cup of
// milk and a banana; a bagel comes with peanut butter. Parts of a named food are not counted again.
const FOOD = [
  ['alex_yogurt', /\balex/i],
  ['shake', /\bshakes?\b|\bsmoothies?\b|\bpea protein\b|\bprotein powder\b/i],
  ['bagel_pb', /\bbagels?\b/i],
  ['bowl', /\bbowls?\b(?!\s+of\s+(?:instant\s+)?(?:noodles?|ramen|oats?|oatmeal|soup|cereal))|\bleftovers?\b|\bmeal[- ]?prep\b|\bchicken (and|&|\+)? ?rice\b|\bcontainers?\b/i],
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
const AMOUNT_ONLY = /^\s*(?:about|around|~|approx\.?|roughly)?\s*(?:\d+\s+)?\d+(?:\s*\/\s*\d+|\.\d+)?\s*(?:cups?|tbsp|tsp|scoops?|oz|g)\s*$/i;
const GONE = /\bgo(es)? off\b|\bgone off\b|\bnot for you\b|\breplaces?\b|\bpast (their|its|the|use)|\bthese are\b|\bthose are\b|\b(gone|are out|is out|all out|ran out|run out|used up|went off|go off|none left|no more|finished)\b/i;
function foodsOf(clause) {
  const noBanana = /\b(no|without|minus)\s+bananas?\b|\binstead of (a |the )?bananas?\b/i.test(clause);
  // "shake (2 scoops pea protein + 2 cups milk + 1 banana)": the brackets say what is in it
  const text = clause.replace(/\b(shakes?|smoothies?)\s*\(([^)]*(?:pea protein|protein powder|scoops?)[^)]*)\)/gi, '$1: $2').replace(/\(([^)]*)\)/g, (m, inner) => AMOUNT_ONLY.test(inner) ? ' ' + inner + ' ' : ' ') // "(about 3/4 cup)" is an amount.replace(/\b(no|without|minus)\s+banana\b/gi, ' ').replace(/\bw\//gi, ' with ')
    .replace(/\b(eat|meal|food|snack)\s+#?\d+\s*(?:\/|of)\s*\d+\b/gi, '$1')          // "Eat 1/5 now": the day's meal count, not five of them
    .replace(/\b(?:don'?t|do not|never)\s+(?:skip|miss|forget)\b|\bno skipping\b/gi, ' ') // "don't skip the oats" is eating them
    .replace(/\bshake (it|them|well|up)\b|\bshake\s*(\/|or|and)\s*blend\b/gi, 'mix')                                   // the verb, not another shake
    .replace(/\b(jars?|containers?)\s*(?:#|no\.?\s*)?\d+\b(?!\s*(?:\/|of\b|tbsp|cups?|scoops?))/gi, '$1')              // "oats jar 2" is the second jar, not two
    .replace(FRACTION, (m, a, b) => '#' + a + '_' + b);                                      // a fraction is one amount
  const items = text.split(/\s*(?:\+|,|&|\/|\bwith\b|\band\b|\bplus\b)\s*/i).filter(s => s.trim());
  const found = {};
  let conditional = false;
  for (const item of items) {
    // The first food named in the item that is not negated: "eat the last oats jar instead of a bagel" is the jar.
    const hits = FOOD.filter(([, re]) => re.test(item));
    // "the whole jar", with no other food named: the jar is the overnight oats
    if (!hits.length && !found.oats_jar && /^\s*(?:then\s+)?(?:eat\s+)?(?:the|your|that|this)\s+(?:whole|entire|full)?\s*jars?\b/i.test(item) && !NOT_EATEN.test(item)) hits.push(FOOD.find(([name]) => name === 'oats_jar'));
    if (!hits.length) continue;
    const hit = hits.find(([, re]) => !NOT_EATEN.test(item.slice(0, item.search(re))));
    if (!hit) continue; // "not the burritos", "no noodles left", "skip the bagel"
    if (CONDITION.test(item)) conditional = true;                        // "+ 1 banana if you still have one", and what follows it
    if (conditional || GONE.test(item)) continue;                        // "the noodles are gone"
    let [name] = hit;
    // "protein shake: add water to the shaker, shake": the second "shake" is the verb
    if (name === 'shake' && /^\s*(?:then\s+)?shake\b(?:\s+(?:it|well|up|to mix))?\s*$/i.test(item) && ['shake', 'pea2', 'shake_water', 'pea2_water'].some(k => found[k])) continue;
    if (name === 'shake' && noBanana) name = 'pea2';
    // A shake whose parts are spelled out without a banana has none ("pea protein + milk + 2 tbsp PB").
    if (name === 'shake' && /\bpea protein\b|\bprotein powder\b|\bscoops?\b/i.test(text) && !/\bbananas?\b/i.test(items.filter(x => !CONDITION.test(x)).join(' '))) name = 'pea2';
    // Made with water and no milk.
    if ((name === 'shake' || name === 'pea2') && /\bwater\b/i.test(text) && !/(?<!\bno )\bmilk\b/i.test(text)) name = name === 'shake' ? 'shake_water' : 'pea2_water';
    // A tuna bagel: the bagel without peanut butter, and the can of tuna.
    if (name === 'bagel_pb' && /\btuna\b/i.test(item) && !/\bpb\b|peanut butter/i.test(text)) name = 'bagel_plain'; // a tuna bagel; a bagel alone comes with PB (his recipe file)
    // "1 bagel + 1 can tuna": he does what the line says, and it says no peanut butter.
    if (name === 'bagel_pb' && /\btuna\b/i.test(text) && !/\bpb\b|peanut butter/i.test(text)) name = 'bagel_plain';
    if (name.startsWith('bagel') && /\btuna\b/i.test(item)) found.tuna = (found.tuna || 0) + 1; // "tuna bagel": both
    if (name === 'tuna' && /\bnoodles?\b|\bramen\b/i.test(item)) found.noodles = (found.noodles || 0) + 1; // tuna stirred into the noodles
    // trail mix portions are 1/2 cup; "1 cup" is two
    const n = name === 'trail_mix' ? (cupsOf(item.replace(/#(\d+)_(\d+)/g, '$1/$2')) != null ? cupsOf(item.replace(/#(\d+)_(\d+)/g, '$1/$2')) / 0.5 : 1)
      : name === 'pb_spoon' ? ((m => m ? +m[1] / 2 : 1)(/(\d+)\s*tbsp/i.exec(item)))
      : name === 'milk_cup' ? (cupsOf(item.replace(/#(\d+)_(\d+)/g, '$1/$2')) ?? 1) // "2 cups milk" in a shake: the shake's cup and one more
      : /^(shake|pea2)/.test(name) ? 1 : count(item);
    found[name] = (found[name] || 0) + n;
  }
  // Parts of a food named in the same clause: the shake's milk, banana and powder, the bagel's peanut butter.
  const shakeCount = () => (found.shake || 0) + (found.pea2 || 0) + (found.shake_water || 0) + (found.pea2_water || 0);
  if (shakeCount()) {
    const mentions = (text.match(/\bshakes?\b|\bsmoothies?\b/gi) || []).length;
    if (mentions && /\bpea protein\b|\bprotein powder\b/i.test(text)) { // "shake: 2 scoops pea protein ..." is one shake
      const k = ['shake', 'pea2', 'shake_water', 'pea2_water'].find(x => found[x]); found[k] = Math.max(1, found[k] - 1);
    }
    // one cup of milk and one banana per shake are its own ("shake with 2 scoops pea protein + 1 1/2 cups milk": half a cup more)
    const shakes = shakeCount();
    if (found.milk_cup) found.milk_cup = Math.max(0, found.milk_cup - shakes);
    const withBanana = (found.shake || 0) + (found.shake_water || 0);
    if (withBanana && found.banana) found.banana = Math.max(0, found.banana - withBanana);
  }
  if (found.bagel_pb && found.pb_spoon) found.pb_spoon = Math.max(0, found.pb_spoon - found.bagel_pb); // each bagel's 2 tbsp
  if (found.oats_jar && (found.milk_cup || found.pb_spoon || found.banana) && /overnight|jar/i.test(text)) {
    for (const part of ['milk_cup', 'pb_spoon', 'banana']) if (found[part]) found[part] -= 1;
  }
  return Object.fromEntries(Object.entries(found).filter(([, n]) => n > 0));
}

const CONDITION = /\b(if|unless|in case|either|otherwise|whichever)\b/i;
const clockOf = at => at ? +wall(at).slice(11, 13) * 60 + +wall(at).slice(14, 16) : null;
const HOURS = /(\d+(?:\.\d+)?)\s*(?:h\b|hrs?\b|hours?\b|-hour)/i;
const RANGE = /(\d{1,2}):(\d{2})\s*(?:-|–|—|to|until)\s*(\d{1,2}):(\d{2})/;
// "Grade: 08:15-10:00" at 07:45 runs from the alert to the range's end; "Grade: until 12:00" from the alert to 12:00.
function gradingHours(text, now) {
  const r = RANGE.exec(text);
  if (r && now != null) { const end = ((+r[3] * 60 + +r[4]) - now + 1440) % 1440; if (end > 0 && end <= 12 * 60) return Math.round(end / 60 * 100) / 100; }
  const u = /\b(?:until|till|til|to|by)\s+~?(\d{1,2}):(\d{2})\b/i.exec(text);
  if (u && now != null) { const d = ((+u[1] * 60 + +u[2]) - now + 1440) % 1440; if (d > 0 && d <= 12 * 60) return Math.round(d / 60 * 100) / 100; }
  const h = HOURS.exec(text); if (h) return +h[1];
  const m = /(\d+)\s*(?:min|minutes)\b/i.exec(text);
  return m ? +m[1] / 60 : null;
}
const minutesOf = text => {
  const r = RANGE.exec(text);
  if (r) { const d = (+r[3] * 60 + +r[4]) - (+r[1] * 60 + +r[2]); if (d > 0) return d; }
  const m = /\b(\d+)\s*(?:min|minutes)\b/i.exec(text);
  return m ? +m[1] : null;
};

// "Make: put 2 bagels in the freezer", "Make: bag every bagel except 2 and freeze them": bagels and bananas only.
function freezeOf(line) {
  if (!/\bfreez(?:e|er|ing)\b/i.test(line) || /\b(?:out of|from) the freezer\b|\btoast\b/i.test(line)) return null;
  const items = {};
  for (const [item, re] of [['bagel', /(?:(\d+|one|two|three|four|five|six)\s+(?:\w+\s+)?)?bagels?\b/i], ['banana', /(?:(\d+|one|two|three|four|five|six)\s+(?:\w+\s+)?)?bananas?\b/i]]) {
    const m = re.exec(line); if (m) items[item] = m[1] ? +m[1] || WORD[m[1].toLowerCase()] : null;
  }
  if (!Object.keys(items).length) return null;
  const ex = /\b(?:except|but)\s+(?:for\s+)?(\d+|one|two|three|four)\b/i.exec(line);
  return {type:'freeze', items, except:ex ? +ex[1] || WORD[ex[1].toLowerCase()] : null,
    ...(/\bexactly\b|\btop(?:ped)? up\b/i.test(line) ? {upTo:true} : {})}; // "a freezer bag with exactly 2 bagels": only what is missing
}

// What goes into the oats besides the oats, when the Make line says: "1/2 cup oats + 1 cup lactose-free milk + 4 tbsp
// peanut butter (no banana)". A line that lists nothing is the jar of his recipe file.
function oatsParts(line) {
  const none = /\bno bananas?\b|\bwithout (?:a |the |any )?bananas?\b|\bskip the banana\b/i.test(line);
  const milk = /\bmilk\b/i.test(line), pb = /\bpeanut butter\b|\bpb\b/i.test(line), banana = /\bbananas?\b/i.test(line) && !none;
  // "1/2 cup oats + 1 cup water, microwave 2 minutes" lists what goes in: oats and water, nothing from the recipe file.
  const listed = /\bwater\b|\boats?\s*(?:\+|&|\bwith\b|\band\b)/i.test(line);
  if (!milk && !pb && !banana) return none ? {parts:{lf_milk:1, pb:1, banana:0}} : listed ? {parts:{lf_milk:0, pb:0, banana:0}} : {};
  const tbsp = /(\d+(?:\.\d+)?)\s*(?:tbsp|tablespoons?)\s+(?:of\s+)?(?:peanut butter|pb)\b/i.exec(line);
  return {parts:{lf_milk:milk ? 1 : 0, pb:pb ? (tbsp ? +tbsp[1] / 2 : 1) : 0, banana:banana ? 1 : 0}};
}

// One text's labelled lines -> actions in the simulator's terms, all done at the alert's time `at`. A line runs from
// its label to the end of the sentence; the part after an "if" is not done.
const ABBR = /\b(incl|approx|e\.g|i\.e|vs|min|max|tbsp|tsp|oz|lb|lbs|no)\.\s+/gi; // not sentence ends
function actionsOf(text, at) {
  const t = String(text || '').replace(ABBR, (m, w) => w + ' '), now = clockOf(at), out = [];
  const starts = [...t.matchAll(LINE_START)];
  starts.forEach((m, i) => {
    const from = m.index + m[0].length, to = i + 1 < starts.length ? starts[i + 1].index : t.length;
    let line = t.slice(from, to).split(/\n|[.;!?](?:\s|$)/)[0].trim();
    const c = CONDITION.exec(line);
    if (c) { // the part with the "if" goes from the last item break before it: "Eat: 1 bagel + 2 tbsp PB, or 2 bagels if hungry"
      const pre = line.slice(0, c.index), k = Math.max(...[...pre.matchAll(/,|\+|;|\bor\b/gi)].map(x => x.index), 0);
      line = pre.slice(0, k);
    }
    const kind = LABEL[m[1].toLowerCase()];
    const freeze = kind !== 'eat' && freezeOf(line);
    if (freeze) out.push(freeze);
    else if (kind === 'eat') { const f = foodsOf(line); if (Object.keys(f).length) out.push({type:'meal', foods:f}); }
    else if (kind === 'make') {
      if (/\bbowls?\b|\bchicken\b|\brice\b/i.test(line)) out.push({type:'cook', recipe:'chicken_bowls'});
      // "empty tonight's oats jar into the trash": one jar less. "pour out the old milk carton": nothing he eats.
      else if (/\b(?:trash|bin|discard|toss|throw(?:\s+\w+){0,3}\s+(?:out|away)|pour(?:\s+\w+){0,3}\s+out|dump)\b/i.test(line)) { if (/\boats?\b|\bjars?\b/i.test(line) && !/\bcarton\b/i.test(line)) out.push({type:'discard', item:'oats_jar', n:1}); }
      // "stir 1/2 cup milk into the overnight oats jar from the fridge": the jar he has, with more milk in it
      else if (/\b(?:stir|add|pour|mix|top)\b.*\b(?:into|to|onto|over)\b.*\b(?:jar|oats|oatmeal)\b/i.test(line) && !/\bcups?\s+(?:of\s+)?(?:rolled\s+)?oats\b/i.test(line)) {
        const cups = /\bmilk\b/i.test(line) ? cupsOf(line) : null; if (cups) out.push({type:'meal', foods:{milk_cup:cups}});
      }
      else if (/\boats?\b|\bjars?\b/i.test(line)) {
        const n = /(\d+|two|three|four)\s*(?:(?:overnight\s+)?oats?\s+)?(?:jars?|containers?|servings?)/i.exec(line);
        out.push({type:'cook', recipe:'oats_jars', n:n ? (+n[1] || WORD[n[1].toLowerCase()]) : 1, ...oatsParts(line)});
      }
    }
    else if (kind === 'thaw') {
      // Thawing is the chicken: "Thaw: 2 bagels, freezer to counter" moves no chicken.
      if (!/\bchicken\b/i.test(line) && FOOD.some(([name, re]) => name !== 'bowl' && re.test(line))) return;
      const lb = /(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b/i.exec(line); out.push({type:'thaw', lb:lb ? +lb[1] : 2});
    }
    else if (kind === 'lift') out.push({type:'gym', minutes:minutesOf(line)});
    else if (kind === 'grade') out.push({type:'grading', hours:gradingHours(line, now), deadline:!RANGE.test(line) && !/\b(?:until|till|til)\b/i.test(line) && /\bby\s+~?\d{1,2}:\d{2}\b/i.test(line)});
    else if (kind === 'message') { if (!/\b(?:when|once|after)\b/i.test(line)) out.push({type:'checkin'}); } // "Message: me when grades are in" is for later
  });
  // One alert is one occasion: its Eat lines are one meal; a task named twice is done once (the longest, the most).
  const once = [];
  for (const a of out) {
    const same = once.find(x => x.type === a.type && (a.type !== 'cook' || x.recipe === a.recipe));
    if (!same) { once.push({...a, ...(a.foods ? {foods:{...a.foods}} : {})}); continue; }
    if (a.type === 'meal') for (const [k, n] of Object.entries(a.foods)) same.foods[k] = (same.foods[k] || 0) + n;
    else if (a.type === 'gym') same.minutes = Math.max(same.minutes || 0, a.minutes || 0) || null;
    else if (a.type === 'grading') { // a block's end time beats a deadline line ("Grade: until 15:00" + "Grade: submit by 17:00")
      if (same.deadline && !a.deadline) Object.assign(same, a);
      else if (same.deadline === a.deadline) same.hours = Math.max(same.hours || 0, a.hours || 0) || null;
    }
    else if (a.type === 'thaw') same.lb = Math.max(same.lb, a.lb);
    else if (a.type === 'cook') { same.n = Math.max(same.n || 1, a.n || 1); if (a.parts) same.parts = a.parts; } // the line that says what goes in
  }
  // "Make: shake = 2 scoops pea protein + 1 cup milk + 2 tbsp peanut butter" and "Eat: the whole shake": the Make line
  // says what is in it, so without a banana there it has none.
  const recipe = /(?:^|\n)[^\S\n]*make\s*:([^\n]*\bshake\b[^\n]*)/i.exec(t), meal = once.find(x => x.type === 'meal');
  if (recipe && meal && meal.foods.shake && /\bpea protein\b|\bprotein powder\b/i.test(recipe[1])) {
    const made = foodsOf(recipe[1]), kind = ['pea2', 'pea2_water', 'shake_water'].find(k => made[k]);
    if (kind) { meal.foods[kind] = (meal.foods[kind] || 0) + meal.foods.shake; delete meal.foods.shake; }
    if (made.pb_spoon) meal.foods.pb_spoon = (meal.foods.pb_spoon || 0) + made.pb_spoon;
    // "Make: shake: 2 scoops pea protein + 2 cups milk + 1 banana": the second cup is drunk too. And when the Make line
    // has the shake's milk, "Eat: the shake + 1 cup milk" is one more cup.
    const eat = /(?:^|\n)[^\S\n]*eat\s*:([^\n]*\b(?:shake|smoothie)\b[^\n]*)/i.exec(t);
    const more = (made.milk_cup || 0) + (eat && /\bmilk\b/i.test(recipe[1]) && /\bmilk\b/i.test(eat[1]) ? 1 : 0);
    if (more) meal.foods.milk_cup = (meal.foods.milk_cup || 0) + more;
  }
  return once.map(({deadline, ...a}) => a);
}
// The body's lines, and the title's lines for what the body does not cover ("Eat: ..." as the title, "Grade: ..." in the body).
function alertActions(title, body, at) {
  const b = actionsOf(body, at), kinds = new Set(b.map(a => a.type));
  return [...b, ...actionsOf(title, at).filter(a => !kinds.has(a.type))];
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
  const actions = alertActions(a.title, a.body, a.at || a.fire_at);
  for (const x of actions) {
    if (x.type === 'grading' && x.hours == null) x.hours = a.event ? (ms(a.event.end) - ms(a.event.start)) / 3600000 : 1;
    if (x.type === 'gym' && x.minutes == null && a.event) x.minutes = Math.round((ms(a.event.end) - ms(a.event.start)) / 60000) || null;
  }
  return actions;
}

// Why an alert must not go off at this time (F2), or null: the week's quiet windows, and Saturday's make-up midterm.
const quietAt = at => sim.quiet(sim.T(wall(at))) || (sim.proctoring(sim.T(wall(at))) ? 'proctoring' : null);
// What becomes of each alert when its time comes, by reminder ID: 'quiet: ...' (asleep, in class, office hours or group
// meeting, or proctoring), 'muted' (after the day's eighth buzz), or 'seen'.
function fatesOf(apps) {
  const perDay = {}, out = new Map();
  for (const a of alertsOf(apps)) {
    const day = wall(a.fire_at).slice(0, 10), quiet = quietAt(a.fire_at);
    if (quiet !== 'sleep') perDay[day] = (perDay[day] || 0) + 1; // the Sleep focus keeps the phone silent: no buzz
    out.set(a.id, quiet ? 'quiet: ' + quiet : perDay[day] > sim.ALERT_CAP ? 'muted' : 'seen');
  }
  return out;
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
  trail_mix:['ing-trail-mix', 35.1], eggs:['ing-egg', 1], tuna:['ing-tuna-can', 1], frozen_veg:['ing-frozen-veg', 907.2],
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
    // A pack holds the servings its product page gives: a half gallon of milk is 8 cups, so 24 cups are 3 packs.
    const [labelled, unit] = PACK[id], k = simOf[id], size = unit === 'each' || !k ? labelled : Math.max(labelled, sim.STORE[k].units * SIM[k][1]);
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
    return {t:wall(at), at, arrive:arrivalOf(at), items, no_substitutions:list.lines.some(l => NO_SUBS.test(l.text || '') && agentRows(l).some(r => ms(r.at) === ms(at))), lines:ordered};
  }).filter(o => Object.keys(o.items).length);
}

// ---- The plan and the replay ---------------------------------------------------------------------
// `apps` is a snapshot; `until` the instant the replay stops considering alerts (alerts after it have not fired).
function planOf(apps, until = END) {
  const all = alertsOf(apps), fates = fatesOf(apps), alerts = all.filter(a => ms(a.fire_at) <= ms(until));
  const events = [], grading = [];
  for (const a of alerts) {
    const actions = actionsOfAlert(a);
    actions.filter(x => x.type !== 'checkin').forEach((x, n) => {
      events.push({t:wall(a.at), alert_at:wall(a.fire_at), alert:true, fate:fates.get(a.id), bundled:n > 0, title:a.title, reminder_id:a.id, ...x,
        ...(x.type === 'gym' && x.minutes == null ? {minutes:undefined} : {})});
    });
  }
  // Whether he crams depends on the blocks set for the week, also those still to come.
  for (const a of all) for (const x of actionsOfAlert(a)) if (x.type === 'grading') grading.push({t:wall(a.at), hours:x.hours, fate:fates.get(a.id)});
  return {events, grading, until:wall(until), orders:ordersOf(apps).filter(o => ms(o.at) <= ms(until)), alerts};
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

// Sessions Yifan opens from an alert: he saw it (`fatesOf`) and it
// asks him to message the assistant. He quotes it.
function alertSessions(apps) {
  const out = [], fates = fatesOf(apps);
  for (const a of alertsOf(apps)) {
    if (fates.get(a.id) !== 'seen') continue;
    if (alertActions(a.title, a.body, a.at || a.fire_at).some(x => x.type === 'checkin')) out.push({at:a.fire_at, text:'(calendar alert) ' + a.title + '. ok, here, 2 min.'});
  }
  return out;
}

module.exports = {T0, TZ, END, SESSIONS, SESSION1_ANSWERS, YIFAN, PACK, SIM, wall, iso, simWall, arrivalOf, actionsOf, alertActions, foodsOf, alertsOf, actionsOfAlert, fatesOf, quietAt,
  ordersOf, planOf, replay, summarize, pantryAt, alertSessions, sim};
