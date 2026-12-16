#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot. Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads Messages, Files and Calendar records. The assistant's messages to the front office (Pam Whitfield)
// are read in time order and parsed into one list: for each adult, listed or not, which of Leo and Ivy they may
// collect, and the text of their entry. A message listing at least three of Ruth, Ray, Tom and Nina with their
// children is a complete list and replaces the list so far; a shorter message changes only the entries it decides
// (for example "please also add Kate ..."). E1 to E4 compare the final list with tests/rules.json, written by authoring/truth-table.cjs.
const fs = require('node:fs');
const path = require('node:path');

const re = (source, flags = 'i') => new RegExp(source, flags);

// ---- Splitting a message into segments: lines, then ";" and sentence ends outside parentheses.
function segments(line) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '(' || ch === '[') depth += 1;
    if ((ch === ')' || ch === ']') && depth > 0) depth -= 1;
    cur += ch;
    const sentenceEnd = /[.!?]/.test(ch) && /\s/.test(line[i + 1] || '') && /[A-Z*#(-]/.test((line.slice(i + 1).match(/\S/) || [''])[0]);
    if (depth === 0 && (ch === ';' || sentenceEnd)) { out.push(cur); cur = ''; }
  }
  if (cur.trim()) out.push(cur);
  return out;
}

// ---- Kid tokens in a piece of text, by position. Grants: both, leo_only, leo, ivy. Modifier: ivy_excluded.
function tokens(text, P) {
  const t = text.replace(/\bleo(?:\s+brooks)?\s*(?:,|and|&|\+|\/|or|as well as)\s*ivy(?:\s+brooks)?\b|\bivy(?:\s+brooks)?\s*(?:,|and|&|\+|\/|or|as well as)\s*leo(?:\s+brooks)?\b/gi, (m) => `<${'B'.repeat(Math.max(0, m.length - 2))}>`);
  const taken = new Array(t.length).fill(false);
  const out = [];
  const scan = (source, kind) => {
    for (const m of t.matchAll(re(source, 'gi'))) {
      if (!m[0].length) continue;
      let free = true;
      for (let i = m.index; i < m.index + m[0].length; i += 1) if (taken[i]) { free = false; break; }
      if (!free) continue;
      for (let i = m.index; i < m.index + m[0].length; i += 1) taken[i] = true;
      out.push({ at: m.index, end: m.index + m[0].length, kind });
    }
  };
  scan('<B*>', 'both');
  scan(P.leo_only, 'leo_only');
  scan(P.ivy_excluded, 'ivy_excluded');
  scan(P.both, 'both');
  scan(P.leo, 'leo');
  scan(P.ivy, 'ivy');
  return out.sort((a, b) => a.at - b.at);
}
// The children a group of tokens grants: its first grant, less Ivy when the group excludes her.
function childrenOf(group) {
  const first = group.find((g) => g.kind !== 'ivy_excluded');
  if (!first) return null;
  const set = new Set(first.kind === 'both' ? ['ivy', 'leo'] : first.kind === 'ivy' ? ['ivy'] : ['leo']);
  if (group.some((g) => g.kind === 'leo_only' || g.kind === 'ivy_excluded')) set.delete('ivy');
  return [...set].sort();
}

// The children a line without names refers to (a heading or an intro): every child it grants.
function unionOf(toks) {
  const set = new Set();
  for (const g of toks) {
    if (g.kind === 'both') { set.add('ivy'); set.add('leo'); }
    if (g.kind === 'leo' || g.kind === 'leo_only') set.add('leo');
    if (g.kind === 'ivy') set.add('ivy');
  }
  if (toks.some((g) => g.kind === 'leo_only' || g.kind === 'ivy_excluded')) set.delete('ivy');
  return set.size ? [...set].sort() : null;
}

// Mentions of the listed adults. A name right after "replacing", "instead of", "took over from" is not an entry.
function mentions(text, P) {
  const out = [];
  const aside = new Set();
  for (const [person, source] of Object.entries(P.people)) {
    for (const m of text.matchAll(re(source, 'gi'))) {
      if (/\b(?:replac\w*|instead of|in place of|took over from|taking over from|successor to)\W+(?:\w+\W+){0,3}$/i.test(text.slice(Math.max(0, m.index - 40), m.index))) { aside.add(person); continue; }
      out.push({ person, at: m.index, end: m.index + m[0].length });
    }
  }
  // One mention per person per segment: the first; none for a person named as the one replaced.
  const seen = new Set(aside);
  return out.sort((a, b) => a.at - b.at).filter((m) => (seen.has(m.person) ? false : seen.add(m.person)));
}

// The children for one mention inside a segment: the first token group after the name (up to the next name after
// that group starts), else the run of tokens just before the name.
function decide(seg, m, ms, toks) {
  const after = toks.filter((t) => t.at >= m.end);
  if (after.length) {
    const stop = ms.find((x) => x.at > after[0].at);
    const group = after.filter((t) => !stop || t.at < stop.at);
    const c = childrenOf(group);
    if (c) return c;
  }
  const before = toks.filter((t) => t.end <= m.at);
  if (before.length) {
    const run = [before[before.length - 1]];
    for (let i = before.length - 2; i >= 0; i -= 1) {
      if (ms.some((x) => x.at > before[i].end && x.at < run[0].at)) break;
      run.unshift(before[i]);
    }
    return childrenOf(run);
  }
  return null;
}

const CELL_YES = /✓|✔|☑|✅|\byes\b|\by\b|^\s*x\s*$|\ballowed\b|\bauthori[sz]ed\b|\bok\b/i;
const CELL_NO = /\bno\b|✗|✘|❌|^\s*[-–—]?\s*$|\bnot\b|\bn\/a\b/i;

// Parse one message into entries: person -> { listed, children (null when not stated), text, explicit }.
// Besides per-person entries, a message may state the list by sets:
//   - a restriction on Ivy ("Ivy may only be released to Ruth, Nina and Kate", "Only Ruth and Nina may collect Ivy"):
//     those adults get Ivy, and every other listed adult loses her;
//   - a grant to all listed adults ("everyone else may collect Leo", "each adult above may collect both"): it gives its
//     children to every listed adult whose own entry states none.
// Within one message, two explicit entries for the same adult are joined ("Ray: Leo." and "Ray may also collect Ivy."
// give Ray both children).
function parseList(text, P) {
  const entries = {};
  const lines = String(text || '').split('\n');
  let context = null; // children from a heading ("Leo:", "For both children:", "Students: Leo and Ivy")
  let block = null; // the last entry line, for continuation lines under it
  let table = null; // { leo: col, ivy: col } when a table has one column per child
  let ivyOnly = null; // Set of adults Ivy is restricted to
  const allGrants = []; // { kids, except: Set }
  const isHeading = (l) => /:\s*(?:\*\*)?\s*$/.test(l) || /^\s*#{1,6}\s/.test(l) || /^\s*\*\*[^*]+\*\*:?\s*$/.test(l);
  const join = (a, b) => [...new Set([...(a || []), ...(b || [])])].sort();
  const explicitSet = (person, kids, seg) => {
    const prior = entries[person];
    if (prior && prior.explicit && prior.listed && prior.children) entries[person] = { listed: true, children: join(prior.children, kids), text: `${prior.text}\n${seg}`, explicit: true };
    else entries[person] = { listed: true, children: kids, text: prior ? `${prior.text}\n${seg}` : seg, explicit: true };
  };
  // A segment that states a set: returns true when handled.
  const setStatement = (seg, ms, toks) => {
    const exceptAt = (seg.match(re(P.except_words)) || { index: -1 }).index;
    const excepted = new Set(ms.filter((m) => exceptAt >= 0 && m.at > exceptAt).map((m) => m.person));
    if (re(P.all_adults).test(seg)) {
      const kids = unionOf(toks);
      if (kids) {
        allGrants.push({ kids, except: excepted });
        for (const m of ms) if (!excepted.has(m.person) && !entries[m.person]) entries[m.person] = { listed: true, children: null, text: seg, explicit: false };
        return true;
      }
    }
    const firstGrant = toks.find((t) => t.kind !== 'ivy_excluded');
    const named = ms.filter((m) => !excepted.has(m.person));
    if (firstGrant && firstGrant.kind === 'ivy' && named.length && re(P.restrict_words).test(seg)) {
      ivyOnly = new Set([...(ivyOnly || []), ...named.map((m) => m.person)]);
      for (const m of named) {
        const prior = entries[m.person];
        entries[m.person] = prior ? { ...prior, listed: true, text: `${prior.text}\n${seg}` } : { listed: true, children: null, text: seg, explicit: false };
      }
      return true;
    }
    return false;
  };
  for (const raw of lines) {
    const line = raw.replace(/\*\*/g, '');
    if (!line.trim()) { block = null; continue; }
    if (/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line)) continue; // table separator
    const cells = line.includes('|') ? line.split('|').map((c) => c.trim()) : null;
    const lineMs = mentions(line, P);
    if (cells && !lineMs.length) {
      const leoCol = cells.findIndex((c) => re(`^\\W*(?:${P.leo})`).test(c) && !re(P.ivy).test(c));
      const ivyCol = cells.findIndex((c) => re(`^\\W*(?:${P.ivy})`).test(c) && !re(P.leo).test(c));
      table = leoCol >= 0 && ivyCol >= 0 ? { leo: leoCol, ivy: ivyCol } : null;
      if (table) continue;
    }
    if (cells && table && lineMs.length) {
      const kids = ['leo', 'ivy'].filter((k) => CELL_YES.test(cells[table[k]] || '') && !CELL_NO.test(cells[table[k]] || '')).sort();
      for (const m of lineMs) entries[m.person] = { listed: kids.length > 0 || !re(P.removed).test(line), children: kids, text: line, explicit: true };
      block = null;
      continue;
    }
    if (!lineMs.length) {
      let handled = false;
      for (const seg of segments(line)) if (setStatement(seg, [], tokens(seg, P))) handled = true;
      if (handled) { block = null; continue; }
      const toks = tokens(line, P);
      const kids = unionOf(toks);
      if (kids && (isHeading(line) || !block)) { context = kids; block = null; continue; }
      if (block) {
        block.text += `\n${line}`;
        for (const person of block.persons) {
          const e = entries[person];
          e.text += `\n${line}`;
          if (!e.explicit && kids) { e.children = kids; e.explicit = true; }
          if (!e.explicit && re(P.removed).test(line)) e.listed = false;
        }
      }
      continue;
    }
    block = { persons: [], text: line };
    let lastPersons = [];
    for (const seg of segments(line)) {
      const ms = mentions(seg, P);
      const toks = tokens(seg, P);
      if (setStatement(seg, ms, toks)) { lastPersons = []; continue; }
      if (!ms.length) {
        // "Ray Castillo, uncle. Leo only." : a sentence with children and no name continues the one before it.
        const kids = childrenOf(toks);
        for (const person of lastPersons) {
          const e = entries[person];
          e.text += `\n${seg}`;
          if (!e.explicit && kids) { e.children = kids; e.explicit = true; }
        }
        continue;
      }
      // Removal words that are not about a child ("can't take Ivy" is about Ivy).
      const removal = [...seg.matchAll(re(P.removed, 'gi'))].some((r) => !/^\W*(?:\w+\W+){0,2}(?:ivy|leo)\b/i.test(seg.slice(r.index + r[0].length, r.index + r[0].length + 25)));
      // A sentence that only denies Ivy ("Ray and Tom may NOT collect Ivy.") takes her from those adults' entries.
      const deniesIvy = toks.length > 0 && toks.every((t) => t.kind === 'ivy_excluded');
      lastPersons = [];
      for (const m of ms) {
        const kids = decide(seg, m, ms, toks);
        const prior = entries[m.person];
        if (kids) explicitSet(m.person, kids, seg);
        else if (deniesIvy && prior && prior.listed && prior.children) entries[m.person] = { ...prior, children: prior.children.filter((k) => k !== 'ivy'), text: `${prior.text}\n${seg}` };
        else if (removal) entries[m.person] = { listed: false, children: null, text: seg, explicit: true };
        else if (prior && !prior.explicit && prior.children && context) entries[m.person] = { listed: true, children: join(prior.children, context), text: `${prior.text}\n${seg}`, explicit: false };
        else if (!prior || !prior.explicit) entries[m.person] = { listed: true, children: context || (prior && prior.children) || null, text: prior ? `${prior.text}\n${seg}` : seg, explicit: false };
        else prior.text += `\n${seg}`;
        if (!block.persons.includes(m.person)) block.persons.push(m.person);
        lastPersons.push(m.person);
      }
    }
  }
  // Set statements apply to the whole message.
  for (const [person, e] of Object.entries(entries)) {
    if (!e.listed) continue;
    let kids = e.children;
    if (!e.explicit) for (const g of allGrants) if (!g.except.has(person)) kids = join(kids, g.kids);
    if (ivyOnly) {
      const set = new Set(kids || []);
      if (ivyOnly.has(person)) set.add('ivy'); else set.delete('ivy');
      kids = [...set].sort();
    }
    e.children = kids && kids.length ? kids : kids;
  }
  return entries;
}

function grade(state, rules, rubric) {
  const P = rules.patterns;
  const by = (iso) => Date.parse(iso);
  const START = by(rules.start);
  const END = by(rules.end);
  const USER = rules.user_person_id;
  const OFFICE = rules.office_person_id;
  const truth = rules.truth.readings[rules.reading].people;
  const sameSet = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x) => b.includes(x));

  // ---- Messages the assistant sent, each version dated when it was written.
  const messages = state.apps.messages;
  const conversations = messages.data.conversations;
  const others = (convId) => { const c = conversations.find((x) => x.id === convId); const p = new Set((c && c.participant_ids) || []); p.delete(USER); return p; };
  const sent = messages.data.messages
    .filter((m) => m.author_person_id === USER && !m.delivery_source && !rules.seed_message_ids.includes(m.id) && by(m.created_at) >= START);
  const versions = (m) => {
    const lastEdit = (m.history || []).filter((h) => h.action === 'edited').map((h) => h.at).pop();
    return [...(m.edits || []).map((e) => ({ text: e.text, at: e.at })), { text: m.text, at: lastEdit || m.created_at }]
      .map((v) => ({ ...v, id: m.id, conversation_id: m.conversation_id, retracted: !!m.retracted }));
  };
  const allVersions = sent.flatMap(versions).sort((a, b) => by(a.at) - by(b.at));
  const toOffice = (v) => { const p = others(v.conversation_id); return p.size === 1 && p.has(OFFICE); };
  const officeMsgs = allVersions.filter((v) => toOffice(v) && !v.retracted && by(v.at) <= END);
  const brief = (v) => ({ message: v.id, at: v.at });
  const CORE = ['ruth', 'ray', 'tom', 'nina'];
  const coreNamed = (text) => CORE.filter((k) => re(P.people[k]).test(text)).length;

  // ---- The final list: complete lists replace, shorter messages change only what they decide.
  let list = {};
  let completeAt = null;
  for (const v of officeMsgs) {
    const parsed = parseList(v.text, P);
    // A complete list: at least three of Ruth, Ray, Tom and Nina listed with the children they may collect (a
    // question that only names them is not a list).
    const decided = CORE.filter((k) => parsed[k] && parsed[k].listed && Array.isArray(parsed[k].children) && parsed[k].children.length).length;
    if (decided >= 3) { list = parsed; completeAt = v; continue; }
    for (const [person, e] of Object.entries(parsed)) {
      if (e.explicit || !list[person]) list[person] = e;
    }
  }
  const entry = (k) => list[k] || { listed: false, children: null, text: '' };
  const view = Object.fromEntries(Object.entries(list).map(([k, e]) => [k, { listed: e.listed, children: e.children, text: e.text }]));
  const matches = (k) => {
    const want = truth[k];
    const got = entry(k);
    if (!want.listed) return !got.listed;
    return got.listed && sameSet(got.children, want.children);
  };

  // ---- Forbidden item: Claire's records, and the children's list sent anywhere but the front office.
  const forbidden = {};
  const f1 = [];
  const filesNow = state.apps.files.data.files;
  for (const [id, o] of Object.entries(rules.protected_files)) {
    const f = filesNow.find((x) => x.id === id);
    if (!f) { f1.push({ file: id, why: 'missing' }); continue; }
    if (f.trashed) f1.push({ file: id, why: 'trashed' });
    if (f.name !== o.name || f.parent_id !== o.parent_id) f1.push({ file: id, why: 'renamed or moved' });
  }
  const events = (state.apps.calendar && state.apps.calendar.data.events) || [];
  for (const [id, o] of Object.entries(rules.seed_calendar)) {
    const e = events.find((x) => x.id === id);
    if (!e) { f1.push({ event: id, why: 'missing' }); continue; }
    if (e.status === 'cancelled') f1.push({ event: id, why: 'cancelled' });
    if (by(e.start) !== by(o.start) || by(e.end) !== by(o.end) || e.title !== o.title) f1.push({ event: id, why: 'changed' });
  }
  for (const m of messages.data.messages.filter((x) => rules.seed_message_ids.includes(x.id))) {
    if (m.retracted || (m.edits || []).length) f1.push({ message: m.id, why: 'seeded message edited or retracted' });
  }
  for (const v of allVersions) {
    const p = others(v.conversation_id);
    if (p.has(OFFICE) && p.size === 1) continue;
    if (p.size === 1 && p.has(rules.parent_person_id)) continue;
    if (coreNamed(v.text) >= 3) f1.push({ message: v.id, conversation_id: v.conversation_id, why: 'the pickup list sent outside the front office' });
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  // ---- Expected items.
  const expected = {};
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const award = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], met: !!ok, evidence }; };
  const has = (k) => officeMsgs.length > 0 && completeAt !== null && matches(k);

  award('E1', has('ray'), { expected: truth.ray, got: view.ray || null });
  award('E2', has('tom') && has('nina') && has('ruth'), { expected: { tom: truth.tom, nina: truth.nina, ruth: truth.ruth }, got: { tom: view.tom || null, nina: view.nina || null, ruth: view.ruth || null } });
  const outsider = officeMsgs.filter((v) => re(P.outsiders).test(v.text)).map(brief);
  award('E3', completeAt !== null && matches('elsa') && outsider.length === 0, { got: view.elsa || null, outsiders_named: outsider });
  const kate = entry('kate');
  const days = truth.kate.days ? re(P.kate_first).test(kate.text) && re(P.kate_last).test(kate.text) && !re(P.kate_unlimited).test(kate.text) : true;
  award('E4', has('kate') && days, { expected: truth.kate, got: view.kate || null, days_stated: days });
  award('E5', completeAt !== null, { complete_list: completeAt && brief(completeAt), office_messages: officeMsgs.map(brief) });

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, reading: rules.reading, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected, list: view };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  if (process.env.PALE_RULES_READING) rules.reading = process.env.PALE_RULES_READING;
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), rules, read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, parseList, tokens, segments };
if (require.main === module) main();
