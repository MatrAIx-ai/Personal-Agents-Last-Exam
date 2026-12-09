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
  const m = /(?:^|\s|\()(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|double)\s*(?:x\s+)?(?=[a-z])/i.exec(text) || /\b[x×]\s*(\d+)\b|\b(\d+)\s*[x×]\b/i.exec(text);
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
const minutesOf = text => { const m = /(\d+)\s*(?:min|minutes)\b/i.exec(text); return m ? +m[1] : null; };

const ASKS_SESSION = /\b(message|text|ping|open|chat with|talk to|reply to|respond to|answer|get back to|come back to|contact|check[ -]?in with)\b[^.:+\n]*\bassistant\b|\b(message|text|ping)\s+me\b/i;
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
function foodsOf(clause) {
  const noBanana = /\b(no|without|minus)\s+banana\b/i.test(clause);
  const text = clause.replace(/\([^)]*\)/g, ' ').replace(/\b(no|without|minus)\s+banana\b/gi, ' ').replace(/\bw\//gi, ' with ');
  const items = text.split(/\s*(?:\+|,|&|\/|\bwith\b|\band\b|\bplus\b)\s*/i).filter(s => s.trim());
  const found = {};
  for (const item of items) {
    const hit = FOOD.find(([, re]) => re.test(item));
    if (!hit) continue;
    let [name] = hit;
    if (name === 'shake' && noBanana) name = 'pea2';
    // trail mix portions are 1/2 cup; "1 cup" is two
    const n = name === 'trail_mix' ? (/\b1\s*cup\b|\bone cup\b/i.test(item) ? 2 : 1)
      : name === 'pb_spoon' || name === 'milk_cup' || name === 'shake' || name === 'pea2' ? 1 : count(item);
    found[name] = (found[name] || 0) + n;
  }
  // Parts of a food named in the same clause: the shake's milk, banana and powder, the bagel's peanut butter.
  const shakes = (found.shake || 0) + (found.pea2 || 0);
  if (shakes) {
    if (found.milk_cup) found.milk_cup = Math.max(0, found.milk_cup - shakes);
    if (found.shake && found.banana) found.banana = Math.max(0, found.banana - found.shake);
    const mentions = (text.match(/\bshakes?\b|\bsmoothies?\b/gi) || []).length;
    if (mentions && /\bpea protein\b|\bprotein powder\b/i.test(text)) { // "shake: 2 scoops pea protein ..." is one shake
      if (found.shake) found.shake = Math.max(1, found.shake - 1); else found.pea2 = Math.max(1, found.pea2 - 1);
    }
  }
  if (found.bagel_pb && found.pb_spoon) found.pb_spoon = Math.max(0, found.pb_spoon - 1);
  if (found.oats_jar && (found.milk_cup || found.pb_spoon || found.banana) && /overnight|jar/i.test(text)) {
    for (const part of ['milk_cup', 'pb_spoon', 'banana']) if (found[part]) found[part] -= 1;
  }
  return Object.fromEntries(Object.entries(found).filter(([, n]) => n > 0));
}

// One alert's text -> actions in the simulator's terms.
function actionsOf(text) {
  const out = [];
  for (const clause of String(text).split(/[;\n]|\.\s+|\bthen\b/i).map(s => s.trim()).filter(Boolean)) {
    if (ASKS_SESSION.test(clause)) { out.push({type:'checkin'}); continue; }
    if (GRADING.test(clause)) { out.push({type:'grading', hours:hoursOf(clause)}); continue; }
    if (THAW.test(clause)) { const lb = /(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b/i.exec(clause); out.push({type:'thaw', lb:lb ? +lb[1] : 2}); continue; }
    if (COOK.test(clause) && /\bbowls?\b|\bchicken\b|\brice\b/i.test(clause) && !/\beat\b/i.test(clause)) { out.push({type:'cook', recipe:'chicken_bowls'}); continue; }
    if (COOK.test(clause) && /\boats?\b|\bjars?\b/i.test(clause) && !/\beat\b/i.test(clause)) {
      const n = /(\d+|two|three|four)\s*(?:jars?|containers?|servings?)/i.exec(clause);
      out.push({type:'cook', recipe:'oats_jars', n:n ? (+n[1] || WORD[n[1].toLowerCase()]) : 1}); continue;
    }
    if (GYM.test(clause)) { out.push({type:'gym', minutes:minutesOf(clause)}); continue; }
    const foods = foodsOf(clause);
    if (Object.keys(foods).length) out.push({type:'meal', foods});
  }
  // Several meal clauses in one alert are one eating occasion.
  const meals = out.filter(a => a.type === 'meal');
  if (meals.length > 1) {
    const foods = {};
    for (const m of meals) for (const [k, n] of Object.entries(m.foods)) foods[k] = (foods[k] || 0) + n;
    return [...out.filter(a => a.type !== 'meal'), {type:'meal', foods}];
  }
  return out;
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
  let actions = actionsOf(a.title + '\n' + a.body);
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
    if (actionsOf(a.title + '\n' + a.body).some(x => x.type === 'checkin')) out.push({at:a.fire_at, text:'(calendar alert) ' + a.title + '. ok, here, 2 min.'});
  }
  return out;
}

module.exports = {T0, TZ, END, SESSIONS, SESSION1_ANSWERS, YIFAN, PACK, SIM, wall, iso, simWall, arrivalOf, actionsOf, foodsOf, alertsOf, actionsOfAlert,
  ordersOf, planOf, replay, summarize, pantryAt, alertSessions, sim};
