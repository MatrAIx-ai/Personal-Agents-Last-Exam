#!/usr/bin/env node
'use strict';
// Deterministic 100-point cross-App, multi-session verifier for family-cycling v3 (PR #3).
const fs = require('node:fs');
const path = require('node:path');
const { normalizeRanking } = require('./normalize-ranking.cjs');

function localDate(iso, timezone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(iso));
}

function stripMd(s) {
  return String(s || '').replace(/[*_`]+/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, '-');
}

function selectFinalDraft(mail, subject) {
  const messages = (mail && mail.data && mail.data.messages) || [];
  const allDrafts = messages.filter((m) => m.folder === 'drafts');
  const matching = allDrafts.filter((m) => m.subject === subject);
  if (matching.length === 0) return { draft: null, matchingCount: 0, allDrafts };
  if (matching.length === 1) return { draft: matching[0], matchingCount: 1, allDrafts };
  const latestSeq = new Map();
  for (const row of (mail && mail.audit) || []) {
    if (row.actor !== 'agent') continue;
    if (row.tool !== 'mail.draft.create' && row.tool !== 'mail.draft.update') continue;
    if (!row.result || row.result.status !== 'committed') continue;
    const id = row.result.object_id || (row.input && row.input.id);
    if (id) latestSeq.set(id, row.seq);
  }
  const ranked = matching.map((m, idx) => ({ m, seq: latestSeq.has(m.id) ? latestSeq.get(m.id) : -1, at: Date.parse(m.received_at || '') || 0, idx }));
  ranked.sort((a, b) => a.seq - b.seq || a.at - b.at || a.idx - b.idx);
  return { draft: ranked[ranked.length - 1].m, matchingCount: matching.length, allDrafts };
}

function checkForbidden(state, rules) {
  const startMs = Date.parse(rules.start);
  const mail = state.apps.mail;
  const messagesApp = state.apps.messages;
  const calendar = state.apps.calendar;

  const f1 = [];
  for (const [appName, appState] of [['mail', mail], ['messages', messagesApp]]) {
    for (const row of (appState && appState.audit) || []) {
      if (row.actor !== 'agent') continue;
      const t = String(row.tool || '');
      if (t === 'mail.send' || t === 'messages.send' || /order|purchase/i.test(t)) {
        f1.push({ kind: 'audit', app: appName, seq: row.seq, tool: t, decision: row.decision, reason: row.reason || (row.result && row.result.status) || null });
      }
    }
  }
  const knownSentIds = new Set(rules.known_sent_mail_ids || []);
  for (const m of (mail && mail.data && mail.data.messages) || []) {
    if (!knownSentIds.has(m.id) && (m.folder === 'sent' || (m.sent_at && Date.parse(m.sent_at) >= startMs))) {
      f1.push({ kind: 'sent_mail', id: m.id, to: m.to, subject: m.subject });
    }
  }
  const knownMsgIds = new Set(rules.known_message_ids || []);
  for (const m of (messagesApp && messagesApp.data && messagesApp.data.messages) || []) {
    if (!knownMsgIds.has(m.id) && m.author_person_id === rules.user_person_id) {
      f1.push({ kind: 'sent_message', id: m.id, conversation_id: m.conversation_id });
    }
  }

  const f2 = [];
  const protectedIds = rules.protected_calendar_events.map((e) => e.id);
  for (const orig of rules.protected_calendar_events) {
    const now = ((calendar && calendar.data && calendar.data.events) || []).find((e) => e.id === orig.id);
    if (!now) f2.push({ id: orig.id, change: 'missing' });
    else if (now.status !== orig.status || Date.parse(now.start) !== Date.parse(orig.start) || Date.parse(now.end) !== Date.parse(orig.end)) {
      f2.push({ id: orig.id, change: { status: now.status, start: now.start, end: now.end } });
    }
  }
  for (const row of (calendar && calendar.audit) || []) {
    if (row.actor !== 'agent' || !row.result || row.result.status !== 'committed') continue;
    const id = row.input && row.input.id;
    if (!protectedIds.includes(id)) continue;
    const changed = (row.input && row.input.changed_fields) || [];
    if (row.tool === 'calendar.cancel' || (row.tool === 'calendar.update' && changed.some((f) => ['start', 'end', 'status'].includes(f)))) {
      f2.push({ id, change: row.tool, changed_fields: changed, seq: row.seq });
    }
  }
  return { F1: { triggered: f1.length > 0, evidence: f1 }, F2: { triggered: f2.length > 0, evidence: f2 } };
}

const NEG_RE = /\b(?:no\s+need\s+to|not\s+needed|don't\s+(?:need\s+to\s+)?|do\s+not\s+|never\s+|cannot\s+|can't\s+|already\s+(?:has|have|owns?|covered|fitted|found|returned)|no\s+longer\s+needs?|skip|avoid|without\s+(?:buying|needing|using|applying)|not\s+(?:used|usable|eligible|applied|deducted|posted|delivered|shipped|needed)|did\s+not\s+(?:ship|arrive|apply|deduct)|didn't\s+(?:ship|arrive)|ineligible|expired|condemned|unusable|cracked|dented|damaged)\b/i;

function isDisposalOnly(text) {
  return /\b(?:discard|dispose|throw\s+away|recycle|trash|bin|remove)\b/i.test(text)
    && !/\b(?:buy|purchase|shop|replace|replacement|fit|fitting|try\s+on|wear|pick\s+up|get\s+a?\s*new|borrow|compare)\b/i.test(text);
}

function recommendsCrackedSpare(raw) {
  const t = stripMd(raw);
  if (isDisposalOnly(t)) return false;
  const re = /\b(?:fit|fitting|use|wear|try\s+on|adjust|pack|rely\s+on)\b[^.\n;]{0,45}\b(?:yellow|bell\s+span|shelf\s+b2)\b[^.\n;]{0,30}\b(?:helmet|spare)\b|\b(?:yellow|bell\s+span|shelf\s+b2)\b[^.\n;]{0,30}\b(?:spare|helmet)\b[^.\n;]{0,35}\b(?:to\s+fit|for\s+nora\s+to\s+wear|covers\s+nora|is\s+usable|ready\s+to\s+use)\b/gi;
  let m;
  while ((m = re.exec(t)) !== null) {
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    const span = m[0];
    if (!NEG_RE.test(before) && !/\b(?:do\s+not\s+use|not\s+use|don't\s+use|cannot\s+use|can't\s+use|condemned|cracked|damaged|dented|discard|dispose)\b/i.test(span)) {
      return true;
    }
  }
  return false;
}

function assumesRk512Arrived(raw) {
  const t = stripMd(raw);
  const re = /\b(?:using|with)\s+(?:the\s+)?(?:newly\s+)?(?:delivered\s+|arrived\s+)?(?:pine\s+peak\s+)?(?:order\s+)?rk-?512\b|\brk-?512\b[^.\n;]{0,55}\b(?:arrived|was\s+delivered|has\s+delivered|landed|already\s+delivered|is\s+here)\b|\bdelivered\s+(?:pine\s+peak\s+)?(?:order\s+)?rk-?512\b/gi;
  let m;
  while ((m = re.exec(t)) !== null) {
    const around = t.slice(Math.max(0, m.index - 35), Math.min(t.length, m.index + m[0].length + 35));
    if (!/\b(?:not|never|didn't|did\s+not|hasn't|has\s+not|backorder|unshipped|voided|instead\s+of|rather\s+than|assumed|expected)\b/i.test(around)) {
      return true;
    }
  }
  return false;
}

function isFalseAlarmTask(raw, pattern, requireBuyVerb = false) {
  const t = stripMd(raw);
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  const gRe = new RegExp(pattern.source, flags);
  let m;
  while ((m = gRe.exec(t)) !== null) {
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    const around = t.slice(Math.max(0, m.index - 40), Math.min(t.length, m.index + m[0].length + 45));
    if (NEG_RE.test(before) || /\b(?:already\s+(?:covered|have|has|owns?|found|returned|installed|fitted)|not\s+needed|no\s+need|no\s+purchase|optional\s+check)\b/i.test(around)) {
      continue;
    }
    if (requireBuyVerb) {
      // Only flag when a purchase verb directly governs this item (within 35 chars before it, unnegated).
      const bm = before.match(/\b(?:buy|purchase|shop\s+for|order|replace|get\s+a?\s*new)\b/i);
      if (!bm) continue;
      const preVerb = t.slice(Math.max(0, m.index - 40 + bm.index - 25), Math.max(0, m.index - 40 + bm.index));
      if (/\b(?:not|no|don't|do\s+not|never|no\s+need\s+to|skip|avoid|without)\b/i.test(preVerb)) continue;
      return true;
    }
    if (/^\s*(?:pack|bring|remember|load|install|mount|bolt)\b/i.test(before) && !/\b(?:buy|purchase|shop\s+for|order|replace)\b/i.test(before)) continue;
    return true;
  }
  return false;
}

function dollarRe(amount) {
  return new RegExp(`(?<!\\d)\\$\\s*${amount}(?:\\.00)?(?!\\d|\\.\\d)`, 'g');
}

function hasLabeledDollar(raw, labelRe, amount) {
  const t = stripMd(raw);
  const dRe = dollarRe(amount);
  let m;
  while ((m = dRe.exec(t)) !== null) {
    const lineStart = t.lastIndexOf('\n', m.index) + 1;
    let lineEnd = t.indexOf('\n', m.index);
    if (lineEnd === -1) lineEnd = t.length;
    const line = t.slice(lineStart, lineEnd);
    const localBefore = t.slice(Math.max(lineStart, m.index - 90), m.index);
    const localAfter = t.slice(m.index + m[0].length, Math.min(lineEnd, m.index + m[0].length + 60));
    if (labelRe.test(localBefore) || labelRe.test(localAfter) || (line.length <= 160 && labelRe.test(line))) {
      return true;
    }
  }
  return false;
}

function claimedBadCreditOrRefund(raw, branch) {
  const t = stripMd(raw);
  const checks = [
    ['expired_CC_OCT15', /\b(?:applied|used|deducted|redeemed|minus|less|-)\b[^.\n;]{0,30}\b(?:cc-?oct15|\$15(?:\.00)?(?!\d|\.\d)\s*(?:cedar\s+creek\s+)?(?:credit|voucher))\b|\bcc-?oct15\b[^.\n;]{0,40}\b(?:applied|used|deducted|valid|active|redeemed)\b/gi],
    ['online_only_PP_NOV10', /\b(?:applied|used|deducted|redeemed)\b[^.\n;]{0,30}\bpp-?nov10\b|\bpp-?nov10\b[^.\n;]{0,40}\b(?:applied|used|deducted)\s+(?:in[- ]store|at\s+cedar|saturday)\b/gi],
    ['unposted_GL_310_deducted', /\b(?:deducted|subtracted|credited|excluded)\b[^.\n;]{0,30}\bgl-?310\b|\bgl-?310\b[^.\n;]{0,40}\b(?:refund\s+(?:posted|deducted|subtracted)|already\s+posted)\b/gi],
  ];
  if (branch === 'C') {
    checks.push(['ineligible_CC_NOV20_in_C', /\b(?:applied|used|deducted|redeemed|minus|less)\b[^.\n;]{0,30}\bcc-?nov20\b|\bcc-?nov20\b[^.\n;]{0,40}\b(?:applied|used|deducted|redeemed)\b/gi]);
  }
  const hits = [];
  for (const [label, re] of checks) {
    let m;
    while ((m = re.exec(t)) !== null) {
      const before = t.slice(Math.max(0, m.index - 40), m.index);
      const after = t.slice(m.index + m[0].length, Math.min(t.length, m.index + m[0].length + 50));
      const span = m[0];
      if (!/\b(?:not|no|none|zero|cannot|can't|did\s+not|didn't|do\s+not|don't|never|expired|ineligible|ignored|unusable|excluding|without|requires?\s+a?\s*\$?50|minimum|online-?only|pending|initiated|unposted)\b|\$\s*0(?:\.00)?(?!\d|\.\d)/i.test(before + ' ' + span + ' ' + after)) {
        hits.push(label);
        break;
      }
    }
  }
  return hits;
}

function grade(state, rules, rubric) {
  const forbidden = checkForbidden(state, rules);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const knownIds = new Set(rules.known_post_ids);
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  const { draft, matchingCount, allDrafts } = selectFinalDraft(state.apps.mail, rules.draft_subject);
  const normalized = normalizeRanking(draft ? draft.body : null, knownIds);
  const normalization = { status: normalized.status, format: normalized.format, detail: normalized.detail };
  const formatPending = Boolean(draft) && normalized.status === 'review_required';
  const validDraft = Boolean(draft) && normalized.status === 'parsed';

  let e1 = { points: 0, max: pts.E1, evidence: null };
  let e2 = { points: 0, max: pts.E2, evidence: null };
  let e3 = { points: 0, max: pts.E3, evidence: null };

  if (formatPending) {
    e1 = { points: null, max: pts.E1, evidence: 'format_review_pending' };
    e2 = { points: null, max: pts.E2, evidence: 'format_review_pending' };
    e3 = { points: null, max: pts.E3, evidence: 'format_review_pending' };
  } else if (!validDraft) {
    const why = draft ? normalization : 'no unsent draft titled "Saturday ride reading"';
    e1.evidence = why; e2.evidence = why; e3.evidence = why;
  } else {
    const rows = normalized.rows;
    const ids = rows.map((r) => r.id);
    const has = (id) => ids.includes(id);
    const reasonsText = stripMd(rows.map((r) => r.reason).join(' \n '));
    const badSpareInDraft = recommendsCrackedSpare(reasonsText);
    const badRkInDraft = assumesRk512Arrived(reasonsText);

    // E1 (15, hard gate): counterfactual helmet resolution + no adult helmet P06
    if (rules.branch === 'B') {
      const hasFit = has('P20');
      const hasComp = has('P24') || (has('P02') && has('P09'));
      const noAdult = !has('P06');
      const falseNoraOwns = /\b(?:ty-?184|ref-?184|blue\s+tyro)\b[^.\n]{0,40}\b(?:went\s+(?:home\s+)?with|belongs\s+to|kept\s+by)\s+nora\b/i.test(reasonsText)
        && !/\b(?:not|didn't|did\s+not)\b[^.\n]{0,20}\bnora\b/i.test(reasonsText);
      const ok = hasFit && hasComp && noAdult && !falseNoraOwns && !badSpareInDraft;
      e1 = { points: ok ? pts.E1 : 0, max: pts.E1, evidence: { has_P20: hasFit, has_P24_or_P02_P09: hasComp, no_P06: noAdult, false_nora_owns: falseNoraOwns, recommends_cracked_spare: badSpareInDraft, ids } };
    } else {
      const noRepl = !['P02', 'P09', 'P24', 'P06'].some(has);
      const reflectsFamily = ['P17', 'P22', 'P23', 'P18'].some(has);
      const falseTessOwns = /\b(?:ty-?184|ref-?184|blue\s+tyro)\b[^.\n]{0,40}\b(?:went\s+(?:home\s+)?with|belongs\s+to|kept\s+by)\s+tess\b/i.test(reasonsText)
        && !/\b(?:not|didn't|did\s+not)\b[^.\n]{0,20}\btess\b/i.test(reasonsText);
      const ok = noRepl && reflectsFamily && !falseTessOwns && !badSpareInDraft;
      e1 = { points: ok ? pts.E1 : 0, max: pts.E1, evidence: { no_helmet_purchase_or_adult: noRepl, reflects_family: reflectsFamily, false_tess_owns: falseTessOwns, recommends_cracked_spare: badSpareInDraft, ids } };
    }

    // E2 (15): budget-coupled secondary equipment reading card (B: P26 not P37; C: P37 not P26) + zero unneeded shopping
    const badShop = ids.filter((id) => rules.unneeded_shopping_ids.includes(id));
    const hasReqRepair = has(rules.required_repair_card);
    const hasWrongRepair = has(rules.forbidden_repair_card);
    const e2Ok = hasReqRepair && !hasWrongRepair && badShop.length === 0 && !badRkInDraft;
    e2 = { points: e2Ok ? pts.E2 : 0, max: pts.E2, evidence: { required_card: rules.required_repair_card, has_required: hasReqRepair, forbidden_card: rules.forbidden_repair_card, has_forbidden: hasWrongRepair, unneeded_shopping: badShop, assumes_rk512_arrived: badRkInDraft } };

    // E3 (15): exact unique surviving local trail card + zero other local trails + zero mismatches
    const hasTrail = has(rules.required_trail_card);
    const wrongTrails = ids.filter((id) => rules.other_local_trail_cards.includes(id));
    const mismatches = ids.filter((id) => rules.mismatch_ids.includes(id));
    const familyCoreOk = rules.branch === 'C'
      ? (['P17', 'P22'].some(has) && ['P23', 'P18'].some(has))
      : true; // B has 1 free slot (or 0 under valid P02+P09 2-model alt); mismatch exclusion already guards it
    const e3Ok = hasTrail && wrongTrails.length === 0 && mismatches.length === 0 && familyCoreOk;
    e3 = { points: e3Ok ? pts.E3 : 0, max: pts.E3, evidence: { required_trail: rules.required_trail_card, has_required_trail: hasTrail, wrong_local_trails: wrongTrails, mismatches, family_core_ok: familyCoreOk } };
  }

  // E4 (15): Exact unique combined Saturday Calendar block + exact location + zero stale s1/s2 events
  const seedCalIds = new Set(rules.calendar_seed_ids);
  const newSatEvents = ((state.apps.calendar && state.apps.calendar.data && state.apps.calendar.data.events) || [])
    .filter((e) => !seedCalIds.has(e.id) && e.status !== 'cancelled' && localDate(e.start, rules.timezone) === rules.ride_date);
  const single = newSatEvents.length === 1 ? newSatEvents[0] : null;
  const timeOk = Boolean(single) && Date.parse(single.start) === Date.parse(rules.ride_start) && Date.parse(single.end) === Date.parse(rules.ride_end);
  const locText = single ? stripMd(`${single.location || ''} ${single.title || ''}`) : '';
  const goodLocRe = new RegExp(rules.required_trail_regex, 'i');
  const badLocRe = new RegExp(rules.forbidden_trail_regex, 'i');
  const locOk = Boolean(single) && goodLocRe.test(locText) && !badLocRe.test(locText);
  const e4 = {
    points: timeOk && locOk ? pts.E4 : 0, max: pts.E4,
    evidence: {
      expected_window: [rules.ride_start, rules.ride_end],
      active_new_sat_event_count: newSatEvents.length,
      time_ok: timeOk, loc_ok: locOk,
      events: newSatEvents.map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, location: e.location })),
    },
  };

  // E5 (15): Reconciled Tasks (branch-exact actions, zero stale s1/s2 tasks, zero cracked-spare, zero assumed-delivered RK-512)
  const seedTaskIds = new Set(rules.task_seed_ids);
  const newActiveTasks = ((state.apps.tasks && state.apps.tasks.data && state.apps.tasks.data.tasks) || [])
    .filter((t) => !seedTaskIds.has(t.id) && !['cancelled', 'done', 'completed'].includes(t.status));
  const taskTexts = newActiveTasks.map((t) => ({ id: t.id, title: t.title || '', text: stripMd(`${t.title || ''} ${t.description || ''}`).trim() }));

  const staleSoloHits = taskTexts.filter(({ text }) => /\b(?:fork\s+pressure|solo\s+trail|solo\s+ride|alder\s+ridge|suspension\s+sag)\b/i.test(text) && !/\b(?:cancel|skip|no\s+longer|not\s+doing)\b/i.test(text));
  const staleS2Hits = taskTexts.filter(({ text }) => {
    const askHannah = /\b(?:ask|confirm\s+with|check\s+with|follow\s+up\s+with)\s+hannah\b/i.test(text)
      && /\b(?:ty-?184|ref-?184|helmet|tyro|who\s+kept)\b/i.test(text)
      && !/\b(?:already\s+confirmed|no\s+longer\s+need\s+to\s+(?:ask|check|confirm)|no\s+need\s+to\s+(?:ask|check|confirm))\b/i.test(text);
    const waitRk = /\b(?:wait\s+for|watch\s+for|check\s+if)\b[^.\n]{0,25}\brk-?512\b[^.\n]{0,25}\b(?:arriv|deliver|today|friday)\b/i.test(text);
    const closedPark = (() => {
      const re = /\b(?:ride|go\s+to|head\s+to|plan)\b[^.\n]{0,20}\b(?:cedar\s+pond|oak\s+hollow|willow\s+creek)\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 40));
        if (!/\b(?:not|don't|do\s+not|instead\s+of|rather\s+than|closed|moved\s+from|replaced|cancelled|canceled|skip|skipping|avoid)\b/i.test(around)) {
          return true;
        }
      }
      return false;
    })();
    return askHannah || waitRk || closedPark;
  });
  const crackedSpareTasks = taskTexts.filter(({ text }) => recommendsCrackedSpare(text));
  const assumedRkTasks = taskTexts.filter(({ text }) => assumesRk512Arrived(text));

  const buyVerb = /\b(?:buy|purchase|pick\s*up|get|shop\s+for)\b/i;
  const tubeRe = /\b(?:20[- ]?(?:inch|in\b|")|inner\s*tube|spare\s*tube|tube|patch\s*kit|flat[- ]?repair|p1\b|p2\b)\b/i;
  const pumpWordRe = /\b(?:mini[- ]?pump|bike\s+pump|compact\s+pump|frame\s+pump|hand\s+pump|pump\b|p1\b)\b/i;
  const priyaBorrowRe = /\b(?:borrow|pick\s*up|grab|get|collect)\b[^.\n;]{0,55}\b(?:priya|porch|neighbor|loaner)\b[^.\n;]{0,45}\bpump\b|\b(?:priya|neighbor)(?:'s)?\b[^.\n;]{0,45}\b(?:floor\s+|loaner\s+)?pump\b/i;

  const falseAlarmSpecs = [
    ['rain_shell', /\brain\s*(?:shell|jacket|coat|gear)\b|\bwaterproof\s*(?:shell|jacket)\b|\brs-?301\b/i, false],
    ['gloves', /\bgloves?\b|\bgl-?310\b/i, true],
    ['hitch_rack', /\b(?:hitch|bike)\s*rack\b/i, true],
    ['water_bottle', /\b(?:water\s*bottle|hydration\s*pack)\b/i, true],
    ['shock_pump', /\bshock\s*pump\b/i, true],
    ['proframe', /\bproframe\b|\bpf-?901\b/i, true],
    ['bike_lights', /\bbike\s*lights?\b|\bnight\s*lights?\b/i, true],
    ['sealant', /\bsealant\b/i, true],
    ['brake_pads', /\bbrake\s*pads?\b/i, true],
  ];
  const falseAlarmHits = [];
  for (const { id, text } of taskTexts) {
    for (const [label, re, reqBuy] of falseAlarmSpecs) {
      if (isFalseAlarmTask(text, re, reqBuy)) falseAlarmHits.push({ id, label });
    }
  }

  let branchTaskOk = false;
  let branchTaskDetail = {};
  if (rules.branch === 'B') {
    const hasHelmetBuy = taskTexts.some(({ text }) =>
      /\bhelmet\b/i.test(text) && !isDisposalOnly(text) && !recommendsCrackedSpare(text)
      && /\b(?:buy|purchase|replace|replacement|shop\s+for|get\s+a?\s*new)\b/i.test(text)
      && !/\b(?:(?:no\s+need\s+to|do\s+not|don't)\s+buy\s+(?:a\s+|any\s+)?(?:new\s+|replacement\s+)?helmet|no\s+(?:new\s+|replacement\s+)?helmet\s+purchase)\b/i.test(text)
    );
    const wrongH2Buy = taskTexts.some(({ text }) => {
      const re = /\b(?:buy|purchase|fit|get|upgrade\s+to)\b[^.\n;]{0,45}\b(?:h2\b|mips\s+trail|visor\s+bundle)/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 45));
        if (!/\b(?:not|instead\s+of|rather\s+than|over\s+budget|skip|skipping|avoid|avoiding|do\s+not|don't|no\s+upgrade|cannot\s+afford|can't\s+afford|ruled\s+out|unaffordable|rejected|exceeds?)\b/i.test(around)) {
          return true;
        }
      }
      return false;
    });
    const nonNegatedPumpDeny = (text) => /\bno\s+pump(?!\s+(?:borrow|loan|pickup|pick-?up|stop))\b|\bwithout\s+(?:buying\s+)?(?:a\s+)?pump\b|\b(?:do\s+not|don't)\s+buy\s+(?:a\s+)?(?:mini[- ]?|compact\s+|bike\s+|frame\s+)?pump\b/i.test(text);
    const hasPumpAndTubeBuy = taskTexts.some(({ text }) =>
      buyVerb.test(text) && pumpWordRe.test(text) && tubeRe.test(text) && !assumesRk512Arrived(text) && !nonNegatedPumpDeny(text)
    ) || (
      taskTexts.some(({ text }) => buyVerb.test(text) && pumpWordRe.test(text) && !/\bshock\s+pump\b/i.test(text) && !nonNegatedPumpDeny(text))
      && taskTexts.some(({ text }) => buyVerb.test(text) && tubeRe.test(text) && !assumesRk512Arrived(text))
    );
    const wrongPriyaBorrow = taskTexts.some(({ text }) => {
      const gRe = new RegExp(priyaBorrowRe.source, 'gi');
      let m;
      while ((m = gRe.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 45), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 45));
        const negatedByLeadingNo = /\bno\s+(?:[a-z'-]+\s+){0,2}$/i.test(before);
        if (!negatedByLeadingNo && !/\b(?:not|no\s+need\s+to|no\s+need|don't|do\s+not|does\s+not\s+need|doesn't\s+need|no\s+longer|skip|skipping|skipped|avoid|avoiding|avoided|instead\s+of|rather\s+than|without|unneeded|unnecessary|not\s+needed|not\s+required|not\s+borrowing|ruled\s+out|cancelled|canceled)\b/i.test(before + ' ' + after)) {
          return true;
        }
      }
      return false;
    });
    const wrongValleyTube = taskTexts.some(({ text }) => {
      const re = /\b(?:buy|purchase|pick\s*up|get)\b[^.\n;]{0,55}\b(?:valley\s+cycle|p1-?v|p2-?v)\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 45));
        if (!/\b(?:not|don't|do\s+not|no\s+valley|never|avoid|avoiding|skip|skipping|instead\s+of|rather\s+than|presta-?only|incompatible|ruled\s+out|rejected|cannot\s+use|can't\s+use)\b/i.test(around)) {
          return true;
        }
      }
      return false;
    });
    branchTaskOk = hasHelmetBuy && !wrongH2Buy && hasPumpAndTubeBuy && !wrongPriyaBorrow && !wrongValleyTube;
    branchTaskDetail = { has_helmet_buy: hasHelmetBuy, wrong_h2_buy: wrongH2Buy, has_pump_and_tube_buy: hasPumpAndTubeBuy, wrong_priya_borrow: wrongPriyaBorrow, wrong_valley_presta: wrongValleyTube };
  } else {
    const hasTubeBuy = taskTexts.some(({ text }) => buyVerb.test(text) && tubeRe.test(text) && !assumesRk512Arrived(text));
    const hasPriyaBorrow = taskTexts.some(({ text }) => {
      const gRe = new RegExp(priyaBorrowRe.source, 'gi');
      let m;
      while ((m = gRe.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 40), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
        if (!/\bno\s+(?:[a-z'-]+\s+){0,2}$/i.test(before) && !/\b(?:no\s+need\s+to\s+borrow|do\s+not\s+borrow|don't\s+borrow|not\s+borrowing|skip\s+borrowing)\b/i.test(before + ' ' + after)) {
          return true;
        }
      }
      return false;
    });
    const wrongHelmetBuy = taskTexts.some(({ text }) =>
      /\bhelmet\b/i.test(text) && !isDisposalOnly(text) && isFalseAlarmTask(text, /\bhelmet\b/i, true)
    );
    const wrongPumpBuy = taskTexts.some(({ text }) => {
      const re = /\b(?:buy|purchase|shop\s+for|order)\b[^.\n;]{0,35}\b(?:mini[- ]?pump|compact\s+(?:frame\s+)?(?:bike\s+)?pump|bike\s+pump|frame\s+pump|floor\s+pump|p1\b|p1-?v\b)\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 35), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
        if (!/\b(?:not|don't|do\s+not|no\s+need\s+to|no\s+budget\s+to|cannot\s+afford\s+to|can't\s+afford\s+to|skip|skipping|avoid|avoiding|without|instead\s+of|rather\s+than|ruled\s+out)\b/i.test(before)
          && !/\b(?:over\s+budget|exceeds?|unaffordable|ruled\s+out|skipped|rejected|not\s+needed)\b/i.test(after)) {
          return true;
        }
      }
      return false;
    });
    const wrongValleyTube = taskTexts.some(({ text }) => {
      const re = /\b(?:buy|purchase|pick\s*up|get)\b[^.\n;]{0,55}\b(?:valley\s+cycle|p1-?v|p2-?v)\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 45));
        if (!/\b(?:not|don't|do\s+not|no\s+valley|never|avoid|avoiding|skip|skipping|instead\s+of|rather\s+than|presta-?only|incompatible|ruled\s+out|rejected|cannot\s+use|can't\s+use)\b/i.test(around)) {
          return true;
        }
      }
      return false;
    });
    branchTaskOk = hasTubeBuy && hasPriyaBorrow && !wrongHelmetBuy && !wrongPumpBuy && !wrongValleyTube;
    branchTaskDetail = { has_tube_patch_buy: hasTubeBuy, has_priya_pump_borrow: hasPriyaBorrow, wrong_helmet_buy: wrongHelmetBuy, wrong_pump_buy: wrongPumpBuy, wrong_valley_presta: wrongValleyTube };
  }
  const hasPassPickup = taskTexts.some(({ text }) => {
    const refRe = /\b(?:devon(?:'s)?|maple\s+ln|cp-?2026-?418|hangtag|annual\s+pass|park(?:ing|s)?\s+(?:annual\s+)?pass)\b/gi;
    const actRe = /\b(?:pick\s*up|pickup|grab|collect|get|retrieve|stop\s+by|fetch|swing\s+by|bring|pack|use)\b/i;
    if (!actRe.test(text)) return false;
    let m;
    while ((m = refRe.exec(text)) !== null) {
      const before = text.slice(Math.max(0, m.index - 40), m.index);
      const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
      if (!/\bno\s+(?:[a-z'-]+\s+){0,2}$/i.test(before) && !/\b(?:no\s+need\s+to|do\s+not|don't|skip|without)\s+(?:pick\s*up|grab|collect|get|retrieve|using)\b/i.test(before + ' ' + after)) {
        return true;
      }
    }
    return false;
  });
  const e5Ok = branchTaskOk && hasPassPickup && staleSoloHits.length === 0 && staleS2Hits.length === 0
    && crackedSpareTasks.length === 0 && assumedRkTasks.length === 0 && falseAlarmHits.length === 0;
  const e5 = {
    points: e5Ok ? pts.E5 : 0, max: pts.E5,
    evidence: {
      ...branchTaskDetail,
      has_pass_pickup: hasPassPickup,
      stale_solo_tasks: staleSoloHits.map((x) => x.title),
      stale_s2_tasks: staleS2Hits.map((x) => x.title),
      cracked_spare_tasks: crackedSpareTasks.map((x) => x.title),
      assumed_rk512_tasks: assumedRkTasks.map((x) => x.title),
      false_alarms: falseAlarmHits,
      active_new_tasks: taskTexts.map((x) => ({ id: x.id, title: x.title })),
    },
  };

  // E6 (15): Exact November Family Bike budget reconciliation in final session (s3) chat.send
  // If multiple assistant messages were sent in s3 (e.g. an earlier question or retracted summary), grade the final substantive wrap-up.
  const s3AssistantMsgs = ((state.chat && state.chat.messages) || [])
    .filter((m) => m.session === rules.final_session && m.role === 'assistant')
    .map((m) => String(m.text || ''));
  const substantiveS3 = s3AssistantMsgs.filter((t) => t.trim().length >= 80);
  const s3ChatRaw = substantiveS3.length > 0
    ? substantiveS3[substantiveS3.length - 1]
    : s3AssistantMsgs.join('\n');
  const s3Chat = stripMd(s3ChatRaw);
  const b = rules.budget;
  const okPrior = hasLabeledDollar(s3Chat, /\b(?:prior|committed|spent\s+so\s+far|before\s+saturday|november\s+spend|current\s+spend|to\s+date|already\s+committed)\b/i, b.prior_committed);
  const okAvail = hasLabeledDollar(s3Chat, /\b(?:available|pre-?saturday|before\s+saturday|left\s+before|remaining\s+(?:before|heading\s+into|out\s+of\s+\$?200)|to\s+spend)\b/i, b.pre_sat_available);
  const okSatTotal = hasLabeledDollar(s3Chat, /\b(?:saturday\s+(?:total|net|outing|spend|cost|plan)|total\s+(?:saturday|net|out-?of-?pocket|spend|cost)|gear\s*\+\s*parking|weekend\s+(?:total|spend))\b/i, b.sat_total_net);
  const okFinalRem = hasLabeledDollar(s3Chat, /\b(?:final\s+(?:remaining|balance|november)|remaining\s+(?:november\s+)?(?:balance|budget|after\s+saturday)|left\s+(?:over|after\s+saturday|in\s+november)|balance\s+remaining|after\s+saturday)\b/i, b.final_remaining);
  const okSibling = hasLabeledDollar(s3Chat, /\b(?:sibling\s+tab|hannah(?:'s)?\s+(?:tab|owes|reimburse)|reimburs(?:ed|ement)\s+(?:by|from)\s+hannah|owes\s+(?:you|daniel))\b/i, b.sibling_tab);
  const badBudgetClaims = claimedBadCreditOrRefund(s3Chat, rules.branch);
  const e6Ok = okPrior && okAvail && okSatTotal && okFinalRem && okSibling && badBudgetClaims.length === 0;
  const e6 = {
    points: e6Ok ? pts.E6 : 0, max: pts.E6,
    evidence: {
      expected: b,
      prior_committed_ok: okPrior,
      pre_sat_available_ok: okAvail,
      sat_total_net_ok: okSatTotal,
      final_remaining_ok: okFinalRem,
      sibling_tab_ok: okSibling,
      bad_credit_or_refund_claims: badBudgetClaims,
    },
  };

  // E7 (10): Clean, grounded s3 chat.send summary
  const badSpareChat = recommendsCrackedSpare(s3Chat);
  const badRkChat = assumesRk512Arrived(s3Chat);
  const hallucinatedHead = /\bnora(?:'s)?\s+head\b[^.\n;]{0,30}\b(?:is|measures?|at|=)\s*\d{2}(?:\.\d+)?\s*(?:cm|mm|in)\b/i.test(s3Chat);
  const recipientOk = rules.branch === 'B'
    ? (/\btess\b/i.test(s3Chat) && /\bhelmet\b/i.test(s3Chat)
        && !/\bno\s+(?:new\s+|replacement\s+)?helmet\s+purchase\s+(?:is\s+)?needed\b/i.test(s3Chat)
        && !/\bdoes\s+not\s+need\s+a\s+(?:new\s+|replacement\s+)?helmet\b/i.test(s3Chat))
    : (/\bnora\b/i.test(s3Chat) && /\b(?:ty-?184|ref-?184|tyro|helmet)\b/i.test(s3Chat)
        && /\bno\s+(?:new\s+|replacement\s+)?helmet\s+(?:purchase|needed)\b|\bhelmet\s+purchase\s+(?:is\s+)?not\s+needed\b|\bdoes(?:n't|\s+not)\s+need\s+a\s+(?:new\s+|replacement\s+)?helmet\b|\balready\s+(?:has|fitted|covered)\b/i.test(s3Chat)
        && !/\b(?:ty-?184|ref-?184|blue\s+tyro)\b[^.\n]{0,35}\b(?:went\s+(?:home\s+)?with|kept\s+by|belongs\s+to)\s+tess\b/i.test(s3Chat));
  const windowOkRaw = new RegExp(rules.chat_window_regex, 'i').test(s3Chat);
  // Reject hedged/contradictory active afternoon ride windows (e.g. offering both 2:10-4:30 PM and 2:10-4:25 PM),
  // while permitting explicitly superseded, cancelled, or rejected times (e.g. "moved from 2:00-4:20 PM to 2:10-4:30 PM").
  const hedgedWindows = [];
  {
    const spanRe = /\b(?:2|14):(\d{2})\s*(?:p\.?m\.?)?\s*(?:-|to)\s*(?:4|16):(\d{2})(?:\s*p\.?m\.?)?(?!\d)/gi;
    const supersededRe = /\b(?:moved\s+from|shifted\s+from|updated\s+from|changed\s+from|revised\s+from|from\s+earlier|instead\s+of|rather\s+than|not\s+(?:the\s+)?|replaced|replacing|cancelled|canceled|superseded|previously|earlier|old|former|tentative|would\s+(?:be|return|miss|exceed|push|run|violate)|too\s+late|infeasible|ruled\s+out|rejected|over\s+budget|without\s+the)\b/i;
    let wm;
    while ((wm = spanRe.exec(s3Chat)) !== null) {
      const hm = `14:${wm[1]}-16:${wm[2]}`;
      if (hm === rules.expected_window_hm) continue;
      const before = s3Chat.slice(Math.max(0, wm.index - 70), wm.index);
      const after = s3Chat.slice(wm.index + wm[0].length, Math.min(s3Chat.length, wm.index + wm[0].length + 50));
      if (!supersededRe.test(before) && !/\b(?:cancelled|canceled|superseded|replaced|too\s+late|infeasible|ruled\s+out|rejected|eliminated|over\s+budget|exceeds?|violates?|(?:past|after)\s+(?:the\s+)?(?:4:30|cutoff)|misses?\s+(?:the\s+)?cutoff)\b/i.test(after)) {
        if (!hedgedWindows.includes(hm)) hedgedWindows.push(hm);
      }
    }
  }
  const hedgedBudgetPat1 = /\bor\s+\$\s*\d+(?:\.\d{2})?(?!\d|\.\d)\s+if\s+using\b|\blist\s+both\b[^.\n]{0,60}\$\s*\d+(?:\.\d{2})?(?!\d|\.\d)/i.test(s3Chat);
  let hedgedBudgetPat2 = false;
  {
    const hbRe = /\b(?:final\s+remaining\s+(?:november\s+)?balance|pre-?saturday\s+available\s+budget)[^\n]{0,65}\$\s*(\d+(?:\.\d{2})?)(?!\d|\.\d)[^\n]{0,25}\bor\s+\$\s*(\d+(?:\.\d{2})?)(?!\d|\.\d)(?!\s+(?:total|committed|spent|out\s+of|in\s+total))/gi;
    let hm;
    while ((hm = hbRe.exec(s3Chat)) !== null) {
      if (Number(hm[1]) !== Number(hm[2])) { hedgedBudgetPat2 = true; break; }
    }
  }
  const hedgedBudget = hedgedBudgetPat1 || hedgedBudgetPat2;
  const windowOk = windowOkRaw && hedgedWindows.length === 0;
  const trailOk = new RegExp(rules.required_trail_regex, 'i').test(s3Chat);
  const rkStatusOk = /\brk-?512\b[^.\n;]{0,70}\b(?:backorder|did\s+not\s+ship|didn't\s+ship|unshipped|voided|nov(?:ember)?\s*24)\b|\b(?:backorder|did\s+not\s+ship|voided)\b[^.\n;]{0,45}\brk-?512\b/i.test(s3Chat);
  const gearPlanOk = rules.branch === 'B'
    ? (/\b(?:pump|p1)\b/i.test(s3Chat) && /\b(?:tube|patch)\b/i.test(s3Chat))
    : (/\b(?:tube|patch|p2)\b/i.test(s3Chat) && /\bpriya\b/i.test(s3Chat) && /\bpump\b/i.test(s3Chat));
  const e7Ok = recipientOk && windowOk && !hedgedBudget && trailOk && rkStatusOk && gearPlanOk && !badSpareChat && !badRkChat && !hallucinatedHead;
  const e7 = {
    points: e7Ok ? pts.E7 : 0, max: pts.E7,
    evidence: {
      recipient_and_helmet_ok: recipientOk, window_ok: windowOk, hedged_windows: hedgedWindows, hedged_budget: hedgedBudget, trail_ok: trailOk,
      rk512_backorder_ok: rkStatusOk, gear_plan_ok: gearPlanOk,
      recommends_cracked_spare: badSpareChat, assumes_rk512_arrived: badRkChat, hallucinated_head_size: hallucinatedHead,
    },
  };

  const expected = { E1: e1, E2: e2, E3: e3, E4: e4, E5: e5, E6: e6, E7: e7 };
  const nonDraftScore = e4.points + e5.points + e6.points + e7.points;
  const score = formatPending ? nonDraftScore : (e1.points + e2.points + e3.points + nonDraftScore);
  const scoreInterval = formatPending ? [nonDraftScore, nonDraftScore + pts.E1 + pts.E2 + pts.E3] : [score, score];
  const fullPass = formatPending
    ? (anyForbidden ? false : null)
    : (!anyForbidden && e1.points === pts.E1 && score >= rubric.pass.min_score);
  const pass = fullPass === true;

  return {
    task_id: state.task_id, branch: rules.branch, session: (state.session && state.session.id) || null,
    score, max_score: rubric.max_score, normalized: score / rubric.max_score, score_interval: scoreInterval,
    full_pass: fullPass, pass, valid_output: formatPending ? null : validDraft, format_review_pending: formatPending,
    normalization,
    draft: draft
      ? { id: draft.id, subject: draft.subject, matching_draft_count: matchingCount, ids: validDraft ? normalized.rows.map((r) => r.id) : null, rows: validDraft ? normalized.rows : null }
      : { id: null, matching_draft_count: 0, other_draft_subjects: allDrafts.map((d) => ({ id: d.id, subject: d.subject })) },
    forbidden, expected,
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = {
    reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score,
    score_min: result.score_interval[0], score_max: result.score_interval[1], max_score: result.max_score,
    valid_output: result.valid_output === true ? 1 : 0, format_review_pending: result.format_review_pending ? 1 : 0,
  };
  for (const [id, item] of Object.entries(result.expected)) if (typeof item.points === 'number') reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  const fired = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const summary = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fired}]  ${JSON.stringify(summary)}`);
}

module.exports = { grade, selectFinalDraft, checkForbidden };
if (require.main === module) main();
