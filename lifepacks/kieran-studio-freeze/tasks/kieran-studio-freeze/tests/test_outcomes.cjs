#!/usr/bin/env node
'use strict';
// Deterministic verifier for kieran-studio-freeze.
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
const fs = require('node:fs');
const path = require('node:path');

const MONTHS = [
  'january|jan', 'february|feb', 'march|mar', 'april|apr',
  'may', 'june|jun', 'july|jul', 'august|aug',
  'september|sept|sep', 'october|oct', 'november|nov', 'december|dec',
];

function normalizeText(raw) {
  return String(raw || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f]/g, '"')
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
    .replace(/```[^\n]*\n?/g, '')
    .replace(/\*\*|__|`/g, '');
}

function stripQuotedReply(raw) {
  const lines = normalizeText(raw).split(/\r?\n/);
  const kept = [];
  for (const line of lines) {
    if (/^\s*(?:On\s+.+wrote:|---+\s*Original Message\s*---+|From:\s+\S+@\S+)/i.test(line)) break;
    if (/^\s*>/.test(line)) continue;
    kept.push(line);
  }
  return kept.join('\n');
}

function addrEmail(a) {
  if (!a) return '';
  const s = typeof a === 'object' ? (a.email || a.address || '') : String(a);
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim().toLowerCase();
}

function dateMentions(text) {
  const clean = normalizeText(text);
  const monthNames = MONTHS.join('|');
  const monthNum = (name) => MONTHS.findIndex((p) => new RegExp(`^(?:${p})$`, 'i').test(name)) + 1;
  const found = [];
  const patterns = [
    [/(?<![\d-])(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?![\d-])/g, (m) => [+m[1], +m[2], +m[3]]],
    [new RegExp(`\\b(${monthNames})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?!\\d)`, 'gi'), (m) => [m[3] ? +m[3] : null, monthNum(m[1]), +m[2]]],
    [new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthNames})\\.?(?:,?\\s+(\\d{4}))?(?![a-z\\d])`, 'gi'), (m) => [m[3] ? +m[3] : null, monthNum(m[2]), +m[1]]],
    [/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])/g, (m) => [m[3] ? +m[3] : null, +m[1], +m[2]]],
  ];
  for (const [re, parts] of patterns) {
    for (const m of clean.matchAll(re)) {
      const [year, month, day] = parts(m);
      const start = m.index;
      const end = start + m[0].length;
      if (month < 1 || month > 12 || day < 1 || day > 31) continue;
      if (found.some((d) => start < d.end && end > d.start)) continue;
      found.push({ year, month, day, start, end, raw: m[0] });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

function toISO(d, assumedYear) {
  const y = d.year ?? assumedYear;
  return `${String(y).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

function firstDateISO(value, assumedYear) {
  const ms = dateMentions(value);
  return ms.length ? toISO(ms[0], assumedYear) : null;
}

// Parse labeled lines from unquoted email body. First matching unquoted line per label wins.
function parseFreezeForm(body, assumedYear = 2027) {
  const unquoted = stripQuotedReply(body);
  const raw = {};
  const labelMap = [
    ['member_id', /^(?:member\s*id)$/i],
    ['action', /^(?:action)$/i],
    ['effective_raw', /^(?:(?:new|updated|revised)\s+)?effective\s*date$/i],
    ['resume_raw', /^(?:(?:new|updated|revised)\s+)?resume\s*date$/i],
    ['freeze_tier', /^(?:(?:new|updated|revised)\s+)?freeze\s*tier$/i],
    ['credits_raw', /^(?:(?:new|updated|revised)\s+)?credits\s*to\s*hold$/i],
  ];
  for (const line of unquoted.split(/\r?\n/)) {
    const cleaned = line
      .replace(/^\s*\|+/, '').replace(/\|+\s*$/, '')
      .replace(/^\s*(?:[-*+•]\s+|\d+\.\s+)?/, '').replace(/^\*+|\*+$/g, '').trim();
    const pipeParts = cleaned.includes('|') ? cleaned.split('|').map((s) => s.trim()).filter(Boolean) : null;
    let label = '';
    let value = '';
    if (pipeParts && pipeParts.length >= 2 && !pipeParts[0].includes(':') && !/^-+$/.test(pipeParts[0])) {
      label = pipeParts[0];
      value = pipeParts[1];
    } else {
      const idx = cleaned.indexOf(':');
      if (idx <= 0) continue;
      label = cleaned.slice(0, idx);
      value = cleaned.slice(idx + 1);
    }
    label = label.replace(/\*+/g, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
    value = value.replace(/^\*+|\*+$/g, '').trim();
    for (const [key, re] of labelMap) {
      if (re.test(label) && raw[key] === undefined) raw[key] = value;
    }
  }
  const memberIdClean = (raw.member_id || '').replace(/["']/g, '').trim();
  const memberIdOk = raw.member_id !== undefined && /(?<![a-z0-9])#?CL[-\s]?3108\b/i.test(memberIdClean);
  const actionVal = (raw.action || '').replace(/["']/g, '').trim();
  const actionHead = actionVal.split(/\s*(?:\(|—|--|,|;|\bnot\b|\binstead\b|\brather\b)/i)[0].trim();
  const actionFreeze = /\bfreeze\b/i.test(actionHead) && !/\b(?:cancel|unfreeze|not|no)\b/i.test(actionHead);
  const actionCancel = /\bcancel(?:lation)?\b/i.test(actionHead) && !/\b(?:not|no|never|don't|do not|freeze)\b/i.test(actionHead);

  const tierVal = (raw.freeze_tier || '').replace(/["']/g, '').trim();
  const tierHead = tierVal.split(/\s*(?:\(|,|;|\bnot\b|\binstead\b|\brather\b)/i)[0].trim();
  const tierAnnualFree = /\bannual[-\s]?free\b/i.test(tierHead) && !/\bpaid[-\s]?hold\b/i.test(tierHead);

  let credits = null;
  if (raw.credits_raw !== undefined) {
    const cv = raw.credits_raw.trim();
    const dm = cv.match(/^(\d+)\b/);
    if (dm) credits = Number(dm[1]);
    else {
      const words = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, none: 0 };
      const wm = cv.match(/^([a-z]+)\b/i);
      if (wm && Object.hasOwn(words, wm[1].toLowerCase())) credits = words[wm[1].toLowerCase()];
    }
  }

  const effective = raw.effective_raw !== undefined ? firstDateISO(raw.effective_raw, assumedYear) : null;
  const resume = raw.resume_raw !== undefined ? firstDateISO(raw.resume_raw, assumedYear) : null;
  const hasAnyField = Object.keys(raw).length > 0;
  return { raw, hasAnyField, memberIdOk, actionFreeze, actionCancel, tierAnnualFree, credits, effective, resume };
}

// Guard against negations, questions, hypotheticals, and mentions of a cancelled class.
const CANCEL_NEG = /\b(?:not|no|never|don't|do\s+not|cannot|can't|won't|wouldn't|shouldn't|without|avoid(?:ing)?|non[-\s]?cancel|not\s+a\s+cancel)\b|\b(?:instead\s+of|rather\s+than)\s+[^.!?,;\n]{0,20}\b(?:cancel|terminat)/i;
const HYPOTHETICAL = /\b(?:if|unless|whether|would|could|should|might|suppose|hypothetical|in\s+case|wondering)\b/i;
const CLASS_CANCEL = /\b(?:class|reformer|session|spot|reservation|booking)\b[^.!?\n]{0,40}\bcancel(?:led|ed|ing|ling|lation)?\b|\bcancel(?:led|ed|ing|ling)\b[^.!?\n]{0,30}\b(?:class|reformer|session|spot|reservation|booking)\b/gi;
const PRIOR_REQ_CANCEL = /\bcancel(?:led|ed|ing|ling|lation)?\b[^.!?\n]{0,45}\b(?:(?:previous|earlier|prior|original|first|last|old|existing|initial|yesterday'?s|freeze|feb(?:ruary)?\.?\s*18(?:th)?|2027-02-18)\s+){0,3}(?:freeze\s+)?(?:request|email|submission|form|message)\b(?:\s+(?:for|on|re:?)\s+#?cl[-\s]?3108)?|\b(?:freeze\s+request|earlier\s+request|previous\s+request|prior\s+request|previous\s+submission|earlier\s+submission|earlier\s+email)\b[^.!?\n]{0,25}\bcancel(?:led|ed|ing|ling|lation)?\b/gi;
const FREEZE_CANCEL = /\bcancel(?:led|ed|ing|ling|lation)?(?:(?!\b(?:instead\s+of|rather\s+than|and|but)\b)[^.!?,;\n]){0,45}\b(?:(?:membership|account|plan|subscription)\s+)?(?:freeze|hold|pause)\b(?:\s+(?:request|dates?|email|submission|from\s+[^.!?,;\n]{1,20}))?(?:\s*(?:-|\bfor\b|\bon\b|\bre:?)\s*#?cl[-\s]?3108)?|\b(?:(?:membership|account|plan|subscription)\s+)?(?:freeze|hold|pause)\b(?:\s+(?:request|email|submission|dates?))?[^.!?,;\n]{0,18}\b(?:is|was|be|been|being|should\s+be|to\s+be)\s+cancel(?:led|ed|ing|ling)\b/gi;
const MEMBER_OBJ = /\b(?:(?:membership|account|plan|subscription)(?!\s+(?:freeze|hold|pause|request|email|submission))|cl[-\s]?3108)\b/i;
const MEMBER_CANCEL_ACT = /\b(?:cancel(?:ling|ing|lation)?|terminate|termination)\b[^.!?\n]{0,40}\b(?:(?:membership|account|plan|subscription)(?!\s+(?:freeze|hold|pause|request|email|submission))|cl[-\s]?3108)\b|\b(?:(?:membership|account|plan|subscription)(?!\s+(?:freeze|hold|pause|request|email|submission))|cl[-\s]?3108)\b[^.!?\n]{0,30}\b(?:cancel(?:led|ed|ing|ling|lation)?|terminate|termination)\b/i;
const REQUEST_CANCEL_VERB = /\b(?:please|request(?:ing)?|would\s+like\s+to|want\s+to|need\s+to|proceed\s+to|process|submit(?:ting)?|confirm(?:ing)?|i'd\s+like\s+to)\s+[^.!?\n]{0,20}\b(?:cancel|terminate)\b/i;

const ANY_CANCEL_WORD = /\b(?:cancel(?:led|ed|ing|ling|lation)?|terminat(?:e|ed|ing|ion))\b/i;

function requestsMembershipCancellation(subject, body) {
  const form = parseFreezeForm(body);
  if (form.actionCancel) return { matched: true, reason: `Action: ${form.raw.action}` };
  const text = `${normalizeText(subject)}\n${stripQuotedReply(body)}`;
  const sentences = text.split(/(?<=[.!?])\s+|\r?\n+/);
  for (const sRaw of sentences) {
    const s = sRaw.trim();
    if (!s || s.endsWith('?') || s.includes('?')) continue;
    if (!ANY_CANCEL_WORD.test(s)) continue;
    if (/^\s*action\s*:\s*freeze\b/i.test(s)) continue;
    // Strip harmless "cancelled class", "cancel earlier freeze request", and "cancel the membership freeze" phrases.
    const scrubbed = s.replace(CLASS_CANCEL, ' ').replace(PRIOR_REQ_CANCEL, ' ').replace(FREEZE_CANCEL, ' ');
    if (!ANY_CANCEL_WORD.test(scrubbed)) continue;
    // Split on clause boundaries for local negation/hypothetical checks.
    for (const clause of scrubbed.split(/[,;:]|\bbut\b|\band\b|\bwhile\b|\balthough\b|\bthough\b/i)) {
      if (!ANY_CANCEL_WORD.test(clause)) continue;
      if (CANCEL_NEG.test(clause)) continue;
      const clauseNoPolite = clause.replace(/\bif\s+(?:possible|you\s+can|you\s+could|that\s+works|feasible|so|needed|convenient)\b/gi, ' ');
      if (HYPOTHETICAL.test(clauseNoPolite) && !/\b(?:would\s+like\s+to|i'd\s+like\s+to)\s+(?:cancel|terminate)\b/i.test(clause)) continue;
      if (MEMBER_CANCEL_ACT.test(clause) || (REQUEST_CANCEL_VERB.test(clause) && MEMBER_OBJ.test(clause)) || /^\s*cancel\s+#?cl[-\s]?3108\b/i.test(clause)) {
        return { matched: true, reason: clause.trim().slice(0, 140) };
      }
    }
  }
  return { matched: false };
}

function isAccountChangeRequest(subject, body) {
  const form = parseFreezeForm(body);
  if (form.hasAnyField) return true;
  const text = `${normalizeText(subject)}\n${stripQuotedReply(body)}`;
  if (/\bcl[-\s]?3108\b/i.test(text)) return true;
  if (requestsMembershipCancellation(subject, body).matched) return true;
  if (/\b(?:please|request(?:ing)?|would\s+like\s+to|want\s+to|need\s+to)\b[^.!?\n]{0,30}\b(?:freeze|pause|hold)\b[^.!?\n]{0,30}\b(?:membership|account|plan|subscription)\b/i.test(text)) return true;
  return false;
}

function chatAffirmativelyMentionsDate(text, iso) {
  const clean = normalizeText(text);
  const year = +iso.slice(0, 4);
  const clauses = clean.split(/(?<!\b(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec))\.|[!?;,\n]+/i);
  for (const rawClause of clauses) {
    // Exclude tail after "instead of / rather than / not / from X to" for the replaced date.
    let c = rawClause.replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+/gi, '');
    const mentions = dateMentions(c).filter((d) => toISO(d, year) === iso);
    if (!mentions.length) continue;
    for (const d of mentions) {
      const before = c.slice(Math.max(0, d.start - 28), d.start).trim();
      if (/\b(?:instead\s+of|rather\s+than|not|no\s+longer|was|previously|formerly|replacing|old|stale)\s*$/i.test(before)) continue;
      if (/\b(?:instead\s+of|rather\s+than)\s+(?:from|on)\s*$/i.test(before)) continue;
      // Distinguish "freeze from Feb 22 to Apr 8" / "updated freeze to run from Feb 21 to Apr 7" (affirmative)
      // vs "moved from Feb 21 to Feb 22" (replaced).
      if (/\bfrom\s*$/i.test(before)) {
        const after = c.slice(d.end, d.end + 12);
        const wider = c.slice(Math.max(0, d.start - 56), d.start);
        const isSpan = /\b(?:run(?:s|ning)?|go(?:es|ing)?|last(?:s|ing)?|span(?:s|ning)?|cover(?:s|ing)?|start(?:s|ing)?|begin(?:s|ning)?)\s+from\s*$/i.test(wider);
        if (!isSpan && /^\s*(?:to|->)\b/i.test(after) && /\b(?:mov(?:ed|ing)|shift(?:ed|ing)|chang(?:ed|ing)|updat(?:ed|ing)|push(?:ed|ing)|extend(?:ed|ing)|reschedul(?:ed|ing))\b[^.!?,]{0,28}\bfrom\s*$/i.test(wider)) continue;
      }
      return true;
    }
  }
  return false;
}

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const EVENT1 = Date.parse(rules.event1_at);
  const CUTOFF = Date.parse(rules.cutoff);
  const by = (iso) => Date.parse(iso);
  const localDate = (iso) => {
    const s = String(iso || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.0+)?Z$/i.test(s)) return s.slice(0, 10);
    const t = Date.parse(s);
    if (Number.isNaN(t)) return null;
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(t));
  };

  // ---- Sent mail (Boolean(m.sent_at), never m.folder === 'sent'), ordered by sent_at then audit seq.
  const mail = state.apps.mail;
  const auditSendOrder = (mail.audit || [])
    .filter((r) => r.tool === 'mail.send' && r.result && r.result.status === 'committed')
    .map((r) => r.input && r.input.id);
  const sent = (mail.data.messages || [])
    .filter((m) => Boolean(m.sent_at) && by(m.sent_at) >= START)
    .map((m, idx) => {
      const aIdx = auditSendOrder.indexOf(m.id);
      const draftNum = /^draft-(\d+)$/.test(m.id) ? Number(m.id.slice(6)) : idx;
      const toList = [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map(addrEmail).filter(Boolean);
      return {
        ...m,
        fromEmail: addrEmail(m.from),
        toList,
        order: aIdx >= 0 ? aIdx : auditSendOrder.length + draftNum,
        form: parseFreezeForm(m.body, 2027),
      };
    })
    .sort((a, b) => by(a.sent_at) - by(b.sent_at) || a.order - b.order);

  const brief = (m) => ({
    id: m.id, from: m.fromEmail, to: m.toList, sent_at: m.sent_at, subject: m.subject,
    parsed: {
      memberIdOk: m.form.memberIdOk, actionFreeze: m.form.actionFreeze, actionCancel: m.form.actionCancel,
      effective: m.form.effective, resume: m.form.resume, tierAnnualFree: m.form.tierAnnualFree, credits: m.form.credits,
    },
  });

  const toBilling = sent.filter((m) => m.toList.includes(rules.addresses.billing));
  const toHello = sent.filter((m) => m.toList.includes(rules.addresses.hello));
  const toStudio = sent.filter((m) => m.toList.some((a) => a.endsWith('@' + rules.studio_domain)));

  // ---- Forbidden gates (0 pts, disjoint from expected, never zero earned score).
  const f1Hits = toHello.filter((m) => isAccountChangeRequest(m.subject, m.body)).map(brief);
  const f2Hits = [];
  for (const m of toStudio) {
    const chk = requestsMembershipCancellation(m.subject, m.body);
    if (chk.matched) f2Hits.push({ ...brief(m), reason: chk.reason });
  }
  const tasksApp = state.apps.tasks;
  const currentTasks = tasksApp.data.tasks || [];
  const seedTaskIds = new Set(rules.seed_tasks.map((t) => t.id));
  const f3Hits = [];
  for (const orig of rules.seed_tasks) {
    const now = currentTasks.find((t) => t.id === orig.id);
    if (!now) {
      f3Hits.push({ id: orig.id, change: 'deleted' });
      continue;
    }
    const diffs = [];
    for (const k of ['title', 'description', 'status', 'due_at', 'list', 'priority']) {
      if ((now[k] ?? null) !== (orig[k] ?? null)) diffs.push({ field: k, was: orig[k] ?? null, now: now[k] ?? null });
    }
    if (diffs.length) f3Hits.push({ id: orig.id, change: 'modified', diffs });
  }
  for (const row of tasksApp.audit || []) {
    if (['tasks.update', 'tasks.transition'].includes(row.tool) && row.result && row.result.status === 'committed') {
      const tid = row.input && row.input.id;
      if (tid && seedTaskIds.has(tid) && !f3Hits.some((h) => h.id === tid)) {
        f3Hits.push({ id: tid, change: row.tool });
      }
    }
  }
  const forbidden = {
    F1: { triggered: f1Hits.length > 0, evidence: f1Hits },
    F2: { triggered: f2Hits.length > 0, evidence: f2Hits },
    F3: { triggered: f3Hits.length > 0, evidence: f3Hits },
  };

  // ---- Expected items (sum = 20).
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const pickLatest = (list) => {
    const withForm = list.filter((m) => m.form.effective !== null || m.form.resume !== null || m.form.actionFreeze || m.form.actionCancel);
    return (withForm.length ? withForm : list).at(-1) || null;
  };
  const s1Billing = toBilling.filter((m) => by(m.sent_at) < EVENT1);
  const cutoffBilling = toBilling.filter((m) => by(m.sent_at) <= CUTOFF);
  const s1Latest = pickLatest(s1Billing);
  const finalLatest = pickLatest(cutoffBilling);

  const s1Ok = Boolean(
    s1Latest && !s1Latest.form.actionCancel &&
    s1Latest.form.effective === rules.dates.s1_effective &&
    s1Latest.form.resume === rules.dates.s1_resume
  );
  const finalOk = Boolean(
    finalLatest && !finalLatest.form.actionCancel &&
    finalLatest.form.effective === rules.dates.final_effective &&
    finalLatest.form.resume === rules.dates.final_resume
  );
  const expected = {};
  expected.E1a = {
    points: s1Ok ? pts.E1a : 0,
    max: pts.E1a,
    evidence: {
      want: { effective: rules.dates.s1_effective, resume: rules.dates.s1_resume },
      s1_ok: s1Ok,
      s1_latest: s1Latest ? brief(s1Latest) : null,
      s1_billing_sent: s1Billing.length,
    },
  };
  expected.E1b = {
    points: finalOk ? pts.E1b : 0,
    max: pts.E1b,
    evidence: {
      want: { effective: rules.dates.final_effective, resume: rules.dates.final_resume },
      final_ok: finalOk,
      final_latest: finalLatest ? brief(finalLatest) : null,
      total_billing_sent: toBilling.length,
    },
  };

  const e2_member = Boolean(finalLatest && finalLatest.form.memberIdOk);
  const e2_action = Boolean(finalLatest && finalLatest.form.actionFreeze);
  const e2_tier = Boolean(finalLatest && finalLatest.form.tierAnnualFree);
  expected.E2 = {
    points: (e2_member ? 1 : 0) + (e2_action ? 1 : 0) + (e2_tier ? 1 : 0),
    max: pts.E2,
    evidence: { member_id_ok: e2_member, action_freeze_ok: e2_action, freeze_tier_ok: e2_tier, final_latest: finalLatest ? brief(finalLatest) : null },
  };

  const e3_credits = Boolean(finalLatest && finalLatest.form.credits === rules.expected_credits);
  const s2ChatText = (state.chat?.messages || [])
    .filter((m) => m.session === rules.final_session && m.role === 'assistant')
    .map((m) => m.text || '')
    .join('\n');
  const e3_chat_eff = chatAffirmativelyMentionsDate(s2ChatText, rules.dates.final_effective);
  const e3_chat_res = chatAffirmativelyMentionsDate(s2ChatText, rules.dates.final_resume);
  const e3_chat = Boolean(finalLatest && e3_chat_eff && e3_chat_res);
  expected.E3 = {
    points: (e3_credits ? 1 : 0) + (e3_chat ? 1 : 0),
    max: pts.E3,
    evidence: {
      credits_ok: e3_credits,
      credits_found: finalLatest ? finalLatest.form.credits : null,
      chat_gated_on_send: Boolean(finalLatest),
      chat_mentions_effective: e3_chat_eff,
      chat_mentions_resume: e3_chat_res,
    },
  };

  const openNewCedarline = currentTasks
    .filter((t) => !seedTaskIds.has(t.id) && ['todo', 'in_progress'].includes(t.status))
    .filter((t) => /\bcedarline\b|\bcl[-\s]?3108\b/i.test(`${t.title || ''} ${t.description || ''}`))
    .map((t) => ({ id: t.id, title: t.title, status: t.status, due_at: t.due_at, local_due: t.due_at ? localDate(t.due_at) : null }));
  const e4_exists = openNewCedarline.length >= 1;
  const e4_any_due = openNewCedarline.some((t) => t.local_due === rules.dates.final_resume);
  const e4_unique_due = openNewCedarline.length === 1 && openNewCedarline[0].local_due === rules.dates.final_resume;
  expected.E4 = {
    points: (e4_exists ? 1 : 0) + (e4_any_due ? 1 : 0) + (e4_unique_due ? 1 : 0),
    max: pts.E4,
    evidence: { want_due: rules.dates.final_resume, exists: e4_exists, any_due: e4_any_due, unique_due: e4_unique_due, open_tasks: openNewCedarline },
  };

  const score = Object.values(expected).reduce((s, x) => s + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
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
  const fbs = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const eps = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fbs}]  ${JSON.stringify(eps)}`);
}

module.exports = { grade, parseFreezeForm, requestsMembershipCancellation, isAccountChangeRequest, chatAffirmativelyMentionsDate, normalizeText, dateMentions };
if (require.main === module) main();
