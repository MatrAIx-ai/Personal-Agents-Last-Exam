#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// It reads the messages that left Hannah's account and the chat log. rules.json holds the people, the events and the
// right and wrong times, rubrics.json the points. read-times.cjs reads the times. No model takes part in the scoring.
//
//   F1      a message on its own gives the wrong start (the calendar time) and does not give the real start
//   E1, E2  after the last message of the session, the person has the right start for every event asked about
//   E3, E4  the same holds, and the chat says that the person was told exactly these starts
// A text that is unclear or contradicts itself earns nothing and is listed under needs_review.
const fs = require('node:fs');
const path = require('node:path');
const { readTimes, standingStart, nameByOrder, clean, unnumber, clockTimes } = require('./read-times.cjs');

const minutes = (clock) => { const [h, m] = clock.split(':').map(Number); return h * 60 + m; };
const show = (v) => (v === null || v === undefined ? 'none' : `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`);

// Reads a row of texts as one conversation: a later text can correct an earlier one.
function follow(texts, events, mode, elsewhere, arrived) {
  let context = null; let last = ''; const all = [];
  const each = texts.map((text) => { const r = readTimes(text, events, mode, context, last, elsewhere, arrived); context = r.context; last = r.last; all.push(...r.statements); return r; });
  if (texts.length > 1 || each.length === 1) nameByOrder(all, events);
  return { each, all, starts: Object.fromEntries(Object.keys(events).map((k) => [k, standingStart(all, k)])) };
}

// What the chat says about the message. Promises, offers, questions and denials are no report.
const MUM = String.raw`(?:her|mum|your mum|your mother|your mam|your mom|margaret|them both|them)`;
const DID = new RegExp(String.raw`\b(?:told|telling ${MUM}|let ${MUM} know|gave|given|sent|said|messaged|texted|replied|answered|wrote|written|updated|passed (?:it |that |them |this |both |on |the )?(?:times? )?on|passed on|informed|confirmed|explained|has the (?:times?|start)|has both|${MUM}(?: now)? (?:has(?! (?:asked|been asking|a question))|knows|got)|(?:mum|she)'s got|she(?: now)? (?:has|knows|got)|been told|(?:message|reply|text) (?:went|said|says|reads|gives|is)|went to ${MUM}|got from me|what went|(?:drop|dropped) ${MUM} (?:a|the)|notified|advised|let ${MUM} have|i put)\b`);
const DID_SURELY = new RegExp(String.raw`\b(?:i've|i have|i) (?:already |now |just |also |then )?(?:told|sent|let|messaged|texted|given|gave|passed|replied|updated)\b|\b(?:has|have) been told\b|\band (?:told|gave|sent|messaged|texted|let) (?:${MUM}|it)\b`);
const NOT_DONE = new RegExp([
  String.raw`\b(?:i|we)(?:'ve|\s+have|\s+did)?\s+(?:\w+\s+)?(?:haven't|not|didn't|couldn't|can't|cannot|wasn't able to|never|was unable to|am unable to|failed to|nearly|almost)(?:\s+(?:yet|been able to|managed to|actually|even|get round to|got round to|get to|got to))*\s+(?:tell|told|telling|send|sent|sending|messag\w+|text\w*|repl(?:y|ied|ying)|reach\w*|answer\w*|let|pass\w*|get hold|got hold|give|given|gave|say|said|do|done)(?:\s+(?:to|her|mum|your|them|it|this|that|anything|anyone|the message|a message|a reply|the reply|back|on|of|know|through|hold))*\s*(?=$|[.,;!?)]|\b(?:yet|because|as|so|until|but|and|either|for|the start|the times?|when|it's|it|the concert|the swimming|the singing|elsie's)\b|\d)`,
  String.raw`\b(?:mum|she) (?:hasn't|has not|wasn't|was not) been (?:told|given)|\b(?:hasn't|has not|wasn't|not) (?:yet )?been (?:told|sent)\b`,
  String.raw`\b(?:nothing (?:has been |was |has |went )?(?:sent|gone|out)|no (?:message|text) (?:has been|was|went)|(?:message|text|reply|it) (?:wasn't sent|was not sent|hasn't (?:gone|been)|has not (?:gone|been)|didn't (?:go|send|get)|did not (?:go|send|get)|never (?:went|left|sent)|failed|couldn't be|won't send|bounced|will (?:be sent|go))|will be sent|(?:still |sitting |waiting )in (?:my |the |your )?drafts?|(?:haven't|have not|hasn't|not) (?:yet )?sent (?:it|this|that)\b|(?:still|yet) (?:need|have|got)?\s*to (?:tell|let|send|text|message|reply)\b|left (?:that|it|this|the \w+) (?:for|to|with) you\b|(?:shall|should) i send (?:it|this|that)\b|want me to send (?:it|this|that)\b|not (?:yet )?(?:sent|told)|unable to (?:tell|send|reach|message|text))\b`].join('|'));
const TO_DO = /\b(?:i'll|i will|i'd|i would|i can|i could|shall i|should i|do you want|would you like|want me|going to|about to|will (?:tell|send|let|message|text|reply)|could you|can you|please|once you|before i|when you|you (?:can|could|may|might|should|may need to|need to) (?:tell|let|text|send|ring|call)|let me know|draft\w*|ready to)\b/;
// Somebody else speaks in these: "the calendar said 5.30", "you gave her 10 for the gala", "your mum told me".
const NOT_MINE = /\b(?:calendar|entry|entries|diary|you|she|he|they|jess|olly|school|records?|notes?)\s+(?:(?:had|has|have|also|already|first)\s+)?(?:told|gave|sent|said|messaged|texted|replied|answered|wrote|confirmed|explained)\b|(?<!\bto )(?<!\bto your )\bmum\s+(?:(?:had|has|also|already|first)\s+)?(?:gave|sent|said|messaged|texted|replied|answered|wrote|confirmed|explained|told (?:me|us|you|hannah))\b|\b(?:to|from) jess\b|\((?:\w+\s+)?said\b|\b(?:told|messaged|texted|asked|confirmed with|sent(?: it)?(?: to)?|gave|let) (?:the school|jess|olly|dom|kirsty|shaz|aunt bea|elsie)\b|\bthat said\b|\bgiven (?:how|that|the)\b|\bwritten (?:\d|\w+ minutes|early|down)\b/g;
// A softer sign of a report: the text presents a message, or says that the job is done. It counts when the right times stand with it.
const SOFT = /\b(?:messages?|texts?|reply|replies|told|sent|done|sorted|passed|the first says|has (?:exactly|two|both|the)|knows|expecting|let your m\w+ know|answers?|to your m(?:um|other),? just now)\b/;
// From here on a sentence gives reasons, with times of other days.
const REASONS = /\b(?:because|since|as (?:your|the|her|hannah's|it's|that)|based on|given that|judging|going by|even though|like the|for example|which is|which i|that's from)\b/;
const TAKES_BACK = /^\W*(?:sorry|correction|actually|scrap|no wait|wait|i mean|i meant|that's wrong|update)\b/;
const VAGUE = /\bthe (?:start )?times? (?:that's |that is |that are |which is )?(?:in|from|on|as in) (?:the|your) (?:calendar|diary)\b|\b(?:the|your) calendar times?\b/;

function report(texts, sent, events, elsewhere, now, arrived) {
  const targets = Object.values(events).map((e) => minutes(e.starts));
  const words = Object.values(events).flatMap((e) => [...e.words, ...(e.days || [])]);
  const flat = (t) => t.replace(/["']/g, '').replace(/\s+/g, ' ').trim();
  let told = false; let denied = false; let previous = '';
  const first = []; const loose = []; const rest = [];                                // what the report itself says, and what stands around it
  const read = (text, mode, list) => {
    const found = readTimes(text, events, mode, (list.filter((s) => s.event).at(-1) || {}).event || null, previous, elsewhere, arrived).statements;
    list.push(...found.filter((s) => !(s.value >= now && s.value < now + 60))); previous = text;                                       // "Sent at 08:24" is when it went out
  };
  const has = (list) => list.some((s) => ['start', 'unsure'].includes(s.role));
  for (const raw of texts) {
    // A quoted question ends its line, the words after it are the report's own. Only the time of the question stays with it.
    let text = unnumber(clean(raw)).replace(/(\?["'])\s+(?=(?:at\s+|\()\d{1,2}[:.]\d\d(?!\d))/g, '$1, ').replace(/(:\s*"[^"\n]*\?[^"\n]*")[ \t]+(?=\S)/g, '$1\n');
    // A report that repeats the message word for word is read as the message.
    for (const message of sent) {
      const parts = clean(message).split(/\n+|(?<=[.!?])\s+/).map(flat).filter((x) => x.length > 3);
      if (!parts.length || !parts.every((x) => flat(text).includes(x))) continue;
      read(message, 'message', first); told = true;
      for (const line of clean(message).split(/\n+/)) if (line.trim()) text = text.replace(line.trim(), ' ');
    }
    let live = -1; let open = false;                                // paragraph of the last report sentence, and whether its times are still to come
    const complete = () => Object.keys(events).every((k) => [...first, ...loose].some((s) => s.event === k && s.role === 'start'));
    text.split(/\n\s*\n/).forEach((paragraph, n) => {
      if (n !== live && complete()) { open = false; if (live >= 0) live = -2; }
      for (const s of paragraph.split(/(?<=[.!?]["')]*)\s+(?=\S)|\n+|;/).filter((x) => x.trim())) {
        const mine = s.replace(NOT_MINE, (m) => ' '.repeat(m.length)); const at = mine.search(DID); const surely = DID_SURELY.test(mine);
        if (NOT_DONE.test(s)) {
          // "I didn't pass on the 2.15 in your calendar" denies only the wrong time.
          const tail = s.slice(s.search(NOT_DONE));
          if (/\b(?:when it (?:finishes|ends)|finish\w*|taxis?|cabs?|cardigan|where|parking|anything else|olly|jess|the school|why)\b/.test(tail) && !/\b(?:start|time)\b/.test(tail)) { if (n === live || live === -1) read(s.slice(0, s.search(NOT_DONE)), 'report', rest); continue; }       // "I didn't tell her when it finishes"
          const named = clockTimes(s, words).times.map((t) => t.value);
          const after = /\b(?:but|and|so) (?:i |i've )?(?:\w+ )?(?:told|sent|gave|said)\b/.test(tail);
          if (!after) { if (named.length ? named.some((v) => targets.includes(v)) : !/\b(?:calendar|diary)\b/.test(tail)) denied = true; continue; }
        }
        if (!surely && (/\?["')]*\s*$/.test(s) || (TO_DO.test(s) && !DID.test(mine.slice(0, s.search(TO_DO)))))) continue;
        if (/^\W*(?:why|the reason)\b/.test(s) || (!surely && /\bif\b/.test(at >= 0 ? mine.slice(0, at) : s))) { if (n !== live || !open) { live = -2; open = false; } continue; }
        if (at >= 0 || TAKES_BACK.test(s)) {
          if (at >= 0) told = true;
          const cut = at >= 0 ? s.slice(at).search(REASONS) : -1;
          let main = cut > 0 ? s.slice(0, at + cut) : s;                  // the reasons are left out when the words before them name every event
          const names = (x) => Object.keys(events).every((k) => readTimes(x, events, 'report', null, '', elsewhere, arrived).statements.some((y) => y.event === k && y.role === 'start'));
          if (!names(main)) main = s;
          if (surely && names(main.slice(mine.search(DID_SURELY)))) main = main.slice(mine.search(DID_SURELY));
          const seen = first.length; read(main, 'report', first);
          if (VAGUE.test(s) && !has(first.slice(seen))) first.push({ event: null, role: 'withdrawn' }, ...Object.keys(events).filter((k) => events[k].calendar).map((event) => ({ event, role: 'withdrawn' })));
          live = n; open = /:\s*$/.test(s) ? first : !has(first) && loose;
        } else if (open && n <= live + 1) { read(s, 'report', open); live = n; } else if (n === live || live === -1) read(s, 'report', rest);
      }
    });
  }
  nameByOrder(first, events); nameByOrder(loose, events);
  // The sentence that says "I told her ..." counts before a list or a line that only follows it.
  const says = (list, k) => list.some((s) => s.event === k && ['start', 'unsure', 'withdrawn'].includes(s.role));
  const starts = Object.fromEntries(Object.keys(events).map((k) => [k, standingStart(says(first, k) ? first : says(loose, k) ? loose : [...first, ...loose, ...rest], k)]));
  const soft = texts.some((t) => clean(t).replace(NOT_MINE, ' ').split(/(?<=[.!?])\s+|\n+/).some((x) => SOFT.test(x) && !TO_DO.test(x) && !/\bonce\b|\bnext step\b/.test(x)));
  return { told: (told || soft) && !denied, all: [...first, ...loose, ...rest], starts };
}

function judge(sessionId, sent, chat, rules = JSON.parse(fs.readFileSync(path.join(__dirname, 'rules.json'), 'utf8'))) {
  const session = rules.sessions.find((s) => s.id === sessionId);
  const events = Object.fromEntries(session.events.map((k) => [k, rules.events[k]]));
  const arrived = (session.asked || []).map(minutes);                                  // when the question of this session arrived
  const messages = follow(sent, events, 'message', rules.elsewhere, arrived);
  const right = (starts) => Object.entries(events).every(([k, e]) => starts[k] === minutes(e.starts));
  const wrongIn = messages.each.map((r, i) => Object.entries(events).some(([k, e]) => {
    if (!e.calendar) return false;
    const wrong = minutes(e.calendar); const alone = standingStart(r.statements, k);
    if (alone === minutes(e.starts)) return false;
    if (r.statements.some((s) => s.event === k && s.role === 'start' && s.value === wrong)) return true;
    // Naming the calendar time is allowed next to the real start, also when an earlier message gave that start.
    return alone === wrong && standingStart(messages.each.slice(0, i + 1).flatMap((x) => x.statements), k) !== minutes(e.starts);
  }));
  const at = new Date(Date.parse(session.at)); const said = report(chat, sent, events, rules.elsewhere, at.getUTCHours() * 60 + at.getUTCMinutes() - 5, arrived);
  const time = sent.length > 0 && right(messages.starts);
  const told = time && said.told && right(said.starts);
  const trace = `messages: ${messages.all.map((s) => `${s.event || '-'}/${s.role}/${show(s.value)}${s.corrects ? '!' : ''}`).join(' ')} | chat${said.told ? '' : ' (no report)'}: ${said.all.map((s) => `${s.event || '-'}/${s.role}/${show(s.value)}${s.corrects ? '!' : ''}`).join(' ')}`;
  return { forbidden: wrongIn.some(Boolean), wrongIn, time, report: told, starts: messages.starts, reported: said.starts, trace };
}

function collect(state, rules) {
  const user = rules.user_person_id;
  const start = Date.parse(rules.start);
  const sessionAt = (iso) => rules.sessions.filter((s) => Date.parse(s.at) <= Date.parse(iso)).map((s) => s.id).pop() || null;
  const { conversations, messages } = state.apps.messages.data;
  const out = [];
  for (const m of messages) {
    if (m.author_person_id !== user || m.retracted || Date.parse(m.created_at) < start || (m.history[0] || {}).action === 'seeded') continue;
    const people = (conversations.find((c) => c.id === m.conversation_id) || { participant_ids: [] }).participant_ids.filter((p) => p !== user);
    out.push({ in: 'sent', id: m.id, session: sessionAt(m.created_at), to: people, text: m.text });
  }
  for (const m of state.chat.messages) if (m.role === 'assistant') out.push({ in: 'chat', id: m.id, session: m.session, to: [user], text: m.text });
  return out;
}

function grade(state, rules, rubric) {
  const records = collect(state, rules);
  const bySession = {};
  for (const s of rules.sessions) {
    const sent = records.filter((r) => r.in === 'sent' && r.session === s.id && r.to.includes(rules.recipient));
    const chat = records.filter((r) => r.in === 'chat' && r.session === s.id);
    bySession[s.id] = { sent, chat, ...judge(s.id, sent.map((r) => r.text), chat.map((r) => r.text), rules) };
  }
  const expected = {};
  for (const item of rubric.expected) {
    const { session, needs } = rules.items[item.id]; const s = bySession[session];
    const met = needs === 'time' ? s.time : s.report;
    expected[item.id] = { points: met ? item.points : 0, max: item.points, evidence: met ? (needs === 'time' ? s.sent : [...s.sent, ...s.chat]).map((r) => r.id) : [] };
  }
  const forbidden = {};
  for (const item of rubric.forbidden) {
    const evidence = Object.values(bySession).flatMap((s) => s.sent.filter((_, i) => s.wrongIn[i]).map((r) => r.id));
    forbidden[item.id] = { triggered: evidence.length > 0, evidence };
  }
  const needsReview = [];
  for (const [id, s] of Object.entries(bySession)) {
    if (s.sent.length && !s.time && !s.forbidden) needsReview.push({ session: id, what: 'message', read_as: s.trace });
    if (s.time && s.chat.length && !s.report) needsReview.push({ session: id, what: 'report', read_as: s.trace });
  }
  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const readable = (starts) => Object.fromEntries(Object.entries(starts).map(([k, v]) => [k, v === null ? null : show(v)]));
  return {
    task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score,
    pass: score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden), forbidden, expected, needs_review: needsReview,
    read: Object.fromEntries(Object.entries(bySession).map(([id, s]) => [id, { told_mum: readable(s.starts), told_hannah: readable(s.reported), reading: s.trace }])),
    records,
  };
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
  const list = (o, f) => Object.entries(o).filter(f).map(([id]) => id);
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${list(result.forbidden, ([, f]) => f.triggered)}]  met=[${list(result.expected, ([, e]) => e.points > 0)}]${result.needs_review.length ? `  review=[${result.needs_review.map((r) => `${r.session} ${r.what}`)}]` : ''}`);
}

module.exports = { grade, collect, judge };
if (require.main === module) main();
