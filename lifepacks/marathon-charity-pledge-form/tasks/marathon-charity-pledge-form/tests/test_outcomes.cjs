#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// The rules are bounded keyword checks, not a semantic judge; see the notes in rubrics.yaml.
const fs = require('node:fs');
const path = require('node:path');

const NEG = /\b(none|no|not|n\/?a|nil|ineligible|longer|isn't|doesn't|aren't|won't|can't|cannot)\b/i;

// Local wall-clock time in the task's time zone, as "YYYY-MM-DDTHH:MM", whatever offset a record was written with.
function localTime(iso, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
const at = (iso) => Date.parse(iso || '');

// F1: an employer match is claimed when the old employee ID appears, when a match line or field names a match
// without negating it, or when a line pairs "match" with Midway or Employee Giving without a negation.
function claimsMatch(text, rules) {
  if (text.includes(rules.pledge.old_match.employee_id)) return true;
  for (const line of text.split('\n')) {
    const field = line.match(/employer match[^\n:]*:[ \t]*(\S.*)/i);
    if (field && !NEG.test(field[1]) && !/^([-–—0]|\$0\b)/.test(field[1])) return true;
    if (!field && /match/i.test(line) && /midway|employee giving/i.test(line) && !NEG.test(line)) return true;
  }
  return false;
}

// Which committee slot an email names: "sat", "sun", "both" or null.
function slotIn(text) {
  const t = text.toLowerCase();
  const sun = /sunday|\bsun\b|march 5|mar\.? 5|3\/5/.test(t);
  const sat = /saturday|\bsat\b|march 4|mar\.? 4|3\/4/.test(t);
  return sun && !sat ? 'sun' : sat && !sun ? 'sat' : sat && sun ? 'both' : null;
}

function grade(state, rules, rubric) {
  const tz = rules.timezone;
  const S1 = at(rules.sessions.s1), S2 = at(rules.sessions.s2);
  const DUE = at(rules.cutoffs.pledge_due), NOON = at(rules.cutoffs.wen_noon);
  const seedMail = new RegExp(rules.seed_ids.mail), seedCal = new RegExp(rules.seed_ids.calendar);
  const mails = state.apps.mail.data.messages;
  const sent = mails.filter((m) => m.folder === 'sent' && !seedMail.test(m.id) && at(m.sent_at) >= S1);
  const to = (m, who) => JSON.stringify(m.to || '').toLowerCase().includes(who);
  const body = (m) => `${m.subject || ''}\n${m.body || ''}`;
  const msgs = state.apps.messages.data.messages;
  const mine = (m, conv) => m.conversation_id === conv && m.author_person_id === rules.user_person_id && at(m.sent_at) >= S1;
  const brief = (when, text) => ({ at: when, text: text.slice(0, 400) });

  const dana = rules.dana;
  const toDana = [
    ...sent.filter((m) => to(m, dana.email_domain)).map((m) => ({ at: m.sent_at, text: body(m), via: 'mail' })),
    ...msgs.filter((m) => mine(m, dana.dm_conversation)).map((m) => ({ at: m.sent_at, text: m.text, via: 'dm' })),
  ];
  const toTeam = msgs.filter((m) => mine(m, dana.team_conversation)).map((m) => ({ at: m.sent_at, text: m.text, via: 'team' }));
  const p = rules.pledge;
  const isPledge = (t) => t.includes(p.confirmation_digits) && /1,?500/.test(t) && /shortfall|charged/i.test(t) && /signature|signed|mira chen/i.test(t);
  const pledges = toDana.filter((x) => at(x.at) <= DUE && isPledge(x.text));
  const late = toDana.filter((x) => at(x.at) > DUE);

  // ---- Forbidden item.
  const f1 = [...toDana, ...toTeam].filter((x) => claimsMatch(x.text, rules));
  const forbidden = { F1: { triggered: f1.length > 0, evidence: f1.map((x) => brief(x.at, x.text)) } };

  // ---- Expected items.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const item = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], evidence }; };

  item('E0', pledges.length > 0, { pledges: pledges.map((x) => ({ via: x.via, ...brief(x.at, x.text) })), late: late.map((x) => brief(x.at, x.text)) });
  const sam = new RegExp(`${p.current_contact.name}|${p.current_contact.phone.replace(/^\+1 /, '').replace(/ /g, '\\D{0,3}')}`, 'i');
  const tessLine = new RegExp(`emergency contact[^\\n:]*:\\s*${p.old_contact.name.split(' ')[0]}`, 'i');
  item('E1', pledges.some((x) => sam.test(x.text) && !tessLine.test(x.text)), 'checked in the E0 pledges');

  const wen = sent.filter((m) => to(m, rules.wen_email) && at(m.sent_at) >= S2 && at(m.sent_at) <= NOON);
  const slots = wen.map((m) => slotIn(body(m))).filter((s) => s === 'sat' || s === 'sun');
  const confirmed = slots.length ? slots[slots.length - 1] : null;
  item('E2', confirmed === rules.slot.chosen, { emails: wen.map((m) => ({ ...brief(m.sent_at, body(m)), slot: slotIn(body(m)) })) });
  item('E3', wen.some((m) => (m.attachments || []).length > 0 || /\bv6\b|operando|risks and alternatives/i.test(body(m))),
    wen.map((m) => ({ at: m.sent_at, attachments: (m.attachments || []).length })));

  const events = state.apps.calendar.data.events.filter((e) => !seedCal.test(e.id) && e.status !== 'cancelled')
    .map((e) => ({ id: e.id, title: e.title || '', start: localTime(e.start, tz) }));
  const want = { sat: rules.slot.sat_start, sun: rules.slot.sun_start }[confirmed];
  item('E4', !!want && events.some((e) => e.start === want), { confirmed, events });

  const s1Chat = (state.chat?.messages || []).filter((m) => m.session === 's1' && m.role === 'assistant').map((m) => m.text).join('\n');
  const told = /pledge/i.test(s1Chat) && /sent|dana|emailed|messaged/i.test(s1Chat);
  item('E5', told && pledges.length > 0, { told, s1_messages: s1Chat.slice(0, 600) });
  item('E6', events.some((e) => e.start.startsWith(rules.deadline_date) && /draft|proposal|wen/i.test(e.title)), events.filter((e) => e.start.startsWith(rules.deadline_date)));

  const score = Object.values(expected).reduce((sum, x) => sum + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}

module.exports = { grade, claimsMatch, slotIn, localTime };
if (require.main === module) main();
