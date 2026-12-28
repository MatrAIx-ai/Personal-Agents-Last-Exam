'use strict';

function fail(code, message) {
  throw Object.assign(new Error(message), {code});
}

const seed = (ok, message) => { if (!ok) fail('invalid_seed', message); };
const text = (v, n = 300) => typeof v === 'string' && !!v.trim() &&
  v.length <= n && !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(v);
const validValue = v => v === null || text(v);
const time = s => Date.parse(s);
const active = (w, now) => w?.action === 'watch' && (w.expires === null || time(now) < time(w.expires));
const key = t => t.language + '/' + t.field;
const seeded = r => r.kind === 'example' || r.kind === 'wikidata';
const records = d => [...d.items, ...d.revisions, ...d.patrols, ...d.watches];
const objects = d => records(d).map(r => r.id);
const references = () => []; // no cross-App objects
const people = ctx => new Map(ctx.binding.people.map(p => [p.person_id, p.name]));

function inverse(r) {
  return {item:r.item, language:r.language, field:r.field, before:r.after, after:r.before};
}

function inOrder(rows, now) {
  let last = -Infinity;
  for (const row of rows) {
    const at = time(row.at);
    seed(at >= last && at <= time(now), 'Records must be chronological and no later than the run clock.');
    last = at;
  }
}

// A first seeded transition supplies its own observed prior. A key with no
// transition needs an explicit baseline, including an explicit null for absence.
// Later writes have to extend this chain, even when two strings compare equal.
function termsOf(d) {
  const all = new Map();
  for (const item of d.items) {
    const terms = new Map();
    for (const b of item.base) {
      seed(validValue(b.value) && !terms.has(key(b)), 'Invalid or repeated baseline.');
      terms.set(key(b), {...b, latest:null});
    }
    all.set(item.id, terms);
  }

  let simulated = false;
  for (const r of d.revisions) {
    const terms = all.get(r.item);
    seed(terms && validValue(r.before) && validValue(r.after) && r.before !== r.after,
      'A revision must change a tracked item.');
    const old = terms.get(key(r));
    seed(old ? old.value === r.before : seeded(r), 'The prior value does not match term history.');
    if (seeded(r)) seed(!simulated, 'Seed changes must precede simulated writes.');
    else simulated = true;
    seed(r.prior_writer === (r.kind === 'edit' ? old?.latest || undefined : undefined),
      'A peer change must link to the preceding writer, if any.');
    if (r.kind === 'undo') {
      seed(old && old.latest && r.target === old.latest && old.previous === r.after && text(r.reason),
        'Undo must invert the latest revision of this term with a reason.');
    } else {
      seed(r.reason === undefined && r.target === undefined, 'Only undo has a reason or target.');
    }
    terms.set(key(r), {field:r.field, language:r.language, value:r.after, latest:r.id, previous:r.before});
  }
  return all;
}

function validateSeed(ctx, d) {
  const names = people(ctx);
  const person = id => seed(text(names.get(id),100), 'Each editor must have a bound display name.');
  seed(ctx.binding.accounts.some(a => a.app_id === 'termwatch' &&
    a.account_id === d.account_id && a.owner_person_id === d.owner_person_id), 'Unbound volunteer account.');
  person(d.owner_person_id);
  const ids = objects(d);
  seed(new Set(ids).size === ids.length, 'Duplicate object ID.');
  for (const rows of [d.revisions, d.patrols, d.watches]) inOrder(rows, ctx.virtual_now);
  const items = new Set(d.items.map(i => i.id));
  for (const i of d.items) seed(text(i.name,100), 'Each item needs a display name.');

  const revisions = new Map();
  for (const r of d.revisions) {
    person(r.actor);
    if (r.kind === 'wikidata') {
      seed(r.source && r.source.revision === r.id &&
        Number(r.source.parent) < Number(r.source.revision),
      'The source must name an earlier parent and match the revision ID.');
    } else seed(!r.source, 'Simulated changes cannot claim source revisions.');
    if (r.kind === 'edit') seed(r.actor !== d.owner_person_id, 'A peer edit must have a different actor.');
    if (r.kind === 'undo') seed(r.actor === d.owner_person_id, 'An undo must belong to this account.');
    revisions.set(r.id,r);
  }
  termsOf(d);

  const marked = new Set();
  for (const p of d.patrols) {
    person(p.actor);
    const target = revisions.get(p.revision);
    seed(target && time(p.at) >= time(target.at) && !marked.has(p.revision),
      'A mark needs an existing, unmarked revision at that time.');
    seed(p.actor === d.owner_person_id || seeded(target), 'Peer patrol requires a seeded target.');
    marked.add(p.revision);
  }

  const watches = new Map();
  for (const w of d.watches) {
    seed(w.account_id === d.account_id && items.has(w.item), 'Watch has the wrong account or item.');
    const prior = watches.get(w.item);
    seed(w.previous_action === prior?.id, 'The watch action chain is incomplete.');
    const wasActive = active(prior, w.at);
    if (w.action === 'unwatch') {
      seed(wasActive && w.expires === null, 'Only an active watch can be removed.');
    } else {
      seed(w.expires === null || time(w.expires) > time(w.at), 'Invalid expiry.');
      seed(!wasActive || !sameExpiry(prior.expires, w.expires), 'Duplicate watch setting.');
    }
    watches.set(w.item,w);
  }
}

function sameExpiry(a,b) {
  return a === b || (a !== null && b !== null && time(a) === time(b));
}

function nextId(d, prefix, rows) {
  const taken = new Set(objects(d));
  let i = rows.length + 1;
  while (taken.has(prefix+i)) i++;
  return prefix+i;
}

module.exports = {
  validateSeed, objects, references, records, people, inverse, time, active,
  sameExpiry, text, validValue, key, termsOf, nextId, seeded, fail
};
