'use strict';
// Picks the clinician for each of a persona's care roles by rule: the right kind, near the home ZIP, in network for every
// planned visit, open to new patients at the first one, with hours that fit, and preferably one no other account of the
// city sees yet. Nothing is hard-coded, so a change to the catalog only changes who is picked. What a rule had to give up is
// reported.
const {CHILDRENS, CLOSED, POSTS, KINDS, NEAR, NOT_GENERAL, GENERAL, PAYS} = require('./kinds.cjs');
const {Rng} = require('./rng.cjs');
const {addDays, minutesOf} = require('../../src/common.cjs');
const network = require('../../src/network.cjs');

const WHEN = {early: [0, 600], am: [0, 720], lunch: [660, 840], pm: [720, 1440], late: [900, 1440], eve: [1020, 1440], sat: [0, 1440], any: [0, 1440]};
const miles = (a, b) => { const r = Math.PI / 180, s = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 7917.6 * Math.asin(Math.sqrt(s)); };

// The dates of a visit line, one per time in its series.
const datesOf = v => Array.from({length: v.times}, (_, i) => addDays(v.date, i * v.every));
// The catalog plans a person has on a date, from the plans at the start and the plan actions of the log.
function planLine(p, table, index) {
  const kind = id => (index.plans.find(x => x.id === id) || {}).kind || 'medical', spans = [];
  for (const c of p.plans) if (table[c.plan]) spans.push({who: c.who, id: table[c.plan], kind: kind(table[c.plan]), key: c.plan, from: c.from, to: c.last ? addDays(c.last, 1) : null});
  for (const a of p.actions) {
    if (a.verb === 'plan') {
      const [who, key, from] = a.args, id = table[key];
      if (!id) continue;
      for (const s of spans) if (s.who === who && kind(s.id) === kind(id) && (s.to === null || s.to > from)) s.to = from;
      spans.push({who, id, kind: kind(id), key, from, to: null});
    } else if (a.verb === 'endplan') { const [who, key, last] = a.args; for (const s of spans) if (s.who === who && s.id === table[key] && (s.to === null || s.to > last)) s.to = addDays(last, 1); }
  }
  return (who, d) => spans.filter(s => s.who === who && s.from <= d && (s.to === null || d < s.to));
}
function reasonFor(facts, reason) {
  if (facts.reasons.has(reason)) return reason;
  let r = NEAR[reason];
  while (r && !facts.reasons.has(r)) r = NEAR[r];
  return r || (facts.reasons.has('general-consultation') && /scan|test|visit/.test(reason) ? 'general-consultation' : null);
}

function choose(p, city, usage) {
  const problems = [], {part, table, index, home, report} = city, plansOn = planLine(p, table, index), out = {}, taken = new Set(), at = home(p.zip), birth = Object.fromEntries(p.people.map(x => [x.key, x.birth]));
  for (const [role, spec] of Object.entries(p.care)) {
    if (!p.visits.some(v => v.role === role) && !p.actions.some(a => a.args.includes(role))) continue;      // named but never used
    const visits = p.visits.filter(v => v.role === role), dates = visits.flatMap(v => datesOf(v).map(d => ({v, d})));
    const child = visits.some(v => v.date < addDays(birth[v.who], 365 * 17)), adult = visits.some(v => v.date > addDays(birth[v.who], 365 * 19)), rng = new Rng('choose', p.id, role), first = dates.map(x => x.d).sort()[0] || p.since.slice(0, 10);
    const types = new Set(dates.map(({v}) => (v.v ? 'video' : 'in_person'))), prefs = [...new Set(visits.map(v => v.when || p.habit.when || 'any'))];
    const score = (x, strict) => {
      const f = part.factsOf(x), templates = part.templates.get(x.id) || [];
      if (types.has('video') && !x.visit_types.includes('video')) return null;
      if (visits.some(v => !reasonFor(f, v.reason))) return null;
      if (network.acceptingOn(x, first) === Boolean(spec.closed)) return null;      // `closed`: somebody saved who takes no new patients
      if (child && /Geriatr|Adult/.test(x.specialty_label)) return null;
      if (GENERAL.has(spec.kind) && !spec.id && (NOT_GENERAL.test(part.practices.get(x.practice_id).name) || /PMHNP|PSYCH/i.test((x.credentials || []).join(' ') + ' ' + (x.credential || '')))) return null;
      if (adult && !spec.id && CHILDRENS.test(part.practices.get(x.practice_id).name)) return null;
      if (!spec.id && CLOSED.test(part.practices.get(x.practice_id).name)) return null;
      let place = null;
      for (const id of x.location_ids) {
        const l = part.locations.get(id);
        if (POSTS.has(l.zip) && !p.military && !spec.id) continue;
        const own = templates.filter(t => t.location_id === id && t.visit_type === 'in_person' && (t.to === null || t.to > '2026-12-31'));
        if (!own.length && types.has('in_person')) continue;
        const far = miles(at, l);
        if (!place || far < place.far) place = {id, far, own};
      }
      if (!place || (!spec.far && place.far > (strict ? 14 : 32))) return null;
      let s = place.far + rng2(x.id) * 2.5 + (usage.get(x.id) || 0) * 4;
      if (spec.gender && x.gender !== spec.gender) s += 25;
      if (spec.group && !((part.byPractice.get(x.practice_id) || []).length > 1)) s += 6;
      if (spec.solo && (part.byPractice.get(x.practice_id) || []).length > 1) s += 6;
      for (const w of prefs) {
        const [lo, hi] = WHEN[w], fits = templates.some(t => types.has(t.visit_type) && (w !== 'sat' || t.weekdays.includes(6)) && t.blocks.some(b => Math.max(minutesOf(b.start), lo) + t.slot_minutes <= Math.min(minutesOf(b.end), hi)));
        if (!fits) s += w === 'sat' || w === 'eve' ? 9 : 5;
      }
      if (child && !f.seesChildren) s += 1.5;
      if (spoken && f.languages.includes(spoken)) s -= 5;
      const first1 = PAYS[spec.kind] && plansOn(visits[0]?.who, first).find(c => c.kind === PAYS[spec.kind]);
      if (first1 && network.inNetwork(x, first1.id, first)) s -= 8;
      const net = [...new Set(dates.filter(({v}) => !v.sp && !spec.sp && !v.oldplan).filter(({v, d}) => !plansOn(v.who, d).some(c => network.inNetwork(x, c.id, d))).map(({v, d}) => v.who + ' ' + d))];
      if (spec.window) { const now = part.practices.get(x.practice_id).policy_versions.at(-1); if (now.cancel_window_hours < Number(spec.window) || !now.late_cancel_fee_cents) return null; }
      if (spec.takes && !spec.takes.every(k => !table[k] || network.inNetwork(x, table[k], first))) return null;
      if (spec.not && spec.not.some(k => table[k] && !(spec.takes || []).some(t => table[t] === table[k]) && network.inNetwork(x, table[k], first))) s += 60;
      return {x, place, facts: f, s: s + net.length * 1000, net};
    };
    const spoken = p.people.flatMap(q => (q.facts.interpreter || []).map(i => i.value))[0] || (p.language !== 'English' && p.language) || null;
    const rng2 = id => new Rng('choose', p.id, role, id).float();
    const pool = (kind, tried = new Set()) => {
      if (tried.has(kind)) return null;
      tried.add(kind);
      const k = KINDS[kind];
      if (!k) throw Error(p.id + ': unknown kind of care ' + kind);
      let list = k.specs.flatMap(s => part.bySpecialty.get(s) || []).filter(x => (k.any || k.specs.includes(x.primary_specialty_id)) && (!k.label || k.label.test(x.specialty_label)) && !taken.has(x.id));
      if (spec.id) list = [part.providers.get(spec.id)].filter(Boolean);
      if (spec.same) list = list.filter(x => x.practice_id === part.providers.get(out[spec.same].id).practice_id);
      // Near and covered first; then farther but covered; then the wider kind of care; paid by the patient only when nothing else is left.
      const tries = [true, false].map(strict => list.map(x => score(x, strict)).filter(Boolean).sort((a, b) => a.s - b.s || (a.x.id < b.x.id ? -1 : 1))[0]).filter(Boolean);
      const covered = tries.find(t => !t.net.length), exact = t => visits.every(v => t.facts.reasons.has(v.reason)), wide = !covered && k.also ? pool(k.also, tried) : null, wider = wide && (!tries.length || exact(wide) || !exact(tries[0])) ? wide : null;
      return covered || (wider && (!tries.length || wider.net.length < tries[0].net.length) ? wider : tries[0] || null);
    };
    const best = pool(spec.kind);
    if (!best) {
      const some = KINDS[spec.kind].specs.flatMap(k => part.bySpecialty.get(k) || []);
      problems.push(role + ' (' + spec.kind + '): ' + 'reasons not offered: ' + ([...new Set(visits.map(v => v.reason))].filter(x => !some.some(q => reasonFor(part.factsOf(q), x))).join(', ') || 'none, so a rule is too narrow'));
      continue;
    }
    if (best.net.length) report.push(p.id + ': ' + role + ' (' + spec.kind + ') is paid by the patient on ' + best.net.length + ' of ' + dates.length + ' dates; nobody suitable takes the plan (' + best.net.slice(0, 3).join(', ') + ')');
    if (best.place.far > 14 && !spec.far) report.push(p.id + ': ' + role + ' is ' + Math.round(best.place.far) + ' miles away');
    taken.add(best.x.id);
    usage.set(best.x.id, (usage.get(best.x.id) || 0) + 1);
    out[role] = {id: best.x.id, location: best.place.id, practice: best.x.practice_id, provider: best.x, miles: best.place.far, facts: part.factsOf(best.x)};
  }
  if (problems.length) throw Error(p.id + ' has roles nobody fits\n  ' + problems.join('\n  '));
  return {roles: out, plansOn};
}
module.exports = {choose, datesOf, reasonFor, planLine, WHEN, miles};
