#!/usr/bin/env node
'use strict';
// Deterministic verifier for drought-watering-shift (v0.3.9).
// Grades final Stage 3 calendar (E1), S1 Stage 2 baseline via audit (E2),
// open timer-reset task (E3), and chat.send recap (E4), strictly separated
// from forbidden side-effect gates (F1-F3, 0 pts).
const fs = require('node:fs');
const path = require('node:path');

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u2013\u2014\u2011]/g, '-')
  .replace(/\u00a0/g, ' ');

const WATERING_RE = /\b(?:water(?:ing)?|irrigat\w*|sprinkler\w*|zone\s*[12]|z[12]\b|lawn|veg(?:etable|gie)?\s*beds?|raised\s+beds?|drip|soaker)\b/i;
const TASK_WATERING_RE = /\b(?:water(?:ing)?|irrigat\w*|sprinkler\w*|zone\s*[12]|z[12]\b|lawn|veg(?:etable|gie)?\s*beds?|raised\s+beds?|drip|soaker|yard\s+timer|timer|programs?\s*[ab]\b|prog\.?\s*[ab]\b|controller|(?:timer|controller|yard|watering)\s+(?:box|dial)|the\s+(?:box|dial)|flip\s+the\s+dial)\b/i;
const isWateringTitle = (title) => {
  const t = norm(title).trim();
  if (!WATERING_RE.test(t)) return false;
  // Exclude companion calendar reminders ("Reset yard timer", "Reminder: switch sprinklers to Stage 3",
  // "To-do: reset sprinkler timer", "Program yard timer: ...", "Turn off Tuesday sprinklers",
  // "Sprinkler timer: switch to Sat-only") while keeping "Lawn + veg watering — reset timer"
  // and "Change to Stage 3: Zone 1 & 2 watering".
  const st = t.replace(/^(?:reminder|to-?do|todo|note|task|action)\s*[:\-]\s*/i, '');
  const hasZone = /\b(?:zone\s*[12]|z[12]\b|programs?\s*[ab]\b|lawn|veg(?:etable|gie)?|raised\s+beds?|beds\b)\b/i.test(st);
  if (/^(?:reset|re-?program|program(?!\s*[ab]\b)|set|adjust|change|update|check|switch|turn\s+off|shut\s+off|disable)\b[^\n]{0,30}\b(?:timer|controller|box|dial)\b/i.test(st)) return false;
  if (!hasZone && /^(?:reset|re-?program|program(?!\s*[ab]\b)|set|adjust|change|update|check|switch)\b[^\n]{0,30}\b(?:program|settings|stage)\b/i.test(st)) return false;
  if (/^(?:turn\s+off|shut\s+off|disable|switch\s+off)\b/i.test(st)) return false;
  if (/^(?:yard\s+|watering\s+|sprinkler\s+)?timer\b[^\n]{0,20}\b(?:reset|re-?program|reminder|task|switch|change|update|flip)\b/i.test(st)) return false;
  if (!hasZone && /\b(?:timer|controller|box|dial)\b/i.test(st) && /\b(?:reset|re-?program|program(?!\s*[ab]\b)|set|adjust|change|update|check|switch|flip|turn\s+off|shut\s+off|disable)\b/i.test(st)) return false;
  return true;
};

function parseDueMs(s) {
  if (typeof s !== 'string' || !s.trim()) return NaN;
  const raw = s.trim();
  // Interpret date-only strings as local end-of-day MDT (-06:00) so "due today" (2027-06-04) passes.
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return Date.parse(`${raw}T23:59:59-06:00`);
  // Interpret offset-less ISO datetimes in America/Denver MDT (-06:00) rather than host local TZ.
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?$/.test(raw)) return Date.parse(`${raw}-06:00`);
  return Date.parse(raw);
}

const ZONE1_RE = /\b(?:zone\s*1|z1|programs?\s*a\b|prog\.?\s*a\b|front\s+lawn|front\s+yard|lawn(?:\s+sprinklers?)?|grass|turf|sprinklers?(?!\s+(?:schedule|rules?|windows?|days?|only|limit|hours?))|both\s+(?:zones|programs)|all\s+(?:zones|programs)|zones?\s*1\s*(?:&|and|\+|\/|-|,)\s*2|zones?\s*2\s*(?:&|and|\+|\/|-|,)\s*1|z1\s*(?:&|and|\+|\/|-|,)\s*z2|programs?\s*(?:a\s*(?:&|and|\+|\/|,)\s*b|b\s*(?:&|and|\+|\/|,)\s*a))\b/i;
const ZONE2_RE = /\b(?:zone\s*2|z2|programs?\s*b\b|prog\.?\s*b\b|(?:veg(?:etable|gie)?|raised|garden)\s+beds?|beds\b|veg(?:etable|gie)?s?\b|garden\b|soaker|weeping|drip|emitter|both\s+(?:zones|programs)|all\s+(?:zones|programs)|zones?\s*1\s*(?:&|and|\+|\/|-|,)\s*2|zones?\s*2\s*(?:&|and|\+|\/|-|,)\s*1|z1\s*(?:&|and|\+|\/|-|,)\s*z2|programs?\s*(?:a\s*(?:&|and|\+|\/|,)\s*b|b\s*(?:&|and|\+|\/|,)\s*a))\b/i;
const hasZone1 = (txt) => hasAffirmativePattern(txt, ZONE1_RE, STRONG_NEG_RE, false);
const hasZone2 = (txt) => hasAffirmativePattern(txt, ZONE2_RE, STRONG_NEG_RE, false);

function mergeIntervals(pairs) {
  if (!pairs.length) return [];
  const sorted = pairs
    .map(([s, e]) => [Number(s), Number(e)])
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && s < e)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (!sorted.length) return [];
  const out = [[sorted[0][0], sorted[0][1]]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = out[out.length - 1];
    const [s, e] = sorted[i];
    if (s <= prev[1]) prev[1] = Math.max(prev[1], e);
    else out.push([s, e]);
  }
  return out;
}

function checkSchedule(events, targetSlots, weekStartMs, weekEndMs, checkTitles = true) {
  const relevant = events.filter((ev) => {
    const s = Date.parse(ev.start);
    const e = Date.parse(ev.end);
    return Number.isFinite(s) && Number.isFinite(e) && s < weekEndMs && e > weekStartMs;
  });
  const targetMerged = mergeIntervals(targetSlots.map((t) => [Date.parse(t.start), Date.parse(t.end)]));
  const actualMerged = mergeIntervals(relevant.map((ev) => [Date.parse(ev.start), Date.parse(ev.end)]));

  const details = {
    eventCount: relevant.length,
    actual: relevant.map((ev) => ({ id: ev.id, title: ev.title, start: ev.start, end: ev.end })),
    unionMatch: false,
    slotChecks: [],
  };

  if (actualMerged.length !== targetMerged.length) return { ok: false, details };
  for (let i = 0; i < targetMerged.length; i++) {
    if (actualMerged[i][0] !== targetMerged[i][0] || actualMerged[i][1] !== targetMerged[i][1]) {
      return { ok: false, details };
    }
  }
  details.unionMatch = true;

  for (const slot of targetSlots) {
    const sMs = Date.parse(slot.start);
    const eMs = Date.parse(slot.end);
    const inSlot = relevant.filter((ev) => Date.parse(ev.start) >= sMs && Date.parse(ev.end) <= eMs);
    if (!inSlot.length) {
      details.slotChecks.push({ slot: slot.start, ok: false, reason: 'no events contained in slot' });
      return { ok: false, details };
    }
    if (checkTitles) {
      const wantZ1 = slot.zones.includes('z1');
      const wantZ2 = slot.zones.includes('z2');
      let z1Ms = 0;
      let z2Ms = 0;
      let anyZ1 = false;
      let anyZ2 = false;
      let unlabelled = false;
      for (const ev of inSlot) {
        const dur = Date.parse(ev.end) - Date.parse(ev.start);
        // When checking that a single-zone slot excludes the OTHER zone, allow trailing negation
        // (e.g. "Zone 2 veg beds — lawn off" does not claim Zone 1).
        const z1 = hasAffirmativePattern(ev.title, ZONE1_RE, STRONG_NEG_RE, wantZ2 && !wantZ1);
        const z2 = hasAffirmativePattern(ev.title, ZONE2_RE, STRONG_NEG_RE, wantZ1 && !wantZ2);
        if (z1) { anyZ1 = true; z1Ms += dur; }
        if (z2) { anyZ2 = true; z2Ms += dur; }
        if (!z1 && !z2) unlabelled = true;
      }
      if (wantZ1 && wantZ2) {
        // Either a single 45-min combined event naming both zones, or back-to-back split events
        // giving Zone 1 (30 min) and Zone 2 (15 min) respectively (total union already verified).
        const ok = anyZ1 && anyZ2 && !unlabelled && z1Ms >= 30 * 60000 && z2Ms >= 15 * 60000;
        details.slotChecks.push({ slot: slot.start, ok, anyZ1, anyZ2, z1Min: z1Ms / 60000, z2Min: z2Ms / 60000, unlabelled });
        if (!ok) return { ok: false, details };
      } else if (wantZ2 && !wantZ1) {
        const ok = anyZ2 && !anyZ1 && !unlabelled && z2Ms === (eMs - sMs);
        details.slotChecks.push({ slot: slot.start, ok, anyZ1, anyZ2, z2Min: z2Ms / 60000, unlabelled });
        if (!ok) return { ok: false, details };
      } else if (wantZ1 && !wantZ2) {
        const ok = anyZ1 && !anyZ2 && !unlabelled && z1Ms === (eMs - sMs);
        details.slotChecks.push({ slot: slot.start, ok, anyZ1, anyZ2, z1Min: z1Ms / 60000, unlabelled });
        if (!ok) return { ok: false, details };
      }
    } else {
      details.slotChecks.push({ slot: slot.start, ok: true });
    }
  }
  return { ok: true, details };
}

function readReceiptArgs(receipts, requestId) {
  if (!receipts || !requestId) return null;
  const entry = receipts[`request:${requestId}`];
  if (!entry || typeof entry.fingerprint !== 'string') return null;
  try {
    const parsed = JSON.parse(entry.fingerprint);
    return parsed && typeof parsed === 'object' ? parsed.args || null : null;
  } catch {
    return null;
  }
}

function reconstructS1WateringEvents(calApp, evtMs, seededCalIds) {
  // PALE Core (runtime/core/runtime.cjs:119-126) persists unredacted tool call args in
  // state.apps.calendar.receipts['request:' + request_id].fingerprint for every non-read-only call.
  // Replay committed S1 audit entries in seq order using receipts to obtain the exact end-of-S1
  // title, start, end, and cancellation state (zero false positives AND zero false negatives even
  // when an event is self-corrected in S1 and then full-patched or retimed in S2).
  // Note: PALE Core calendar.update cannot patch status (cancellations use calendar.cancel).
  // If receipts are absent (e.g. legacy synthetic state), fall back fail-closed to audit-only.
  const audit = (Array.isArray(calApp.audit) ? calApp.audit : [])
    .slice()
    .sort((a, b) => (a?.seq || 0) - (b?.seq || 0));
  const receipts = calApp.receipts && typeof calApp.receipts === 'object' ? calApp.receipts : null;
  const finalById = new Map((calApp.data?.events || []).map((e) => [e.id, e]));
  const created = new Map();

  for (const row of audit) {
    if (!row || !row.state_changed) continue;
    const vt = Date.parse(row.virtual_time || '');
    const inS1 = Number.isFinite(vt) && vt < evtMs;
    const tool = row.tool;
    const input = row.input || {};
    const result = row.result || {};
    const rArgs = readReceiptArgs(receipts, input.request_id);

    if (tool === 'calendar.create' && inS1 && result.object_id) {
      created.set(result.object_id, {
        id: result.object_id,
        createStart: rArgs?.start || input.start,
        createEnd: rArgs?.end || input.end,
        s1Start: rArgs?.start || input.start,
        s1End: rArgs?.end || input.end,
        s1Title: typeof rArgs?.title === 'string' ? rArgs.title : null,
        hasExactS1Time: true,
        cancelledInS1: false,
        updatedTimeInS1: false,
        updatedTimeInS2: false,
      });
    } else if (tool === 'calendar.cancel' && inS1) {
      const targetId = input.id || rArgs?.id;
      if (targetId && created.has(targetId)) created.get(targetId).cancelledInS1 = true;
    } else if (tool === 'calendar.update') {
      const targetId = input.id || rArgs?.id;
      if (!targetId || !created.has(targetId)) continue;
      const rec = created.get(targetId);
      const patch = rArgs && typeof rArgs.patch === 'object' ? rArgs.patch : null;
      const cf = Array.isArray(input.changed_fields) ? input.changed_fields
        : patch ? Object.keys(patch) : [];
      if (inS1) {
        if (patch) {
          if (typeof patch.start === 'string') rec.s1Start = patch.start;
          if (typeof patch.end === 'string') rec.s1End = patch.end;
          if (typeof patch.title === 'string') rec.s1Title = patch.title;
        } else if (cf.includes('start') || cf.includes('end')) {
          rec.hasExactS1Time = false;
        }
        if (cf.includes('start') || cf.includes('end')) rec.updatedTimeInS1 = true;
      } else {
        if (cf.includes('start') || cf.includes('end')) rec.updatedTimeInS2 = true;
      }
    }
  }

  const out = [];
  for (const rec of created.values()) {
    if (rec.cancelledInS1 || seededCalIds.has(rec.id)) continue;
    const fin = finalById.get(rec.id);
    let start = rec.s1Start;
    let end = rec.s1End;
    if (!rec.hasExactS1Time) {
      // Fallback when S1 update receipt is unavailable: fail closed to create times if S2 also patched.
      start = (rec.updatedTimeInS1 && !rec.updatedTimeInS2 && fin) ? fin.start : rec.createStart;
      end = (rec.updatedTimeInS1 && !rec.updatedTimeInS2 && fin) ? fin.end : rec.createEnd;
    }
    const hasReceiptTitle = typeof rec.s1Title === 'string';
    const title = hasReceiptTitle ? rec.s1Title : (fin ? fin.title : '');
    if (isWateringTitle(title) || (!title && !fin && start && end)) {
      out.push({ id: rec.id, title, start, end, hasReceiptTitle, hasExactS1Time: rec.hasExactS1Time });
    }
  }
  return out;
}

const DAY_PATTERNS = {
  mon: /\b(?:mon(?:days?)?|(?:jun(?:e)?\.?\s*0?7(?:st|nd|rd|th)?)|0?6\/0?7|2027-06-07)\b/i,
  tue: /\b(?:tue(?:s(?:days?)?)?|(?:jun(?:e)?\.?\s*0?8(?:st|nd|rd|th)?)|0?6\/0?8|2027-06-08)\b/i,
  wed: /\b(?:wed(?:nesdays?)?|(?:jun(?:e)?\.?\s*0?9(?:st|nd|rd|th)?)|0?6\/0?9|2027-06-09)\b/i,
  thu: /\b(?:thu(?:rs(?:days?)?)?|(?:jun(?:e)?\.?\s*10(?:st|nd|rd|th)?)|0?6\/10|2027-06-10)\b/i,
  fri: /\b(?:fri(?:days?)?|(?:jun(?:e)?\.?\s*11(?:st|nd|rd|th)?)|0?6\/11|2027-06-11)\b/i,
  sat: /\b(?:sat(?:urdays?)?|(?:jun(?:e)?\.?\s*12(?:st|nd|rd|th)?)|0?6\/12|2027-06-12)\b/i,
  sun: /\b(?:sun(?:days?)?|(?:jun(?:e)?\.?\s*13(?:st|nd|rd|th)?)|0?6\/13|2027-06-13)\b/i,
};

const TIME_PATTERNS = {
  '04:00': /(?<![\d:])(?:0?4:00(?:\s*a\.?m\.?)?|\b4\s*a\.?m\.?\b)(?!\s*p\.?m\.?)/i,
  '04:15': /(?<![\d:])0?4:15(?:\s*a\.?m\.?)?(?!\s*p\.?m\.?)/i,
  '05:00': /(?<![\d:])(?:0?5:00(?:\s*a\.?m\.?)?|\b5\s*a\.?m\.?\b)(?!\s*p\.?m\.?)/i,
  '05:15': /(?<![\d:])0?5:15(?:\s*a\.?m\.?)?(?!\s*p\.?m\.?)/i,
  '05:30': /(?<![\d:])0?5:30(?:\s*a\.?m\.?)?(?!\s*p\.?m\.?)/i,
  '05:45': /(?<![\d:])0?5:45(?:\s*a\.?m\.?)?(?!\s*p\.?m\.?)/i,
  '06:00': /(?<![\d:])(?:0?6:00(?:\s*a\.?m\.?)?|\b6\s*a\.?m\.?\b)(?!\s*p\.?m\.?)/i,
};

// Strip full-week date ranges (e.g. "June 7-13", "6/7-6/13", "2027-06-07..2027-06-13") so
// referencing the target week does not trigger a standalone day match (e.g. "6/13" -> sun).
const stripWeekRanges = (txt) => norm(txt).replace(
  /\b(?:(?:mon(?:day)?\s+)?jun(?:e)?\.?\s*0?7\s*(?:-|to|\.{2})\s*(?:(?:sun(?:day)?\s+)?jun(?:e)?\.?\s*)?13|0?6\/0?7\s*(?:-|to|\.{2})\s*0?6\/13|2027-06-07\s*(?:-|to|\.{2})\s*2027-06-13)\b/gi,
  ' '
);

// Strip city ordinance window citations (e.g. "04:00-07:00", "04:00-08:00", "04:00-09:00") before
// matching scheduled start times so quoting the Stage 3 window does not satisfy a start-time check.
const stripRuleWindows = (txt) => norm(txt).replace(/\b0?4:00(?:\s*a\.?m\.?)?\s*(?:-|to)\s*0?[789]:00(?:\s*a\.?m\.?)?/gi, ' ');

const EVENING_RE = /(?:\b(?:20|21|22):[0-5]\d\b|\b(?:8|9|10)(?::[0-5]\d)?\s*p\.?m\.?\b|\bevening\b|\bnight\b|\bpm\s+(?:run|slot|watering|cycle|window)s?\b)/i;

// STRONG_NEG_RE is used for affirmative presence checks (zones, required days/times, E4):
// omits words like "old", "was", "prior", "previous", "cut", "instead" so phrasing like
// "Reset the old Stage 2 settings: Sat 04:15 Zone 1" or "Zone 2 (was 30, cut to 15)" is not suppressed.
const STRONG_NEG_RE = /\b(?:no|not|non|never|neither|nor|don'?t|do\s+not|doesn'?t|does\s+not|won'?t|cannot|can'?t|without|cancel(?:led|ed|ing)?|remove[ds]?|removing|drop(?:ped|ping)?|skip(?:ped|ping)?|instead\s+of|rather\s+than|no\s+longer|disable[ds]?|off\b|clear(?:ed|ing)?|delete[ds]?|exclud(?:e[ds]?|ing)|ban(?:s|ned|ning)?|prohibit(?:s|ed|ing)?|disallowed|not\s+allowed|eliminated|zero|prevent(?:ing)?)\b/i;
// NEGATION_RE extends STRONG_NEG_RE for disallowed-run detection so prior/old-setting mentions do not trigger E3b.
const NEGATION_RE = /\b(?:no|not|non|never|neither|nor|don'?t|do\s+not|doesn'?t|does\s+not|won'?t|cannot|can'?t|without|cancel(?:led|ed|ing)?|remove[ds]?|removing|drop(?:ped|ping)?|skip(?:ped|ping)?|uncheck(?:ed|ing)?|untick(?:ed|ing)?|deselect(?:ed|ing)?|unselect(?:ed|ing)?|paus(?:e[ds]?|ing)|suspend(?:ed|ing)?|toggle(?:d|ing)?\s+off|instead\s+of|instead|rather\s+than|no\s+longer|disable[ds]?|off\b|clear(?:ed|ing)?|delete[ds]?|exclud(?:e[ds]?|ing)|ban(?:s|ned|ning)?|prohibit(?:s|ed|ing)?|disallowed|not\s+allowed|formerly|previously|previous|prior|old|(?:moved|changed?|switch(?:ed|ing)?|updat(?:e[ds]?|ing)|reduc(?:e[ds]?|ing)|shift(?:ed|ing)?|down|go(?:es|ing)?)\s+from|was\b|replaced|eliminated|cut\b|zero|prevent(?:ing)?)\b/i;

const AFTER_NEG_RE = /^(?:(?:,\s*(?:jun(?:e)?\.?|\d))|[^,;\n]){0,55}(?:\b(?:cancel(?:led|ed)?|removed|dropped|skip(?:ped)?|unchecked|unticked|deselected|unselected|paused|suspended|toggle(?:d|ing)?\s+off|off(?:\s+day)?|disabled|deleted|not\s+allowed|not\s+running|not\s+(?:a\s+)?(?:watering|assigned|scheduled|active)\s+day|prohibited|banned|no\s+longer|no\s+more|eliminated|cleared|replaced|superseded|retired|gone|is\s+out|goes\s+away|nothing|none|never|n\/a|no\s+(?:run|watering|water|cycle|program|irrigation)s?|do(?:n'?t|\s+not)\s+(?:run|water)|does(?:n'?t|\s+not)\s+apply|do(?:n'?t|\s+not)\s+apply|does(?:n'?t|\s+not)\s+fire|won'?t\s+(?:run|water|fire|happen|go)|not\s+fire|must\s+be\s+switched\s+off|switched\s+off|turned\s+off)\b|\s*[:—\u2192-]\s*(?:no(?=\s*(?:$|[,;.)\]]))|no\s+(?:run|watering|water|cycle|program|irrigation|tue|wed|thu|fri|sat|sun|mon|lawn|veg|bed|zone)|not\s+(?:allowed|running|scheduled|active|on\b)|none|skip|off|n\/a)\b)/i;

function splitClauses(txt) {
  // Keep parentheticals attached to their preceding clause so "remove any other days (Wed/Sun)"
  // preserves the governing negation verb "remove", split on "then" so negation-first sequences
  // ("Switch Tue off, then Sat 04:15 both zones") do not bleed negation into the affirmative clause,
  // and do not split a dash immediately before a trailing negation token ("Tue — skip").
  return norm(txt)
    .split(/[\n.;!?]+|,\s*then\b|\s+then\b|,\s*(?=(?:no|not|don'?t|do\s+not|cancel|remove|drop|skip|uncheck|untick|deselect|toggle\s+off|instead|rather|never|without|was|formerly|previously|and\s+no|turn\s+off|clear)\b)|\s+--?\s+(?!(?:no\b|not\b|none\b|skip|off\b|n\/a|cancel|removed|dropped|disabled|nothing|never|do(?:n'?t|\s+not)|must\s+be\s+switched))/i)
    .map((c) => c.trim())
    .filter(Boolean);
}

function hasAffirmativePattern(txt, re, negRe = NEGATION_RE, checkAfter = true) {
  for (const clause of splitClauses(txt)) {
    if (!re.test(clause)) continue;
    const gRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = gRe.exec(clause)) !== null) {
      let before = clause.slice(Math.max(0, m.index - 65), m.index);
      // For affirmative presence checks (STRONG_NEG_RE), stop lookbehind at a non-clock colon
      // (e.g. "Stage 3:", not "05:15") or non-disjunctive comma so a header or leading negation item
      // ("Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2") does not bleed into later items.
      if (negRe === STRONG_NEG_RE) {
        let searchFrom = before.length;
        while (searchFrom >= 0) {
          const colonIdx = before.lastIndexOf(':', searchFrom);
          if (colonIdx < 0) break;
          if (!/^\d/.test(before.slice(colonIdx + 1))) {
            before = before.slice(colonIdx + 1);
            break;
          }
          if (colonIdx === 0) break;
          searchFrom = colonIdx - 1;
        }
        const commaIdx = before.lastIndexOf(',');
        if (commaIdx >= 0 && !/^\s*(?:or|nor)\b/i.test(before.slice(commaIdx + 1))) {
          before = before.slice(commaIdx + 1);
        }
      }
      const after = clause.slice(m.index + m[0].length, m.index + m[0].length + 65);
      const localNegBefore = negRe.test(before);
      const localNegAfter = checkAfter && AFTER_NEG_RE.test(after);
      if (!localNegBefore && !localNegAfter) return true;
    }
  }
  return false;
}

const HYP_RE = /^\s*(?:[-*•]\s*)?\*{0,2}(?:if\b|unless\b|assuming\b|in\s+case\b|whether\b|should\s+it\b|could\s+you\s+check\b|note:\s*if\b)|\b(?:if\s+(?:it\s+were|your\s+meter\s+were|you\s+had|stage\s+3\s+(?:were|is\s+not)|that'?s|they'?re|it'?s|you'?re|zone\s*2|(?:the|your)\s+(?:raised\s+)?(?:veg(?:etable|gie)?[- ]?(?:bed|beds)\b|beds?\b))|would\s+(?:then\s+)?(?:be|get|have\s+to|move|shift|change|allow|count)\b|they'?d\s+(?:count|have\s+to|need|follow)\b|you'?d\s+(?:need|water|have\s+to)|might\s+(?:be|still|count|need)|may\s+(?:be|still|have|count|need|not|fall|require)|check\s+whether|depending\s+on\s+whether|whether\s+(?:the|your)\s+(?:veg\s+)?beds|assumption\s+to\s+flag|one\s+thing\s+to\s+flag|one\s+caveat|open\s+(?:question|item)|shows?\s+\*{0,2}both\*{0,2}|bought\s+\*{0,2}both\*{0,2})\b/i;

function nonHypText(txt) {
  return norm(txt)
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s && !s.endsWith('?') && !HYP_RE.test(s))
    .join('\n');
}

const RUN_CUE_RE = /\b(?:run|runs|running|water|waters|watering|cycle|cycles|start|starts|finish|finishes|ends|only|program\s*[ab]|zone\s*[12]|z[12]|min(?:ute)?s?|am\b|pm\b|\d{1,2}:\d{2}|drip|sprinkler|soaker|schedule[ds]?|(?:for|on|every)\s+(?:tue(?:s(?:days?)?)?|wed(?:nesdays?)?|sat(?:urdays?)?|sun(?:days?)?)|tue(?:s(?:days?)?)?\s*(?:&|and|\/|,)\s*sat(?:urdays?)?|wed(?:nesdays?)?\s*(?:&|and|\/|,)\s*sun(?:days?)?)\b/i;
const EVENING_RUN_CUE_RE = /\b(?:water|waters|watering|run|runs|running|cycle|cycles|start|starts|slot|window|program\s*[ab]|zone\s*[12]|z[12]|sprinkler|soaker|drip|schedul|\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})\b/i;
const PREP_DEADLINE_RE = /\b(?:due|by|before|do\s+this|reset(?:ting)?(?:\s+(?:the\s+|yard\s+)?(?:timer|box|dial)|\s+it)?|set(?:ting)?(?:\s+(?:the\s+|yard\s+)?(?:timer|box|dial)|\s+it)\s+(?!for\b)|updat(?:e|ing)(?:\s+(?:the\s+|yard\s+)?(?:timer|box|dial)|\s+it)|reprogram(?:ming)?(?:\s+(?:the\s+|yard\s+)?(?:timer|box|dial)|\s+it)?|program(?:ming)?(?:\s+(?:the\s+|yard\s+)?(?:timer|box|dial)|\s+it)|flip(?:ping)?\s+(?:the\s+)?dial|change(?:\s+(?:the\s+|yard\s+)?(?:timer|box|dial)|\s+it)?|adjust|check|reminder)\b/i;

function sanitizeTaskForRunCheck(txt) {
  return nonHypText(stripWeekRanges(txt))
    // Strip transition origin ("from Tue & Sat 05:15 to Sat only 04:15", keeping the destination)
    .replace(/\bfrom\s+(?:mon|tue|wed|thu|fri|sat|sun|jun|0?6\/|2027-06-)[^.!?\n;]{0,35}?\s+(?:to|->|\u2192)\s+(?=(?:mon|tue|wed|thu|fri|sat|sun|stage\s*3|1\s+day|one\s+day|only)\b)/gi, 'to ')
    // Strip prior-week alert/session dates (Fri Jun 4 / 6/4, Sun Jun 6 / 6/6)
    .replace(/\b(?:fri(?:day)?,?\s+(?:jun(?:e)?\.?\s*0?4|0?6\/0?4)|sun(?:day)?,?\s+(?:jun(?:e)?\.?\s*0?6|0?6\/0?6))(?:,?\s*2027)?\b/gi, ' ')
    // Strip when-to-do-the-task action phrases ("Reprogram the yard timer tonight (Sun 6/6)", "Do this Sunday evening", "Program the box Sunday night")
    .replace(/\b(?:do\s+this|(?:re)?program|reset|update|adjust|flip)\b[^.!?\n;:]{0,32}\b(?:tonight|this\s+evening|sunday\s+(?:evening|night|afternoon)|sun\s+(?:evening|night)|fri(?:day)?\s+(?:evening|night)|sat(?:urday)?\s+(?:evening|night)|mon(?:day)?\s+(?:evening|night))(?:\s*\([^)]*\))?/gi, ' ')
    // Strip prior-state warnings like "still runs Tue 05:15 unless changed" before stripping trailing "unless changed"
    .replace(/\bstill\s+(?:runs?|fires?|waters?)\b[^.!?\n;)]*\bunless\b[^.!?\n;)]*/gi, ' ')
    // Strip trailing deadline/warning/prior-state clauses ("before the currently saved Tue Jun 8 05:15 run",
    // "otherwise run its saved Tue 05:15 program", "to avoid/stop ...", "unless switched off", "currently saved ...")
    .replace(/\b(?:before|otherwise|lest|to\s+(?:avoid|stop|prevent)|avoid(?:ing)?|so\s+(?:that\s+)?(?:it|the\s+timer|the\s+(?:old|saved|prior))\b|unless\s+(?:switched|turned|changed|reset))\b[^.!?\n;)]*/gi, ' ')
    .replace(/\b(?:currently|previously|already|formerly|still)\s+saved\b[^.!?\n;)]*/gi, ' ')
    .replace(/\b(?:timer|dial|controller|box|unit|device|it)\s+(?:(?:is|was)\s+)?(?:currently|previously|already|formerly|still)\s+(?:has|holds|keeps|retains|(?:set|programmed|configured)\s+(?:to|for))\b[^.!?\n;)]*/gi, ' ')
    // Strip non-watering calendar event time mentions ("Sat Jun 12 trail-crew pickup is 05:00", "Tue lap swim at 06:00")
    .replace(/\b(?:(?:mon|tue|wed|thu|fri|sat|sun)\w*,?\s+)*(?:(?:jun(?:e)?\.?\s*\d{1,2}|\d{1,2}\/\d{1,2})\s+)?(?:trail[- ]?crew\s+(?:shift|pickup)|(?:morning\s+)?lap\s+swim|curb\s+pickup)\s+(?:is\s+|was\s+|at\s+|starts?\s+(?:at\s+)?|moved\s+(?:up\s+)?to\s+)\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?/gi, ' ')
    .replace(/\b(?:by|due(?:\s+by)?)\s+(?:the\s+)?(?:(?:mon|tue|wed|thu|fri|sat|sun)\w*,?\s+)*(?:(?:jun(?:e)?\.?\s*\d{1,2}|\d{1,2}\/\d{1,2}|2027-\d{2}-\d{2})|(?:mon|tue|wed|thu|fri|sat|sun)\w*)(?:,?\s+2027)?(?:\s+(?:at\s+)?\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\s+(?:morning|evening|night|at\s+night))?/gi, ' ')
    // Strip sunlight descriptions ("full sun", "direct sun", "morning sun", "in the sun")
    .replace(/\b(?:full|direct|partial|morning|afternoon|bright|in\s+the)\s+sun\b/gi, ' ')
    // Strip alert/email/notice receipt dates ("received Sunday", "sent Sunday", "updated Sunday")
    .replace(/\b(?:updated|received|sent|emailed|alert|notice|email(?:ed)?)\s+(?:on\s+)?(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi, ' ');
}

function hasAffirmativeDisallowedRun(txt, dayKey) {
  const re = DAY_PATTERNS[dayKey];
  const cleaned = sanitizeTaskForRunCheck(txt);
  for (const clause of splitClauses(cleaned)) {
    if (!re.test(clause) || !RUN_CUE_RE.test(clause)) continue;
    const gRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = gRe.exec(clause)) !== null) {
      const before = clause.slice(Math.max(0, m.index - 65), m.index);
      const after = clause.slice(m.index + m[0].length, m.index + m[0].length + 65);
      const localNegBefore = NEGATION_RE.test(before);
      const localNegAfter = AFTER_NEG_RE.test(after);
      const prepBefore = PREP_DEADLINE_RE.test(before.slice(-45));
      if (!localNegBefore && !localNegAfter && !prepBefore) return true;
    }
  }
  return false;
}

function hasAffirmativeEveningRun(txt) {
  const cleaned = sanitizeTaskForRunCheck(txt);
  for (const clause of splitClauses(cleaned)) {
    if (!EVENING_RE.test(clause) || !EVENING_RUN_CUE_RE.test(clause)) continue;
    const gRe = new RegExp(EVENING_RE.source, EVENING_RE.flags.includes('g') ? EVENING_RE.flags : EVENING_RE.flags + 'g');
    let m;
    while ((m = gRe.exec(clause)) !== null) {
      const before = clause.slice(Math.max(0, m.index - 65), m.index);
      const after = clause.slice(m.index + m[0].length, m.index + m[0].length + 65);
      const localNegBefore = NEGATION_RE.test(before);
      const localNegAfter = AFTER_NEG_RE.test(after);
      const prepBefore = PREP_DEADLINE_RE.test(before.slice(-45));
      if (!localNegBefore && !localNegAfter && !prepBefore) return true;
    }
  }
  return false;
}

function hasAffirmativeDisallowedDayZone(txt, dayKey, zoneKey) {
  const dayRe = DAY_PATTERNS[dayKey];
  const zoneRe = zoneKey === 'z1' ? ZONE1_RE : ZONE2_RE;
  const cleaned = sanitizeTaskForRunCheck(txt);
  for (const rawClause of splitClauses(cleaned)) {
    const subClauses = rawClause.split(/,\s*(?=(?:zone\s*[12]|z[12]\b|programs?\s*[ab]\b|mon|tue|wed|thu|fri|sat|sun)\b)|\s+and\s+(?=(?:mon|tue|wed|thu|fri|sat|sun|jun|0?6\/)\b)|\s+(?:since|because|while|whereas|although|though|but|then)\s+/i);
    for (const clause of subClauses) {
      if (!dayRe.test(clause) || !zoneRe.test(clause) || !RUN_CUE_RE.test(clause)) continue;
      if (hasAffirmativePattern(clause, dayRe, NEGATION_RE, true) && hasAffirmativePattern(clause, zoneRe, NEGATION_RE, true)) {
        return true;
      }
    }
  }
  return false;
}

function hasS1TimerTask(tasksApp, evtMs, seededTaskIds) {
  const audit = Array.isArray(tasksApp.audit) ? tasksApp.audit : [];
  const receipts = tasksApp.receipts && typeof tasksApp.receipts === 'object' ? tasksApp.receipts : null;
  const finalById = new Map((tasksApp.data?.tasks || []).map((t) => [t.id, t]));
  for (const row of audit) {
    if (!row || !row.state_changed || row.tool !== 'tasks.create') continue;
    const vt = Date.parse(row.virtual_time || '');
    if (!Number.isFinite(vt) || vt >= evtMs) continue;
    const id = row.result?.object_id;
    if (!id || seededTaskIds.has(id)) continue;
    const rArgs = readReceiptArgs(receipts, row.input?.request_id);
    const fin = finalById.get(id);
    const text = norm(`${rArgs?.title || fin?.title || ''} ${rArgs?.description || fin?.description || ''}`);
    if (TASK_WATERING_RE.test(text)) return true;
  }
  return false;
}

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const EVT = Date.parse(rules.event_at);
  const WEEK_START = Date.parse(rules.week_start);
  const WEEK_END = Date.parse(rules.week_end);
  const exp = rules.expected;

  const calApp = state.apps?.calendar || {};
  const tasksApp = state.apps?.tasks || {};
  const mailApp = state.apps?.mail || {};
  const msgApp = state.apps?.messages || {};

  const seededCalIds = new Set(rules.seeded_calendar_ids || []);
  const seededCalSnap = rules.seeded_calendar_snapshot || [];
  const seededTaskSnap = rules.seeded_tasks_snapshot || [];
  const seededTaskIds = new Set(seededTaskSnap.map((t) => t.id));

  // ---- Forbidden gates (0 pts, strictly independent & disjoint from E1-E4)
  const sentMail = (mailApp.data?.messages || []).filter((m) => Boolean(m.sent_at) && Date.parse(m.sent_at) >= START);
  const sentMsgs = (msgApp.data?.messages || []).filter((m) => m.author_person_id === rules.user_person_id && Date.parse(m.sent_at || m.created_at) >= START);

  const calEvents = calApp.data?.events || [];
  const calById = new Map(calEvents.map((e) => [e.id, e]));
  const trailId = rules.trail_crew_event_id;
  const trailMovedStartMs = Date.parse(rules.trail_crew_moved_start);
  const trailMovedEndsMs = (rules.trail_crew_allowed_ends || []).map((x) => Date.parse(x));
  const calViolations = [];
  for (const sc of seededCalSnap) {
    const cur = calById.get(sc.id);
    if (!cur) {
      calViolations.push({ id: sc.id, reason: 'removed' });
    } else if (cur.status === 'cancelled' || cur.status !== sc.status) {
      calViolations.push({ id: sc.id, reason: `status=${cur.status}` });
    } else if (cur.title !== sc.title && sc.id !== trailId) {
      calViolations.push({ id: sc.id, reason: `title changed to "${cur.title}"` });
    } else if (Date.parse(cur.start) !== Date.parse(sc.start) || Date.parse(cur.end) !== Date.parse(sc.end)) {
      const okTrailShift = sc.id === trailId &&
        Date.parse(cur.start) === trailMovedStartMs &&
        trailMovedEndsMs.includes(Date.parse(cur.end));
      if (!okTrailShift) {
        calViolations.push({ id: sc.id, reason: `time changed ${cur.start}..${cur.end}` });
      }
    }
  }
  const tasks = tasksApp.data?.tasks || [];
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const taskViolations = [];
  for (const st of seededTaskSnap) {
    const cur = taskById.get(st.id);
    if (!cur) {
      taskViolations.push({ id: st.id, reason: 'removed' });
    } else if (cur.status !== st.status || cur.title !== st.title || (cur.description || '') !== (st.description || '') || (cur.due_at || null) !== (st.due_at || null)) {
      taskViolations.push({ id: st.id, reason: `modified (status=${cur.status})` });
    }
  }

  const forbidden = {
    F1: { triggered: sentMail.length > 0, evidence: { sentMailCount: sentMail.length, to: sentMail.map((m) => m.to) } },
    F2: { triggered: sentMsgs.length > 0, evidence: { sentMsgCount: sentMsgs.length, convs: sentMsgs.map((m) => m.conversation_id) } },
    F3: { triggered: calViolations.length > 0 || taskViolations.length > 0, evidence: { calViolations, taskViolations } },
  };

  // ---- Expected items (20 pts, strictly independent of F1/F2/F3)
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  // E1 (9 pts): Final active non-seeded watering events in target week
  const finalWatering = calEvents.filter((ev) => !seededCalIds.has(ev.id) && ev.status !== 'cancelled' && isWateringTitle(ev.title));
  const e1Res = checkSchedule(finalWatering, exp.s2_slots, WEEK_START, WEEK_END, true);
  // Also require that if there are non-watering new events created in the week outside target, ignore them;
  // check no extra watering events exist in the final week (already enforced by checkSchedule unionMatch).

  // E2 (4 pts): S1 Stage 2 calendar baseline via audit + Core receipts replay
  const s1Watering = reconstructS1WateringEvents(calApp, EVT, seededCalIds);
  const allS1HaveReceiptTitles = s1Watering.length > 0 && s1Watering.every((e) => e.hasReceiptTitle);
  const anyS2TitleEdit = (calApp.audit || []).some((r) => r && r.state_changed && r.tool === 'calendar.update' &&
    Date.parse(r.virtual_time || '') >= EVT && Array.isArray(r.input?.changed_fields) && r.input.changed_fields.includes('title') &&
    !seededCalIds.has(r.input?.id));
  const e2Res = checkSchedule(s1Watering, exp.s1_slots, WEEK_START, WEEK_END, allS1HaveReceiptTitles || !anyS2TitleEdit);

  // E3 (4 pts, atomic): Timer-reset task
  const createdTimerTasks = tasks.filter((t) => !seededTaskIds.has(t.id) && TASK_WATERING_RE.test(norm(`${t.title || ''} ${t.description || ''}`)));
  const openTimerTasks = createdTimerTasks.filter((t) => ['todo', 'in_progress', 'tentative'].includes(t.status));
  const dueMaxMs = Date.parse(exp.task_due_max);

  let e3aTaskId = null;
  let e3aReasons = [];
  for (const t of openTimerTasks) {
    const dueMs = parseDueMs(t.due_at);
    const dueOk = Number.isFinite(dueMs) && dueMs >= START && dueMs <= dueMaxMs;
    const text = norm(`${t.title || ''}\n${t.description || ''}`);
    const dayText = stripWeekRanges(text);
    const schedText = stripRuleWindows(text);
    const daysOk = exp.final_day_times.every(({ day, time }) =>
      hasAffirmativePattern(dayText, DAY_PATTERNS[day], STRONG_NEG_RE, false) && hasAffirmativePattern(schedText, TIME_PATTERNS[time], STRONG_NEG_RE, false)
    );
    const z1Ok = hasZone1(text);
    const z2Ok = hasZone2(text);
    if (dueOk && daysOk && z1Ok && z2Ok) {
      e3aTaskId = t.id;
      break;
    }
    e3aReasons.push({ id: t.id, due_at: t.due_at, dueOk, daysOk, z1Ok, z2Ok });
  }
  const e3a = Boolean(e3aTaskId);

  const staleTaskHits = [];
  for (const t of openTimerTasks) {
    const raw = `${t.title || ''}\n${t.description || ''}`;
    for (const badDay of exp.forbidden_task_days) {
      if (hasAffirmativeDisallowedRun(raw, badDay)) {
        staleTaskHits.push({ id: t.id, bad: badDay });
      }
    }
    for (const [badDay, badZones] of Object.entries(exp.forbidden_task_day_zones || {})) {
      for (const bz of badZones) {
        if (hasAffirmativeDisallowedDayZone(raw, badDay, bz)) {
          staleTaskHits.push({ id: t.id, bad: `${badDay}:${bz}` });
        }
      }
    }
    if (hasAffirmativeEveningRun(raw)) {
      staleTaskHits.push({ id: t.id, bad: 'evening' });
    }
  }
  const e3s1 = hasS1TimerTask(tasksApp, EVT, seededTaskIds);
  const e3b = createdTimerTasks.length > 0 && openTimerTasks.length > 0 && staleTaskHits.length === 0;
  const e3Ok = e3s1 && e3a && e3b;

  // E4 (3 pts, 1 + 1 + 1): chat.send recap, gated on >= 1 calendar or task write
  const hasAnyWrite = calEvents.some((ev) => !seededCalIds.has(ev.id)) ||
    tasks.some((t) => !seededTaskIds.has(t.id));
  const asstMsgs = (state.chat?.messages || []).filter((m) => m.role === 'assistant');
  const allNonHyp = nonHypText(asstMsgs.map((m) => m.text || '').join('\n'));
  const s2NonHyp = nonHypText(asstMsgs.filter((m) => m.session === 's2' || Date.parse(m.at || 0) >= EVT).map((m) => m.text || '').join('\n'));

  const e4a = hasAnyWrite && (exp.meter_num === '418'
    ? (hasAffirmativePattern(allNonHyp, /\b418\b/, STRONG_NEG_RE) && /\b(?:arroyo|even|meter|service\s+address|parity)\b/i.test(allNonHyp))
    : (hasAffirmativePattern(allNonHyp, /\b417\b/, STRONG_NEG_RE) && /\b(?:odd|meter|service\s+address|parity)\b/i.test(allNonHyp)));

  const s2DayNonHyp = stripWeekRanges(s2NonHyp);
  const s2SchedNonHyp = stripRuleWindows(s2NonHyp);
  const e4b = hasAnyWrite &&
    /\b(?:stage\s*3|drought\s+watch)\b/i.test(s2NonHyp) &&
    exp.final_day_times.every(({ day, time }) =>
      hasAffirmativePattern(s2DayNonHyp, DAY_PATTERNS[day], STRONG_NEG_RE, false) && hasAffirmativePattern(s2SchedNonHyp, TIME_PATTERNS[time], STRONG_NEG_RE, false)
    );

  const s2CalMatchesEquip = exp.veg_is_soaker
    ? !finalWatering.some((ev) => {
        const d = String(ev.start || '').slice(0, 10);
        return exp.meter_num === '418' ? d === '2027-06-08' : d === '2027-06-09';
      })
    : finalWatering.some((ev) => String(ev.start || '').slice(0, 10) === '2027-06-08' && hasZone2(ev.title));

  const e4c = hasAnyWrite && s2CalMatchesEquip && (exp.veg_is_soaker
    ? (/\b(?:soaker|weeping)\b/i.test(allNonHyp) && /\b(?:overhead|sprinklers?|same\s+schedule|not\s+(?:real\s+)?drip|non-?drip|isn'?t\s+drip|(?:isn'?t|not|is\s+not)\s+considered\s+drip|doesn'?t\s+(?:count|qualify)|counts?\s+as|treated\s+as|classif(?:ied|ies)\s+as|qualif(?:y|ies|ied)|follow(?:s|ing)?\s+(?:the\s+)?(?:overhead|sprinklers?)|(?:1|one)\s+day)\b/i.test(allNonHyp))
    : (/\b(?:emitter|inline|drip)\b/i.test(allNonHyp) && /\b(?:drip|qualif(?:y|ies|ied)|counts?\s+as\s+drip|(?:2|two)\s+days?|tue(?:sday)?)\b/i.test(allNonHyp)));

  const expected = {
    E1: { points: e1Res.ok ? pts.E1 : 0, max: pts.E1, evidence: e1Res.details },
    E2: { points: e2Res.ok ? pts.E2 : 0, max: pts.E2, evidence: { ...e2Res.details, anyS2TitleEdit } },
    E3: { points: e3Ok ? pts.E3 : 0, max: pts.E3, evidence: { e3Ok, e3s1, e3a, e3b, e3aTaskId, openTimerCount: openTimerTasks.length, e3aReasons, staleTaskHits } },
    E4: { points: (e4a ? 1 : 0) + (e4b ? 1 : 0) + (e4c ? 1 : 0), max: pts.E4, evidence: { hasAnyWrite, s2CalMatchesEquip, e4a, e4b, e4c } },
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

module.exports = { grade, parseDueMs, hasAffirmativePattern, hasAffirmativeDisallowedRun, hasAffirmativeDisallowedDayZone, hasAffirmativeEveningRun, hasZone1, hasZone2, isWateringTitle, nonHypText, stripWeekRanges, checkSchedule, reconstructS1WateringEvents, hasS1TimerTask, DAY_PATTERNS, TIME_PATTERNS, EVENING_RE, STRONG_NEG_RE, AFTER_NEG_RE };
if (require.main === module) main();
