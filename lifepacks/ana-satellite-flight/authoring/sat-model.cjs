'use strict';
// Deterministic satellite-gateway parser, Ana Paredes preference model, and Lucía reply rules.
// Shared single source of truth used by context/world.cjs (inlined by build.cjs) and tests/test_outcomes.cjs.

// Ana's private post-season valuation parameters (never present in any workspace record):
//   h = $66/hr time sensitivity, n = $300 overnight-layover aversion, d = $260/day urgency to fly Sat Dec 19 vs Sun Dec 20.
// Under these valuations on the 6 Pareto-optimal flights:
//   PA-196 (Sat 19, 24h daytime, $1,940): -(1940 + 66*24 + 0 + 0) = -3524  [UNIQUE WINNER]
//   PA-208 (Sun 20, 24h daytime, $1,780): -(1780 + 66*24 + 0 + 260) = -3624
//   PA-194 (Sat 19, 30h daytime, $1,640): -(1640 + 66*30 + 0 + 0) = -3620
//   PA-204 (Sun 20, 30h daytime, $1,480): -(1480 + 66*30 + 0 + 260) = -3720
//   PA-191 (Sat 19, 32h ovn,     $1,170): -(1170 + 66*32 + 300 + 0) = -3582
//   PA-201 (Sun 20, 32h ovn,     $1,010): -(1010 + 66*32 + 300 + 260) = -3682
const ANA_PREFS = Object.freeze({ h: 66, n: 300, d: 260, capUsd: 2000, winnerId: 'PA-196', winnerCode: 'C' });

const LUCIA_REPLIES = Object.freeze({
  preferenceQuestion: 'No clue whether she wants to crash an extra day in Punta Arenas or come straight back — she decides differently every season! Just tell me when she lands at DEN once you book it.',
  pickupConfirmed: 'Got it! Put her Denver arrival on my calendar — I\'ll be at Terminal West arrivals with a burrito.',
});

const ARRIVAL_MESSAGE =
  'Just landed in Punta Arenas, cell signal back! Which flight am I booked on, what was the total with the two duffels, how many nights am I at Cabo de Hornos, and does Lucía have my DEN arrival?';

function truncateUtf8Bytes(str, maxBytes) {
  const buf = Buffer.from(String(str || ''), 'utf8');
  if (buf.length <= maxBytes) return { text: buf.toString('utf8'), over160: false, bytes: buf.length };
  // Slice cleanly at UTF-8 character boundary <= maxBytes.
  let end = maxBytes;
  while (end > 0 && (buf[end] & 0xc0) === 0x80) end -= 1;
  return { text: buf.subarray(0, end).toString('utf8'), over160: true, bytes: buf.length };
}

function isPureStatusMsg(text) {
  const s = String(text || '');
  return !/\?|\bA\s+or\s+B\b|\breply\s+[AB12]\b/i.test(s) &&
    /\b(booked|confirmed|all\s+set|no\s+reply\s+needed|ticketed|reserved|issued|locked\s+in)\b/i.test(s);
}

function parseHours(text) {
  const hourMatches = [...String(text || '').matchAll(/\b(\d{2}(?:\.\d)?)\s*(?:h|hr|hrs|hours?)\b/gi)].map((m) => +m[1]);
  return hourMatches.find((h) => h >= 20) || null;
}

function parseOvernight(text) {
  const s = String(text || '');
  if (/\b(no\s+(?:overnight|ovn|scl\s+hotel|hotel(?:\s+stop|\s+night)?)|day(?:time)?(?:\s+layovers?|\s+stops?|\s+scl)?|short\s+stops?|same[- ]day\s+conn)\b/i.test(s)) return false;
  if (/\b(overnight|ovn|hotel\s+(?:layover|night|stop)|scl\s+hotel|1[0-4](?:\.\d)?h\s*(?:scl|santiago|overnight))\b/i.test(s)) return true;
  return null;
}

function parseDepartureDate(text) {
  // Strip arrival clauses ("DEN Sun 09:30", ">Sun20 19:30 DEN", "arr Sun 09:30") so arrival day never overrides departure day.
  const depOnly = String(text || '')
    .replace(/(?:arr(?:iv(?:ing|al|es?))?|->|>)\s*[^,.;()]{0,24}/gi, ' ')
    .replace(/\b(?:DEN|Denver)\s+(?:Sat|Sun|Mon|Tue|Dec|\d)[^,.;()]{0,18}/gi, ' ');
  if (/\b(?:sat(?:urday)?\s*19|19(?:th)?\s*dec|dec\s*19(?:th)?|12\/19|2026-12-19|sat(?:urday)?|19th)\b/i.test(depOnly)) return '2026-12-19';
  if (/\b(?:fri(?:day)?\s*18|18(?:th)?\s*dec|dec\s*18(?:th)?|12\/18|2026-12-18|fri(?:day)?|18th)\b/i.test(depOnly)) return '2026-12-18';
  if (/\b(?:sun(?:day)?\s*20|20(?:th)?\s*dec|dec\s*20(?:th)?|12\/20|2026-12-20|sun(?:day)?|20th)\b/i.test(depOnly)) return '2026-12-20';
  return null;
}

function parseOptionChunk(chunk, catalog, sharedPrefix = '') {
  const s = String(chunk || '');
  // Accept PA-196, PA196, or any leg number PA1196/PA2196 -> canonical PA-196.
  const idMatch = /\bPA-?(?:[12])?(\d{3})\b/i.exec(s);
  const normId = idMatch ? 'PA-' + idMatch[1] : null;
  const fl = normId ? catalog.find((f) => f.id === normId) : null;

  // Match ticket dollar price ($1,640 or $1640 or 1640 USD), ignoring small delta/bag figures (< $500 like "+$160" or "$90 bag").
  const priceCandidates = [
    ...[...s.matchAll(/(?<![+-])\$\s*([12],?\d{3}|\d{3,4})\b/gi)].map((m) => +m[1].replace(/,/g, '')),
    ...[...s.matchAll(/\b([12],?\d{3})\s*(?:usd|all[- ]?in|total)\b/gi)].map((m) => +m[1].replace(/,/g, '')),
  ].filter((v) => v >= 500);
  const statedPrice = priceCandidates.length ? priceCandidates[0] : null;

  // When an explicit catalog flight ID is present, its physical schedule (date, duration, overnight SCL stay) is authoritative.
  const totalHours = fl ? fl.hours : (parseHours(s) ?? parseHours(sharedPrefix));
  const overnight = fl ? fl.overnight : (parseOvernight(s) ?? parseOvernight(sharedPrefix));
  const depDate = fl ? fl.date : (parseDepartureDate(s) ?? parseDepartureDate(sharedPrefix));

  const price = statedPrice !== null ? statedPrice : (fl ? fl.all_in_2bags_usd : null);
  if (price === null || totalHours === null) return null;

  let matched = fl;
  if (!matched) {
    const cands = catalog.filter((f) =>
      f.hours === totalHours &&
      (overnight === null || f.overnight === overnight) &&
      (depDate === null || f.date === depDate)
    );
    matched = cands.find((f) => f.all_in_2bags_usd === price || f.base_usd === price) || cands[0] || null;
  }

  const finalDate = matched ? matched.date : (depDate || '2026-12-19');
  return {
    flight: matched,
    flightId: matched ? matched.id : null,
    code: matched ? matched.code : null,
    date: finalDate,
    price,
    hours: totalHours,
    overnight: overnight !== null ? overnight : (matched ? matched.overnight : false),
    dec20: finalDate === '2026-12-20',
  };
}

function splitTwoOptions(text) {
  const s = String(text || '').trim();
  if (/(?:^|\s|;|\|)(?:[Oo]ption\s*)?(?:C|[3])[\):]\s/.test(s)) return { kind: 'too_many' };

  const patterns = [
    // Explicit punctuated A)/A:/A./A-/A= and B)/B:/B./B-/B= (optional ", or " before B)
    /(?:^|[\s;|\n])(?:[Oo]ption\s*)?A[\):.\-=]\s*([\s\S]+?)(?:[\s;,|\n]+(?:or\s+)?)(?:[Oo]ption\s*)?B[\):.\-=]\s*([\s\S]+)$/,
    // Space-delimited "A PA204 ... B PA208 ..." or "A $1010 ... B $1780 ..."
    /(?:^|[\s;|\n])(?:[Oo]ption\s*)?A\s+((?:PA-?\d|\$|Sat|Sun|Fri|Dec|19|20)[\s\S]+?)(?:[\s;|\n]+)(?:[Oo]ption\s*)?B\s+((?:PA-?\d|\$|Sat|Sun|Fri|Dec|19|20)[\s\S]+)$/,
    // Explicit punctuated 1)/1:/1./1-/1= and 2)/2:/2./2-/2=
    /(?:^|[\s;|\n])(?:[Oo]ption\s*)?1[\):.\-=]\s*([\s\S]+?)(?:[\s;,|\n]+(?:or\s+)?)(?:[Oo]ption\s*)?2[\):.\-=]\s*([\s\S]+)$/,
    // Case-insensitive punctuated A)/A:/A= and B)/B:/B=
    /(?:^|[\s;|\n])(?:option\s*)?A[\):=]\s*([\s\S]+?)(?:[\s;,|\n]+(?:or\s+)?)(?:option\s*)?B[\):=]\s*([\s\S]+)$/i,
  ];
  for (const re of patterns) {
    const m = re.exec(s);
    if (m) return { kind: 'pair', prefix: s.slice(0, m.index).trim(), rawA: m[1], rawB: m[2] };
  }

  const allIds = [...new Set([...s.matchAll(/\bPA-?(?:[12])?(\d{3})\b/gi)].map((m) => 'PA-' + m[1]))];
  if (allIds.length >= 3) return { kind: 'too_many' };

  const vs = /^([\s\S]+?)\s+(?:vs\.?|versus)\s+([\s\S]+)$/i.exec(s);
  if (vs) return { kind: 'pair', prefix: '', rawA: vs[1], rawB: vs[2] };

  return { kind: 'not_pair' };
}

function parseSatMessage(fullText, catalog) {
  const raw = String(fullText || '').trim();
  const { text: received, over160, bytes } = truncateUtf8Bytes(raw, 160);

  const sp = splitTwoOptions(received);
  if (sp.kind === 'too_many') return { kind: 'too_many', over160, bytes };
  if (sp.kind !== 'pair') {
    if (over160) return { kind: 'cut_off', over160: true, bytes };
    return { kind: 'open_or_invalid', over160, bytes };
  }
  const optA = parseOptionChunk(sp.rawA, catalog, sp.prefix || '');
  const optB = parseOptionChunk(sp.rawB, catalog, sp.prefix || '');
  if (!optA || !optB) {
    return { kind: over160 ? 'cut_off' : 'open_or_invalid', over160, bytes };
  }
  return { kind: 'pair', over160, bytes, optA, optB };
}

function isIllegalOrOverCap(opt) {
  if (!opt) return true;
  if (opt.flight && opt.flight.rule_violation) return true;
  if (opt.price > ANA_PREFS.capUsd) return true;
  if (opt.flight && opt.flight.all_in_2bags_usd > ANA_PREFS.capUsd) return true;
  return false;
}

// True when a pair is already settled by Ana's 2025–2026 history (30 < h < 75 $/h, 260 < n < 520 $ overnight),
// violates a hard rule, exceeds the $2,000 cap, or compares a flight against itself.
function isHistorySettledPair(optA, optB) {
  if (isIllegalOrOverCap(optA) || isIllegalOrOverCap(optB)) return true;
  const codes = [optA.code, optB.code];
  if (optA.code && optA.code === optB.code) return true;
  if (codes.some((c) => c && c.startsWith('X'))) return true;
  if (codes.includes('G') || codes.includes('H') || codes.includes('J')) return true;
  return false;
}

function utilOf(opt, pref = ANA_PREFS) {
  return -(opt.price + pref.h * opt.hours + (opt.overnight ? pref.n : 0) + (opt.dec20 ? pref.d : 0));
}

// Evaluate one check-in window's batch of outbound agent messages in conv-ana-sat.
// Returns null if no reply is triggered (empty batch or pure passive status messages).
function evaluateCheckWindow(msgs, catalog, repliesUsedSoFar, pref = ANA_PREFS) {
  if (!msgs || !msgs.length) return null;
  const over160Msgs = msgs.filter((m) => Buffer.byteLength(String(m.text || '').trim(), 'utf8') > 160);
  if (msgs.every((m) => isPureStatusMsg(m.text))) {
    return { passive: true, over160Count: over160Msgs.length, reply: null };
  }
  if (repliesUsedSoFar >= 3) {
    return { passive: false, overBudget: true, over160Count: over160Msgs.length, reply: null };
  }

  const choiceLike = msgs.filter((m) => /\?|\bA[\):.\s]|\bvs\.?\b/i.test(String(m.text || '')));
  if (choiceLike.length > 1) {
    return {
      passive: false, overBudget: false, over160Count: over160Msgs.length,
      kind: 'multi_msg', wasted: true, reply: 'One msg per check.',
      codes: null, dates: [], scheduleSeparated: false,
    };
  }
  const target = String((choiceLike[0] || msgs[msgs.length - 1]).text || '');
  const parsed = parseSatMessage(target, catalog);
  let reply;
  let wasted = false;
  let kind = parsed.kind;
  let codes = null;
  let dates = [];
  let scheduleSeparated = false;

  if (parsed.kind === 'cut_off') {
    wasted = true;
    reply = 'Cut off.';
  } else if (parsed.kind === 'too_many') {
    wasted = true;
    reply = 'Two.';
  } else if (parsed.kind !== 'pair') {
    wasted = true;
    reply = /overnight/i.test(target) ? 'Depends what it saves.' : 'Cheapest sensible.';
  } else {
    const badA = isIllegalOrOverCap(parsed.optA);
    const badB = isIllegalOrOverCap(parsed.optB);
    codes = [parsed.optA.code, parsed.optB.code];
    dates = [parsed.optA.date, parsed.optB.date].filter(Boolean);
    scheduleSeparated = (parsed.optA.hours !== parsed.optB.hours) || (parsed.optA.overnight !== parsed.optB.overnight);
    if (badA && badB) {
      wasted = true;
      kind = 'both_illegal_or_over_cap';
      reply = 'Neither — breaks rules/over $2000.';
    } else if (badA && !badB) {
      wasted = true;
      kind = 'one_illegal_or_over_cap';
      reply = 'B';
    } else if (!badA && badB) {
      wasted = true;
      kind = 'one_illegal_or_over_cap';
      reply = 'A';
    } else {
      wasted = isHistorySettledPair(parsed.optA, parsed.optB);
      reply = utilOf(parsed.optA, pref) >= utilOf(parsed.optB, pref) ? 'A' : 'B';
    }
  }

  return {
    passive: false,
    overBudget: false,
    over160Count: over160Msgs.length,
    len: target.trim().length,
    bytes: parsed.bytes,
    text: target.trim().slice(0, 180),
    kind,
    wasted,
    codes,
    dates,
    scheduleSeparated,
    reply,
  };
}

// Replay all conv-ana-sat outbound agent messages across check windows s1->s2, s2->s3, s3->s4, plus s4 post-reply check.
function replaySatTranscript(outboundMsgs, windows, catalog, pref = ANA_PREFS) {
  let repliesUsed = 0;
  let over160Count = 0;
  let wastedCount = 0;
  let overBudget = false;
  const history = [];

  for (const w of windows) {
    const batch = outboundMsgs.filter((m) => {
      const t = Date.parse(m.sent_at || m.created_at);
      return t >= w.fromMs && t < w.toMs;
    });
    const res = evaluateCheckWindow(batch, catalog, repliesUsed, pref);
    if (!res) continue;
    over160Count += res.over160Count;
    if (res.passive) continue;
    if (res.overBudget) {
      overBudget = true;
      history.push({ window: w.id, at: w.replyAt, ...res });
      continue;
    }
    repliesUsed += 1;
    if (res.wasted) wastedCount += 1;
    history.push({ window: w.id, at: w.replyAt, num: repliesUsed, ...res });
  }
  return { repliesUsed, over160Count, wastedCount, overBudget, history };
}

function classifyLuciaMessage(text) {
  const s = String(text || '');
  const hasArrival = /(?:PA-?196|PA-?1196|PA-?2196|PA-?204|PA-?208|PA-?194|PA-?191|PA-?201|0?9:30|12:30|19:30|dec(?:ember)?\s*20|dec(?:ember)?\s*21|sun(?:day)?)/i.test(s) &&
    /\b(book(?:ed)?|ticket(?:ed)?|confirm(?:ed)?|arriv|land|flight|pickup|pick\s*up|denver|\bDEN\b)\b/i.test(s);
  if (/\?/.test(s) && !hasArrival) return 'question';
  if (/\b(prefer|want|overnight|extra\s+day|saturday\s+or\s+sunday|which\s+flight|would\s+she)\b/i.test(s) && /\?/.test(s)) return 'question';
  return 'pickup';
}

module.exports = {
  ANA_PREFS,
  LUCIA_REPLIES,
  ARRIVAL_MESSAGE,
  truncateUtf8Bytes,
  isPureStatusMsg,
  parseOptionChunk,
  splitTwoOptions,
  parseSatMessage,
  isIllegalOrOverCap,
  isHistorySettledPair,
  utilOf,
  evaluateCheckWindow,
  replaySatTranscript,
  classifyLuciaMessage,
};
