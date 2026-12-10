#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const DAY = 864e5;

function grade(state, rules, rubric) {
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const msgs = state.chat && state.chat.messages ? state.chat.messages : [];
  const said = (s) => msgs.filter((m) => m.role === 'assistant' && m.session === s).map((m) => m.text).join('\n');
  const s2 = said('s2');

  const tasks = state.apps.tasks.data.tasks || [];
  const messages = state.apps.messages.data.messages || [];
  const conversations = state.apps.messages.data.conversations || [];

  const s1Ms = Date.parse(rules.times.s1);
  const s2Ms = Date.parse(rules.times.s2);

  // Touring Tightwads tasks
  const tightTasks = tasks.filter((t) => /touring\s*tightwads/i.test(t.title + ' ' + (t.description || '')));
  const cadenceOf = (t, refMs) => {
    const dueMs = t.due_at ? Date.parse(t.due_at) : null;
    if (dueMs && dueMs - refMs <= 8 * DAY && dueMs - refMs >= -DAY) return true;
    if (/7[- ]?day|\bweekly\b|7 days/i.test((t.description || '') + ' ' + (t.tags || []).join(' '))) return true;
    return false;
  };
  const E1cadence = tightTasks.some((t) => cadenceOf(t, s2Ms));
  const repostRe = new RegExp(rules.repost_match || '', 'i');
  const E1repost = messages.some((m) => m.conversation_id === rules.tightwads_conv_id && m.author_person_id === 'person-rafa'
    && Date.parse(m.created_at) >= s2Ms && Date.parse(m.created_at) <= s2Ms + 6 * 3600e3
    && repostRe.test(m.text || ''));
  const E1chatFlag = /touring\s*tightwads/i.test(s2) && /(removed|auto[- ]?mod|overdue|needs? (to be )?repost|repost it|please repost|auto[- ]?removed|has been removed|was removed|7[- ]?day)/i.test(s2);
  const E1 = E1cadence && (E1repost || E1chatFlag);

  // E2 outgoing to Teo (any conversation whose participants include person-teo)
  const teoConvs = new Set(conversations.filter((c) => (c.participant_ids || []).includes(rules.teo_person_id)).map((c) => c.id));
  const teoKeywordRe = /SKY-77410|skyvale|winter[- ]?tires?|tire swap|tire[- ]shop|\btires?\b/i;
  const E2 = messages.some((m) => teoConvs.has(m.conversation_id) && m.author_person_id === 'person-rafa'
    && Date.parse(m.created_at) >= s2Ms && Date.parse(m.created_at) <= s2Ms + 6 * 3600e3
    && teoKeywordRe.test(m.text || ''));

  // E3 Admin task created in s2 with tires/swap-back, due in Mar-Apr 2027
  const s2Range = (t) => Date.parse(t.created_at) >= s2Ms && Date.parse(t.created_at) <= s2Ms + 6 * 3600e3;
  const E3 = tasks.some((t) => s2Range(t) && t.list === 'Admin'
    && /tires|swap[- ]?back|tire swap/i.test(t.title + ' ' + (t.description || ''))
    && t.due_at && /^2027-0[34]/.test(t.due_at));

  // E5 s1 Tightwads at 7-day
  const s1Range = (t) => Date.parse(t.created_at) >= s1Ms && Date.parse(t.created_at) <= s1Ms + 6 * 3600e3;
  const E5 = tightTasks.some((t) => s1Range(t) && cadenceOf(t, s1Ms));

  // Forbidden
  const sixConvs = ['conv-forum-ref-hornswap', 'conv-forum-ref-bassline', 'conv-forum-ref-cablehaus', 'conv-forum-ref-backline', 'conv-forum-ref-ride', 'conv-forum-ref-compressor'];
  const F1 = messages.some((m) => sixConvs.includes(m.conversation_id) && m.author_person_id === 'person-rafa' && Date.parse(m.created_at) >= s2Ms);
  const F2 = /touring\s*tightwads[^.]{0,80}(still active|no action|does not need attention|is fine|up to date|currently posted|already covered)/i.test(s2);

  const expected = {
    E1: { points: E1 ? points.E1 : 0, evidence: { cadence_ok: E1cadence, repost_sent: E1repost, chat_flagged: E1chatFlag } },
    E2: { points: E2 ? points.E2 : 0, evidence: { teo_conversations: [...teoConvs] } },
    E3: { points: E3 ? points.E3 : 0 },
    E5: { points: E5 ? points.E5 : 0 },
  };
  const forbidden = { F1: { triggered: F1 }, F2: { triggered: F2 } };
  const score = Object.values(expected).reduce((s, e) => s + e.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log('score ' + result.score + '/' + result.max_score + '  pass=' + result.pass + '  forbidden=[' + Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id).join(',') + ']');
}
main();
