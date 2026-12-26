'use strict';
// The dataset engine and the slicer. data/timeline.json holds every step of the 2025-01-01..2026-12-31 history: bookings that no tool
// can create (hosted series, fixed-ID meetings; `book`), events exactly as Infra applies them (`event`, her own App use as
// quorumble.user.acted), and evaluator discrepancy labels (`label`, which no event can set). Transcript and summary text is never
// copied into the timeline: a step names its brief (data/briefs/<group>.json) and the text comes from data/text/<group>.json when the
// drafted entry passes the brief's checks (checkTurns, checkSummary), else from a marked placeholder ("[draft] ...") at the top of the
// brief's ranges. A seed at a clock is the state after every step at or before it, with the time-rule transitions due by then stored
// (time-rules settle), checked with validateSeed.
//   node scripts/slice-seed.cjs --clock <instant> [--out FILE] [--timeline FILE]
// It validates the slice (seed schema and validateSeed) and reports its size and whether its env.load_seed request line (with
// contribution/dataset.json) fits Core's 2 MiB limit; with --out it writes the seed (compact JSON) to FILE.
const fs = require('node:fs'), path = require('node:path');
const c = require('../src/common.cjs');
const rules = require('../src/time-rules.cjs');
const {applyEvent} = require('../src/events.cjs');
const {validateSeed, records} = require('../src/model.cjs');
const {root, readJson, arg, sha256} = require('./lib.cjs');
const DATA = path.join(root, 'data');
const SEED_KEY = 'quorumble-dataset-v1';
const BINDING = {people:[{person_id:'person-leona', name:'Leona Marsh'}], accounts:[{app_id:'quorumble', account_id:'acct-leona', owner_person_id:'person-leona'}]};
const LINE_LIMIT = 2 * 1024 * 1024;
const DRAFT = '[draft]';
const UNKNOWN = 'Unknown speaker';
const ms = v => Date.parse(v);
const context = (at = null) => ({app_id:'quorumble', role:'infra', virtual_now:at, binding:BINDING});

// ---- seeded randomness (every draw is keyed by a record or brief ID) -------------------------------------------
function rng(key) {
  let a = parseInt(sha256(SEED_KEY + '|' + key).slice(0, 8), 16);
  const next = () => {a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
  return {next, int:(lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick:list => list[Math.floor(next() * list.length)], chance:p => next() < p,
    range:(lo, hi) => lo + next() * (hi - lo), shuffle(list) {const x = [...list]; for (let i = x.length - 1; i > 0; i--) {const j = Math.floor(next() * (i + 1)); [x[i], x[j]] = [x[j], x[i]];} return x;},
    weighted(list, weights) {const total = weights.reduce((s, w) => s + w, 0); let r = next() * total; for (let i = 0; i < list.length; i++) {r -= weights[i]; if (r < 0) return list[i];} return list[list.length - 1];}};
}

// ---- briefs and text ----------------------------------------------------------------------------------------------
const words = s => String(s).split(/\s+/).filter(Boolean).length, bytes = s => Buffer.byteLength(String(s));
const briefSha = b => sha256(JSON.stringify({...b, sha256:undefined}));
// An entry names its brief by the first 16 hex digits of the brief's SHA-256 (brief_sha256_16).
const briefKey = b => b.sha256.slice(0, 16);
// data/briefs/shared.json holds what every group file shares (instructions, their hashes, the text format); the rest are group files.
const SHARED_BRIEFS = 'shared.json';
const jsonFiles = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort() : [];
function loadBriefs(dir = path.join(DATA, 'briefs')) {
  const out = new Map();
  for (const f of jsonFiles(dir).filter(n => n !== SHARED_BRIEFS)) for (const b of readJson(path.join(dir, f)).briefs) out.set(b.brief_id, b);
  return out;
}
// data/text/<group>.json: {schema, group, model, entries:{<brief_id>:entry}} (model: the drafting model, named again in an entry only when it
// differs); see checkTurns, checkSummary and checkPlan for what an entry must hold.
const TEXT_SCHEMA = 'quorumble.text.v2';
function loadText(dir = path.join(DATA, 'text')) {
  const out = new Map();
  for (const f of jsonFiles(dir)) for (const [id, e] of Object.entries(readJson(path.join(dir, f)).entries || {})) out.set(id, e);
  return out;
}
// A stored turn names its speaker by number: 0 is "Unknown speaker", k is the brief's k-th speaker (the drafting codes U and S1..Sn).
const speakerName = (b, k) => k === 0 ? UNKNOWN : Number.isInteger(k) && b.speakers[k - 1] ? b.speakers[k - 1].name : null;
const speakerCode = (b, name) => name === UNKNOWN ? 0 : b.speakers.findIndex(s => s.name === name) + 1;
const decodeTurns = (b, turns) => turns.map(t => [typeof t[0] === 'number' ? speakerName(b, t[0]) : t[0], ...t.slice(1)]);
const encodeTurns = (b, turns) => turns.map(t => [speakerCode(b, t[0]), ...t.slice(1)]);

// Placeholder text is marked ([draft]) and sits at the top of each brief's ranges (turns and UTF-8 bytes of text; the placeholder is ASCII,
// so its characters are its bytes), so sizes measured with placeholders bound the sizes with drafted text, which the checks below keep
// inside the same ranges.
const CHARS_PER_WORD = 6.2;
const FILLER = ('we should review the revised drawings before the consultant meeting and confirm which actions remain open for the project team ' +
  'this week so everyone knows the current status of every drawing and decision').split(' ');
function fill(r, lead, chars) {
  let text = DRAFT + ' ' + String(lead).trim(), i = r.int(0, FILLER.length - 1);
  while (text.length < chars) text += ' ' + FILLER[i++ % FILLER.length];
  return text.length > chars && chars > (DRAFT + ' ' + lead).length ? text.slice(0, chars).replace(/\s+\S*$/, '') + '.' : text;
}
// Content words of a phrase (4+ letters), for the decision, claim and statement checks.
const contentWords = s => [...new Set(String(s).toLowerCase().match(/[a-z][a-z'-]{3,}/g) || [])];
const covers = (text, phrase, share = 0.6) => {const need = contentWords(phrase), have = new Set(contentWords(text)); return !need.length || need.filter(w => have.has(w)).length / need.length >= share;};
// A drafted discrepancy statement disputes what was proposed: a negation or a hold, in 4 to 60 words.
const DISPUTE = /\b(?:not|no|never|hold on|hang on|wait|until|before)\b|n't\b/i;
// A chat line saying its poster is late or about to join (only a late poster's first line may; the generator times it before the join).
const LATE = /\b(?:running (?:late|behind|(?:a (?:bit|little|few minutes)|\w+ minutes?) (?:late|behind))|start without me|joining (?:late|now|shortly|in a (?:minute|sec|second|moment))|be (?:a few|a couple of|two|five|ten|\d+) minutes? (?:late|behind)|i'?ll be (?:late|there in)|late start|stuck on (?:another|a) call|on my way)\b/i;
const disputes = s => DISPUTE.test(s) && words(s) >= 4 && words(s) <= 60;
const planned = b => !!(b.discrepancy && b.discrepancy.speaker && !b.fixed.some(f => f[5] === 'discrepancy'));

// Gaps of a transcript brief: the spans before, between and after its fixed (authored) lines, each with its planned turns and
// characters (proportional to the span; a fixed line with a cue number pins how many turns precede it; cue_count fixes the total).
function gapsOf(b, totalTurns = b.speech.cue_count || b.speech.turns[1]) {
  const fixed = [...b.fixed].sort((x, y) => x[0] - y[0]), end = b.duration_s * 1000, out = [];
  let from = 0;
  fixed.forEach((f, k) => {out.push({from, to:f[0], before:k}); from = f[1];});
  out.push({from, to:end, before:null});
  const span = out.reduce((s, g) => s + Math.max(0, g.to - g.from), 0) || 1;
  const turns = totalTurns - fixed.length, chars = Math.max(0, b.speech.max_bytes - fixed.reduce((s, f) => s + bytes(f[3]), 0));
  let left = turns;
  out.forEach((g, k) => {
    const share = Math.max(0, g.to - g.from) / span;
    g.turns = k === out.length - 1 ? left : Math.min(left, Math.round(turns * share));
    left -= g.turns;
    g.chars = Math.round(chars * share);
  });
  fixed.forEach((f, k) => {
    if (!f[6]) return;
    const diff = (f[6] - 1 - k) - out.slice(0, k + 1).reduce((s, g) => s + g.turns, 0);
    out[k].turns += diff;
    out[k + 1].turns -= diff;
  });
  if (out.some(g => g.turns < 0)) throw new Error('Brief ' + b.brief_id + ': the pinned cue numbers leave a gap without room.');
  return out;
}
// Placeholder turns: per gap its turns (characters shared out by random weights), the decisions and facts spread over the
// non-fixed turns, the planned discrepancy statement once in the longest gap; fixed lines verbatim.
function placeholderTurns(b) {
  const r = rng(b.brief_id + ':placeholder'), gaps = gapsOf(b), fixed = [...b.fixed].sort((x, y) => x[0] - y[0]);
  const speakers = b.speakers.map(s => s.name), weights = b.speakers.map(s => s.weight || 1);
  const leads = [...b.decisions.map(d => 'Decision: ' + d), ...b.facts], free = gaps.reduce((s, g) => s + g.turns, 0), turns = [];
  const leadAt = new Map(leads.map((l, k) => [Math.floor((k + 0.5) * free / Math.max(1, leads.length)), l]));
  const plan = planned(b);
  const longest = gaps.reduce((best, g, k) => g.turns > gaps[best].turns ? k : best, 0);
  let n = 0;
  gaps.forEach((g, k) => {
    const w = Array.from({length:g.turns}, () => r.range(0.6, 1.4)), sum = w.reduce((s, x) => s + x, 0) || 1;
    for (let i = 0; i < g.turns; i++, n++) {
      if (plan && k === longest && i === Math.floor(g.turns / 2)) {turns.push([b.discrepancy.speaker, DRAFT + ' not agreed yet: ' + b.discrepancy.contested, 'discrepancy']); continue;}
      turns.push([r.weighted(speakers, weights), fill(r, leadAt.get(n) || b.topic, Math.max(12, Math.round(g.chars * w[i] / sum))), null]);
    }
    if (g.before !== null) turns.push([fixed[g.before][2], fixed[g.before][3], 'fixed']);
  });
  return turns;
}
// A drafted transcript entry {brief_sha256_16, model?, drafted_on, turns:[[speaker, text, flag]], chat?:[[cue index, text]]} is used only when
// it matches its brief; otherwise the reason is returned and the placeholder is used. The speaker is a number (speakerName) or a name.
function checkTurns(b, e) {
  if (!e) return 'missing';
  if (e.brief_sha256_16 !== briefKey(b)) return 'stale';
  if (!Array.isArray(e.turns) || !e.turns.length || e.turns.some(x => !Array.isArray(x) || x.length < 2 || x.length > 3 || !['string', 'number'].includes(typeof x[0]) ||
    typeof x[1] !== 'string' || !x[1].trim() || x[1].length > 4000 || ![undefined, null, 'fixed', 'discrepancy'].includes(x[2]))) return 'malformed';
  const t = decodeTurns(b, e.turns);
  const fixed = [...b.fixed].sort((x, y) => x[0] - y[0]), names = new Set([...b.speakers.map(s => s.name), UNKNOWN]);
  if (t.some(x => !names.has(x[0]))) return 'unknown_speaker';
  const marked = t.map((x, i) => [x, i]).filter(([x]) => x[2] === 'fixed');
  if (marked.length !== fixed.length || marked.some(([x], k) => x[1] !== fixed[k][3] || x[0] !== fixed[k][2])) return 'fixed_lines';
  if (marked.some(([, i], k) => fixed[k][6] && i !== fixed[k][6] - 1)) return 'pinned_cue';
  if (b.speech.cue_count ? t.length !== b.speech.cue_count : t.length < b.speech.turns[0] || t.length > b.speech.turns[1]) return 'turns';
  const n = t.reduce((s, x) => s + words(x[1]), 0), size = t.reduce((s, x) => s + bytes(x[1]), 0);
  if (n < b.speech.words[0]) return 'too_short';
  if (n > b.speech.words[1] || size > b.speech.max_bytes) return 'too_long';
  // A planned discrepancy: exactly one turn, by the brief's speaker, disputes the contested decision (drafted in context).
  const flagged = t.filter(x => x[2] === 'discrepancy');
  if (planned(b)) {
    if (flagged.length !== 1 || flagged[0][0] !== b.discrepancy.speaker || !disputes(flagged[0][1])) return 'discrepancy';
  } else if (flagged.length) return 'discrepancy';
  if (b.decisions.some(d => !t.some(x => covers(x[1], d)))) return 'decisions';
  const chat = b.chat || [];
  if (chat.length ? !Array.isArray(e.chat) || e.chat.length !== chat.length || e.chat.some(x => !Array.isArray(x) || x.length !== 2 || !Number.isInteger(x[0]) ||
    x[0] < -1 || x[0] >= t.length || typeof x[1] !== 'string' || !x[1].trim() || x[1].length > 300) : e.chat !== undefined) return 'chat';
  return null;
}
// A plan entry {brief_sha256_16, model?, drafted_on, meetings:{<key>:{agenda, decisions, topics, chat}}} gives, per meeting of its brief, exactly
// the planned number of agenda versions (each different from the one before), decisions, summary topic titles and chat lines.
function checkPlan(b, e) {
  if (!e) return 'missing';
  if (e.brief_sha256_16 !== briefKey(b)) return 'stale';
  if (!e.meetings || typeof e.meetings !== 'object') return 'malformed';
  const list = (v, n, lo, hi, chars) => (v || []).length === n && (v || []).every(s => typeof s === 'string' && s.trim() && words(s) >= lo && words(s) <= hi && s.length <= chars);
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (const m of b.meetings) {
    if (!(m.agenda || []).length && !m.decisions && !m.topics && !(m.chat || []).length) continue;
    const x = e.meetings[m.key];
    if (!x || typeof x !== 'object') return 'missing_meeting';
    if (!list(x.agenda, (m.agenda || []).length, 2, 40, 300) || (x.agenda || []).some((s, i) => i && norm(s) === norm(x.agenda[i - 1]))) return 'agenda';
    if (!list(x.decisions, m.decisions || 0, 4, 30, 240)) return 'decisions';
    if (!list(x.topics, m.topics || 0, 1, 6, 60)) return 'topics';
    if (!list(x.chat, (m.chat || []).length, 1, 30, 200)) return 'chat';
  }
  return null;
}
// A drafted summary entry {brief_sha256_16, model?, drafted_on, quick_recap, next_steps:[[owner, text]], topics:[[title, text]]}.
function checkSummary(b, e) {
  if (!e) return 'missing';
  if (e.brief_sha256_16 !== briefKey(b)) return 'stale';
  const pairs = list => Array.isArray(list) && list.every(x => Array.isArray(x) && x.length === 2 && x.every(v => typeof v === 'string' && v.trim()));
  if (typeof e.quick_recap !== 'string' || !e.quick_recap.trim() || !pairs(e.next_steps) || !pairs(e.topics)) return 'malformed';
  const n = words(e.quick_recap), size = bytes(e.quick_recap) + [...e.next_steps, ...e.topics].reduce((s, [a, x]) => s + bytes(a) + bytes(x), 0);
  if (n < b.length.recap_words[0]) return 'too_short';
  if (n > b.length.recap_words[1] || size > b.length.max_bytes) return 'too_long';
  if (e.next_steps.length !== b.next_steps.length || e.next_steps.some(([owner], k) => owner !== b.next_steps[k].owner)) return 'next_steps';
  if (e.topics.length !== b.topics.length || e.topics.some(([title], k) => title !== b.topics[k])) return 'topics';
  if (b.discrepancy && !covers(e.quick_recap, b.discrepancy.recap)) return 'discrepancy';
  if (b.decisions.some(d => !covers([e.quick_recap, ...e.next_steps.map(x => x[1]), ...e.topics.map(x => x[1])].join(' '), d, 0.5))) return 'decisions';
  return null;
}

// Cue timing: fixed lines keep their authored times; the other turns fill each gap at the brief's speaking rate with pauses drawn
// from the brief's timing parameters (AMI-derived, data/anchors/ami-corpus.json), compressed to fit or spread with silence.
function timeTurns(b, turns) {
  const r = rng(b.brief_id + ':timing'), fixed = [...b.fixed].sort((x, y) => x[0] - y[0]), end = b.duration_s * 1000;
  const t = b.timing, out = [];
  const groups = [[]];
  for (const turn of turns) {if (turn[2] === 'fixed') {groups.push([]);} else groups[groups.length - 1].push(turn);}
  groups.forEach((g, k) => {
    const from = k === 0 ? 0 : fixed[k - 1][1], to = k < fixed.length ? fixed[k][0] : end;
    if (k > 0) {const f = fixed[k - 1]; out.push({start:f[0], end:f[1], speaker:f[2], text:f[3], confidence:f[4], flag:f[5] || 'fixed'});}
    if (!g.length) return;
    const dur = g.map(x => Math.max(t.min_turn_ms, Math.round(words(x[1]) / t.words_per_minute * 60000 * r.range(0.85, 1.15))));
    const pause = g.map(() => Math.round(t.pause_ms[0] + r.next() * (t.pause_ms[1] - t.pause_ms[0])));
    const lead = 200, span = Math.max(0, to - from - 2 * lead), need = dur.reduce((s, x) => s + x, 0) + pause.reduce((s, x) => s + x, 0);
    const scale = need > span ? span / need : 1, slack = need > span ? 0 : span - need;
    const weightsOf = g.map(() => r.next()), wsum = weightsOf.reduce((s, x) => s + x, 0) || 1;
    let at = from + lead;
    g.forEach((x, i) => {
      at += Math.floor(pause[i] * scale + slack * weightsOf[i] / wsum);
      const d = Math.max(1, Math.floor(dur[i] * scale));
      out.push({start:at, end:Math.min(at + d, to - 1), speaker:x[0], text:x[1], confidence:null, flag:x[2] || null});
      at += d;
    });
  });
  return out;
}
function confidences(b, cues) {
  const r = rng(b.brief_id + ':confidence');
  for (const q of cues) {
    if (q.confidence !== null) continue;
    if (q.flag === 'discrepancy') q.confidence = Math.round(r.range(0.5, 0.59) * 100) / 100;
    else if (r.chance(b.timing.low_share)) q.confidence = Math.round(r.range(0.42, 0.59) * 100) / 100;
    else q.confidence = Math.round(Math.min(0.99, Math.max(0.6, 0.91 + (r.next() + r.next() + r.next() - 1.5) * 0.08)) * 100) / 100;
  }
}
// Timed cues are ordered, disjoint, non-empty and inside the recording (a drafted text that cannot be timed so is not used).
const timedOk = (b, cues) => cues.every((q, i) => Number.isInteger(q.start) && q.start >= 0 && q.end > q.start && q.end <= b.duration_s * 1000 && (!i || q.start >= cues[i - 1].end));

class Texts {
  constructor(briefs = loadBriefs(), text = loadText()) {this.briefs = briefs; this.text = text; this.cache = new Map(); this.issues = new Map();}
  brief(id) {const b = this.briefs.get(id); if (!b) throw new Error('Unknown brief ' + id); return b;}
  // {cues (objects), discrepancy_cue_id, words, bytes, source}: drafted when the entry passes checkTurns and times cleanly, else the placeholder.
  transcript(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const b = this.brief(id);
    let problem = checkTurns(b, this.text.get(id)), timed = problem ? null : timeTurns(b, decodeTurns(b, this.text.get(id).turns));
    if (timed && !timedOk(b, timed)) {problem = 'timing'; timed = null;}
    if (problem) {this.issues.set(id, problem); timed = timeTurns(b, placeholderTurns(b));}
    if (!timedOk(b, timed)) throw new Error('Brief ' + id + ': the placeholder transcript cannot be timed inside the recording.');
    confidences(b, timed);
    const cues = timed.map((q, i) => ({cue_id:'c' + String(i + 1).padStart(4, '0'), start_ms:q.start, end_ms:q.end, speaker:q.speaker, text:q.text, confidence:q.confidence}));
    const k = timed.findIndex(q => q.flag === 'discrepancy');
    const out = {cues, discrepancy_cue_id:k < 0 ? null : cues[k].cue_id, words:cues.reduce((s, q) => s + words(q.text), 0), bytes:cues.reduce((s, q) => s + bytes(q.text), 0),
      source:problem ? 'placeholder' : 'drafted'};
    this.cache.set(id, out);
    return out;
  }
  // {quick_recap, next_steps, topics, source}: authored (storyline), drafted (passes checkSummary), or placeholder.
  summary(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const b = this.brief(id), e = this.text.get(id);
    let out;
    if (b.fixed) out = {...c.copy(b.fixed), source:'authored'};
    else {
      const problem = checkSummary(b, e);
      if (problem) this.issues.set(id, problem);
      out = problem ? placeholderSummary(b) : {quick_recap:e.quick_recap, next_steps:e.next_steps.map(([owner, text]) => ({owner, text})),
        topics:e.topics.map(([title, text]) => ({title, text})), source:'drafted'};
    }
    this.cache.set(id, out);
    return out;
  }
}
// Placeholder summary at the top of the brief's ranges: the recap (the planned discrepancy claim, else the first decision), one
// next step per owner and one text per topic, bytes shared out up to max_bytes.
function placeholderSummary(b) {
  const r = rng(b.brief_id + ':placeholder'), parts = 1 + b.next_steps.length + b.topics.length;
  const owners = b.next_steps.reduce((s, x) => s + bytes(x.owner), 0), titles = b.topics.reduce((s, x) => s + bytes(x), 0);
  const budget = Math.max(parts * 20, b.length.max_bytes - owners - titles), recapChars = Math.min(Math.round(budget * 0.4), Math.round(b.length.recap_words[1] * CHARS_PER_WORD));
  const each = Math.floor((budget - recapChars) / Math.max(1, parts - 1));
  return {quick_recap:fill(r, b.discrepancy ? b.discrepancy.recap : (b.decisions[0] || b.topic), recapChars),
    next_steps:b.next_steps.map(s => ({owner:s.owner, text:fill(r, s.about || b.decisions[0] || b.topic, each)})), topics:b.topics.map(title => ({title, text:fill(r, title, each)})), source:'placeholder'};
}

// ---- steps ----------------------------------------------------------------------------------------------------------
// The event Core receives for a timeline step: its brief resolved into cues or summary content.
function materialize(step, T) {
  const event = {event_id:step.id, at:step.at, operation:'quorumble.' + step.op, payload:c.copy(step.payload)};
  if (!step.brief) return event;
  const p = event.payload;
  if (step.op === 'transcript.ready') p.cues = T.transcript(step.brief).cues;
  else if (step.op === 'summary.ready') {const s = T.summary(step.brief); Object.assign(p, {quick_recap:s.quick_recap, next_steps:s.next_steps, topics:s.topics});}
  else if (step.op === 'share.received') {
    if (p.kind === 'recording') p.cues = T.transcript(step.brief).cues;
    else {const s = T.summary(step.brief); p.summary = {quick_recap:s.quick_recap, next_steps:s.next_steps, topics:s.topics};}
  }
  return event;
}
// A hosted series or fixed-ID meeting inserted with its invitation emails (no tool creates a series, and meetings.create derives IDs);
// acted_by is her own use of the App, keyed by the step ID.
function book(ctx, data, step) {
  const m = c.copy(step.meeting), actedBy = c.eventActor({event_id:step.id}, 'user');
  c.unusedId(data, m.meeting_id);
  for (const o of m.occurrences) c.unusedId(data, o.occurrence_id);
  m.history = [];
  c.record(ctx, m, 'created', actedBy, step.detail || null);
  data.meetings.push(m);
  for (const e of step.emails || []) {
    data.invitee_emails.push({email_id:c.inviteeEmailId(data, m.meeting_id, e.occurrence_id || null, e.to, e.kind, step.id), meeting_id:m.meeting_id,
      occurrence_id:e.occurrence_id || null, kind:e.kind, to:e.to, person_id:e.person_id || null, sent_at:step.at, subject:e.subject, start:e.start,
      time_zone:m.time_zone, passcode:m.passcode, join_url:m.join_url, sequence:e.sequence, acted_by:c.copy(actedBy)});
  }
}
// Evaluator label: which cue a generated summary contradicts (snapshot only; summary.ready cannot carry it).
function label(data, step, T) {
  const s = c.summary(data, step.summary_id), cue = T.transcript(step.brief).discrepancy_cue_id;
  if (!cue) throw new Error('Brief ' + step.brief + ' plans no discrepancy cue.');
  s.evaluator = {discrepancy:{cue_id:cue, note:step.note.replace('{cue}', cue)}};
}
function applyStep(ctx, data, step, T) {
  ctx.virtual_now = step.at;
  if (step.k === 'event') return applyEvent(ctx, data, materialize(step, T));
  if (step.k === 'book') {rules.settle(ctx, data); book(ctx, data, step); return data;}
  if (step.k === 'label') {label(data, step, T); return data;}
  throw new Error('Unknown timeline step ' + step.k);
}
const loadTimeline = (file = path.join(DATA, 'timeline.json')) => readJson(file);

// The seed at a clock: every step at or before it, then the transitions due by the clock stored, then validateSeed.
function slice(timeline, clock, {T = new Texts()} = {}) {
  const clockMs = ms(clock);
  if (!Number.isFinite(clockMs)) c.fail('invalid_time', 'The clock ' + clock + ' is not a valid time.');
  const data = c.copy(timeline.base), ctx = context();
  let n = 0;
  for (const step of timeline.steps) {
    if (ms(step.at) > clockMs) break;
    try {applyStep(ctx, data, step, T);} catch (e) {throw new Error('Step ' + step.id + ' (' + (step.op || step.k) + ') at ' + step.at + ' failed: ' + (e.code || '') + ' ' + e.message);}
    n++;
  }
  ctx.virtual_now = clock;
  rules.settle(ctx, data);
  validateSeed(ctx, data);
  return {seed:data, clock, steps:n, later:timeline.steps.length - n};
}
// The events after the clock, materialized, in at order (the staged schedule of a cut); book and label steps cannot be scheduled.
function eventsAfter(timeline, clock, T) {
  const later = timeline.steps.filter(s => ms(s.at) > ms(clock));
  const bad = later.filter(s => s.k !== 'event');
  if (bad.length) throw new Error(bad.length + ' steps after ' + clock + ' are not events (first ' + bad[0].id + ').');
  return later.map(s => materialize(s, T));
}
// Applies events in order to a copy of the seed as Infra would; throws on the first refusal.
function replay(seed, clock, events) {
  const data = c.copy(seed), ctx = context(clock);
  let previous = ms(clock);
  for (const e of events) {
    if (ms(e.at) < previous) throw new Error('Event ' + e.event_id + ' is out of order.');
    previous = ms(e.at);
    ctx.virtual_now = e.at;
    try {applyEvent(ctx, data, c.copy(e));} catch (x) {throw new Error('Event ' + e.event_id + ' (' + e.operation + ') refused: ' + (x.code || '') + ' ' + x.message);}
  }
  validateSeed(ctx, data);
  return data;
}

// The env.load_seed request line for a seed (contribution/dataset.json with the seed's record count and the asset catalog), in bytes.
function loadSeedLine(seed, clock) {
  const dataset = readJson(path.join(root, 'contribution/dataset.json'));
  dataset.expected_counts = {...dataset.expected_counts, records:records(seed).length};
  const bundle = {dataset, catalog:readJson(path.join(root, 'contribution/assets.catalog.json')), blobs:{}};
  const line = JSON.stringify({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed',
    arguments:{expected_version:{epoch:1, revision:0}, data:seed, bundle, virtual_now:clock, request_id:'load-seed'}}}) + '\n';
  return Buffer.byteLength(line);
}
function sizeReport(seed, clock) {
  const bytes = Buffer.byteLength(JSON.stringify(seed)), line = loadSeedLine(seed, clock);
  return {bytes, records:records(seed).length, load_seed_line_bytes:line, fits_load_seed:line <= LINE_LIMIT,
    route:line <= LINE_LIMIT ? 'env.load_seed' : 'registry copy or --assembly (the request line is over 2 MiB)'};
}

if (require.main === module) {
  const clock = arg('--clock'), out = arg('--out');
  if (!clock) {console.error('usage: node scripts/slice-seed.cjs --clock <instant> [--out FILE] [--timeline FILE]'); process.exit(64);}
  const t0 = Date.now(), tl = loadTimeline(arg('--timeline') || undefined), T = new Texts();
  const r = slice(tl, clock, {T});
  const {compile} = require('../tests/schema-validator.cjs');
  const valid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'))(r.seed);
  if (!valid) {console.error('The slice at ' + clock + ' fails the seed schema.'); process.exit(1);}
  if (out) fs.writeFileSync(out, JSON.stringify(r.seed) + '\n');
  const report = {clock, steps_applied:r.steps, steps_after:r.later, seed_schema:'passed', validateSeed:'passed', ...sizeReport(r.seed, clock),
    placeholder_texts:[...T.issues.values()].length, ms:Date.now() - t0, written:out ? path.relative(process.cwd(), path.resolve(out)) : null};
  console.log(JSON.stringify(report));
}

module.exports = {SEED_KEY, BINDING, LINE_LIMIT, DRAFT, UNKNOWN, CHARS_PER_WORD, TEXT_SCHEMA, SHARED_BRIEFS, context, rng, words, briefSha, briefKey, loadBriefs, loadText, Texts, gapsOf,
  placeholderTurns, speakerName, speakerCode, decodeTurns, encodeTurns, disputes, planned, LATE, checkTurns, checkSummary, checkPlan, covers, contentWords, materialize, applyStep,
  loadTimeline, slice, eventsAfter, replay, loadSeedLine, sizeReport};
