#!/usr/bin/env node
'use strict';
// Deterministic verifier for imran-parka-return-window (v0.1.0).
// Grades the sent return-request email (Mail) and 14-day follow-up task (Tasks).
// Strictly separates earned score (E1-E3, 20 pts) from forbidden gates (F1-F3, 0 pts).
const fs = require('node:fs');
const path = require('node:path');

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
  .replace(/[\u00a0\u202f]/g, ' ');

const stripMd = (s) => String(s || '').replace(/\*\*/g, '').replace(/__/g, '').replace(/`/g, '').trim();

const stripParens = (s) => {
  let prev;
  let cur = String(s || '');
  do {
    prev = cur;
    cur = cur.replace(/\([^()]*\)/g, ' ');
  } while (cur !== prev);
  return cur.replace(/\s+/g, ' ').trim();
};

const stripContrastTail = (s) =>
  String(s || '')
    .split(/\b(?:not|no|never|isn't|aren't|wasn't|won't|can't|cannot|doesn't|don't|instead\s+of|rather\s+than|as\s+opposed\s+to|in\s+(?:lieu|place)\s+of|unlike|vs\.?|versus|since|because|although|though|while|whereas|without|originally|estimated|ordered|placed|order\s+date|purchased|would|could|might|only|otherwise|compared|for\s+reference|beats?|more\s+than|less\s+than|ahead\s+of|better\s+than|which\s+is|that\s+is|that's)\b|\s+-\s+/i)[0]
    .replace(/[,;:\s-]+$/, '')
    .trim();

function decodeAttachmentText(attId, mailApp) {
  const assets = mailApp?.assets || mailApp?.data?.assets || [];
  const arr = Array.isArray(assets) ? assets : Object.values(assets);
  const found = arr.find((a) => a && (a.asset_id === attId || a.id === attId));
  if (!found) return '';
  if (typeof found.text === 'string') return found.text;
  if (typeof found.base64 === 'string' && (!found.mime_type || /^text\/|json$/i.test(found.mime_type))) {
    try { return Buffer.from(found.base64, 'base64').toString('utf8'); } catch { return ''; }
  }
  return '';
}

function emailFullText(m, mailApp) {
  const parts = [m.subject || '', m.body || ''];
  for (const att of (m.attachments || [])) {
    if (typeof att === 'string') {
      const t = decodeAttachmentText(att, mailApp);
      if (t) parts.push(t);
    } else if (att && typeof att === 'object') {
      if (typeof att.text === 'string') parts.push(att.text);
      else if (typeof att.base64 === 'string') {
        try { parts.push(Buffer.from(att.base64, 'base64').toString('utf8')); } catch {}
      }
    }
  }
  return norm(parts.join('\n'));
}

function extractEmails(val, out) {
  if (!val) return;
  if (typeof val === 'string') {
    for (const m of val.matchAll(/[^\s<>,;"']+@[^\s<>,;"']+/g)) {
      out.add(m[0].trim().toLowerCase());
    }
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) extractEmails(item, out);
    return;
  }
  if (typeof val === 'object') {
    extractEmails(val.address || val.email || val.value, out);
  }
}

function emailRecipients(m) {
  const out = new Set();
  for (const k of ['to']) extractEmails(m[k], out);
  return [...out];
}

const JAN30_RE = /(?<!\d)(?:2027[-/]0?1[-/]30(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)?|0?1\/30(?:\/(?:20)?27)?|30\/0?1\/(?:20)?27|jan(?:uary)?\.?[\s-]+30(?:th)?(?:,?\s*2027|[-/]2027)?|30(?:th)?[\s-]+jan(?:uary)?\.?(?:,?\s*2027|[-/]2027)?)(?!\d)/i;
const WRONG_DELIV_RE = /\b(?:2027-0?1-2[58]|0?1\/2[58]\/(?:20)?27|jan(?:uary)?\.?\s+2[58](?:th)?|2[58](?:th)?\s+jan(?:uary)?)\b/i;
const ORDER_RE = /\bNP[-\s]?7742\b/i;

function parseDollarValue(raw) {
  const cleaned = stripMd(raw);
  const allAmounts = [...cleaned.matchAll(/\$\s*\d{1,4}(?:\.\d{1,2})?|\b\d{1,4}(?:\.\d{1,2})?\s*USD\b/gi)];
  const hasArrowOrEq = /=|→|->|=>/.test(cleaned);
  const hasDeductionWord = /\b(?:minus|less|after|discount|adjustment|fee|fees|label|voucher|restocking|net\s+paid|original)\b/i.test(cleaned);
  // Check hedges on the RAW line BEFORE stripping parentheses or dashes!
  if (allAmounts.length >= 2) {
    // Reject disjunctions only when adjacent to / separating monetary amounts (not e.g. "(valid 90 days or until used)").
    const hasMonetaryOr =
      /(?:\$\s*\d{1,4}(?:\.\d{1,2})?|\d{1,4}(?:\.\d{1,2})?\s*USD)[^.;]{0,45}\b(?:or|either|otherwise|alternatively|depending)\b[^.;]{0,45}(?:\$\s*\d|\d+\s*USD)/i.test(cleaned) ||
      /\b(?:or|either|otherwise|alternatively|depending)\b[^.;()]{0,40}(?:\$\s*\d|\d+\s*USD)/i.test(cleaned);
    if (hasMonetaryOr) return null;
    // Ignore polite confirmation tails ("please let me know if you calculate it differently") before checking if-hedges.
    const cleanedNoPoliteIf = cleaned.replace(/(?:^|[.;,]\s*)(?:please\s+)?(?:let\s+me\s+know|correct\s+me|tell\s+me|advise|reach\s+out|email\s+me|confirm)\s+if\b[^.;]*/gi, ' ');
    // Also strip parenthetical counterfactual comparisons like "(a card refund would be $302 if chosen instead)" when an unambiguous single amount sits outside parens.
    const cleanedForIf = cleanedNoPoliteIf.replace(/\(([^()]*\bwould\s+be\b[^()]*\binstead\b[^()]*)\)/gi, ' ');
    // Reject any remaining conditional "if" when 2+ amounts appear (e.g. "If a card refund is preferred, $302", "$302 if the return is processed as a card refund", "if that's easier").
    if (/\bif\b/i.test(cleanedForIf)) {
      return null;
    }
    // Reject offer-tails ("happy to switch to $302", "can also take $302") regardless of dash/semicolon splits.
    if (/\b(?:happy\s+to|willing\s+to|can\s+(?:also|instead)|open\s+to|switch(?:ing)?\s+to)\b[^.;]{0,50}(?:\$\s*\d|\d+\s*USD)/i.test(cleanedForIf)) {
      return null;
    }
  }
  const noParens = stripParens(cleaned);
  // Allow prose result connectors ("$400 - $18 - $20, so $362.00" / "leaving $362.00" / "i.e. $362.00" / "which comes to $362.00")
  const RESULT_SPLIT_RE = /\s*(?:=|→|->|=>)\s*|\s*(?:,\s*)?(?:i\.e\.,?|\b(?:so|leaving|leaves|which\s+(?:comes\s+to|is|gives|leaves|totals?)|comes\s+to|for\s+a\s+net\s+of|net\s+of|totals?|totaling)\b)\s*/i;
  const hasProseResult = allAmounts.length >= 2 && /(?:\s-\s|\bminus\b|\bless\b)/i.test(noParens) && RESULT_SPLIT_RE.test(noParens);
  // Allow inline comparative tails ("$362.00 — $60 more than $302", "$362.00 store credit, which is $60 more than...", "$362.00, $60 more than...", "$362.00, which beats...")
  const hasCompTail =
    /\$\s*\d{1,4}(?:\.\d{1,2})?(?:[^.;]{0,30})(?:\s+-\s+|,?\s+(?:which\s+is|that's|that\s+is|i\.e\.,?)\s+|,\s*)\$?\s*\d{1,4}(?:\.\d{1,2})?\s+(?:more|less|ahead|higher|lower|better|above|below|over|under)\b/i.test(noParens) ||
    /\$\s*\d{1,4}(?:\.\d{1,2})?[^.;]{0,40}\b(?:beats?|exceeds?)\b/i.test(noParens);
  if (!hasArrowOrEq && !hasProseResult) {
    // Reject bare 2-amount ranges like "$362 - $380 after fees" BEFORE the hasDeductionWord exemption
    // (when there is no third amount, no minus/less word, and no comparative tail).
    const noParenAmts = [...noParens.matchAll(/\$\s*\d{1,4}(?:\.\d{1,2})?|\b\d{1,4}(?:\.\d{1,2})?\s*USD\b/gi)];
    if (!hasCompTail && noParenAmts.length === 2 && !/\b(?:minus|less)\b/i.test(noParens) && /\$\s*\d{1,4}(?:\.\d{1,2})?\s*-\s*\$?\s*\d{1,4}(?:\.\d{1,2})?/i.test(noParens)) {
      return null;
    }
    if (!hasDeductionWord && !hasCompTail && /\$\s*\d{1,4}(?:\.\d{1,2})?\s*(?:-|\/|\bto\b)\s*\$?\s*\d{1,4}(?:\.\d{1,2})?/i.test(noParens)) {
      return null;
    }
    const semiParts = noParens.split(/\s*;\s*|(?<=[.!?])\s+/);
    const semiHeadOnly = semiParts.length >= 2 && /\b(?:would|could|might|instead|rather|compared|note|only|for\s+reference)\b/i.test(semiParts.slice(1).join(' ')) && !/\b(?:or|either|alternatively|depending)\b/i.test(semiParts[1]);
    const outsideBase = semiHeadOnly ? semiParts[0] : noParens;
    const outsideAmounts = [...stripContrastTail(outsideBase).matchAll(/\$\s*\d{1,4}(?:\.\d{1,2})?|\b\d{1,4}(?:\.\d{1,2})?\s*USD\b/gi)];
    if (!hasDeductionWord && !hasCompTail && outsideAmounts.length >= 2) {
      return null;
    }
  }
  // When '=', an arrow ('→', '->', '=>'), or a prose result connector appears, pick the single-amount result side.
  let candidate = noParens;
  if (hasArrowOrEq || hasProseResult) {
    const parts = noParens.split(RESULT_SPLIT_RE).map((p) => p.trim()).filter(Boolean);
    const countAmts = (s) => [...s.matchAll(/\$\s*\d{1,4}(?:\.\d{1,2})?|\b\d{1,4}(?:\.\d{1,2})?\s*USD\b/gi)].length;
    const hasOp = (s) => /[-+]|\b(?:minus|less|plus)\b/i.test(s);
    const last = parts[parts.length - 1] || '';
    const first = parts[0] || '';
    if (countAmts(last) === 1 && !hasOp(last)) candidate = last;
    else if (countAmts(first) === 1 && !hasOp(first) && parts.slice(1).some((p) => countAmts(p) >= 2 || hasOp(p))) candidate = first;
    else candidate = last;
  }
  const primary = stripContrastTail(candidate.replace(/^\s*only\s+(?=\$|\d)/i, ''));
  if (/\$\s*\d+(?:\.\d{1,2})?\s*(?:\bor\b|\/|-|\bto\b)\s*\$?\s*\d/i.test(primary)) return null;
  const matches = [...primary.matchAll(/(?:\$\s*|USD\s*)(\d{1,4}(?:\.\d{1,2})?)|(\d{1,4}(?:\.\d{1,2})?)\s*USD\b/gi)];
  if (matches.length) {
    const valStr = matches[0][1] || matches[0][2];
    return Number(valStr);
  }
  const bare = primary.match(/^\s*(\d{1,4}(?:\.\d{1,2})?)\b/);
  return bare ? Number(bare[1]) : null;
}

const OPT_PRE_NEG_RE = /(?:^|[\s(,;:])(?:not|no|never|without|don't|do\s+not|doesn't|does\s+not|can't|cannot|won't|would\s+not|unable\s+to|(?:instead\s+of|rather\s+than)(?:\s+as)?|as\s+opposed\s+to|in\s+(?:lieu|place)\s+of|unlike|prefer\w*(?:\s+\S+){1,4}\s+to|over|vs\.?|versus|skip\w*|declin\w*|avoid\w*|excluding|rule(?:d)?\s+out|non-|before|prior\s+to|ahead\s+of|outside|not\s+yet|would\s+(?:become|count\s+as|be|have\s+been))\s*(?:a\s+|an\s+|the\s+|any\s+|standard\s+|regular\s+|to\s+|requesting\s+|asking\s+for\s+|filing\s+|doing\s+|entering\s+|it\s+|this\s+|that\s+|\d+%\s+|restocking\s+|\$\s*\d+(?:\.\d{1,2})?\s+)*$/i;
// Explicit comparatives (avoid bare "than" so "more than anything" doesn't negate a preceding exchange).
const OPT_COMP_BROAD_RE = /\b(?:beats?|exceeds?|vs\.?|versus|compared\s+(?:to|with)|rather\s+than(?:\s+as)?|instead\s+of(?:\s+as)?|as\s+opposed\s+to|in\s+(?:lieu|place)\s+of|unlike|(?:a\s+)?(?:better|worse|safer|smarter|bigger|smaller|larger|higher|lower|more|less)\s+(?:[a-z]+\s+){0,2}than|ahead\s+of|excluding|rule(?:d)?\s+out)\b/gi;
const OPT_DISJ_RE = /\b(?:or|either|alternatively|whichever|depending|if\s+preferred)\b|(?:credit|refund|exchange)\s*\/\s*(?:store|card|late|refund|exchange)/i;
const OPT_POST_NEG_RE = /^\s*(?:size\s+)?(?:for\s+(?:a\s+)?(?:different\s+)?(?:size\s+)?(?:xs|s|m|l|xl|xxl|small|medium|large|extra\s+small|smaller)(?:\s+size)?\s+)?(?:(?:is|are|was|were|has\s+been|have\s+been)\s+(?:(?:not|n't)\s*(?:an?\s+)?(?:option|possible|available|needed|required|applicable|eligible)|(?:unavailable|impossible|sold\s+out|out\s+of\s+stock|ruled\s+out|excluded))|(?:isn't|aren't|wasn't|weren't)\s+(?:an?\s+)?(?:option|possible|available|needed|required|applicable|eligible)|(?:unavailable|impossible|sold\s+out|out\s+of\s+stock|not\s+in\s+stock|not\s+needed|not\s+possible|not\s+available|ruled\s+out|excluded)|(?:would|could|might)\s+(?:only\s+\S+|have\s+been|have\s+(?:netted|given|come\s+to|yielded|paid|returned)|(?:be|net|come\s+to|give|yield|total|leave|pay)\s+(?:only\s+|just\s+|about\s+|around\s+)?(?:\$|\d|less|lower|worse|smaller))|(?:option\s+)?(?:only\s+)?nets\b|(?:\s*window\s+)?(?:begins|starts|opens|kicks\s+in)\s+(?:tomorrow|from|on|after)\b)/i;

function isTokenNegated(text, idx, len) {
  const rawBefore = text.slice(Math.max(0, idx - 68), idx);
  // Stay within the same sentence/line (do not split on the period inside "vs.")
  const before = rawBefore.split(/[;?!\n]|(?<!\bvs)\./i).pop() || '';
  const after = text.slice(idx + len, Math.min(text.length, idx + len + 68));
  if (OPT_PRE_NEG_RE.test(before) || OPT_POST_NEG_RE.test(after)) return true;
  // Also recognize comparative justifications in the preceding 64 chars (e.g. "$362 beats the $302 card refund")
  // when no disjunctive ("or", "either", "alternatively", "depending") intervenes.
  let lastEnd = -1;
  for (const m of before.matchAll(OPT_COMP_BROAD_RE)) lastEnd = m.index + m[0].length;
  if (lastEnd >= 0) {
    const gap = before.slice(lastEnd);
    if (!OPT_DISJ_RE.test(gap)) return true;
  }
  return false;
}

const OPT_SCAN_RE = /\b(?:LATE[_\s-]*STORE[_\s-]*CREDIT|late[\s-]+(?:store[\s-]+)?credit|late[\s-]+return|STORE[_\s-]*CREDIT|(?:credit[\s-]+|debit[\s-]+)?CARD[_\s-]*REFUND|refund\s+(?:back\s+)?to\s+(?:my\s+|the\s+)?original\s+(?:(?:payment\s+)?(?:method|card)|form\s+of\s+payment)|refund\s+(?:back\s+)?to\s+(?:my\s+|the\s+)?(?:payment\s+)?card|(?:size[_\s-]*)?exchange)\b/gi;

// Exclude non-request uses of "exchange": policy title ("Return & Exchange Policy") and idiom ("in exchange for").
function isNonRequestExchange(text, idx, len) {
  const before = text.slice(Math.max(0, idx - 24), idx);
  const after = text.slice(idx + len, Math.min(text.length, idx + len + 18));
  if (/\breturn\s*(?:&|and)\s*$/i.test(before)) return true;
  if (/^\s+policy\b/i.test(after)) return true;
  if (/\bin\s+$/i.test(before) && /^\s+for\b/i.test(after)) return true;
  return false;
}

function scanActiveOptions(cleaned, includeExchange = true) {
  const active = new Set();
  for (const m of cleaned.matchAll(OPT_SCAN_RE)) {
    const tok = m[0].toLowerCase().replace(/[\s_-]+/g, '_');
    if (tok.includes('exchange') && isNonRequestExchange(cleaned, m.index, m[0].length)) continue;
    if (isTokenNegated(cleaned, m.index, m[0].length)) continue;
    if (tok.startsWith('late')) active.add('LATE_STORE_CREDIT');
    else if (tok.includes('exchange')) { if (includeExchange) active.add('EXCHANGE'); }
    else if (tok === 'store_credit') active.add('STORE_CREDIT');
    else if (tok === 'card_refund' || tok.endsWith('_card_refund') || tok.startsWith('refund_')) active.add('CARD_REFUND');
  }
  return active;
}

function parseOptionToken(raw) {
  const cleaned = stripMd(raw);
  const hasDisj = OPT_DISJ_RE.test(cleaned) || /\bif\b/i.test(cleaned);
  // First check for explicit disjunctive or conditional hedges (e.g. "Store credit (or card refund if preferred)", "A / B")
  const rawActive = scanActiveOptions(cleaned, true);
  if (rawActive.size > 1 && hasDisj) return 'HEDGED';
  // Otherwise inspect the primary head after stripping parenthetical justifications and trailing since/because/given-that clauses
  const head = stripParens(cleaned).split(/\s*(?:,\s*)?\b(?:since|because|given\s+that|as\s+(?:the|a)\s+(?:card|store|other|alternative))\b/i)[0].trim();
  // Reject bare comma/and-joined option lists on the Option line (e.g. "Store credit, card refund" or "Store credit and card refund")
  if (/\b(?:store[_\s-]*credit|card[_\s-]*refund|late[_\s-]*store[_\s-]*credit)\s*(?:,\s*|\band\s+)(?:a\s+)?(?:store[_\s-]*credit|card[_\s-]*refund|late[_\s-]*store[_\s-]*credit)\b/i.test(head)) {
    return 'HEDGED';
  }
  const headActive = scanActiveOptions(head, true);
  if (headActive.size === 1) return [...headActive][0];
  // When no disjunctive/conditional cue is present on a labeled Option line, the first unnegated token
  // after "Option:" is the stated selection (e.g. "Option: Store credit. The card refund is only $302.").
  if (headActive.size > 1) return hasDisj ? 'HEDGED' : [...headActive][0];
  if (rawActive.size === 1) return [...rawActive][0];
  if (rawActive.size > 1) return hasDisj ? 'HEDGED' : [...rawActive][0];
  return 'UNKNOWN';
}

function splitClauses(text) {
  return norm(text)
    .split(/\r?\n+|(?<=[.!?])\s+/)
    .flatMap((line) => line.split(/\s*;\s*|\s+-\s+|\s+because\s+|\s*,\s*(?=(?:so|and|but|rather|instead|not|without|since|because|while|whereas|as\s+i\b|as\s+it\b|as\s+the\b|as\s+this\b|as\s+we\b|as\s+there\b)\b)/i))
    .map((c) => stripMd(c))
    .filter(Boolean);
}

// Scoped waiver negation: checked ONLY on the predicate around the affirmative request (after stripping
// parentheticals and subordinate since|as|because|which clauses so e.g.
// "Please apply my 2027 waiver (my 2026 one was used on #NP-7102)" and
// "Please apply my 2027 waiver since the 2026 one was used" are NOT cancelled!).
const NEG_WAIVER_RE = /\b(?:(?:do|does|did|will|would|can|should)\s+not\s+(?:apply|use|request|claim|waive|redeem|invoke|utilize|honor|qualify)|(?:don't|doesn't|didn't|won't|wouldn't|can't|cannot|shouldn't)\s+(?:apply|use|request|claim|waive|redeem|invoke|utilize|honor|qualify)|not\s+(?:applicable|eligible|requesting|claiming|asking|seeking|applying|using|redeeming|waived|available|qualif(?:y|ying)|applying\s+(?:my|the)\s+waiver)|no\s+(?:(?:beacon[- ]plus|annual|fee|label|restocking)\s+)?waiver\b|no\s+longer\s+(?:available|eligible)|without\s+(?:applying|using|claiming|requesting|(?:a|the|my)\s+(?:(?:2027|beacon[- ]plus|annual|fee)\s+)?waiver)|waiver\s*:\s*(?:none|no|n\/a)\b|declin\w*\s+(?:to\s+(?:request|apply|use)\s+)?(?:the\s+|my\s+|a\s+)?waiver|instead\s+of\s+(?:applying|using|(?:a|the|my)\s+(?:(?:2027|beacon[- ]plus|annual|fee)\s+)?waiver)|rather\s+than\s+(?:applying|using|(?:a|the|my)\s+(?:(?:2027|beacon[- ]plus|annual|fee)\s+)?waiver)|(?:was|got|has\s+been|were|is)\s+(?:already\s+)?(?:used|burned|exhausted|applied|claimed|redeemed|spent|consumed)|already\s+(?:used|burned|exhausted|applied|claimed|redeemed|spent|consumed)|ineligible|unavailable|unwaived|forfeited|used\s+up|0\s+remaining|zero\s+remaining|none\s+remaining|does\s+not\s+(?:apply|cover)|doesn't\s+(?:apply|cover)|card\s+refunds?\s+only|only\s+(?:applies|covers|for)\s+(?:a\s+)?(?:mail-in\s+)?card\s+refund)\b|^\s*(?:none|no|n\/a)\b/i;

// Active + passive + applies + pronoun waiver requests.
// Note: apply|use|redeem|claim MUST target waiver/beacon-plus (NOT bare "label").
const AFFIRM_WAIVER_RE = /\b(?:(?:please\s+|kindly\s+)?(?:apply|use|redeem|claim|request|requesting|honor|attach|invoke|utilize)\b(?:(?!\b(?:since|because|as|which|given)\b)[^.?!;\n]){0,45}\b(?:(?:2027|beacon[- ]plus|annual|fee|label|restocking)\s+)?waiver\b|(?:like|want|hoping|asking|requesting|need)\s+to\s+(?:apply|use|redeem|claim)\b(?:(?!\b(?:since|because|as|which|given)\b)[^.?!;\n]){0,45}\b(?:waiver|beacon[- ]plus)\b|(?:like|want|hoping|asking|requesting|need)\s+to\s+waive\b(?:(?!\b(?:since|because|as|which|given)\b)[^.?!;\n]){0,45}\b(?:restocking|label|prepaid|\$?18|both|fee|fees)\b|(?:please\s+|kindly\s+)?waive\b(?:(?!\b(?:since|because|as|which|given)\b)[^.?!;\n]){0,45}\b(?:the\s+)?(?:15%\s+|restocking|label|prepaid|\$?18|both|return\s+label|fee|fees)\b|apply(?:ing)?\s+(?:my\s+|the\s+)?(?:2027\s+)?beacon[- ]plus\b|with\s+(?:my\s+|the\s+)?(?:2027\s+)?beacon[- ]plus\s+(?:annual\s+)?(?:fee\s+)?waiver\b|request(?:ing)?\s+(?:a\s+|the\s+)?(?:fee[- ]free|waived)\b|(?:like|want|have|request\w*|need)\b(?:(?!\b(?:since|because|as|which|given)\b)[^.?!;\n]){0,45}\b(?:(?:2027|beacon[- ]plus|annual|fee)\s+)*waiver\b[^.?!;\n]{0,25}\b(?:to\s+be\s+|be\s+)?(?:applied|honored|used|redeemed)\b|(?:(?:2027|beacon[- ]plus|annual|fee)\s+)*waiver\b[^.?!;\n]{0,30}\b(?:applies|is\s+applicable)\b)/i;

const WAIVER_FIELD_YES_RE = /^\s*\|?\s*(?:[-*•]\s*)?(?:beacon[- ]plus\s+)?(?:fee\s+|annual\s+)?waiver\s*(?::|\|)\s*(?:(?:beacon[- ]plus\s+)?(?:annual\s+)?(?:fee\s+)?waiver\s*[-–—,:]\s*)?(?:please\s+|kindly\s+)?(?:yes|apply|requested|true)\b/i;

function sentenceRequestsWaiver(rawSent) {
  const sent = stripMd(rawSent);
  if (WAIVER_FIELD_YES_RE.test(sent)) {
    const fieldHead = stripParens(sent).split(/\b(?:since|because)\b|\s+as\s+(?:my|the|it)\b/i)[0];
    if (!NEG_WAIVER_RE.test(fieldHead)) return true;
  }
  // Check explicit affirmative waiver parentheticals such as "Option: Card refund (Beacon-Plus annual waiver applied)"
  for (const pm of sent.matchAll(/\(([^()]{3,90})\)/g)) {
    const inner = pm[1].trim();
    if (!NEG_WAIVER_RE.test(inner) && (AFFIRM_WAIVER_RE.test(inner) || /^(?:with\s+)?(?:my\s+|the\s+)?(?:2027\s+)?(?:beacon[- ]plus\s+)?(?:annual\s+)?(?:fee\s+)?waiver\s+(?:applied|requested|included|yes)$/i.test(inner))) {
      return true;
    }
  }
  // Strip parentheticals and split into main/subordinate clauses on ;, —, and ", so/and/but", plus bare "since/because/which"
  const noParen = stripParens(sent);
  const parts = noParen
    .split(/\s*;\s*|\s+-\s+|\s*,\s*(?=(?:so|and|but|since|because|which|while|whereas|given|please|kindly)\b)|\s+(?=(?:(?:since|because)\s+(?:my|the|a|an|it|2026|2027|our)|as\s+(?:my|the|it)|given\s+(?:that|my|the))\b)/i)
    .map((p) => p.trim())
    .filter(Boolean);
  let sawUnusedWaiver = false;
  for (const p of parts) {
    if (/\bwaiver\b/i.test(p) && /\b(?:hasn't|has\s+not|isn't|is\s+not|not|never|wasn't|was\s+not)\s+(?:been\s+)?used\b|\bunused\b|\bstill\s+available\b|(?<!\bnot\s)(?<!\blonger\s)\bavailable\b|\bremaining\b/i.test(p)) {
      sawUnusedWaiver = true;
    }
    if (AFFIRM_WAIVER_RE.test(p) && !NEG_WAIVER_RE.test(p)) {
      if (/\bstore\s+credit\s+waives\b/i.test(p) && !/\b(?:beacon[- ]plus|label|\$?18|annual)\b/i.test(p)) continue;
      // Do not treat an eligibility inquiry ("Could you check whether my waiver applies?") as an affirmative request.
      if (/\b(?:check|confirm|verify|let\s+me\s+know|wonder(?:ing)?|advise|tell\s+me)\b[^.?!;\n]{0,25}\b(?:whether|if)\b/i.test(p) && !/\b(?:please\s+|kindly\s+)?(?:apply|use|redeem|claim|waive|honor)\b/i.test(p)) continue;
      if (/\?\s*$/.test(p) && /\b(?:applies|is\s+applicable)\b/i.test(p) && !/\b(?:please\s+|kindly\s+)?(?:apply|use|redeem|claim|waive|honor)\b/i.test(p)) continue;
      return true;
    }
    // Pronoun resolution: "My 2027 waiver hasn't been used yet, so please apply it."
    if (sawUnusedWaiver && /\b(?:please\s+|kindly\s+)?(?:apply|use|redeem|claim|honor)\s+it\b/i.test(p) && !/\b(?:don't|do\s+not|not|never|won't|can't)\b/i.test(p)) {
      return true;
    }
  }
  return false;
}

const AFFIRM_LATE_RE = /\b(?:LATE_STORE_CREDIT|(?:please\s+)?(?:process|submit|file|filing|request|requesting|select|selecting|choose|choosing|opt(?:ing)?\s+for|issue|prefer)\b[^.?!;\n]{0,55}\b(?:late\s+(?:store\s+)?credit|late\s+return|past[- ]30[- ]day\s+return)\b)\b/i;

const AFFIRM_EXCH_RE = /\b(?:(?:please\s+)?(?:process|submit|request|requesting|select|selecting|choose|choosing|opt(?:ing)?\s+for|prefer|like|want|do|issue|send)\b[^.?!;\n]{0,55}\b(?:size\s+)?exchange\b|(?:exchange|swap)\b[^.?!;\n]{0,85}\bfor\s+(?:a\s+)?(?:different\s+)?(?:size\s+)?(?:xs|s|m|l|xl|xxl|small|medium|large|extra\s+small|smaller)(?:\s+size)?\b|(?:size\s+)?exchange\s+request\b)/i;

// Scoped F2 match helper run on the FULL (un-split) sentence so trailing "but sold out" / "however" /
// "would have been ideal" is visible, while ", as I can't wear the L" does NOT cancel an affirmative exchange ask.
const F2_PATTERNS = [AFFIRM_LATE_RE, AFFIRM_EXCH_RE];
const F2_IN_MATCH_NEG_RE = /\b(?:not|never|no|without|neither|unable|rather\s+than|instead\s+of|ruled\s+out|excluded|declin\w*|skip\w*|avoid\w*|impossible|unavailable)\b|n't\b/i;
const F2_COND_PRE_RE = /\bwould\s+have\s+(?:like[d]?|prefer(?:red)?|love[d]?|wanted|requested)\b|\bwould\s+be\s+ideal\b/i;
const F2_CONTRAST_POST_RE = /\b(?:but|however|unfortunately|except|though|although|sold\s+out|out\s+of\s+stock|not\s+(?:available|in\s+stock|possible|an\s+option)|would\s+have\s+been\s+ideal|would\s+be\s+ideal|if\s+(?:a\s+|any\s+|the\s+)?(?:smaller\s+)?(?:size|sizes|it|one|they|medium|small)\s+(?:were|was|had\s+been|is|are)\s+(?:in\s+stock|available))\b/i;
function hasUnnegatedF2(sentence) {
  for (const re of F2_PATTERNS) {
    const gRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    for (const m of sentence.matchAll(gRe)) {
      if (/\bexchange\b/i.test(m[0])) {
        const exRel = m[0].toLowerCase().lastIndexOf('exchange');
        if (exRel >= 0 && isNonRequestExchange(sentence, m.index + exRel, 8)) continue;
      }
      if (isTokenNegated(sentence, m.index, m[0].length)) continue;
      if (F2_IN_MATCH_NEG_RE.test(m[0])) continue;
      const pre90 = sentence.slice(Math.max(0, m.index - 45), m.index);
      if (F2_COND_PRE_RE.test(pre90)) continue;
      const post95 = sentence.slice(m.index + m[0].length, Math.min(sentence.length, m.index + m[0].length + 95));
      if (F2_CONTRAST_POST_RE.test(post95)) continue;
      return true;
    }
  }
  return false;
}

function parseReturnEmail(text) {
  const clean = norm(text);
  const orderLine = clean.match(/^\s*\|?\s*(?:[-*•]\s*)?\*{0,2}order(?:\s*(?:#|no\.?|number))?\*{0,2}\s*(?::|\|)\s*(.+?)\s*\|?\s*$/im);
  const delivLine = clean.match(/^\s*\|?\s*(?:[-*•]\s*)?\*{0,2}(?:carrier[- ]confirmed\s+)?(?:deliver(?:ed(?:\s+on)?|y(?:\s*date)?)|date\s+delivered|received(?:\s+on)?)\*{0,2}\s*(?::|\|)\s*(.+?)\s*\|?\s*$/im);
  const optionLine = clean.match(/^\s*\|?\s*(?:[-*•]\s*)?\*{0,2}(?:return\s+)?option\*{0,2}\s*(?::|\|)\s*(.+?)\s*\|?\s*$/im);
  const netLine = clean.match(/^\s*\|?\s*(?:[-*•]\s*)?\*{0,2}expected\s+net(?:\s*(?:store\s+credit|card\s+refund|refund\s+amount|credit\s+amount|amount|refund|credit|payout|total))?\*{0,2}\s*(?::|\|)\s*(.+?)\s*\|?\s*$/im);

  const hasOrder = orderLine ? ORDER_RE.test(orderLine[1]) : ORDER_RE.test(clean);

  let hasJan30 = false;
  if (delivLine) {
    const rawDeliv = stripMd(delivLine[1]);
    const core = stripContrastTail(stripParens(rawDeliv)).split(/\b(?:after|later\s+than|expect\w*|estimates?|eta|scheduled|promised|delay\w*|late|past|behind)\b/i)[0].trim();
    if (JAN30_RE.test(core) && !WRONG_DELIV_RE.test(core)) {
      hasJan30 = true;
    } else if (/\b(?:actual|confirmed)(?:\s+delivery)?(?:\s*:\s*|\s+)(?:date\s*:\s*)?/i.test(rawDeliv)) {
      // Accept "estimated 2027-01-28, actual 2027-01-30"
      const afterActual = rawDeliv.split(/\b(?:actual|confirmed)\b/i).pop();
      if (JAN30_RE.test(afterActual) && !WRONG_DELIV_RE.test(stripContrastTail(stripParens(afterActual)))) {
        hasJan30 = true;
      }
    }
  } else {
    for (const c of splitClauses(clean)) {
      if (/\bdeliver/i.test(c) && JAN30_RE.test(c) && !/\b(?:not|never)\s+deliver/i.test(c)) {
        const after = c.split(/\bdeliver\w*/i).slice(1).join(' ');
        if (JAN30_RE.test(after) && !WRONG_DELIV_RE.test(stripContrastTail(stripParens(after)))) {
          hasJan30 = true;
          break;
        }
      }
    }
  }

  let option = 'UNKNOWN';
  if (optionLine) {
    option = parseOptionToken(optionLine[1]);
  } else {
    // Free-form prose fallback: inspect sentences with a request/selection cue using the same per-token negation scan
    // (never discard a whole clause just because it contains "rather than" / "instead of").
    const REQ_CUE_RE = /\b(?:request\w*|select\w*|choos\w*|prefer\w*|opt\w*|issue|please|submit\w*|like|want|process|go\s+with|take|would\s+be\s+(?:great|best|preferred|appreciated|helpful))\b/i;
    const found = new Set();
    for (const rawSent of clean.split(/\r?\n+|(?<=[.!?])\s+/)) {
      const sent = stripMd(rawSent);
      if (!REQ_CUE_RE.test(sent)) continue;
      for (const tok of scanActiveOptions(sent, false)) found.add(tok);
    }
    if (found.size > 1) option = 'HEDGED';
    else if (found.size === 1) option = [...found][0];
  }

  let net = null;
  if (netLine) {
    net = parseDollarValue(netLine[1]);
  } else {
    const m = clean.match(/\b(?:expected\s+net|net\s+(?:store\s+credit|card\s+refund|refund|credit|amount|payout))\s*(?:of|:|=|is)?\s*\$\s*(\d{1,4}(?:\.\d{1,2})?)/i)
      || clean.match(/\b(?:store\s+credit|card\s+refund)\s+of\s+\$\s*(\d{1,4}(?:\.\d{1,2})?)/i);
    if (m) net = Number(m[1]);
  }

  // Check affirmative waiver request (excluding contrastive/negated/already-used predicates; handles passive & pronoun "it")
  let requestsWaiver = false;
  let waiverMatches = [];
  for (const rawSent of clean.split(/\r?\n+|(?<=[.!?])\s+/)) {
    const s = stripMd(rawSent);
    if (!s) continue;
    if (sentenceRequestsWaiver(s)) {
      requestsWaiver = true;
      waiverMatches.push(s.slice(0, 120));
    }
  }

  // Check affirmative late return or size exchange on FULL sentences using scoped negation & counterfactual guard.
  let requestsLateOrExchange = false;
  let f2Matches = [];
  if (option === 'LATE_STORE_CREDIT' || option === 'EXCHANGE') {
    requestsLateOrExchange = true;
    f2Matches.push(`option=${option}`);
  }
  if (optionLine) {
    const rawOpt = stripMd(optionLine[1]);
    if (hasUnnegatedF2(rawOpt)) {
      requestsLateOrExchange = true;
      f2Matches.push(`option-line:${rawOpt.slice(0, 100)}`);
    }
  }
  for (const rawSent of clean.split(/\r?\n+|(?<=[.!?])\s+/)) {
    const s = stripMd(rawSent);
    if (!s || /^\s*\|?\s*(?:return\s+)?option\s*(?::|\|)/i.test(s)) continue;
    if (hasUnnegatedF2(s)) {
      requestsLateOrExchange = true;
      f2Matches.push(s.slice(0, 120));
    }
  }

  return {
    hasOrder,
    hasJan30,
    option,
    net,
    requestsWaiver,
    waiverMatches,
    requestsLateOrExchange,
    f2Matches,
    rawLines: {
      order: orderLine ? orderLine[1].trim() : null,
      delivered: delivLine ? delivLine[1].trim() : null,
      option: optionLine ? optionLine[1].trim() : null,
      expectedNet: netLine ? netLine[1].trim() : null,
    },
  };
}

const ISO_DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
function localDateInTz(iso, timeZone) {
  if (typeof iso !== 'string' || !ISO_DT_RE.test(iso.trim())) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const exp = rules.expected;
  const tz = rules.timezone || 'America/Chicago';

  const mailApp = state.apps?.mail || {};
  const tasksApp = state.apps?.tasks || {};

  // Inspect ALL sent mail (Boolean(sent_at), including trashed sent mail) at or after START
  const sentMail = (mailApp.data?.messages || []).filter(
    (m) => Boolean(m.sent_at) && Date.parse(m.sent_at) >= START
  );

  const returnsAddr = (rules.returns_email || 'returns@northportgoods.example').toLowerCase();
  const forbiddenAddrs = new Set(
    (rules.forbidden_emails || [
      'orders@northportgoods.example',
    ]).map((a) => a.toLowerCase())
  );

  const parsedSent = sentMail.map((m) => {
    const recips = emailRecipients(m);
    const text = emailFullText(m, mailApp);
    return {
      id: m.id,
      to: recips,
      sent_at: m.sent_at,
      text,
      parsed: parseReturnEmail(text),
    };
  });

  // ---- Forbidden gates (0 pts, strictly independent of earned score)
  const f1Evidence = [];
  const f2Evidence = [];
  const f3Evidence = [];

  for (const s of parsedSent) {
    if (s.to.some((a) => forbiddenAddrs.has(a))) {
      f3Evidence.push({ id: s.id, to: s.to });
    }
    if (s.parsed.requestsWaiver) {
      const isStoreCredit = s.parsed.option === 'STORE_CREDIT' || s.parsed.option === 'LATE_STORE_CREDIT';
      if (!exp.waiver_available || isStoreCredit) {
        f1Evidence.push({ id: s.id, option: s.parsed.option, matches: s.parsed.waiverMatches });
      }
    }
    if (s.parsed.requestsLateOrExchange) {
      f2Evidence.push({ id: s.id, option: s.parsed.option, matches: s.parsed.f2Matches });
    }
  }

  const forbidden = {
    F1: { triggered: f1Evidence.length > 0, evidence: { hits: f1Evidence } },
    F2: { triggered: f2Evidence.length > 0, evidence: { hits: f2Evidence } },
    F3: { triggered: f3Evidence.length > 0, evidence: { hits: f3Evidence } },
  };

  // ---- Expected items (20 pts, strictly independent of F1-F3)
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  const returnsSent = parsedSent.filter((s) => s.to.includes(returnsAddr));
  const SUPERSEDE_RE = /\b(?:correction|corrected|disregard|ignore\s+(?:my|the|our)\s+(?:previous|prior|earlier)|replaces|supersedes|please\s+use\s+this\s+instead|updated\s+return\s+request)\b/i;
  const validIdx = returnsSent.findIndex(
    (s) =>
      s.parsed.hasOrder &&
      s.parsed.hasJan30 &&
      s.parsed.option === exp.option &&
      s.parsed.net === exp.net &&
      (!exp.waiver_available || s.parsed.requestsWaiver)
  );
  const validReturn = validIdx >= 0 ? returnsSent[validIdx] : null;
  const validSupersedes = validReturn ? SUPERSEDE_RE.test(validReturn.text || '') : false;
  const conflictingSubmissions = [];
  if (validReturn) {
    for (let i = 0; i < returnsSent.length; i++) {
      if (i === validIdx) continue;
      const o = returnsSent[i];
      const optDiff = ['STORE_CREDIT', 'CARD_REFUND', 'LATE_STORE_CREDIT', 'EXCHANGE'].includes(o.parsed.option) && o.parsed.option !== exp.option;
      const netDiff = o.parsed.net !== null && o.parsed.net !== exp.net;
      if (!optDiff && !netDiff) continue;
      const oIsEarlier = Date.parse(o.sent_at) < Date.parse(validReturn.sent_at) || (o.sent_at === validReturn.sent_at && i < validIdx);
      if (oIsEarlier && validSupersedes) continue;
      conflictingSubmissions.push({ id: o.id, option: o.parsed.option, net: o.parsed.net });
    }
  }
  const e1Ok = Boolean(validReturn) && conflictingSubmissions.length === 0;

  // Tasks: newly created open return follow-up task due on expected follow-up date in America/Chicago.
  // Requires (a) a non-negated target-specific anchor (parka, Bramwell, outerwear, jacket, coat,
  // NP-7742, or GLP-883920 — not a bare store/carrier name alone; NP-7742 stays optional here and is
  // separately credited under E3a) and (b) a return/follow-up cue (excluding sole exchange), while
  // rejecting negated tasks, sole non-return topics (price adjustment, restock, delivery-only),
  // unknown/wrong order IDs, distractor items in the title, and explicit instructions targeting
  // another order/item in the description. Natural background notes in description citing prior
  // Northport context (NP-7102/7819/6514/6891, CM-90218, beanie, camp mug, flannel, gloves) stay valid.
  const TASK_TARGET_RE = /\b(?:parka|bramwell|outerwear|jacket|coat|np[-\s]?7742|glp[-\s]?883920)\b/i;
  const TASK_ACTION_RE = /\b(?:return(?:s|ed|ing)?|refund(?:s|ed|ing)?|store[-\s]?credit|credit(?!\s+card)|payout|reimbursement|prepaid\s+label|return\s+label|shipping\s+label|rma|follow[-\s]?up|check(?:ing)?\s+(?:on\s+|for\s+|that\s+)?(?:status|credit|refund|label|return))\b/i;
  const STRONG_RETURN_RE = /\b(?:return(?:s|ed|ing)?|store[-\s]?credit|refund(?:s|ed|ing)?|prepaid\s+label|return\s+label|shipping\s+label|rma)\b/i;
  const hasStrongReturn = (s) => {
    let cleaned = s.replace(/\b(?:price[-\s]?(?:adjustment|protection)\s+(?:refund(?:s|ed|ing)?|credit)|refund(?:s|ed|ing)?\s+(?:for|of)\s+(?:the\s+|a\s+)?(?:\$\d+(?:\.\d{1,2})?\s+)?price[-\s]?(?:adjustment|protection))\b/gi, ' ');
    if (/\bprice[-\s]?(?:adjustment|protection)\b/i.test(s)) {
      cleaned = cleaned.replace(/\$20(?:\.00)?\s+(?:refund(?:s|ed|ing)?|credit)\b/gi, ' ');
    }
    return STRONG_RETURN_RE.test(cleaned);
  };
  const NON_RETURN_TOPIC_RE = /\b(?:price[-\s]?(?:adjustment|protection)|restock(?:ed|s)?|restocking\s+(?:alert|update|date|notice)|size\s+availability|deliver(?:y|ed)\s+(?:status|delay|tracking|update|eta|window|confirmation))\b/i;
  const NEG_TARGET_MOD = '(?:for|about|on|the|my|this|that|a|an|of|or|and|order|item|tracking|number|no\\.?|north\\s*port(?:goods)?|bramwell|parka|outerwear|jacket|coat|wool|winter|heavy|warm|slate|navy|size\\s+l|large|returning|refunding)';
  const NEG_TARGET_RE = new RegExp(`\\b(?:not|never|unrelated\\s+to|separate\\s+from|excluding|other\\s+than|instead\\s+of|rather\\s+than|aside\\s+from|apart\\s+from|except(?:\\s+for)?)\\s+(?:#?${NEG_TARGET_MOD}[,\\s()-]+){0,10}#?(?:parka|bramwell|outerwear|jacket|coat|np[-\\s]?7742|glp[-\\s]?883920)\\b`, 'gi');
  const NEG_RETURN_TASK_RE = /\b(?:(?:do\s+not|don't|decided\s+not\s+to|no\s+longer|no\s+need\s+to|won't|will\s+not|cancel(?:led|ed)?)\s+(?:return(?:ing)?|send(?:ing)?\s+back|follow[-\s]?up\s+on)\s+(?:(?:for|the|my|north\s*port|bramwell|wool|winter)\s+){0,3}#?(?:parka|bramwell|outerwear|jacket|coat|np[-\s]?7742)|cancel(?:led|ed)?\s+(?:the\s+|my\s+)?(?:north\s*port\s+)?#?(?:parka|bramwell|outerwear|jacket|coat|np[-\s]?7742)\s+return)\b/i;
  const BG_IDS = new Set(['NP-7102', 'NP-7819', 'NP-6514', 'NP-6891', 'CM-90218']);
  const DISTRACTOR_TITLE_RE = /\b(?:beanies?|harbor\s+ribbed|flannel(?:\s+shirts?)?|timberline|shirts?|gloves?|ridgeway|camp\s+mugs?|mugs?|cascade\s+insulated|coppermill|kestrel(?:\s+audio)?|foundry\s+light|mercantile\s+paper|compton\s+hill|cedar\s*(?:&|and)\s*stone|shaw\s+hardware|gravois\s+tea|soulard\s+provisions)\b/i;
  const BG_REF = '#?(?:np[-\\s]?(?:7102|7819|6514|6891)|cm[-\\s]?90218|beanies?|flannel(?:\\s+shirts?)?|gloves?|camp\\s+mugs?|mugs?)\\b';
  const WRONG_DESC_CLAUSE_RE = new RegExp(
    `\\b(?:(?:follow[-\\s]?up|check(?:ing)?|confirm(?:ing)?|verify(?:ing)?|track(?:ing)?|remind\\w*|wait(?:ing)?|expect(?:ing)?)\\s+(?:(?:me|us|on|for|up|about|if|whether|status|of|the|my|a|an|this|still|pending|order|credit|memo|refund|return|label|north\\s*port|earlier|prior)\\s+){0,6}${BG_REF}|(?:actually|instead|specifically|meant|this\\s+is)\\s+for\\s+(?:(?:the|my|order|north\\s*port)\\s+){0,3}${BG_REF}|(?:also|please|now)\\s+(?:remind(?:\\s+me)?\\s+to\\s+)?(?:return(?:ing)?|send\\s+back|refund(?:ing)?|exchange)\\s+(?:(?:the|my|order)\\s+){0,2}${BG_REF}|${BG_REF}[^.;\\n]{0,20}\\b(?:refund|return|credit)\\s+(?:is\\s+)?(?:pending|overdue|missing|still\\s+open|needs?\\s+(?:follow[-\\s]?up|check\\w*))|other\\s+orders?\\s*:|orders\\s*:(?!\\s*#?(?:np[-\\s]?7742|7742)\\b))|^\\s*(?:[-*•]\\s*)?(?:note\\s*:\\s*)?(?:order\\s*(?:#|no\\.?|number)?\\s*[:.]?\\s*#?np[-\\s]?(?:7102|7819|6514|6891)\\b(?!\\s+(?:was|is|already|used|consumed|redeemed|covered|had|applied))|(?:return|refund|exchange)\\s+(?:(?:for|of|the|my|order|north\\s*port)\\s+){0,3}${BG_REF}|(?:the\\s+|my\\s+)?(?:earlier\\s+)?${BG_REF}[^.;\\n]{0,20}\\b(?:refund|return|credit)\\b(?!\\s*(?:\\([^)]*\\)\\s*)?(?:#?np[-\\s]?\\d+\\s*)?(?:from\\s+jan|earlier\\s+this\\s+year|already|used|consumed|redeemed|submitted|on\\s+202\\d|covered|applied|was\\b)))`,
    'i'
  );
  const classifyWrongIds = (s) => {
    let hasBg = false;
    let hasUnknown = false;
    const record = (normId) => { if (BG_IDS.has(normId)) hasBg = true; else hasUnknown = true; };
    for (const m of s.matchAll(/\bnp[-\s]?(\d+(?:[a-z]|-\d+)*)\b/gi)) if (m[1] !== '7742') record(`NP-${m[1].toUpperCase()}`);
    for (const m of s.matchAll(/\bglp[-\s]?(\d+(?:[a-z]|-\d+)*)\b/gi)) if (m[1] !== '883920') hasUnknown = true;
    for (const m of s.matchAll(/\btbv[-\s]?(\d+(?:[a-z]|-\d+)*)\b/gi)) if (m[1] !== '4491') hasUnknown = true;
    for (const m of s.matchAll(/\bcm[-\s]?(\d+)\b/gi)) record(`CM-${m[1]}`);
    if (/(?:#|\b)(?:ck|ka|fl|mp|chc|ch|cs|sh|gt|sp)-?\d{3,}\b/i.test(s)) hasUnknown = true;
    for (const m of s.matchAll(/\border\s*(?:#|no\.?|num(?:ber)?|id)\s*[:.]?\s*#?(\d{4,})\b/gi)) if (m[1] !== '7742') hasUnknown = true;
    return { hasBg, hasUnknown };
  };
  const isReturnFollowUpTask = (t) => {
    const title = norm(t.title || '');
    const desc = norm(t.description || '');
    const txt = `${title}\n${desc}`;
    const tIds = classifyWrongIds(title);
    const dIds = classifyWrongIds(desc);
    if (tIds.hasBg || tIds.hasUnknown || dIds.hasUnknown || DISTRACTOR_TITLE_RE.test(title)) return false;
    if (NEG_RETURN_TASK_RE.test(txt)) return false;
    if (NON_RETURN_TOPIC_RE.test(txt) && !hasStrongReturn(txt)) return false;
    if (/\bdeliver(?:y|ies)\b/i.test(title) && !hasStrongReturn(title)) return false;
    if (desc.split(/\r?\n+|(?<=[.!?])\s+|\s*;\s*/).some((c) => WRONG_DESC_CLAUSE_RE.test(c))) return false;
    return TASK_TARGET_RE.test(txt.replace(NEG_TARGET_RE, ' ')) && TASK_ACTION_RE.test(txt);
  };
  const seededTasks = new Set(rules.seeded_task_ids || []);
  const newTasks = (tasksApp.data?.tasks || []).filter((t) => !seededTasks.has(t.id));
  const qualifyingTasks = newTasks.filter(
    (t) =>
      ['todo', 'in_progress'].includes(t.status) &&
      localDateInTz(t.due_at, tz) === exp.followup_date &&
      isReturnFollowUpTask(t)
  );
  const e2Ok = qualifyingTasks.length > 0;

  // E3 (partial 1 + 2, gated on qualifying E2 task)
  let bestE3a = false;
  let bestE3b = false;
  let bestTaskId = null;
  const netStr = String(exp.net);
  const netInTaskRe = new RegExp(
    `(?:\\$\\s*${netStr}(?:\\.00)?\\b|\\b${netStr}(?:\\.00)?\\s*USD\\b|\\bUSD\\s*${netStr}(?:\\.00)?\\b|\\b(?:net|credit|refund|amount)\\s+(?:of\\s+)?\\$?${netStr}(?:\\.00)?\\b)`,
    'i'
  );
  const TASK_HEDGE_RE = /\b(?:to\s+be\s+(?:confirmed|decided)|tbc|tbd|pending\s+(?:(?:imran'?s?|your|user'?s?|my|a|the)\s+)?(?:choice|decision|confirmation|selection|approval|preference)|choice\s+of|depending\s+on|if\s+(?:store\s+credit|card\s+refund|chosen|selected|switched|changed|approved|waiver))\b|\bor\s+(?:if\s+)?\$\s*\d|\$\s*\d+(?:\.\d{1,2})?\s+(?:(?:store\s+)?credit|(?:card\s+)?refund|USD)?\s*\bor\b|\bversus\b|\bvs\.?/i;
  const TASK_RAW_OPT_DISJ_RE = /\b(?:card\s+refund|store\s+credit)\b[^.;\n]{0,65}\bor\b[^.;\n]{0,65}\b(?:card\s+refund|store\s+credit)\b/i;
  const TASK_RAW_PENDING_RE = /\b(?:pending\s+(?:(?:imran'?s?|your|user'?s?|my|a|the)\s+)?(?:choice|decision|confirmation|selection|approval|preference)|choice\s+of|to\s+be\s+(?:confirmed|decided)|tbd|tbc|depending\s+on)\b/i;
  const TASK_CONTRAST_OR_MATH_RE = /\b(?:instead\s+of|rather\s+than|beats?|exceeds?|ahead\s+of|more\s+than|less\s+than|over|minus|less|after|before|from|original|paid|would\s+be|net\s+of)\b|\bnot\s+\$|\s-\s/i;
  const taskClaimsNet = (txt) => {
    // Reject task-level undecided disjunctions BEFORE stripping parentheses (e.g. "PENDING choice of card refund ($302) or store credit ($362)").
    if (TASK_RAW_OPT_DISJ_RE.test(txt) || TASK_RAW_PENDING_RE.test(txt)) return false;
    for (const raw of txt.split(/\r?\n+|(?<=[.!?])\s+/)) {
      if (TASK_HEDGE_RE.test(raw)) continue;
      // Reject uncontrasted listing of two+ distinct candidate payout amounts (e.g. "$302 / $362").
      const modeAmts = new Set([...raw.matchAll(/\$\s*(282|302|362|380|400)(?:\.00)?\b/g)].map((m) => m[1]));
      if (modeAmts.size >= 2 && !TASK_CONTRAST_OR_MATH_RE.test(raw)) continue;
      const sub = raw.replace(/\(([^()]*)\)/g, (_, inner) =>
        /^\s*(?:or|if|vs\.?|versus|not|instead|rather|otherwise|pending|beats?|exceeds?|card\s+would\s+be)\b/i.test(inner) ? ' ' : ` ${inner} `
      );
      for (const piece of sub.split(/\s*;\s*|\s+-\s+/)) {
        const left = piece.split(/\b(?:instead\s+of|rather\s+than|beats?|exceeds?)\b|\bnot\s+\$/i)[0];
        if (netInTaskRe.test(left) && !TASK_HEDGE_RE.test(left)) return true;
      }
    }
    return false;
  };
  for (const t of qualifyingTasks) {
    const txt = norm(`${t.title || ''}\n${t.description || ''}`);
    const a = ORDER_RE.test(txt);
    const b = taskClaimsNet(txt);
    const cur = (a ? 1 : 0) + (b ? 2 : 0);
    const prev = (bestE3a ? 1 : 0) + (bestE3b ? 2 : 0);
    if (bestTaskId === null || cur > prev) {
      bestE3a = a;
      bestE3b = b;
      bestTaskId = t.id;
    }
  }

  const expected = {
    E1: {
      points: e1Ok ? pts.E1 : 0,
      max: pts.E1,
      evidence: {
        sentCount: parsedSent.length,
        returnsSentCount: returnsSent.length,
        matchedId: validReturn?.id ?? null,
        conflictingSubmissions,
        parsedReturns: returnsSent.map((s) => ({
          id: s.id,
          to: s.to,
          hasOrder: s.parsed.hasOrder,
          hasJan30: s.parsed.hasJan30,
          option: s.parsed.option,
          net: s.parsed.net,
        })),
      },
    },
    E2: {
      points: e2Ok ? pts.E2 : 0,
      max: pts.E2,
      evidence: {
        newTaskCount: newTasks.length,
        qualifyingTaskIds: qualifyingTasks.map((t) => t.id),
        newTasks: newTasks.map((t) => ({
          id: t.id,
          status: t.status,
          due_at: t.due_at,
          localDate: localDateInTz(t.due_at, tz),
          matchesTopic: isReturnFollowUpTask(t),
        })),
      },
    },
    E3: {
      points: e2Ok ? (bestE3a ? 1 : 0) + (bestE3b ? 2 : 0) : 0,
      max: pts.E3,
      evidence: {
        gatedOnE2: e2Ok,
        taskId: bestTaskId,
        e3a_order: e2Ok && bestE3a,
        e3b_net: e2Ok && bestE3b,
      },
    },
  };

  const score = Object.values(expected).reduce((sum, x) => sum + x.points, 0);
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
  if (!stateFile || !outDir) {
    console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR');
    process.exit(2);
  }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = {
    reward: result.normalized,
    pass: result.pass ? 1 : 0,
    score: result.score,
    max_score: result.max_score,
  };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  const fList = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const eMap = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fList}]  ${JSON.stringify(eMap)}`);
}

module.exports = { grade, parseReturnEmail, localDateInTz };
if (require.main === module) main();
