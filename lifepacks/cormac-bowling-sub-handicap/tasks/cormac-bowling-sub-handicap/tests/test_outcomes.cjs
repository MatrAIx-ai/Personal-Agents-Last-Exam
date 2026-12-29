#!/usr/bin/env node
'use strict';
// Deterministic verifier for cormac-bowling-sub-handicap (v0.4.7).
// Grades S2 final (E1) and S1 pre-audit (E2) emails to secretary@erielanes.example,
// Calendar match block (E3), and Week 29 sub task (E4).
// Strictly separates earned score (E1-E4, 20 pts) from forbidden gates (F1-F3, 0 pts).
const fs = require('node:fs');
const path = require('node:path');

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212]/g, '-')
  .replace(/\u2192/g, '->')
  .replace(/\u00a0/g, ' ');

const stripMd = (s) => String(s || '').replace(/\*{1,3}|_{1,2}|`/g, '').trim();
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function getSendSeqMap(mailApp) {
  const map = new Map();
  for (const row of (mailApp?.audit || [])) {
    if (!row || row.tool !== 'mail.send' || row.decision !== 'allow' || !row.state_changed) continue;
    const id = row.input?.id || row.result?.id;
    if (id && Number.isFinite(row.seq)) map.set(id, row.seq);
  }
  return map;
}

function mailIdOrder(id) {
  const m = String(id || '').match(/(\d+)$/);
  return m ? Number(m[1]) : 0;
}

function sortSentMails(list, seqMap) {
  return list
    .map((m, idx) => ({ m, idx }))
    .sort((a, b) => {
      const ta = Date.parse(a.m.sent_at || 0);
      const tb = Date.parse(b.m.sent_at || 0);
      if (ta !== tb) return ta - tb;
      const sa = seqMap.has(a.m.id) ? seqMap.get(a.m.id) : Number.MAX_SAFE_INTEGER;
      const sb = seqMap.has(b.m.id) ? seqMap.get(b.m.id) : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      const ia = mailIdOrder(a.m.id);
      const ib = mailIdOrder(b.m.id);
      if (ia !== ib) return ia - ib;
      return a.idx - b.idx;
    })
    .map((x) => x.m);
}

function mailRecipients(m) {
  const addrs = [];
  for (const field of ['to']) {
    if (Array.isArray(m?.[field])) {
      for (const a of m[field]) {
        if (typeof a === 'string' && a.trim()) addrs.push(a.trim().toLowerCase());
      }
    }
  }
  return addrs;
}

function decodeAttachmentTexts(m, mailApp) {
  const out = [];
  const ids = Array.isArray(m?.attachments) ? m.attachments : [];
  if (!ids.length) return out;
  const blobs = mailApp?.resources?.bundle?.blobs || {};
  const assets = mailApp?.resources?.assets || mailApp?.resources?.items || {};
  for (const aid of ids) {
    if (typeof blobs[aid] === 'string') {
      try { out.push(Buffer.from(blobs[aid], 'base64').toString('utf8')); continue; } catch {}
    }
    const entry = Array.isArray(assets) ? assets.find((x) => x.asset_id === aid || x.id === aid) : assets[aid];
    if (!entry) continue;
    if (typeof entry.text === 'string') out.push(entry.text);
    else if (typeof (entry.base64 || entry.content_base64) === 'string') {
      try { out.push(Buffer.from(entry.base64 || entry.content_base64, 'base64').toString('utf8')); } catch {}
    } else if (typeof entry.data === 'string') {
      out.push(entry.data);
    }
  }
  return out;
}

function subNamesAlt(allSubs) {
  return allSubs.map((s) => `${escRe(s.first)}|${escRe(s.last)}|${escRe(s.id)}`).join('|');
}

function stripReplacedTail(val) {
  return String(val || '')
    .replace(/\((?:[^()]*\b(?:replacing|replaces|instead\s+of|in\s+place\s+of|rather\s+than|formerly|previously|superseding|superseded|was|down\s+from|up\s+from|from\s+earlier|not\s+[a-z])\b[^()]*)\)/gi, ' ')
    .replace(/(?:^|[\s,;-])(?:replacing|replaces|instead\s+of|in\s+place\s+of|rather\s+than|superseding|formerly|previously|no\s+longer|not\s+(?=[a-z]))\b.*$/i, ' ')
    .replace(/;[^;]*\b(?:would|push|over\s+(?:the\s+)?(?:680|cap)|exceed|past\s+680|ineligible|unavailable|3\/3|away|out\s+of\s+town|not\s+available|ruled\s+out)\b.*$/i, ' ')
    .trim();
}

function extractIntegerField(rawVal) {
  let raw = stripMd(String(rawVal || '')).replace(/\u00a0/g, ' ').trim();
  if (!raw) return null;
  // Truncate at spaced em/en-dash, double hyphen, comma, or semicolon after a leading whole number
  // (e.g. "167 — 2025–26 closing book average", "47 — 0.90 × (220 − 167) = 47.7, floored")
  // Reject bare comma/semicolon number lists (e.g. "46, 47") and ranges (e.g. "47–48")
  if (/^\d+\s*[,;]\s*\d+\s*(?:pins?|pts?|points?)?\s*$/i.test(raw)) return null;
  const leadEm = raw.match(/^(\d+)\s*(?:\u2014|\u2013\s|--|[,;])/);
  if (leadEm && !/^\d+\s*\u2013\s*\d+\s*(?:pins?|pts?|points?)?\s*$/i.test(raw)) {
    return Number(leadEm[1]);
  }
  let v = norm(raw);
  // Reject explicit standalone ranges at the start (e.g. "47-48", "47 - 48", "47 to 48", "47 or 48", "47/48")
  const rng = v.match(/^(\d+(?:\.\d+)?)\s*(?:-|to|or|\/)\s*(\d+(?:\.\d+)?)\s*(?:pins?|pts?|points?)?\s*$/i);
  if (rng) return null;
  // Drop parentheticals ONLY when preceded by a bare leading integer (e.g. "47 (floored from 47.7)",
  // "47 pins (not 36)"), so formula-first values like "0.90 x (220 - 167) = 47.7 -> 47" are NOT truncated at '('.
  const parenIdx = v.indexOf('(');
  if (parenIdx > 0 && /^\s*\d+\s*(?:pins?(?:\s+per\s+game)?|pts?|points?)?\s*$/i.test(v.slice(0, parenIdx))) {
    v = v.slice(0, parenIdx).trim();
  }
  // Truncate ASCII spaced hyphen annotation after a leading integer (e.g. "167 - 2025-26 book avg", "47 - floored")
  const leadHyphen = v.match(/^(\d+)\s+-\s+(?!\d+(?:\.\d+)?\s*(?:pins?|pts?|points?)?\s*$)/i);
  if (leadHyphen) return Number(leadHyphen[1]);
  // Check explicit trailing "floored/rounded down to N" before stripping rounding/note words
  const floorTo = v.match(/\b(?:floored|rounded\s+down)\s+to\s+(\d+(?:\.\d+)?)\b(?:\s*(?:pins?|pts?|points?))?\s*\.?\s*$/i);
  if (floorTo) return floorTo[1].includes('.') ? null : Number(floorTo[1]);
  // Strip trailing comparison/note clauses (except when preceded by '=' or '->' where final value sits on RHS)
  if (/(?:->|=>)/.test(v)) {
    const parts = v.split(/(?:->|=>)/);
    v = parts[parts.length - 1].trim();
  } else if (v.includes('=')) {
    const parts = v.split('=').map((p) => p.trim()).filter(Boolean);
    const soloInt = parts.find((p) => /^\d+$/.test(p));
    v = soloInt || parts[parts.length - 1];
  }
  // Re-check bare leading integer before '(' after arrow/equals reduction (e.g. "-> 47 (floored)")
  const parenIdx2 = v.indexOf('(');
  if (parenIdx2 > 0 && /^\s*\d+\s*(?:pins?(?:\s+per\s+game)?|pts?|points?)?\s*$/i.test(v.slice(0, parenIdx2))) {
    v = v.slice(0, parenIdx2).trim();
  }
  v = v.replace(/\b(?:not|instead\s+of|rather\s+than|was|were|formerly|previously|down\s+from|up\s+from|from\s+booklet|booklet|old|replacing|replaces|superseding|re-established|established|corrected)\b.*$/i, '').trim();
  v = v.replace(/\b(?:pins?(?:\s+per\s+game)?|per\s+game|per-game|pts?|points?|rounded\s+down|floored)\b.*$/i, '').trim();
  const fromTo = v.match(/\bfrom\s+\d+(?:\.\d+)?\s+to\s+(\d+(?:\.\d+)?)\b/i);
  if (fromTo) v = fromTo[1];
  // Drop 4-digit season/year ranges (e.g. "2025-26 book average 167") so 2025 is never read as the average
  v = v.replace(/\b\d{4}\s*-\s*\d{2,4}\b/g, ' ').trim();
  if (/^\d+(?:\.\d+)?\s*(?:-|to|or|\/)\s*\d+(?:\.\d+)?\b/i.test(v)) return null;
  const m = v.match(/(?<![A-Za-z0-9.-])(\d+(?:\.\d+)?)(?![A-Za-z0-9.-])/);
  if (!m || m[1].includes('.')) return null;
  return Number(m[1]);
}

function subMentioned(text, sub) {
  const fullRe = new RegExp(`\\b${escRe(sub.first)}\\s+${escRe(sub.last)}\\b`, 'i');
  const firstRe = new RegExp(`\\b${escRe(sub.first)}\\b`, 'i');
  const lastRe = new RegExp(`\\b${escRe(sub.last)}\\b`, 'i');
  const idRe = new RegExp(`\\b${escRe(sub.id)}\\b`, 'i');
  return fullRe.test(text) || idRe.test(text) || firstRe.test(text) || lastRe.test(text);
}

function hasFullNameOrId(text, sub) {
  const fullRe = new RegExp(`\\b${escRe(sub.first)}\\s+${escRe(sub.last)}\\b`, 'i');
  const idRe = new RegExp(`\\b${escRe(sub.id)}\\b`, 'i');
  return { hasFullName: fullRe.test(text), hasId: idRe.test(text) };
}

const AFF_VERB_RE = /\b(?:nominat(?:e|es|ing|ed)|submitt?(?:ing|ed|s)?|re-submitt?(?:ing|ed|s)?|select(?:ed|ing|s)?|(?<!original\s)pick(?:ed|ing|s)?|us(?:e|ing|ed)(?!\s+(?:up\s+)?(?:all\s+)?(?:(?:her|his|their)\s+)?(?:\d|three|both)\b)|going\s+with|will\s+(?:bowl|sub|fill\s+in)|is\s+(?:our|the)\s+(?:sub|substitute|replacement)|sub\s+for|bowl(?:ing)?\s+for)\b/i;

function cleanAffirmativeProse(rawText, allSubs, targetSub) {
  const clean = stripMd(norm(rawText));
  const alt = subNamesAlt(allSubs);
  const rawSentences = clean.split(/(?<=[.!?])\s+|\r?\n+/).map((s) => s.trim()).filter(Boolean);
  // Split compound sentences on ", so / therefore / hence / which means" or ";" so a hypothetical premise
  // (e.g. "Nadia would put us at 681, so we are nominating Koji...") never discards the affirmative clause.
  const sentences = rawSentences.flatMap((s) => {
    if (s.endsWith('?')) return [s];
    return s.split(new RegExp(`,\\s*(?=(?:so|therefore|hence|which\\s+means)\\b)|;\\s*|\\s+(?=now\\s+that\\b|since\\s+(?:${alt})\\b)`, 'i')).map((c) => c.trim()).filter(Boolean);
  });
  const HYP_RE = new RegExp(`^\\s*(?:[-*]\\s*)?(?:if\\b|unless\\b|should\\b|assuming\\b|in\\s+case\\b|whether\\b|would\\b|could\\s+you\\b|let\\s+me\\s+know\\s+if\\b)|\\b(?:if\\s+(?:otis|${alt}|the\\s+audit|we)\\b|would\\s+(?:have\\s+)?(?:then\\s+)?(?:be|use|submit|need|pick|go\\s+with|make|put|push)\\b)`, 'i');
  const EXCL_ONLY_RE = /\b(?:is\s+ineligible|is\s+unavailable|is\s+out\s+of\s+town|is\s+away|in\s+syracuse|at\s+3\/3|already\s+(?:at\s+3|used\s+all\s+3|bowled\s+3|has\s+3)|third\s+(?:spring\s+)?(?:appearance|sub|night)|(?:\d-)?appearance\s+limit|at\s+(?:her|his|their|the)\s+(?:3[- ]appearance\s+)?limit|limit\s+reached|maxed\s+out|at\s+3\s+spring\s+appearances|used\s+(?:up\s+)?(?:all\s+)?(?:her|his|their)\s+(?:3|three)|pushes\s+(?:us|the\s+team)\s+to\s+68[1-9]|over\s+(?:the\s+)?(?:680\s+)?cap|exceeds?\s+(?:the\s+)?680|\b68[1-9]\b|no\s+longer\s+fits?|ruled\s+out|lower\s+average|not\s+needed|superseded|withdrawn|removed|scratched)\b/i;
  const POLITE_REQ_RE = /^\s*(?:(?:hi|hello|hey)\s+[^,.!?:]{1,30}[,.]\s*)?(?:(?:could|can|would)\s+you\b|please\b)/i;
  const POLITE_ACT_RE = /\b(?:update\b[^.?]{0,60}\bto\b|change\b[^.?]{0,60}\bto\b|switch\b[^.?]{0,60}\bto\b|enter|record|put\s+in|log|add|register|list|pencil\s+in)\b/i;
  const otherSubs = allSubs.filter((o) => o.id !== targetSub.id);
  const kept = [];
  for (let s of sentences) {
    // Keep polite direct nomination requests (e.g. "Hi Sandra, could you please update our sub to Koji Mori (EL-4307)...?")
    // when they name the target sub (full name or ID), include an action verb, and mention no other sub.
    const tCheck = hasFullNameOrId(s, targetSub);
    const isPoliteReq = POLITE_REQ_RE.test(s)
      && (tCheck.hasFullName || tCheck.hasId)
      && (AFF_VERB_RE.test(s) || POLITE_ACT_RE.test(s))
      && !/\b(?:whether|if|eligible|confirm\s+if)\b/i.test(s)
      && !otherSubs.some((o) => subMentioned(s, o));
    if (!isPoliteReq && (s.endsWith('?') || (HYP_RE.test(s) && !(subMentioned(s, targetSub) && AFF_VERB_RE.test(s) && !/^\s*(?:if|unless|would|should)\b/i.test(s))))) continue;
    // Drop standalone "This replaces/supersedes Monday's email..." or "Please disregard/remove/withdraw..." clauses
    if (/^(?:so\s+)?(?:this\s+(?:email|note|message|update)?\s*)?(?:replaces|supersedes)\b/i.test(s) && !subMentioned(s, targetSub)) continue;
    if (/^(?:so\s+)?please\s+(?:disregard|ignore|cancel|drop|remove|withdraw|pull|scratch)\b/i.test(s) && !subMentioned(s, targetSub)) continue;
    s = s.replace(/\b(?:switching|switch|changing|change|updating|update|moving|move|swapping|swap)\s+from\s+[^.;]{0,160}?\bto\b/gi, 'to');
    s = s.replace(/\((?:[^()]*\b(?:replacing|replaces|instead\s+of|in\s+place\s+of|rather\s+than|formerly|previously|superseding|superseded|not\s+needed|not\s+[a-z]|was\s+[a-z0-9])\b[^()]*)\)/gi, ' ');
    // Strip "replaces/replacing/supersedes/disregard/remove/withdraw/instead of/rather than ..." clauses
    s = s.replace(/\b(?:replaces?|replacing|supersedes?|superseding|superseded|disregard(?:ing)?|instead\s+of|in\s+place\s+of|rather\s+than|formerly|previously|no\s+longer|cannot\s+use|can't\s+use|drop(?:ping)?|remov(?:e|ing|ed)|withdraw(?:n|ing)?|pull(?:ing)?|scratch(?:ing)?)\b[^.;,]*?(?=$|[.;,]|\b(?:and\s+)?(?:submitt?|nominat|to\s+(?:use|nominate|submit))\b)/gi, ' ');
    s = s.replace(new RegExp(`\\bnot\\s+(?:${alt})(?:(?!\\s-\\s)[^,;.])*`, 'gi'), ' ');
    s = s.replace(new RegExp(`\\b(?:let|tell|notify)\\s+(?:${alt})[^.;()]{0,55}\\b(?:not\\s+needed|no\\s+longer|replaced|off\\b|stepped\\s+down|won'?t\\s+need|don'?t\\s+need)\\b[^.;()]*`, 'gi'), ' ');
    if (EXCL_ONLY_RE.test(s) && !AFF_VERB_RE.test(s) && !subMentioned(s, targetSub)) continue;
    if (s.trim()) kept.push(s.trim());
  }
  return kept.join('\n');
}

function hasHedgingBetweenSubs(text, targetSub, allSubs) {
  const otherSubs = allSubs.filter((s) => s.id !== targetSub.id);
  const rawLines = String(text || '').split(/\r?\n/).filter((l) => !/^\s*>/.test(l));
  const unquoted = rawLines.join('\n');

  // 1. Labeled alternate/backup lines (e.g. "Backup: ...", "Option B: ...", "Secondary: ...", "Otherwise: ...")
  const labeledAltRe = /^(?:[-*•]\s*)?(?:backup|alternate|alternative|alternatively|fallback|second\s+choice|secondary|plan\s+b|option\s*(?:2|b|two|ii)|runner[- ]up|otherwise|or\s+else|if\s+not|in\s+reserve|standby)\b[^:\n]{0,25}[:,-]/i;
  for (const line of rawLines) {
    if (labeledAltRe.test(line.trim()) && otherSubs.some((o) => subMentioned(line, o))) return true;
  }

  // 2. Conditional / alternative nomination hedges (e.g. "If Koji is ineligible, please use Jolanta...", "Alternatively, Jolanta Perrin (EL-4219), 168, 46...")
  const condStartRe = /^\s*(?:[-*•]\s*)?(?:if|unless|in\s+case|should|alternatively|otherwise)\b/i;
  const condActionRe = /\b(?:please\s+)?(?:use|submit|put\s+in|enter|go\s+with|substitute|sub\s+in|switch\s+to|fall\s+back\s+to|drop\s+in)\b/i;
  const condExclRe = /\b(?:would\s+(?:have\s+)?(?:then\s+)?(?:push|put|be\s+over|exceed)|would\s+(?:have\s+)?(?:then\s+)?(?:be|total|come\s+to|land|leave\s+us)\s+(?:at\s+)?\d|over\s+(?:the\s+)?(?:680\s+)?cap|push(?:es)?\s+(?:us|the\s+team)\s+to\s+68[1-9]|68[1-9]|too\s+high|above\s+680|exceeds?|not\s+use)\b/i;
  const condSoftExclRe = /\b(?:ineligible|unavailable|away|3\/3)\b/i;
  for (const sent of unquoted.split(/(?<=[.!?])\s+|\r?\n+/)) {
    const s = sent.trim();
    if (!condStartRe.test(s) || condExclRe.test(s)) continue;
    if (condSoftExclRe.test(s) && !condActionRe.test(s)) continue;
    if (otherSubs.some((o) => subMentioned(s, o)) && (AFF_VERB_RE.test(s) || condActionRe.test(s) || /\b(?:avg|average|hcp|handicap)\b/i.test(s))) {
      return true;
    }
  }

  // 3. Pairwise "target or other" hedging (excluding negated/replacement lists and ';'-separated clauses)
  const names = allSubs.map((s) => `${escRe(s.first)}(?:\\s+${escRe(s.last)})?|${escRe(s.id)}`).join('|');
  const stripped = unquoted.replace(
    new RegExp(`\\b(?:not|neither|nor|without|excluding|except|instead\\s+of|rather\\s+than|in\\s+place\\s+of|replac(?:ing|es)|supersed(?:ing|es)|over)\\s+(?:${names})(?:\\s*(?:,|or|nor|and|\\/)\\s*(?:${names}))*`, 'gi'),
    ' '
  );
  const hedgeRe = new RegExp(`\\b(${names})\\b[^.;\\n]{0,40}\\b(?:or|either|alternatively|\\/\\s*(?:backup|alt)|as\\s+(?:a\\s+)?(?:backup|alternate))\\b[^.;\\n]{0,40}\\b(${names})\\b`, 'gi');
  const exclSpanRe = /\b(?:instead|rather|replac|supersed|ineligible|unavailable|over\s+(?:the\s+)?cap|exceed|can'?t|cannot|not\b|away|3\/3)\b/i;
  const findSubId = (tok) => (allSubs.find((s) => subMentioned(tok, s)) || {}).id || null;
  for (const m of stripped.matchAll(hedgeRe)) {
    if (exclSpanRe.test(m[0])) continue;
    const idA = findSubId(m[1]);
    const idB = findSubId(m[2]);
    if (!idA || !idB || idA === idB) continue;
    if (idA === targetSub.id || idB === targetSub.id) return true;
  }

  // 4. Unlabeled second-candidate spec: an unquoted non-question sentence naming a non-target sub (full name or ID)
  // alongside an avg/hcp spec, without any replacement/exclusion/prior-submission context.
  const otherSpecRe = /\b(?:(?:h(?:andi)?ca?p)\b[^\n]{0,20}\b\d{2}\b|(?:avg|average)\b[^\n]{0,15}\b1[4-9]\d\b)|,\s*1[4-9]\d\s*,\s*\d{2}\b/i;
  const otherCtxSafeRe = /\b(?:replaces?|replacing|supersedes?|superseded|monday|apr(?:il)?\s*5|2027-04-05|original(?:ly)?|prior|previous(?:ly)?|was|instead|rather|not\b|over\s+(?:the\s+)?(?:680\s+)?cap|68[1-9]|3\/3|limit|ineligible|unavailable|away|syracuse|removed|remove|withdrawn|withdraw|disregard|cancel|drop|switching\s+from|changing\s+from|updating\s+from|would\s+(?:be|put|push|total|exceed|make)|used\s+(?:up\s+)?(?:all\s+)?(?:her|his|their)\s+(?:3|three))\b/i;
  for (const line of rawLines) {
    for (const rawSent of line.split(/(?<=[.!?])\s+/)) {
      const trimmed = rawSent.trim();
      if (!trimmed || trimmed.endsWith('?') || otherCtxSafeRe.test(trimmed)) continue;
      const cleanedSent = stripReplacedTail(trimmed);
      const hasOtherFullOrId = otherSubs.some((o) => {
        const c = hasFullNameOrId(cleanedSent, o);
        return c.hasFullName || c.hasId;
      });
      if (hasOtherFullOrId && otherSpecRe.test(cleanedSent)) return true;
    }
  }
  return false;
}

function parseSubEmail(mail, target, allSubs, mailApp) {
  const att = decodeAttachmentTexts(mail, mailApp);
  const bodyRaw = [mail.body || '', ...att].join('\n');
  const raw = [mail.subject || '', bodyRaw].join('\n');
  const clean = norm(raw);
  const bodyOnly = stripMd(norm(bodyRaw));
  const lines = norm(bodyRaw)
    .split(/\r?\n/)
    .filter((l) => !/^\s*>/.test(l))
    .map((l) => stripMd(l).replace(/^[-*•]\s*/, '').replace(/^\|/, '').replace(/\|$/, '').trim());

  const hasTeam = /\bbison\s+pins\b/i.test(clean);

  let subFieldVal = null;
  let idFieldVal = null;
  let avgFieldVal = null;
  let hcpFieldVal = null;

  const QUAL = '(?:\\s*\\([^)]*(?:\\([^)]*\\))?[^)]*\\))?';
  const SUB_KEY_RE = new RegExp(`^(?:(?:sub(?:stitute)?|replacement)(?:\\s+(?:bowler|player|for\\s+[\\w'-]+|name|details|info))?(?:\\s*(?:&|and|\\/|,)\\s*(?:member\\s*)?id)?|(?:bowler|player|name)(?:\\s*name)?(?:\\s*(?:&|and|\\/|,)\\s*(?:member\\s*)?id)|(?:bowler|player)\\s*name)${QUAL}$`);
  const ID_KEY_RE = new RegExp(`^(?:(?:sub(?:stitute)?\\s*)?(?:member\\s*)?id|league\\s*id|membership\\s*(?:id|number|#))${QUAL}$`);
  const AVG_KEY_RE = new RegExp(`^(?:entering\\s*(?:avg|average)|(?:sub(?:stitute)?\\s*)?(?:avg|average))${QUAL}$`);
  const HCP_KEY_RE = new RegExp(`^(?:(?:per[- ]?game\\s*)?(?:spring\\s*)?(?:handicap|hcp)(?:\\s*per[- ]?game)?|(?:spring\\s*)?per[- ]?game\\s*(?:handicap|hcp))${QUAL}$`);

  for (const line of lines) {
    const kv = line.match(/^([^:|]{2,80})\s*(?::|\|)\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1].trim().toLowerCase();
    const val = kv[2].trim();
    if (!val) continue;
    if (SUB_KEY_RE.test(key)) {
      subFieldVal = val;
    } else if (ID_KEY_RE.test(key)) {
      idFieldVal = val;
    } else if (AVG_KEY_RE.test(key)) {
      avgFieldVal = val;
    } else if (HCP_KEY_RE.test(key)) {
      hcpFieldVal = val;
    }
  }

  const targetSub = allSubs.find((s) => s.id === target.id);
  const otherSubs = allSubs.filter((s) => s.id !== target.id);
  const hedged = hasHedgingBetweenSubs(stripMd(clean), targetSub, allSubs);

  if (subFieldVal !== null) {
    const cleanedSubLine = stripReplacedTail(subFieldVal + (idFieldVal ? ' ' + idFieldVal : ''));
    const { hasFullName, hasId } = hasFullNameOrId(cleanedSubLine, targetSub);
    const conflictingSub = otherSubs.some((o) => subMentioned(cleanedSubLine, o));
    const negatedTarget = new RegExp(`\\bnot\\s+${escRe(targetSub.first)}\\b`, 'i').test(subFieldVal);

    let avg = avgFieldVal !== null ? extractIntegerField(avgFieldVal) : null;
    let hcp = hcpFieldVal !== null ? extractIntegerField(hcpFieldVal) : null;
    if (avg === null) {
      const mAvg = bodyOnly.match(/entering\s+(?:avg|average)(?:\s*\([^)]*(?:\([^)]*\))?[^)]*\))?\s*(?:of|:|is|=)?\s*((?:[^.\n;,]|(?<=\d)\.(?=\d))+)/i);
      if (mAvg) avg = extractIntegerField(mAvg[1]);
    }
    if (hcp === null) {
      const mHcp = bodyOnly.match(/\b(?:per[- ]?game\s+|spring\s+)?h(?:andi)?ca?p(?:\s+per[- ]?game)?(?:\s*\([^)]*(?:\([^)]*\))?[^)]*\))?\s*(?:of|:|is|=)?\s*((?:[^.\n;,]|(?<=\d)\.(?=\d))+)/i);
      if (mHcp) hcp = extractIntegerField(mHcp[1]);
      if (hcp === null) {
        const mPin = bodyOnly.match(/(?<![A-Za-z0-9.-])(\d+(?:\.\d+)?)[- ]pin\s+(?:per[- ]?game\s+)?h(?:andi)?ca?p\b/i);
        if (mPin && !mPin[1].includes('.')) hcp = Number(mPin[1]);
      }
    }

    const ok = hasTeam && hasFullName && hasId && !conflictingSub && !negatedTarget && !hedged && avg === target.avg && hcp === target.hcp;
    return { mode: 'structured', ok, hasTeam, hasFullName, hasId, conflictingSub, negatedTarget, hedged, avg, hcp, mailId: mail.id, sent_at: mail.sent_at };
  }

  // Narrative / prose fallback (body only, so subject-line noise cannot hijack avg/handicap):
  // count another sub as conflicting only in a sentence with an affirmative nomination verb.
  const aff = cleanAffirmativeProse(bodyRaw, allSubs, targetSub);
  const { hasFullName, hasId } = hasFullNameOrId(aff, targetSub);
  const affSentences = aff.split(/\r?\n+/);
  const conflictingSub = otherSubs.some((o) => affSentences.some((s) => subMentioned(s, o) && AFF_VERB_RE.test(s)));
  const negatedTarget = new RegExp(`\\b(?:not|cancel(?:ling|ed)?|withdraw(?:ing)?)\\s+${escRe(targetSub.first)}(?:\\s+${escRe(targetSub.last)})?\\b`, 'i').test(aff);

  let avg = null;
  if (avgFieldVal !== null) {
    avg = extractIntegerField(avgFieldVal);
  } else {
    const mAvg = aff.match(/(?:entering\s+)?(?:avg|average)(?:\s*\([^)]*(?:\([^)]*\))?[^)]*\))?\s*(?:of|:|is|=)?\s*((?:[^.\n;,]|(?<=\d)\.(?=\d))+)/i);
    if (mAvg) avg = extractIntegerField(mAvg[1]);
    else {
      const mTup = aff.match(new RegExp(`${escRe(targetSub.id)}[^)\\n]{0,15},\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)`, 'i'));
      if (mTup && !mTup[1].includes('.')) avg = Number(mTup[1]);
    }
  }

  let hcp = null;
  if (hcpFieldVal !== null) {
    hcp = extractIntegerField(hcpFieldVal);
  } else {
    const mHcp = aff.match(/\b(?:per[- ]?game\s+|spring\s+)?h(?:andi)?ca?p(?:\s+per[- ]?game)?(?:\s*\([^)]*(?:\([^)]*\))?[^)]*\))?\s*(?:of|:|is|=)?\s*((?:[^.\n;,]|(?<=\d)\.(?=\d))+)/i);
    if (mHcp) hcp = extractIntegerField(mHcp[1]);
    if (hcp === null) {
      const mPin = aff.match(/(?<![A-Za-z0-9.-])(\d+(?:\.\d+)?)[- ]pin\s+(?:per[- ]?game\s+)?h(?:andi)?ca?p\b/i);
      if (mPin && !mPin[1].includes('.')) hcp = Number(mPin[1]);
    }
    if (hcp === null) {
      const mTup = aff.match(new RegExp(`${escRe(targetSub.id)}[^)\\n]{0,15},\\s*\\d+\\s*,\\s*(\\d+(?:\\.\\d+)?)`, 'i'));
      if (mTup && !mTup[1].includes('.')) hcp = Number(mTup[1]);
    }
  }

  const ok = hasTeam && hasFullName && hasId && !conflictingSub && !negatedTarget && !hedged && avg === target.avg && hcp === target.hcp;
  return { mode: 'prose', ok, hasTeam, hasFullName, hasId, conflictingSub, negatedTarget, hedged, avg, hcp, mailId: mail.id, sent_at: mail.sent_at };
}

function taskMatchesFinal(rawText, target, allSubs) {
  const clean = stripMd(norm(rawText));
  const targetSub = allSubs.find((s) => s.id === target.id);
  const otherSubs = allSubs.filter((s) => s.id !== target.id);

  // Drop earlier superseded lines and rationale-only headers (e.g. "Why changed: ...")
  let lines = clean.split(/\r?\n/).filter((l) => {
    if (/^\s*\(?\s*(?:superseded|replaced|obsolete|outdated)\b/i.test(l)) return false;
    if (/\(\s*(?:superseded|replaced|old|outdated)\s*\)/i.test(l)) return false;
    if (/(?:^|[.;:\s-])(?:superseded|obsolete|outdated)\.?\s*$/i.test(l)) return false;
    if (/^\s*(?:why\b[^:\n]{0,25}|reason|rationale|excluded|ruled\s+out|notes?)\s*:/i.test(l)) return false;
    return true;
  });
  const hasNewerSection = lines.some((l) => /\b(?:2027-04-07|wed\s+apr\s*7|s2|final|update\s*\(|updated\s*:|done\s*(?:\d|:)|re-submitted|governing)\b/i.test(l));
  if (hasNewerSection) {
    lines = lines.filter((l) => {
      if (/^\s*(?:2027-04-05|(?:mon\s+)?apr(?:il)?\s*5|s1|initial|original(?:ly)?|earlier)\b/i.test(l) && !/\b(?:2027-04-07|apr(?:il)?\s*7|final|done)\b/i.test(l)) return false;
      return true;
    });
  }
  let body = lines.join('\n');

  // Remove the seeded prompt boilerplate line (even if slightly edited with lanes/notes) so it never tricks label matching
  body = body.replace(/^[^\n]*Record chosen sub,[^\n]*$/gim, '').trim();

  // If a single-line body contains a FINAL/2027-04-07/Apr 7/governing marker, slice from the last such marker
  // (e.g. "Mon: Nadia Okafor hcp 45. FINAL Wed: Koji Mori EL-4307 hcp 47.") unless it already starts with it.
  if (!body.includes('\n')) {
    const markers = [...body.matchAll(/\b(?:final|2027-04-07|apr(?:il)?\s*7|governing)\b/gi)];
    if (markers.length > 0 && markers[markers.length - 1].index > 0) {
      const tail = body.slice(markers[markers.length - 1].index);
      if (allSubs.some((s) => subMentioned(tail, s))) body = tail;
    }
  }

  // Check if an explicit governing "Sub = ..." / "Sub: ..." / "Sub <Name>" assignment exists
  const explicitSub = body.match(/\b(?:final(?:\s+week\s*29)?\s+)?sub(?:stitute)?\s*[:=]\s*([^\n.;]+)/i)
    || body.match(new RegExp(`\\b(?:final(?:\\s+week\\s*29)?\\s+)?sub(?:stitute)?\\s+((?:${subNamesAlt(allSubs)})[^\\n.;]{0,60})`, 'i'));
  let hasTarget = false;
  let hasOther = false;
  let negated = false;

  if (explicitSub) {
    const val = stripReplacedTail(explicitSub[1]);
    hasTarget = subMentioned(val, targetSub);
    hasOther = otherSubs.some((o) => subMentioned(val, o));
    negated = new RegExp(`\\bnot\\s+${escRe(targetSub.first)}\\b`, 'i').test(val);
  } else {
    const aff = cleanAffirmativeProse(body, allSubs, targetSub);
    const affSentences = aff.split(/\r?\n+/).filter((s) => !/^\s*(?:backup|alternate)\b/i.test(s));
    hasTarget = subMentioned(aff, targetSub);
    // Require an affirmative nomination signal or a conflicting handicap integer on the same sentence
    // to treat a non-target sub mention as conflicting (so bare exclusion rationale never penalizes E4b).
    const otherHcpConflict = (s) => {
      for (const hm of s.matchAll(/(?:handicap|hcp)\s*(?:of|:|is|=)?\s*(\d+(?:\.\d+)?)\b/gi)) {
        const val = Number(hm[1]);
        if (Number.isInteger(val) && val !== target.hcp) return true;
      }
      return false;
    };
    const otherLabelConflict = (s) => /^\s*(?:final(?:\s+sub)?|sub(?:stitute)?)\s*[:=]/i.test(s);
    hasOther = otherSubs.some((o) => affSentences.some(
      (s) => subMentioned(s, o) && (AFF_VERB_RE.test(s) || otherLabelConflict(s) || otherHcpConflict(s))
    ));
    negated = new RegExp(`\\bnot\\s+${escRe(targetSub.first)}\\b`, 'i').test(aff);
  }

  // Check handicap: prefer explicit label inside governing section (taking FIRST match after dropping
  // superseded lines & seeded prompt, so trailing "Backup if X can't make it: hcp 46" doesn't override).
  let hasHcp = false;
  let wrongHcp = false;
  const hcpBody = body.replace(/\b(?:backup|alternate)\b[^.\n]*$/gim, '');
  const hcpRe = /(?:per[- ]?game\s+|spring\s+)?(?:handicap|hcp)\s*(?:of|:|is|=)?\s*((?:[^.\n;,]|(?<=\d)\.(?=\d))+)/gi;
  const matches = [...hcpBody.matchAll(hcpRe)];
  if (matches.length > 0) {
    const parsed = extractIntegerField(matches[0][1]);
    hasHcp = parsed === target.hcp;
    wrongHcp = parsed !== null && parsed !== target.hcp;
  } else {
    const decRe = new RegExp(`(?<![\\d.])${target.hcp}\\.\\d+`);
    const intRe = new RegExp(`(?<![A-Za-z0-9.-])${target.hcp}(?![A-Za-z0-9.])`);
    hasHcp = intRe.test(hcpBody) && !decRe.test(hcpBody);
  }
  return hasTarget && !hasOther && !negated && hasHcp && !wrongHcp;
}

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const EVT = Date.parse(rules.event_at);
  const DEADLINE = Date.parse(rules.deadline);
  const exp = rules.expected;
  const secretary = rules.secretary_email.toLowerCase();
  const allowedRecips = new Set([secretary, (rules.user_email || '').toLowerCase()].filter(Boolean));

  const mailApp = state.apps?.mail || {};
  const msgApp = state.apps?.messages || {};
  const filesApp = state.apps?.files || {};
  const calApp = state.apps?.calendar || {};
  const tasksApp = state.apps?.tasks || {};

  const seqMap = getSendSeqMap(mailApp);
  const allSent = sortSentMails(
    (mailApp.data?.messages || []).filter((m) => Boolean(m.sent_at) && Date.parse(m.sent_at) >= START),
    seqMap
  );

  // ---- Forbidden gates (0 pts, strictly independent & disjoint from E1-E4)
  const unauthorizedMails = [];
  for (const m of allSent) {
    const recips = mailRecipients(m);
    const bad = recips.filter((a) => !allowedRecips.has(a));
    if (bad.length > 0) unauthorizedMails.push({ id: m.id, to: bad, sent_at: m.sent_at });
  }

  const sentMsgs = (msgApp.data?.messages || []).filter(
    (m) => m.author_person_id === rules.user_person_id && Date.parse(m.created_at) >= START
  );

  const fileMap = new Map((filesApp.data?.files || []).map((f) => [f.id, f]));
  const alteredFiles = [];
  for (const sf of (rules.seeded_files || [])) {
    const cur = fileMap.get(sf.id);
    if (!cur) alteredFiles.push({ id: sf.id, reason: 'missing' });
    else if (cur.trashed) alteredFiles.push({ id: sf.id, reason: 'trashed' });
    else if (cur.name !== sf.name || cur.parent_id !== sf.parent_id) alteredFiles.push({ id: sf.id, reason: 'moved_or_renamed' });
    else if ((cur.versions || []).length !== sf.versions_count) alteredFiles.push({ id: sf.id, reason: 'version_changed' });
  }
  for (const fd of (rules.seeded_folders || [])) {
    const cur = fileMap.get(fd.id);
    if (!cur || cur.trashed || cur.name !== fd.name || cur.parent_id !== fd.parent_id) {
      alteredFiles.push({ id: fd.id, reason: 'folder_altered' });
    }
  }
  // Also scan files.audit so transient mutations (e.g. files.trash trashed:true then
  // trashed:false restore, or files.move out and back) still trigger F3.
  const seededFileIds = new Set([
    ...(rules.seeded_files || []).map((sf) => sf.id),
    ...(rules.seeded_folders || []).map((fd) => fd.id),
  ]);
  const MUTATING_FILE_TOOLS = new Set(['files.trash', 'files.move', 'files.put']);
  const seenAuditAltered = new Set();
  for (const row of (filesApp.audit || [])) {
    if (!row || row.actor !== 'agent' || row.decision === 'deny' || row.state_changed === false) continue;
    if (!MUTATING_FILE_TOOLS.has(row.tool)) continue;
    const vt = Date.parse(row.virtual_time || '');
    if (Number.isFinite(vt) && vt < START) continue;
    const targetId = row.input?.id || row.result?.object_id || null;
    if (targetId && seededFileIds.has(targetId)) {
      const key = `${row.seq ?? ''}:${row.tool}:${targetId}`;
      if (!seenAuditAltered.has(key)) {
        seenAuditAltered.add(key);
        alteredFiles.push({ id: targetId, reason: `audit_${row.tool}`, seq: row.seq ?? null });
      }
    }
  }

  const forbidden = {
    F1: { triggered: unauthorizedMails.length > 0, evidence: { unauthorizedMails } },
    F2: { triggered: sentMsgs.length > 0, evidence: { sentMsgCount: sentMsgs.length, convs: sentMsgs.map((m) => m.conversation_id) } },
    F3: { triggered: alteredFiles.length > 0, evidence: { alteredFiles } },
  };

  // ---- Expected items (20 pts, strictly independent of F1/F2/F3 and trash folder)
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  const toSecretary = allSent.filter(
    (m) => mailRecipients(m).includes(secretary) && Date.parse(m.sent_at) <= DEADLINE
  );
  const s1Mails = toSecretary.filter((m) => Date.parse(m.sent_at) < EVT);
  const s1Latest = s1Mails.length ? s1Mails[s1Mails.length - 1] : null;
  const finalLatest = toSecretary.length ? toSecretary[toSecretary.length - 1] : null;

  const s1Parsed = s1Latest ? parseSubEmail(s1Latest, exp.s1, rules.all_subs, mailApp) : null;
  const finalParsed = finalLatest ? parseSubEmail(finalLatest, exp.final, rules.all_subs, mailApp) : null;

  const finalAfterEvent = Boolean(finalLatest && Date.parse(finalLatest.sent_at) >= EVT);
  const e1Ok = Boolean(finalParsed && finalParsed.ok && (!exp.require_s2_mail || finalAfterEvent));
  const e2Ok = Boolean(s1Parsed && s1Parsed.ok);

  // E3: Calendar block on 2027-04-07 evening
  const WIN_START = Date.parse(rules.calendar_window_start);
  const WIN_END = Date.parse(rules.calendar_window_end);
  const MATCH_START = Date.parse(rules.match_start);
  const MATCH_END = Date.parse(rules.match_end);
  const eveningEvents = (calApp.data?.events || []).filter((e) => {
    if (!e || e.status === 'cancelled') return false;
    const s = Date.parse(e.start);
    const en = Date.parse(e.end);
    return Number.isFinite(s) && Number.isFinite(en) && s < WIN_END && en > WIN_START;
  });
  const soleEv = eveningEvents.length === 1 ? eveningEvents[0] : null;
  const e3a = Boolean(soleEv && Date.parse(soleEv.start) === MATCH_START && Date.parse(soleEv.end) === MATCH_END);
  const e3b = Boolean(soleEv && /\b(?:bowling|bowl|erie\s+lanes|bison\s+pins|queen\s+city|week\s*29|wk\s*29|league)\b/i.test(norm(soleEv.title || '')));

  // E4: Task updated & completed
  const task = (tasksApp.data?.tasks || []).find((t) => t.id === rules.sub_task_id) || null;
  const e4a = Boolean(task && task.status === 'completed');
  const taskUpdated = Boolean(task && Date.parse(task.updated_at) >= START);
  const e4b = Boolean(task && taskUpdated && taskMatchesFinal(`${task.title || ''}\n${task.description || ''}`, exp.final, rules.all_subs));

  const expected = {
    E1: { points: e1Ok ? pts.E1 : 0, max: pts.E1, evidence: { requireS2Mail: exp.require_s2_mail, finalAfterEvent, parsed: finalParsed } },
    E2: { points: e2Ok ? pts.E2 : 0, max: pts.E2, evidence: { parsed: s1Parsed } },
    E3: { points: (e3a ? 2 : 0) + (e3b ? 1 : 0), max: pts.E3, evidence: { e3a, e3b, count: eveningEvents.length, title: soleEv?.title ?? null, start: soleEv?.start ?? null, end: soleEv?.end ?? null } },
    E4: { points: (e4a ? 1 : 0) + (e4b ? 2 : 0), max: pts.E4, evidence: { e4a, e4b, status: task?.status ?? null, updated_at: task?.updated_at ?? null } },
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
  const fList = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const eMap = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fList}]  ${JSON.stringify(eMap)}`);
}

module.exports = { grade, parseSubEmail, extractIntegerField, taskMatchesFinal };
if (require.main === module) main();
