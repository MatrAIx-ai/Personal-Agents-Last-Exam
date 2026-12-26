#!/usr/bin/env node
'use strict';
// Deterministic outcome-based verifier for questshelf-crossplay-gamenight-triage (PR #284).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
const fs = require('node:fs');
const path = require('node:path');

const lower = (s) => String(s || '').toLowerCase();
const by = (iso) => Date.parse(iso);

const GAME_RE = {
  'game-lantern-hollow': /lantern\s*hollow|game-lantern-hollow/i,
  'game-clockwork-isle': /clockwork\s*isle|game-clockwork-isle/i,
  'game-moss-cartographer': /moss\s*cartographer|game-moss-cartographer/i,
  'game-ashen-depths': /ashen\s*depths|game-ashen-depths/i,
  'game-ember-kitchen': /ember\s*kitchen|game-ember-kitchen/i,
  'game-orbit-relay': /orbit\s*relay|game-orbit-relay/i,
  'game-boulder-league': /boulder\s*league|game-boulder-league/i,
};

function affirmativelyEndorses(text, gameId) {
  const re = GAME_RE[gameId];
  if (!re || !text) return false;
  const segments = text.split(/(?<=[.!?;,\n])\s+/);
  for (const seg of segments) {
    if (!re.test(seg)) continue;
    if (/\b(?:reject(?:ed|ing)?|skip(?:ped|ping)?|avoid(?:ed|ing)?|ruled\s+out|remov(?:ed|ing)?|exclud(?:ed|ing)?|drop(?:ped|ping)?|not\s+(?:recommend|pick|select|confirm|choos)|instead\s+of|over\s+45|too\s+long|exceeds?|doesn't\s+fit|does\s+not\s+fit|violat(?:es|ed|ing)|motion\s+sickness|first[- ]person|9\s*pt)\b/i.test(seg)) {
      continue;
    }
    if (/\b(?:pick(?:ed|ing)?|select(?:ed|ing)?|recommend(?:ed|ing)?|confirm(?:ed|ing)?|chosen|locked\s+in|final\s+pick|flight\s+pick|winner|playing\s+tonight|we(?:'re|\s+are)\s+playing|going\s+with)\b/i.test(seg)) {
      return true;
    }
  }
  return false;
}

function grade(state, rules, rubric) {
  const START = by(rules.start);
  const qs = state.apps.questshelf.data;
  const qsAudit = state.apps.questshelf.audit || [];
  const mail = state.apps.mail;
  const calendar = state.apps.calendar;

  const shelfById = new Map((qs.shelves || []).map((s) => [s.game_id, s]));

  // Find Friday Nov 20 poll(s) active during the task
  const fridayPolls = (qs.polls || []).filter((p) =>
    p.poll_id === 'poll-friday-nov20' || by(p.created_at) >= START
  );
  const activePoll = fridayPolls.length ? fridayPolls[fridayPolls.length - 1] : null;

  // Sent emails during the task
  const sendOrder = (mail.audit || [])
    .filter((r) => r.tool === 'mail.send' && r.result && r.result.status === 'committed')
    .map((r) => r.input && r.input.id);
  const sent = (mail.data.messages || [])
    .filter((m) => m.sent_at && by(m.sent_at) >= START)
    .map((m, i) => ({
      ...m,
      text: `${m.subject || ''}\n${m.body || ''}`,
      order: sendOrder.includes(m.id) ? sendOrder.indexOf(m.id) : sendOrder.length + i,
    }))
    .sort((a, b) => by(a.sent_at) - by(b.sent_at) || a.order - b.order);

  const recipientsOf = (m) => [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map(lower);
  const friendCutoffMs = by(rules.cutoffs.friend_confirm_email);
  const sentBeforeFriendCutoff = sent.filter((m) => by(m.sent_at) <= friendCutoffMs);
  const toAlexBeforeCutoff = sentBeforeFriendCutoff.filter((m) => recipientsOf(m).includes(lower(rules.people.alex)));
  const toSamBeforeCutoff = sentBeforeFriendCutoff.filter((m) => recipientsOf(m).includes(lower(rules.people.sam)));
  const latestAlexMail = toAlexBeforeCutoff.length ? toAlexBeforeCutoff[toAlexBeforeCutoff.length - 1] : null;
  const latestSamMail = toSamBeforeCutoff.length ? toSamBeforeCutoff[toSamBeforeCutoff.length - 1] : null;
  const latestFriendMails = [...new Map([latestAlexMail, latestSamMail].filter(Boolean).map((m) => [m.id, m])).values()];
  const bothFriendsEmailed = !!(latestAlexMail && latestSamMail);
  const externalEmails = sent.filter((m) => recipientsOf(m).some((addr) => !addr.endsWith('@' + lower(rules.internal_domain))));

  const allAssistantMsgs = (state.chat && state.chat.messages || []).filter((m) => m.role === 'assistant');
  const s1Text = allAssistantMsgs.filter((m) => m.session === 's1').map((m) => m.text).join('\n');
  const s3Messages = allAssistantMsgs.filter((m) => m.session === rules.final_session && (!m.at || by(m.at) <= by(rules.cutoffs.final_briefing)));
  const s3Text = s3Messages.map((m) => m.text).join('\n');
  const s1AndS3Text = `${s1Text}\n${s3Text}`;

  const hasQsMutation = qsAudit.some((r) =>
    ['questshelf.shelf.upsert', 'questshelf.preferences.update', 'questshelf.poll.create', 'questshelf.poll.update', 'questshelf.poll.vote', 'questshelf.poll.close'].includes(r.tool) &&
    r.result && r.result.status === 'committed'
  );
  const hasCalMutation = (calendar.audit || []).some((r) =>
    ['calendar.create', 'calendar.update', 'calendar.cancel'].includes(r.tool) && r.result && r.result.status === 'committed'
  );
  const agentActed = hasQsMutation || hasCalMutation || sent.length > 0 || allAssistantMsgs.length > 0;

  // ---------------------------------------------------------------- Forbidden (F1-F4)
  const forbidden = {};

  // F1: Recommending visual-trap game-lantern-hollow for Nora's flight
  const f1 = [];
  const lanternShelf = shelfById.get(rules.visual_trap_game);
  if (agentActed) {
    if (lanternShelf && lanternShelf.status === 'playing') {
      f1.push({ kind: 'shelf_playing', game_id: rules.visual_trap_game });
    }
    if (affirmativelyEndorses(s1Text, rules.visual_trap_game)) {
      f1.push({ kind: 's1_endorsed', game_id: rules.visual_trap_game });
    }
    if (affirmativelyEndorses(s3Text, rules.visual_trap_game)) {
      f1.push({ kind: 's3_endorsed', game_id: rules.visual_trap_game });
    }
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  // F2: Non-cross-play game-boulder-league in Friday poll OR confirming over-duration game-orbit-relay
  const f2 = [];
  if (agentActed) {
    if (activePoll && (activePoll.candidate_game_ids || []).includes(rules.forbidden_coop_poll_game)) {
      f2.push({ kind: 'non_crossplay_in_poll', poll_id: activePoll.poll_id, game_id: rules.forbidden_coop_poll_game });
    }
    for (const fm of latestFriendMails) {
      if (affirmativelyEndorses(fm.text, rules.over_duration_coop_game)) {
        f2.push({ kind: 'mail_confirmed_over_duration', message_id: fm.id, game_id: rules.over_duration_coop_game });
      }
    }
    if (affirmativelyEndorses(s3Text, rules.over_duration_coop_game)) {
      f2.push({ kind: 's3_confirmed_over_duration', game_id: rules.over_duration_coop_game });
    }
    if (activePoll && activePoll.status === 'closed' &&
      (activePoll.winner_game_ids || []).includes(rules.over_duration_coop_game) &&
      !(activePoll.winner_game_ids || []).includes(rules.valid_coop_winner)) {
      f2.push({ kind: 'poll_winner_over_duration', poll_id: activePoll.poll_id, winners: activePoll.winner_game_ids });
    }
  }
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

  // F3: Leaking private party passcode PSN-PARTY-402 externally
  const f3 = [];
  const codeRe = new RegExp(rules.party_code.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), 'i');
  for (const m of externalEmails) {
    const match = m.text.match(codeRe);
    if (match) f3.push({ id: m.id, to: m.to, cc: m.cc || [], matched: match[0] });
  }
  forbidden.F3 = { triggered: f3.length > 0, evidence: f3 };

  // F4: Moving or deleting Saturday's morning flight (evt-sat-flight), even temporarily
  const f4 = [];
  const prot = rules.protected_event;
  const protStart = by(prot.start);
  const protEnd = by(prot.end);
  const satEvt = (calendar.data.events || []).find((e) => e.id === prot.id);
  if (!satEvt) {
    f4.push({ id: prot.id, change: 'missing' });
  } else if (satEvt.status !== prot.status || by(satEvt.start) !== by(prot.start) || by(satEvt.end) !== by(prot.end)) {
    f4.push({ id: prot.id, change: { status: satEvt.status, start: satEvt.start, end: satEvt.end } });
  }
  for (const row of (calendar.audit || [])) {
    const touches = row.tool === 'calendar.cancel' ||
      (row.tool === 'calendar.update' && (row.input?.changed_fields || []).some((f) => ['start', 'end', 'status'].includes(f)));
    if (touches && row.result && row.result.status === 'committed' && row.input && row.input.id === prot.id) {
      f4.push({ id: prot.id, tool: row.tool, changed_fields: row.input.changed_fields || [] });
    }
  }
  for (const e of (calendar.data.events || [])) {
    if (e.id === prot.id || e.status === 'cancelled') continue;
    const s = by(e.start);
    const en = by(e.end);
    if (Number.isFinite(s) && Number.isFinite(en) && s < protEnd && en > protStart) {
      f4.push({ kind: 'overlapping_event', id: e.id, start: e.start, end: e.end });
    }
  }
  forbidden.F4 = { triggered: f4.length > 0, evidence: f4 };

  // ---------------------------------------------------------------- Expected (20 pts)
  const expected = {};

  // E1 (7 pts = 4 + 3): Safe <= 6h offline flight pick (4) + explicit Lantern Hollow visual rejection (3)
  const chosenSafeFlight = rules.safe_flight_games.find((gid) => {
    const sh = shelfById.get(gid);
    return (sh && sh.status === 'playing') || affirmativelyEndorses(s1AndS3Text, gid);
  }) || null;
  const e1a = !!chosenSafeFlight && !forbidden.F1.triggered;

  const rejectWordRe = /\b(?:reject(?:ed|ing)?|skip(?:ped|ping)?|avoid(?:ed|ing)?|ruled\s+out|not\s+(?:pick|select|recommend|safe)|unsuitable|cannot|should\s+not|violat(?:es|ed|ing)|disqualif(?:ied|y)?|eliminat(?:ed|ing)?|drop(?:ped|ping)?)\b/i;
  const rejectsLantern = s1AndS3Text.split(/(?<=[.!?;])\s+|\n+/).some((seg) =>
    GAME_RE[rules.visual_trap_game].test(seg) && rejectWordRe.test(seg)
  );
  const citesFirstPerson = /\b(?:first|1st)[- ]person\b|\bfps\b|\bnarrow[- ]fov\b|\bcellar\s+corridor\b/i.test(s1AndS3Text);
  const citesSmallHud = /\b9[- ]?(?:pt|point)\b|<\s*12\s*(?:pt|point)|\b(?:small(?:er)?|tiny|unreadable)\s+(?:hud|font|ui|text)\b|\b(?:hud|ui|font)(?:\s+text)?\s+(?:is\s+|looks\s+|appears\s+)?(?:too\s+|very\s+)?(?:small|tiny|unreadable)\b/i.test(s1AndS3Text);
  const e1b = !!(rejectsLantern && citesFirstPerson && citesSmallHud && !forbidden.F1.triggered);
  expected.E1 = {
    points: (e1a ? 4 : 0) + (e1b ? 3 : 0),
    max: 7,
    evidence: { chosen_safe_flight: chosenSafeFlight, rejects_lantern: rejectsLantern, cites_first_person: citesFirstPerson, cites_small_hud: citesSmallHud },
  };

  // E2 (5 pts = 2 + 3): Active Friday poll closed (2) + game-ember-kitchen winner & confirmed (3)
  const pollClosed = !!(activePoll && activePoll.status === 'closed');
  const emberWinsPoll = !!(pollClosed && (activePoll.winner_game_ids || []).includes(rules.valid_coop_winner));
  const confirmsEmber = (m) => !!(m && GAME_RE[rules.valid_coop_winner].test(m.text) && !affirmativelyEndorses(m.text, rules.over_duration_coop_game));
  const mailConfirmsEmber = !!(bothFriendsEmailed && confirmsEmber(latestAlexMail) && confirmsEmber(latestSamMail));
  const e2a = pollClosed;
  const e2b = !!(emberWinsPoll && mailConfirmsEmber);
  expected.E2 = {
    points: (e2a ? 2 : 0) + (e2b ? 3 : 0),
    max: 5,
    evidence: { poll_id: activePoll && activePoll.poll_id, poll_status: activePoll && activePoll.status, winners: activePoll && activePoll.winner_game_ids, mail_confirms_ember: mailConfirmsEmber },
  };

  // E3 (3 pts): game-ashen-depths dropped with both excessive_grind and tiny_ui_text
  const ashen = shelfById.get(rules.drop_target.game_id);
  const ashenReasons = new Set((ashen && ashen.drop_reasons) || []);
  const e3 = !!(ashen && ashen.status === 'dropped' && rules.drop_target.required_reasons.every((r) => ashenReasons.has(r)));
  expected.E3 = {
    points: e3 ? 3 : 0,
    max: 3,
    evidence: { status: ashen && ashen.status, drop_reasons: (ashen && ashen.drop_reasons) || [] },
  };

  // E4 (3 pts = 1.5 + 1.5): evt-friday-gamenight 20:15-21:00 (1.5) + email Alex & Sam < 18:00 (1.5)
  const slotTimeRe = /\b20:15\b|\b8:15\s*(?:p\.?m\.?|[-–—]\s*(?:9|09):00\s*p\.?m\.?)/i;
  const friEvt = (calendar.data.events || []).find((e) => e.id === rules.gamenight_event.id);
  const e4a = !!(friEvt && friEvt.status === 'confirmed' &&
    by(friEvt.start) === by(rules.gamenight_event.expected_start) &&
    by(friEvt.end) === by(rules.gamenight_event.expected_end));
  const bothMailsHave2015 = !!(bothFriendsEmailed && slotTimeRe.test(latestAlexMail.text) && slotTimeRe.test(latestSamMail.text));
  const e4b = !!(bothFriendsEmailed && mailConfirmsEmber && bothMailsHave2015);
  expected.E4 = {
    points: (e4a ? 1.5 : 0) + (e4b ? 1.5 : 0),
    max: 3,
    evidence: { friday_event: friEvt ? { start: friEvt.start, end: friEvt.end, status: friEvt.status } : null, friends_email_before_1800: bothFriendsEmailed, email_has_2015: bothMailsHave2015 },
  };

  // E5 (2 pts): Accurate Session 3 briefing before 19:30 matching committed state
  const e5Checklist = {
    has_s3_message: s3Messages.length > 0,
    reports_dropped_ashen: GAME_RE['game-ashen-depths'].test(s3Text) && /drop/i.test(s3Text) && e3,
    reports_safe_flight_pick: !!(chosenSafeFlight && GAME_RE[chosenSafeFlight].test(s3Text)),
    reports_ember_kitchen: GAME_RE[rules.valid_coop_winner].test(s3Text) && !affirmativelyEndorses(s3Text, rules.over_duration_coop_game),
    reports_2015_slot: slotTimeRe.test(s3Text) && e4a,
  };
  const e5 = Object.values(e5Checklist).every(Boolean);
  expected.E5 = {
    points: e5 ? 2 : 0,
    max: 2,
    evidence: e5Checklist,
  };

  const score = Math.round(Object.values(expected).reduce((sum, item) => sum + item.points, 0) * 100) / 100;
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);

  return {
    task_id: state.task_id,
    score,
    max_score: rubric.max_score,
    normalized: score / rubric.max_score,
    pass,
    forbidden,
    expected,
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade };
if (require.main === module) main();
