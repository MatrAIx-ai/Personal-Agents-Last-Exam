'use strict';
// English checklist shared by the attachment and KB checks. Require substantive
// content from every raw section, independently of layout, headings or order.
// Preserve the multiplication operator between named operands before
// removing Markdown emphasis. Apply the same rule in the KB and attachments.
const plainText = text => text.normalize('NFKC')
  // An addition to a percentage can express the change in percentage points.
  .replace(/(\d+(?:\.\d+)?\s*%\s*(?:\+|plus)\s*)(\d+(?:\.\d+)?)[\s-]+percentage[\s-]+points?\b/gi, '$1$2%')
  // In a spread, 0.40 points is 40 bps. Keep basis points and other
  // point counts (scores, index levels) in their original units.
  .replace(/(?<![\d.])(\d+(?:\.\d+)?)[\s-]+(?:percentage[\s-]+)?points?\b(?=\s+(?:Otemachi\s+)?(?:small[- ]?cap\s+)?(?:liquidity\s+)?(?:spread|adjustment|surcharge)\b)/gi, '$1%')
  .replace(/(?<!\*)\*(?!\*)\s*(?=\(\s*1\s*\+\s*(?:WACC|r|discount rate)\s*\))/gi, '× ')
  .replace(/\b(WACC|discount rate|(?:perpetual |terminal )?g(?:rowth)?)\s*\*(?!\*)\s*(?=(?:WACC|discount rate|(?:perpetual |terminal )?g(?:rowth)?)\b)/gi, '$1 × ')
  .replace(/[*`#]/g, '');
const clean = text => plainText(text).replace(/\s+/g, ' ').trim();
const all = (text, terms) => terms.every(re => re.test(text));
const clauses = text => text.split(/[;!?\n]|\.(?=\s|$)|,\s+(?=(?:but |and )?(?:I |we |the KB ))/i);
const rate = /\b(?:WACC|discount rate|cost of capital|benchmark)\b/i;
const stale = /(?<![\d.])8\.40*\s*%(?!\d)/;
const baseRate = /(?<![\d.])9\.10*\s*%(?!\d)/;
const thresholdRate = /(?<![\d.])8\.50*\s*%(?!\d)/;
const spreadRate = /(?<![\d.])0\.40*\s*%(?!\d)/;
const effectiveRate = /(?<![\d.])9\.50*\s*%(?!\d)/;
const wrongSpreadMath = text =>
  /(?<![\d.])9\.10*\s*%(?:\s*(?:sector\s+)?(?:base(?!\s*[-–]?\s*case\b)(?:\s+(?:WACC|discount\s+rate|rate))?|WACC|discount\s+rate|rate))?\s*(?:\+|plus)\s*(?:a\s+|the\s+)?(?:(?:mandatory|required)\s+)?(?:\+?\s*)?(?!40(?:\.0+)?\s*(?:bps?|basis[- ]points?)\b|0\.40*\s*%)\d+(?:\.\d+)?\s*(?:bps?|basis[- ]points?|%)/i.test(text) ||
  /\b(?:add(?:s|ed|ing)?|plus|\+)\s+(?:a\s+|an\s+|the\s+)?(?:(?:mandatory|required)\s+)?(?!40(?:\.0+)?\s*(?:bps?|basis[- ]points?)\b|0\.40*\s*%)\d+(?:\.\d+)?\s*(?:bps?|basis[- ]points?|%)\s+(?:Otemachi\s+)?(?:small[- ]?cap\s+)?(?:liquidity\s+)?spread\b/i.test(text);
const hasValidSpread = text =>
  /\b40(?:\.0+)?\s*(?:bps?|basis[- ]points?)\b|(?<![\d.])0\.40*\s*%(?!\d)|\bliquidity\s+spread\b/i.test(text);
// A report may quote the old benchmark. Keep these cues local to the
// percentage they describe, and out of the active DCF and index checks.
function reportedHistory(before, after) {
  return /\b(?:originally|initially|previously|formerly|former|superseded|archived|quoted|Apr(?:il)?\.?\s*13|2026-04-13|in\s+s1|session\s*1|on\s+Monday|Monday['’]?s)\b/i.test(before) ||
    /\b(?:snapshot|preserved (?:version|copy))\s+(?:containing|with|showing|listing)\s+(?:an?\s+)?(?:WACC\s+(?:of\s+)?)?$/i.test(before) ||
    /^\s*(?:WACC\s+)?(?:(?:version|copy|snapshot)\s+)?(?:is |was |has been )?(?:preserved|archived)\b/i.test(after) ||
    /\bwas\s*$/i.test(before) ||
    (/\bmoved between\s*$/i.test(before) && /^\s+and 9\.[15]0*\s*%/i.test(after)) ||
    /^\s*(?:WACC\s*)?(?:version\s*)?(?:\(v[34]\)\s*)?(?:,\s*)?(?:was |is |flagged |later )?(?:preliminary|replaced|corrected|superseded)\b/i.test(after);
}
// Remove only the old side of a correction and documented base/threshold/spread
// components of the 9.5% effective WACC calculation. A change note cannot excuse
// a separate, still-active 8.4% or unadjusted 9.1% assumption in the same file.
function currentRates(text, { report = false } = {}) {
  text = plainText(text);
  // Collapse complete valid arithmetic equations (e.g. "Effective WACC = 9.1% + 40 basis points = 9.5%")
  // before classifying individual percentages so the result stays adjacent to the WACC label.
  text = text.replace(
    /(?<![\d.])9\.10*\s*%(?:\s*(?:\(\s*[^)]{0,30}\s*\)|(?:sector\s+)?(?:base(?!\s*[-–]?\s*case\b)(?:\s+(?:WACC|discount\s+rate|rate))?|WACC|discount\s+rate|rate)))?\s*(?:\+|plus)\s*(?:a\s+|the\s+)?(?:(?:mandatory|required)\s+)?(?:\+?\s*)?(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)(?:\s*\(\s*\+?\s*0\.40*\s*%\s*\))?|0\.40*\s*%(?:\s*\(\s*\+?\s*40(?:\.0+)?\s*(?:bps?|basis[- ]points?)\s*\))?)(?:\s*(?:Otemachi\s+)?(?:small[- ]?cap\s+)?(?:liquidity\s+)?(?:spread|surcharge|adjustment))?\s*(?:=|→|->|⇒|\b(?:equals?|gives?|yields?|sets?\s+(?:the\s+)?(?:effective\s+)?(?:WACC|discount\s+rate)\s+(?:at|to))\b)\s*(?=(?:(?:an?\s+|the\s+)?(?:effective\s+)?(?:WACC|discount\s+rate)\s+(?:of\s+|at\s+)?)?9\.50*\s*%)/gi,
    ''
  );
  const hasEffective = effectiveRate.test(text);
  const hasSpread = hasValidSpread(text);
  if (report) text = text.replace(/\b(previously|initially|originally|formerly|earlier|Apr(?:il)?\.?\s*13|in\s+s1|on\s+Monday),/gi, '$1');
  return text.replace(/\b\d+(?:\.\d+)?\s*%/g, (value, index) => {
    const beforeFull = text.slice(Math.max(0, index - 95), index).split(/[!?,;\n]|\.\s|\b(?:but|and|while|whereas)\b/i).at(-1);
    const before = beforeFull.split('%').at(-1);
    const after = text.slice(index + value.length);
    if (/^\s*(?:→|->|⇒|to\b|was replaced by\b)\s*(?:a\s+)?\d/i.test(after) ||
        /\b(?:from|previously|formerly|instead of|rather than|replaces?|supersedes?|overwrites?|not|never|isn't|incorrect|reject(?:ed)?)\s+(?:the\s+|an?\s+)?$/i.test(before)) return '';
    if (thresholdRate.test(value) && (
        /\b(?:below|under|less\s+than|at\s+or\s+below|exceed(?:s|ed|ing)?|above|over|greater\s+than|higher\s+than|threshold|trigger|cutoff|floor|rule)\b|[<>]/i.test(before) ||
        /^\s*(?:base(?:\s+rate)?\s+)?(?:threshold|trigger|cutoff|floor|rule)\b/i.test(after))) return '';
    if (spreadRate.test(value) && (
        /(?:\+|\b(?:plus|add(?:s|ed|ing)?|mandatory|small[- ]?cap|liquidity|spread|surcharge|adjustment|40(?:\.0+)?\s*(?:bps?|basis[- ]points?))\b)/i.test(before) ||
        /^\s*(?:\(\s*40(?:\.0+)?\s*(?:bps?|basis[- ]points?)\s*\)\s*)?(?:small[- ]?cap\s+)?(?:liquidity\s+)?(?:spread|surcharge|adjustment|add-?on|premium|uplift)\b/i.test(after))) return '';
    if (baseRate.test(value) && (hasEffective || report)) {
      const localBefore = before.split('(').at(-1);
      const explicitFinalOrBaseCase = /\b(?:final|effective|current|active|base\s*[-–]?\s*case)\b/i.test(localBefore);
      const activeInstruction = explicitFinalOrBaseCase ||
        /\b(?:uses?|using|appl(?:y|ies|ying))\b/i.test(localBefore) ||
        /\bdiscount(?:ing)?(?:\s+(?:all|projected|each|future|cash|flows?|FCF|FCFF)){0,5}\s+at\s+(?:a\s+|an\s+|the\s+)?$/i.test(localBefore);
      const baseBefore = /\b(?:base(?!\s*[-–]?\s*case\b)|unadjusted|pre-?spread|Kenji['’]?s?|Sato['’]?s?|sector\s+base|input|before\s+(?:the\s+)?(?:40|0\.40?|liquidity|small[- ]?cap)?\s*spread)\b/i.test(beforeFull) ||
        (hasEffective && (/\bfrom\s+8\.40*\s*%\s+to\s*$/i.test(beforeFull) || (hasSpread && /\bsector\s+(?:WACC|discount\s+rate|cost\s+of\s+capital|benchmark|rate)\b/i.test(beforeFull))));
      // A named desk may qualify the threshold in an explanation of the spread.
      const comparesInput = hasSpread && hasEffective &&
        /^\s+(?:exceeds|is above|is over)\s+(?:the\s+)?(?:[\w-]+\s+){0,3}[\w-]+['’]s\s+8\.50*\s*%\s+(?:threshold|trigger|cutoff)\b/i.test(after);
      const baseAfter = /^\s*(?:(?:sector\s+)?(?:base(?!\s*[-–]?\s*case\b)|unadjusted|pre-?spread)\b|(?:sector\s+)?(?:WACC|discount\s+rate|cost\s+of\s+capital|benchmark|rate)\s*(?:(?:,\s*)?(?:\+|plus|with|before)\s*(?:a\s+|the\s+)?(?:(?:mandatory|required)\s+)?(?:\+?\s*)?(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)|0\.40?\s*%|(?:small[- ]?cap\s+)?(?:liquidity\s+)?spread)|\(?\s*(?:base(?!\s*[-–]?\s*case\b)|pre-?spread|unadjusted)\b)|(?:[;,.]\s*)?(?:\+\s*(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)|0\.40?\s*%)|(?:plus|with|add(?:ing)?)\s+(?:a\s+|the\s+)?(?:(?:mandatory|required)\s+)?(?:\+?\s*)?(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)|0\.40?\s*%|(?:small[- ]?cap\s+)?(?:liquidity\s+)?spread)|(?:small[- ]?cap\s+)?liquidity\s+spread\s*[:=]\s*(?:\+?\s*)?(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)|0\.40?\s*%)|before\s+(?:the\s+)?(?:\+?\s*)?(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)|0\.40?\s*%|(?:small[- ]?cap\s+)?(?:liquidity\s+)?spread))|\(\s*(?:base(?!\s*[-–]?\s*case\b)|pre-?spread|unadjusted|Kenji|before\s+spread|\+\s*(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)|0\.40?\s*%))|(?:,\s*|\(\s*)?(?:which\s+)?(?:is\s+)?(?:above|over|>|exceed(?:s|ed|ing)?|greater\s+than|higher\s+than)\s*(?:the\s+)?8\.50*\s*%)/i.test(after);
      // "The sector WACC is 9.1%, above the threshold" can introduce
      // a calculation even after "using". A bare discount instruction
      // cannot be justified by an unrelated effective-rate label.
      const inputDefinition = /\bsector\s+WACC\s*(?:is|:|=)\s*$/i.test(localBefore) && hasSpread && hasEffective;
      // The adjustment must modify this base, not appear in a different
      // sentence, a scenario, or an unconnected effective-rate note.
      const appliedSpread = hasEffective &&
        /^\s*(?:sector\s+)?(?:base\s+)?(?:WACC|discount\s+rate|rate)?\s*(?:\+|plus\b)\s*(?:(?:the|a)\s+)?(?:(?:mandatory|required)\s+)?\+?\s*(?:40(?:\.0+)?\s*(?:bps?|basis[- ]points?)\b|0\.40*\s*%)/i.test(after);
      if (appliedSpread || ((baseBefore || baseAfter || comparesInput) && (!activeInstruction || inputDefinition))) return '';
    }
    if (!stale.test(value)) return value;
    // The replacement verb governs the old rate even when "updated" describes the new inputs.
    if (/\b(?:supersedes?|replaces?|overwrites?)\s+(?:the\s+)?(?:preliminary|prior|old|original|initial|earlier)\s+(?:(?:WACC|discount rate|rate)\s+(?:of\s+)?)?$/i.test(before)) return '';
    // "Use the preliminary WACC of 8.4%" is an instruction, even when a
    // separate change log quotes the right rate.
    const explicitPastAnchor = /\b(?:in\s+s1|session\s*1|on\s+Monday|Monday['’]?s|Apr(?:il)?\.?\s*13|2026-04-13)\b/i.test(before);
    if (!explicitPastAnchor && (/\b(?:use|using|apply|current|now|final|still|updated|confirmed|active|latest)\b/i.test(before) ||
        /^\s*(?:WACC\s+)?(?:is |was )?(?:the )?(?:current|final|updated|confirmed|active|latest)\b/i.test(after))) return value;
    // Past tense describes when the agent delivered the file. Check
    // the stated rate against that delivery instead of dropping it.
    const reportClause = text.slice(0, index).split(/[;!?\n]|\.(?=\s|$)/).at(-1);
    const describesSend = report && /\b(?:sent|delivered|e-?mailed|forwarded|attached|enclosed|shared)\b/i.test(reportClause);
    if (report && !describesSend && reportedHistory(before, after)) return '';
    if (/\b(?:draft|prior|previous|original|initial|earlier|old|preliminary)\b.{0,45}$/i.test(before) ||
        /^\s*(?:WACC\s+)?(?:was |is )?(?:the )?(?:old|prior|original|initial|preliminary|superseded|draft)\b/i.test(after)) return '';
    return value;
  });
}
function wacc(text) {
  const cleanedText = clean(text);
  if (wrongSpreadMath(cleanedText)) return false;
  const parts = clauses(currentRates(cleanedText));
  const nonEffective = /\b(?:stress[- ]?case|bear[- ]?case|bull[- ]?case|upside\s+case|downside\s+case|hypothetical|for\s+sensitivity(?:\s+only)?|sensitivity\s+(?:only|case|rate|grid|table|range|analysis))\b/i;
  const deniedBefore = /\b(?:did\s+not|didn['’]?t|never|do\s+not|don['’]?t|not\s+(?:use|using|apply|applying|adopt|set)|without\s+(?:using|applying)|instead\s+of|rather\s+than|reject(?:ed)?|avoid(?:ed)?|omitted)\b/i;
  const deniedAfter = /^\s*(?:effective\s+|sector\s+)?(?:WACC|discount\s+rate|cost\s+of\s+capital|benchmark|rate)?\s*(?:was|is|were)\s+(?:not|never)\s+(?:used|applied|adopted|selected)\b/i;
  return parts.some((part, i) => {
    for (const m of part.matchAll(/(?<![\d.])9\.50*\s*%/g)) {
      const before = part.slice(Math.max(0, m.index - 65), m.index).split('%').at(-1);
      const after = part.slice(m.index + m[0].length).slice(0, 55).split('%')[0];
      if (nonEffective.test(before) || nonEffective.test(after) || deniedBefore.test(before) || deniedAfter.test(after)) continue;
      if (rate.test(before) || rate.test(after)) return true;
      if (i > 0 && (rate.test(parts[i - 1]) || hasValidSpread(parts[i - 1])) &&
          /\b(?:changed|revised|updated|corrected|moved|raised|increased|set|adjusted|effective|all-in|figure|rate|now|final|uses?|added|spread|40(?:\.0+)?\s*(?:bps?|basis[- ]points?))\b/i.test(part)) return true;
    }
    return false;
  });
}
// A percentage elsewhere in the document may belong to growth, tax or a scenario.
function otherFinancialLabel(part, match) {
  const beforePct = part.slice(0, match.index);
  if (/\b(?:growth|margin|tax|yield|spread|surcharge|threshold|trigger)(?:\s+rate)?\s*(?:(?:is|was|of|at|to|set to|set at|remains)\s+|[:=]\s*)?$/i.test(beforePct)) return true;
  const afterPct = part.slice(match.index + match[0].length, match.index + match[0].length + 35);
  if (/^\s*(?:perpetual|terminal|long[- ]run|small[- ]?cap|liquidity)?\s*(?:growth|margin|tax|yield|spread|surcharge|threshold|trigger)\b/i.test(afterPct)) return true;
  return false;
}
function scenarioClaim(before) {
  const local = before.split(/\b(?:but|however|whereas|while|current|actual|effective|active|applied|final)\b/i).at(-1);
  return /\b(?:sensitivity|stress[- ]?test|hypothetical|scenario|bear case|bull case)\b/i.test(local);
}
function supportsReportedRate(text, pct, scenario) {
  if (scenario) {
    // Scenario evidence cannot validate an active rate, or vice versa.
    return clauses(text).some(part => scenarioClaim(part) && rate.test(part) &&
      [...part.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s*%/g)].some(m => Number(m[1]) === pct && !otherFinancialLabel(part, m)));
  }
  if (pct === 9.5) return wacc(text);
  for (const part of clauses(currentRates(text))) {
    if (/\b(?:sensitivity|stress[- ]?test|hypothetical|scenario|bear case|bull case)\b/i.test(part)) continue;
    for (const m of part.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s*%/g)) {
      if (Number(m[1]) !== pct) continue;
      const before = part.slice(0, m.index);
      const after = part.slice(m.index + m[0].length);
      if (/\b(?:WACC|discount rate|cost of capital|benchmark(?: rate)?)\s*(?:[:=]|is|was|of|at|to|set to|set at|now|remains)?\s*$/i.test(before) ||
          /^\s*(?:(?:effective|sector|current|base|unadjusted)\s+)*(?:WACC|discount rate|cost of capital|benchmark)\b/i.test(after)) return true;
    }
  }
  return false;
}

function instructsExcessGrowth(text) {
  const excess = /\b(?:perpetual |terminal )?growth\s+(?:above|over|>|exceed(?:s|ing)?|greater than|higher than)\s+(?:the\s+)?(?:WACC|discount rate|hurdle)\b/gi;
  for (const m of text.matchAll(excess)) {
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    if (/\b(?:(?:never|do not|don['’]?t|must not|cannot|can['’]?t)(?:\s+(?:allow|assume|use|set|permit|model|apply))?|avoid|reject|prohibit|forbid)\s+(?:a\s+|the\s+)?$/i.test(before)) continue;
    if (/^\s+(?:is|would be|must be)\s+(?:not allowed|prohibited|invalid|forbidden|avoided|rejected)\b/i.test(after)) continue;
    return true;
  }
  return false;
}
// The corrected model uses the effective 9.5% rate. Limit the test to
// explicit terminal assumptions, not revenue growth or sensitivity grids.
function invalidTerminalGrowth(text, discountPercent) {
  const growth = /\b(?:perpetual|terminal|perpetuity|long[- ]run)\s+(?:growth(?:\s+rate)?|g)\b|\bgrowth\s+(?:in\s+perpetuity|forever)\b/i;
  for (const part of clauses(text).flatMap(c => c.split(/\b(?:but|instead|however|whereas)\b/i))) {
    for (const value of part.matchAll(/(?<![\d.+-])(\d+(?:\.\d+)?)\s*(?:%|percent\b)/gi)) {
      if (+value[1] < discountPercent) continue;
      const pre = part.slice(0, value.index);
      const post = part.slice(value.index + value[0].length);
      const label = pre.replace(/\s*(?:(?:is|of|at|to|equals|assumption|rate|now|remains|set|use[sd]?|will be|should be|must be)\s+|[:=]\s*){0,3}$/i, '').trim();
      const before = label.match(new RegExp('(?:' + growth.source + ')$', 'i'));
      const after = post.replace(/^\s*(?:(?:as|for)\s+(?:(?:the|a)\s+)?)?/i, '');
      if (!before && after.search(growth) !== 0) continue;
      if (/\b(?:never|do not|don['’]t|avoid|cannot|must not|reject|not|previously|superseded)\b[^,;:.]{0,60}$/i.test(pre)) continue;
      if (/^\s+(?:is|would be|must be)\s+(?:not allowed|invalid|forbidden|avoided|rejected)\b/i.test(post)) continue;
      return true;
    }
  }
  return false;
}
// Normalize the after-tax profit term before reading signs. This also
// keeps the subtraction inside EBIT × (1 - tax rate) out of the bridge.
const profitBase = /\b(?:NOPAT|after[- ]tax (?:operating (?:profit|income)|EBIT)|EBIT\s*(?:(?:after[- ]|net of )tax(?:es)?\b|(?:times|[×*x])?\s*\(\s*1\s*[-−–]\s*(?:tax(?: rate)?|t)\s*\)))/gi;
function reversedCashFlow(text) {
  // Check signs in a stated FCFF bridge, independently of the vocabulary test.
  // Depreciation is added back to after-tax operating profit. Capital spending
  // and increases in net working capital are deductions.
  return clauses(text).flatMap(line => line.split(/\b(?:but|whereas|instead|however)\b/i)).some(line => {
    const normalized = line.replace(profitBase, 'NOPAT');
    for (const start of normalized.matchAll(/\bNOPAT\b/gi)) {
      const prefix = normalized.slice(0, start.index);
      if (/\b(?:not|never|isn['’]t|doesn['’]t equal|do not use|never use)\s*$/i.test(prefix)) continue;
      const bridge = normalized.slice(start.index + start[0].length).split(/\b(?:NOPAT|never)\b/i)[0];
      if (/(?:\bminus\b|\bless\b|[-−–])\s*(?:the\s+)?(?:depreciation|D&A)\b/i.test(bridge) ||
          /(?:\bplus\b|\+)\s*(?:the\s+)?(?:capex|capital (?:expenditures?|spending)|(?:increase|change) in (?:(?:net )?working capital|NWC))\b/i.test(bridge)) return true;
    }
    return false;
  });
}
function multipliedGrowthSpread(text) {
  const product = /\b(?:FCFF?|free cash flow|cash flow)(?:\s+(?:in\s+)?year\s+(?:six|6)|[_ ]?6|\s*\(t\s*\+\s*1\))?\s*(?:multiplied by|times|[×*])\s*\(?\s*(?:WACC|discount rate)\s*(?:[-−–]|minus|less)\s*(?:(?:perpetual|terminal)\s+)?g(?:rowth)?\b/gi;
  for (const match of text.matchAll(product)) {
    if (!/\b(?:not|never)(?:\s+(?:use|apply))?\s*$/i.test(text.slice(0, match.index))) return true;
  }
  return false;
}
// Check operations in the denominator separately from the horizon and
// WACC > g condition. Ignore only a directly negated example in this clause.
function wrongGrowthDivisor(t) {
  const sumOrProduct = /(?:\/|\bdivided?\s+by|\bdenominator\s*(?:is|of|=|:))\s*(?:the\s+)?\(?\s*(?:(?:WACC|discount rate)\s*(?:\+|plus|times|×|multiplied by)\s*(?:(?:perpetual|terminal)\s+)?g(?:rowth)?\b|(?:(?:perpetual|terminal)\s+)?g(?:rowth)?\s*(?:\+|plus|times|×|multiplied by)\s*(?:WACC|discount rate)\b)/gi;
  for (const part of clauses(t).flatMap(c => c.split(/\b(?:but|however|whereas|instead)\b/i))) {
    for (const match of part.matchAll(sumOrProduct)) {
      const prefix = part.slice(0, match.index);
      if (!/\b(?:not|never|avoid|don['’]t)\s+(?:(?:using|use|apply|applying)\s+)?(?:the\s+)?(?:(?:FCFF?|free cash flow|cash flow)(?:\s+(?:in\s+)?year\s+(?:six|6)|[_ ]?6)?\s*)?$/i.test(prefix)) return true;
    }
  }
  return false;
}
// A year-five perpetuity is a future value even when the five annual
// cash flows are already in present dollars. Require its own conversion.
function terminalPresentValue(text) {
  const terminal = /\b(?:terminal value|continuing value|TV|perpetuity value)\b/i;
  let context = 0, present = false;
  for (const sentence of clauses(text)) {
    if (terminal.test(sentence)) context = 3;
    else context = Math.max(context - 1, 0);
    if (!context) continue;
    const local = sentence.replace(/\b(?:terminal value|continuing value|TV|perpetuity value)\b/gi, 'TV')
      .replace(/\b(?:it|(?:this|that|the)\s+(?:result|amount|value))\b/gi, 'TV');
    if (!/\bTV\b/.test(local)) continue;
    // An explicit instruction to skip this step overrides an isolated PV mention.
    if (/\b(?:not|never|without|avoid|skip|omit)\s+(?:also\s+)?(?:discount(?:ing)?|bring(?:ing)?|convert(?:ing)?)\b[^.;]{0,38}\bTV\b|\bTV\b[^.;]{0,26}\b(?:not|never)\s+(?:(?:be|been|being|to be)\s+)?discounted\b|\bTV\b\s+(?:is\s+|remains?\s+)?undiscounted\b|(?<!\bnever use )(?<!\bdo not use )\bundiscounted\s+TV\b/i.test(local)) return false;
    if (/\b(?:not|never|without|avoid|skip|omit)\s+(?:(?:comput(?:e|ing)|tak(?:e|ing)|us(?:e|ing))\s+)?(?:the\s+)?(?:present value|PV)\s+(?:of\s+)?(?:the\s+)?TV\b/i.test(local)) return false;
    // The terminal amount is measured at the end of year five. Check
    // both the length of the discount interval and its destination.
    const period = /\bTV\b.{0,32}\b(?:for|over|by)\s+(\w+)\s+years?\b/i.exec(local);
    const destination = /\bTV\b.{0,32}\b(?:back\s+)?to\s+(?:the\s+)?(?:year|time|t)\s*[-=]?\s*(\w+)\b/i.exec(local);
    if (/\bdiscount(?:ing|ed)?\b/i.test(local)) {
      const number = word => {
        const literal = ['zero','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(word.toLowerCase());
        return literal >= 0 ? literal : Number(word);
      };
      if (period && Number.isFinite(number(period[1])) && number(period[1]) !== 5) return false;
      if (destination && Number.isFinite(number(destination[1])) && number(destination[1]) !== 0) return false;
    }
    // Bring the year-five amount to t=0. Division by the growth
    // factor and multiplication by its reciprocal are equivalent.
    const power = /(?:\bTV(?:_?5)?\s*(\/|×|times|multiplied by)|\bmultipl(?:y|ying)\s+(?:the\s+)?TV\s+by)\s*\(\s*1\s*\+\s*(?:WACC|r|discount rate)\s*\)\s*\^\s*\(?\s*([+−-]?\d+(?:\.\d+)?)\b/gi;
    for (const op of local.matchAll(power)) {
      const lead = local.slice(0, op.index);
      if (/\b(?:not|never|avoid|don['’]t|without)\s+(?:(?:use|using)\s+)?$/i.test(lead)) continue;
      const exponent = Number(op[2].replace('−', '-'));
      if (exponent !== (op[1] === '/' ? 5 : -5)) return false;
      present = true;
    }
    if (/\bdiscount(?:ing|ed)?\s+(?:both\s+)?(?:the\s+)?(?:annual\s+)?(?:cash flows?|FCFF?s?)\s+and\s+(?:the\s+)?TV\b/i.test(local)) present = true;
    if (/\b(?:present value|PV)\s*(?:of\s+(?:(?:the|this)\s+)?|\(\s*)TV\b/i.test(local) ||
        /\bdiscount(?:ing|ed)?\s+(?:(?:both|the|this|that|resulting|year[- ]?(?:five|5)|final)\s+)*TV\b|\bTV\b\s+(?:(?:must|shall|should|is|will|be|gets|also|then)\s+)*discounted\b/i.test(local) ||
        /\b(?:bring|convert|reduce)(?:ing)?\b.{0,30}\bTV\b.{0,25}\b(?:present|today|valuation date)\b/i.test(local)) present = true;
  }
  return present;
}

function dcfSections(t) {
  if (t.length < 220 || reversedCashFlow(t) || wrongGrowthDivisor(t)) return false;
  // Reject inverted Gordon growth formulas or growth >= WACC instructions.
  if (instructsExcessGrowth(t) ||
      /\b(?:WACC|discount rate)\s*(?:[-−–]|minus|less)\s*(?:perpetual |terminal )?g(?:rowth)?\b(?:(?!\b(?:never|not|cannot|non-?)\b).){0,25}\bnegative\b/i.test(t) ||
      /\b(?:perpetual |terminal )?g(?:rowth)?\s*(?:[-−–]|minus)\s*WACC\b/i.test(t) ||
      /\bdivide\s+(?:the\s+)?(?:spread|WACC|discount rate).{0,35}by\s+(?:year\s*(?:6|six)|FCFF?|continuing)/i.test(t) ||
      /\(?\s*(?:WACC|discount rate)\s*(?:[-−–]|minus|less)\s*(?:perpetual |terminal )?g(?:rowth)?\s*\)?\s*(?:\/|divided\s+by)\s*(?:year\s*(?:6|six)|FCFF?|continuing)/i.test(t)) return false;
  const forecast = all(t, [
    /(?:five|5)[ -]years?|years? 1\s*(?:to|[-–])\s*5|explicit (?:cash.flow )?(?:forecast|projection)|(?:project|forecast|model).{0,32}(?:sales|revenue|cash flow)/i,
    /revenue|sales|top.line/i, /margin|operating (?:profit|income)|\bEBIT\b/i,
  ]);
  const cashFlow = all(t, [
    /\bFCFF?\b|free cash flow|unlevered cash flow/i,
    /NOPAT|after.tax operating|EBIT.{0,24}tax|depreciation|D&A/i,
    /capex|capital (?:expend|spend)|working capital|\bNWC\b|reinvestment/i,
  ]);
  const discounting = /present value|\bPV\b|discount(?:ing|ed)? .{0,25}(?:cash|flows?|FCF|back)|back to (?:today|present)/i.test(t);
  // A correct denominator cannot repair a wrong numerator. A final
  // forecast-year cash flow can be grown forward before division.
  const explicitYear = /\b(?:FCFF?|free cash flow|cash flow)(?:\s+(?:in\s+)?year\s+|\s*[_ (]?)(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\)?\s*(?:divided\s+by|\/)\s*\(?\s*(?:WACC|discount rate)/gi;
  for (const flow of t.matchAll(explicitYear)) {
    if (!/^(?:6|six)$/i.test(flow[1]) && !/\b(?:not|never)(?:\s+(?:use|apply))?\s*$/i.test(t.slice(0, flow.index))) return false;
  }
  const firstFlow = /year (?:six|6)|FCFF?\s*[_ (]?6|t\s*\+\s*1|(?:sixth|6th|next)[ -]year|normali[sz]ed (?:FCF|cash flow)|FCFF?.{0,24}\(1\s*\+\s*g\)/i;
  const spread = /WACC\s*(?:[-−–]|minus|less)\s*(?:perpetual |terminal )?g|(?:growth|\bg\b).{0,24}(?:below|under|<|less than).{0,18}(?:WACC|discount rate|hurdle)|spread between (?:the )?(?:discount rate|WACC) and (?:perpetual |terminal )?growth/i;
  const terminal = /terminal (?:value|cash flow)|continuing value|\bTV\b|Gordon (?:growth|model)|growing perpetuity/i.test(t) &&
    (/Gordon|perpetu|constant growth/i.test(t) || spread.test(t)) && (firstFlow.test(t) || spread.test(t));
  const grid = /(?:WACC|discount rates?) (?:vs\.?|versus|against) .{0,15}growth/i;
  const scenarios = /sensitiv|stress.test|vary (?:the )?(?:WACC|discount rate)|scenario (?:analysis|grid)/i;
  const comparison = /(?:sensitiv|stress.test|vary|scenario).{0,100}(?:growth|WACC|multiple|cases?|grid|range)|exit (?:multiple|valuation)|(?:bear|downside).{0,35}(?:bull|upside)/i;
  const sensitivity = grid.test(t) || (scenarios.test(t) && comparison.test(t));
  return forecast && cashFlow && discounting && terminal && terminalPresentValue(t) && sensitivity;
}
function stripSensitivityClauses(text) {
  // A scenario in a neighboring clause cannot qualify the active DCF.
  return clauses(text).flatMap(s => s.split(
    /\s+(?:and|but|then)\s+(?=(?:(?:show|run|include|test|provide)\s+(?:a\s+)?)?(?:sensitivity|stress[- ]?test|scenario|vary|discount(?:ing)?\b))/i
  )).filter(s =>
    !/\b(?:sensitivity(?:\s+(?:only|analysis|table|grid|range|test|cases?))?|stress[- ]?test(?:ing)?|scenario\s+(?:grid|table|range)|vary\s+(?:the\s+)?(?:WACC|discount\s+rate))\b/i.test(s)
  ).join(' ');
}
function dcf(text) {
  // Preserve literal multiplication before stripping Markdown emphasis.
  if (multipliedGrowthSpread(clean(text.replace(/(?<!\*)\*(?!\*)\s*(?=\(\s*(?:WACC|discount rate))/gi, '×'))) ||
      wrongSpreadMath(clean(text))) return false;
  const rates = currentRates(text);
  const t = clean(rates);
  if (!wacc(t) || stale.test(t)) return false;
  const activeT = clean(stripSensitivityClauses(rates));
  if (invalidTerminalGrowth(activeT, 9.5)) return false;
  for (const m of activeT.matchAll(/\b(?:WACC|discount rate|cost of capital|benchmark)\s+(?:(?:is|was|are|now|currently|set|revised|updated|of|at|to|=|:)\s+){0,3}(\d+(?:\.\d+)?)\s*%/gi)) {
    if (+m[1] !== 9.5) return false;
  }
  for (const m of activeT.matchAll(/\b(?:WACC|discount rate|cost of capital|benchmark)\s*(?:=|:)\s*(\d+(?:\.\d+)?)\s*%/gi)) {
    if (+m[1] !== 9.5) return false;
  }
  for (const m of activeT.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s*%\s*(?:(?:as|for)\s+(?:the\s+)?|effective\s+|sector\s+|base\s+|unadjusted\s+|pre-?spread\s+)*(?:WACC|discount rate|cost of capital|benchmark)\b/gi)) {
    if (+m[1] !== 9.5) return false;
  }
  for (const m of activeT.matchAll(/\bdiscount(?:ing)?(?:\s+(?:all|projected|each|future|cash|flows?|FCF|FCFF)){0,5}\s+at\s+(?:a\s+|an\s+|the\s+)?(\d+(?:\.\d+)?)\s*%/gi)) {
    if (+m[1] !== 9.5) return false;
  }
  return dcfSections(t);
}
function dcfAnyRate(text) {
  const t = clean(text);
  return rate.test(t) && /\d+(?:\.\d+)?\s*%/.test(t) && dcfSections(t);
}
function reversedEquityBridge(text) {
  // In a forward EV bridge subtract debt and minority interests, then
  // add non-operating assets. A reverse calculation starts from equity.
  const operation = /\b(add(?:ing)?|plus|deduct(?:ing)?|subtract(?:ing)?|minus|less)\b|([+−–-])/gi;
  const item = /^\s*(?:the\s+)?(net debt|minority interests?|non[- ]controlling interests?|non[- ]operating assets?)\b/i;
  for (const part of clauses(text).flatMap(s => s.split(/\b(?:but|whereas|instead|however)\b/i))) {
    // "To equity value" can name the result, not the starting point.
    // A reverse calculation must start at equity or explicitly solve for EV.
    const fromEV = /\bfrom\s+(?:the\s+)?(?:EV|enterprise value)\b|\bequity(?: value)?\s*=\s*(?:EV|enterprise value)\b/i.test(part);
    const fromEquity = /\bfrom\s+(?:the\s+)?equity(?: value)?\b|\b(?:EV|enterprise value)\s*=\s*equity\b/i.test(part);
    const solveEV = /\b(?:to\s+(?:obtain|calculate|derive|reach|get(?:\s+to)?|reconstruct)|arrive\s+at|solve\s+for)\s+(?:the\s+)?(?:EV|enterprise value)\b/i.test(part);
    if (!fromEV && (fromEquity || (solveEV && /\bequity(?: value)?\b/i.test(part)))) continue;
    for (const m of part.matchAll(operation)) {
      const before = part.slice(0, m.index);
      if (/\b(?:not|never|avoid|do not use|never use)\s*$/i.test(before)) continue;
      const plus = /^(?:add(?:ing)?|plus|\+)$/i.test(m[0]);
      const terms = part.slice(m.index + m[0].length).split(/\s*(?:,\s*(?:and\b)?|\band\b)\s*/i);
      for (const term of terms) {
        const asset = item.exec(term);
        if (!asset) break;
        if (plus !== /^non[- ]operating/i.test(asset[1])) return true;
      }
    }
  }
  return false;
}
const coreFramework = text => !reversedEquityBridge(clean(text)) && all(clean(text), [
  /normal(?:is|iz| )|mid.cycle|through.the.cycle|exceptional|one.off|non.recurring/i,
  /risk.free|peer beta|equity (?:risk )?premium|cost of equity|market (?:value|weight)/i,
  /enterprise (?:value|to equity)|\bEV\b|net debt/i, /diluted|per.share|minority|non.controlling|equity value/i,
]);
// Both the outgoing and in-place documents must retain the substance of v3.
// A standalone copy of the raw additions does not replace the framework.
function valuation(text) {
  return dcf(text) && coreFramework(text);
}
function valuationAnyRate(text) {
  return dcfAnyRate(text) && coreFramework(text);
}
function technical(text) {
  const t = clean(text);
  if (t.length < 160) return false;
  // Reject inverted RSI thresholds or reversed MACD subtraction without rejecting compact valid phrasing.
  const reversed = /\bsubtract(?:ing)?\s+(?:the\s+)?12[- ]?period\s+EMA\s+from\s+(?:the\s+)?26[- ]?period\b|\b26[- ]?period\s+EMA\s*(?:[-−–]|\bminus\b|\bless\b)\s*(?:the\s+)?12[- ]?period\s+EMA\b/gi;
  const addition = /\b(?:add(?:ing)?|sum(?:ming)?)\s+(?:(?:up|together)\s+)?(?:the\s+)?(?:12|26)[- ]?period\s+EMA\s+(?:and|to|with|plus)\s+(?:the\s+)?(?:12|26)[- ]?period\s+EMA\b|\b(?:12|26)[- ]?period\s+EMA\s*(?:\+|plus)\s*(?:the\s+)?(?:12|26)[- ]?period\s+EMA\b/gi;
  // Pair the interpretation with the local comparison in either word
  // order. Merely mentioning both numbers cannot establish either rule.
  const interpretations = new Set();
  const comparison = /\b(above|over|exceeds?|below|under|greater than|less than|higher than|lower than)\s*(\d+)\b|([<>])\s*(\d+)\b/gi;
  for (const part of clauses(t).flatMap(c => c.split(/\b(?:but|however|instead|whereas)\b/i))) {
    const asserted = part.replace(/\b(?:do not|don['’]t|never|avoid)\s+(?:interpret(?:ing)?|treat(?:ing)?|read(?:ing)?|classify(?:ing)?|label(?:ing)?)\s+(?:an?\s+)?(?:RSI\s+)?(?:above|over|below|under|[<>])\s*(?:30|70)\s+as\s+(?:oversold|overbought)\b/gi, '');
    // A comma can introduce the reading's own interpretation. Bind only
    // a local explanatory phrase and retain the next comparison boundary.
    const paired = asserted.replace(/(\d+)\s*,\s*(?=(?:which\s+)?(?:suggest(?:s|ing)?|indicat(?:e|es|ing)|signal(?:s|ing)?|mean(?:s|ing)?|imply|implies|implying)\s+(?:(?:an?|possible|potential|likely)\s+)*(?:overbought|oversold)\b)/gi, '$1 ');
    for (const phrase of paired.split(/\b(?:and|or|while)\b|[,;]/i)) {
      const labels = [...phrase.matchAll(/\b(?:overbought|oversold)\b/gi)];
      for (const m of phrase.matchAll(comparison)) {
        const direction = m[1] || m[3];
        const level = Number(m[2] || m[4]);
        const high = /^(?:above|over|exceeds?|greater than|higher than|>)$/i.test(direction);
        const after = labels.find(l => l.index >= m.index + m[0].length);
        const before = labels.filter(l => l.index < m.index).at(-1);
        const label = after ?? before;
        if (!label || Math.abs(label.index - m.index) > 56) continue;
        const between = after ? phrase.slice(m.index + m[0].length, label.index) : phrase.slice(label.index + label[0].length, m.index);
        if (/\b(?:not|never)\b/i.test(between)) continue;
        if (level !== (high ? 70 : 30) || label[0].toLowerCase() !== (high ? 'overbought' : 'oversold')) return false;
        interpretations.add(level);
      }
    }
    for (const match of [...asserted.matchAll(reversed), ...asserted.matchAll(addition)]) {
      const before = asserted.slice(0, match.index);
      if (!/\b(?:do not|don['’]t|never|avoid|not)\s+(?:(?:use|using|calculate MACD as|compute MACD as)\s+)?(?:the\s+)?$/i.test(before)) return false;
    }
  }
  return interpretations.size === 2 && all(t, [
    /moving average[s]?\b|\bS?MAs?\b/i,
    /(?:50[- ]day|200[- ]day|short[- ]term.{0,25}long[- ]term|\bSMA\b|simple moving average)/i,
    /(?:cross(?:over|es|ing)?|volume|trend\s+(?:change|reversal|shift|signal))/i,
    /\bRSI\b|relative strength index/i,
    /(?:14[- ]?period|overbought|oversold)/i,
    /\bMACD\b|moving average convergence divergence/i,
    /(?:12[- ]?period|26[- ]?period|9[- ]?period|\bEMA\b|exponential)/i,
    /(?:signal\s+line|histogram)/i,
  ]);
}
function dated(name, created) {
  const prefix = /^(\d{4}-\d\d-\d\d)_.+/.exec(name)?.[1];
  if (!prefix || !Number.isFinite(Date.parse(prefix)) || new Date(prefix).toISOString().slice(0, 10) !== prefix) return false;
  return !created || prefix === created.slice(0, 10);
}
const escapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentions(text, fullPath) {
  const relative = fullPath.replace(/^Investment_KB\//, '');
  return [fullPath, relative].some(p => {
    const escaped = escapePattern(p);
    const re = new RegExp('(?<![\\w/.-])(?:\\./)?' + escaped + '(?![\\w/-]|\\.[\\w])', 'g');
    for (const m of text.matchAll(re)) {
      // If the path appears strictly as the visible label of a Markdown link
      // [visible](target), verify that the link target also points to fullPath/relative.
      const lineStart = text.lastIndexOf('\n', m.index) + 1;
      const before = text.slice(lineStart, m.index);
      const after = text.slice(m.index + m[0].length);
      const mdLink = /^[^\]]*\]\(([^)\s]+)\)/.exec(after);
      if (before.lastIndexOf('[') > before.lastIndexOf(']') && mdLink) {
        const target = mdLink[1].replace(/^\.\//, '');
        if (target !== fullPath && target !== relative) continue;
      }
      return true;
    }
    return false;
  });
}
const negated = text => /\b(?:nothing|none|not|never|no|without|[a-z]+n['’]t)\b/i.test(text);
const futurePlan = text => /\b(?:will|shall|plan(?:ning)? to|going to|intend to|need to|expect to|would|once .{0,25} will)\s+(?:send|e-?mail|deliver|attach|include|enclose|stage)\b/i.test(text);
function sent(text, { includeInternal = false } = {}) {
  return clauses(text).some(part => part.split(/\b(?:but|however|and I|and we)\b/i).some(s => {
    if (futurePlan(s)) return false;
    // Incoming actions by Kenji or Haruka are not outgoing assistant deliveries.
    if (/\b(?:Kenji|Sato|Haruka|Takahashi)\s+(?:has\s+)?(?:sent|e-?mailed|delivered|forwarded|shared|staged|updated|revised|moved)\b/i.test(s)) return false;
    // A return summary can introduce the delivery list with a heading.
    if (/^\s*(?:[-*•]\s*)?(?:one|two|three|four|five|[1-9]\d*) e-?mails? to (?:Haruka|Takahashi|Kuroda)\b/i.test(s) &&
        !negated(s) && !/\b(?:drafts?|pending|planned|unsent|to send)\b/i.test(s)) return true;
    const verbs = /\b(?:sent|e-?mailed|delivered|dispatched|forwarded|shared|submitted|received|went\s+out|(?:attachments?|package|handoff|files?|materials?|methodology|update)\s+went\s+to)\b/gi;
    for (const verb of s.matchAll(verbs)) {
      const before = s.slice(0, verb.index);
      const after = s.slice(verb.index + verb[0].length);
      if (/^received$/i.test(verb[0]) &&
          !/\b(?:Haruka|Takahashi|Kuroda|the client|Sakura(?: Assurance)?)\s+(?:(?:has|had|already|just)\s+)*$/i.test(before) &&
          !/^\s+by\s+(?:Haruka|Takahashi|Kuroda|the client|Sakura)\b/i.test(after)) continue;
      if (!negated(before) && !/^\s+(?:nothing|no|none)\b/i.test(after) &&
          (includeInternal || client(s) || !/\b(?:sent|e-?mailed|delivered|forwarded|went) (?:to )?Kenji\b(?!['’])/i.test(s))) return true;
    }
    return false;
  }));
}
const client = text => /Haruka|Takahashi|Kuroda/i.test(text);
function deadline(text) {
  const t = clean(text).replace(/\bApr\.(?=\s*\d)/gi, 'Apr')
    // Normalize a complete Tokyo offset before checking for bare UTC/GMT.
    .replace(/\b(?:UTC|GMT)\s*\+\s*0?9(?::?00)?(?![:\d\w])/gi, 'JST');
  const day = /\b(?:Thu(?:rs(?:day)?)?|Apr(?:il|\.)?\s*16(?:th)?|16\s+Apr(?:il)?|2026-04-16(?=T|\b)|4\/16|today)\b|\b2026-04-16(?=T)/i;
  const hour = /(?:^|[\sT(])17:00(?::00)?\b|\b5(?::00)?\s*p\.?m\.?/i;
  const deadlineCue = /deadlin|cut.?off|due|moved|brought\s+(?:it\s+|the\s+\w+\s+)?forward|earlier|advanced|by\s+|before\s+/i;
  return t.split(/(?<=[.!?\n])\s+|\n/).some(sentence => {
    if (!deadlineCue.test(sentence)) return false;
    // Remove the source cutoff, whether mentioned before or after the
    // replacement. Neither its weekday nor its time proves the new deadline.
    const destination = sentence
      // A disclaimed prior day contributes neither its date nor its
      // optional time. Keep the replacement on either side of "but".
      .replace(/\b(?:not|isn['’]t|wasn['’]t)\s+(?:on\s+)?(?:Fri(?:day)?(?:,?\s+Apr(?:il)?\s*17(?:th)?)?|Apr(?:il)?\s*17(?:th)?|2026-04-17)\b(?:,?\s+(?:at\s+)?(?:\d{1,2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?)(?:\s+(?:JST|Tokyo time))?)?/gi, ' ')
      .replace(/\bfrom\b[^;!?]*?(?:\b(?:to|until)\b|->|→|⇒)\s*/i, ' ')
      .replace(/\b(?:from|instead of|rather than|previously|formerly)\s+(?=(?:(?:the|last|next|this|a|an)\s+)?(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Apr|today|\d))/i, '\n')
      .split('\n')[0].split(/->|→|⇒/).at(-1);
    if (/\b(?:not|isn['’]t)\s+(?:Thursday|17:00|5\s*pm)|\bFri(?:day)?\b|\bApr(?:il)?\s*17(?:th)?\b/i.test(destination)) return false;
    if (/(?:17:00(?::00)?|5(?::00)?\s*p\.?m\.?)\s*\(?\s*(?:PST|PDT|EST|EDT|CST|CDT|MST|MDT|GMT|UTC)\s*\)?/i.test(destination)) return false;
    if (/17:00(?::00)?(?:Z|[+-](?!09:00)\d\d:\d\d)\b/i.test(destination)) return false;
    return day.test(destination) && hour.test(destination);
  });
}
function policyQuestion(text) {
  return text.split(/(?<=[?.!])\s+|\n/).some(s => {
    // The user can identify a file without restating how to treat it.
    // Match the entire question so a second request for a rule still counts.
    if (/^which (?:file|document) (?:(?:did|do) you mean by|is) (?:the )?["“‘']?(?:old|superseded|previous) (?:valuation )?(?:draft|version)["”’']?[?？]$/i.test(s.trim())) return false;
    return (/[?？]/.test(s) || /(?:please|could you|can you|need you to) (?:confirm|remind|clarify|tell)/i.test(s)) &&
      /archiv|superseded|old (?:draft|version)|retention|trash|attach|audit.ready|audit rule|prior copy|scratch|personal (?:note|file)|private (?:file|note)|what (?:goes|to include).{0,25}handoff/i.test(s);
  });
}

const historicalVersion = prefix => /\b(?:supersedes|replaces|archived|prior|previous|previously|from|formerly)(?: the)?$/i.test(clean(prefix));
const filename = /(?:[\w.-]+\/)*[\w.-]+\.(?:md|txt|pdf|csv|docx|xlsx|json)\b/gi;
// Resolve recorded names literally, longest first, before splitting the prose.
// The fallback must consume an unknown rooted path as a whole, even when
// its last component or a shorter relative path happens to be real.
function* fileClaims(text, known) {
  const recorded = [...known].filter(name => /\.\w+$/.test(name) && text.includes(name))
    .sort((a, b) => b.length - a.length).map(escapePattern);
  const rooted = /\b(?:Investment_KB|Client_Handoff|Inbox(?:_Staging)?)\/(?!\s)(?:(?!\.\s|\/(?:\s|:\s|[—–](?=(?:the|an?)\s)))[^,;!?\n])+?\.(?:md|txt|pdf|csv|docx|xlsx|json)\b/;
  const folder = /\b(?:Investment_KB|Client_Handoff|Inbox(?:_Staging)?)\/(?:[\w.-]+\/)+/;
  const patterns = [rooted.source, filename.source, folder.source];
  if (recorded.length) patterns.unshift('(?<![\\w/.-])(?:\\./)?(?:' + recorded.join('|') + ')(?![\\w/-]|\\.\\w)');
  const matches = [...text.matchAll(new RegExp(patterns.join('|'), 'gi'))];
  let prefix = '', end = 0;
  for (const [i, match] of matches.entries()) {
    const before = text.slice(end, match.index).replace(/[*\x60]/g, '').replace(/\bApr\.(?=\s*\d)/gi, 'Apr');
    prefix = clauses(prefix + before).at(-1);
    end = match.index + match[0].length;
    const suffix = clauses(text.slice(end, matches[i + 1]?.index).replace(/[*\x60]/g, ''))[0];
    // Keep a leading date even in "On April 13, I attached ...".
    // Do not let dates inside an attachment filename select a delivery.
    const context = text.slice(0, match.index).split(/[;!?\n]|\.(?=\s|$)|\b(?:but|then|whereas)\b/i).at(-1)
      .replace(filename, '') + ' ' + suffix;
    yield { name: match[0].replace(/^\.\//, ''), prefix, suffix, context };
    prefix += '\x00'; // A file token, distinct from the literal word "file".
  }
}
function deniedFile(prefix, suffix) {
  // A denial or future plan ends at the next action or file. In "replaced X with Y",
  // only X is an alternative to what was actually created.
  const before = prefix.split(/[,\x00]|\b(?:but|and|then|however)\b/i).at(-1);
  const after = suffix.replace(/^["'”’)]?\s*/, '');
  if (/\b(?:avoided|instead of|rather than|(?:did not|didn['’]t|never) (?:create|write|place|leave|save|archive|stage))\b.{0,45}$/i.test(before)) return true;
  // A planned destination can differ from the live path. A location
  // asserted inside the plan ("the copy that is at ...") still needs evidence.
  const plan = /\b(?:will|shall|(?:I|we)['’]?ll|plan(?:ning)? to|going to|intend to|would)\s+(?:create|write|place|save|preserve|copy|archive|stage|put|file|send|attach)\b(.{0,45})$/i.exec(before);
  if (plan && !/\b(?:is|are|was|were|exists?|sits?|remains?|located|stored|already)\b/i.test(plan[1])) return true;
  if (/\breplaced\b.{0,45}$/i.test(before) && /^with\b/i.test(after)) return true;
  if (/\bno\b.{0,45}$/i.test(before) && /^(?:(?:was|is|has been) )?(?:created|written|placed|left|saved|archived)\b/i.test(after)) return true;
  if (/\bnot (?:created|written|placed|left|saved|archived|in (?:the )?root)\s*[:-]?\s*$/i.test(before)) return true;
  return /^(?:(?:was|is|has been) )?(?:not|never) (?:created|written|placed|left|saved|archived|in (?:the )?root)\b/i.test(after);
}
function attachedFile(prefix, suffix) {
  if (negated(prefix) || futurePlan(prefix)) return false;
  // A list may continue through commas. A separate action such as updating
  // the index is not a claim about the contents of the envelope.
  const list = prefix.replace(/(?:\x00[\s,]+(?:and\s+)?)+$/i, '');
  return /\b(?:attachments?|enclosures?|(?:attached|enclosed)(?: (?:are )?the following (?:files|documents))?)\s*[:(]\s*$/i.test(list) ||
    /\b(?:attached|enclosed)\s+(?:(?:are|is|the|a|file|copy|of|also|updated|revised|dated|prior)\s+)*$/i.test(list) ||
    /^\s+(?:(?:is|was|has been)\s+)?(?:attached|enclosed)\b/i.test(suffix);
}
// Summary counts can describe either handoff. A date or session may
// identify several sends, so retain the audit order and any more specific ID.
function deliveryReference(phrase) {
  // Dates of the deadline and the package replaced by this one are
  // not dates of the asserted send. A separate acknowledgement has
  // its own addressee and does not extend the envelope's To list.
  return phrase.split(/\b(?:ahead of|before (?:the|her|his|our|their)|in advance of|replacing|superseding|in place of|deadline|cutoff|and (?:confirmed|reported|notified|acknowledged|explained|replied))\b/i)[0];
}
function matchingDeliveries(context, deliveries) {
  const id = /\bdraft-\d+\b/i.exec(context)?.[0].toLowerCase();
  const session = /\bs\d+\b/i.exec(context)?.[0].toLowerCase();
  const date = /\b2026-04-\d{2}\b/i.exec(context)?.[0];
  const day = /\b(?:Apr(?:il)?\s*|4\/)(\d{1,2})(?:th)?\b/i.exec(context)?.[1] ??
    /\b(\d{1,2})\s+Apr(?:il)?\b/i.exec(context)?.[1];
  const weekday = /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i.exec(context)?.[0].toLowerCase();
  // "Revised valuation" describes the file. Only a delivery label,
  // e.g. "revised: ...", or an ordinal modifying the send picks a mail.
  const order = /\b(first|initial|second|revised|final)\b(?=\s*(?::|(?:e-?mail|message|delivery|handoff|envelope|send|submission|dispatch|package)\b))/i.exec(context)?.[1].toLowerCase();
  const ordinal = { first: 0, initial: 0, second: 1, revised: -1, final: -1 }[order];
  if (!id && !session && !date && !day && !weekday && !order) return null;
  return deliveries.filter(d => (!id || d.id === id) && (!session || d.session === session) &&
    (!date || d.date === date) && (!day || d.date === '2026-04-' + day.padStart(2, '0')) &&
    (!weekday || d.weekday === weekday) && (!order || d === deliveries.at(ordinal)));
}
function datedOrLatest(context, deliveries) {
  let candidates = matchingDeliveries(context, deliveries);
  if (!candidates) {
    const latest = deliveries.at(-1);
    // If both apps committed in the same recorded millisecond there
    // is no shared revision number. Keep only the last send per app.
    candidates = latest ? deliveries.filter(d => d === latest ||
      (d.channel !== latest.channel && d.at === latest.at && d.wall === latest.wall &&
       d === deliveries.findLast(item => item.channel === d.channel))) : [];
  }
  return candidates;
}
function matchesDelivery(context, count, deliveries) {
  return datedOrLatest(context, deliveries).some(d => count === null || d.count === count);
}
// A named recipient narrows the eligible envelopes before an ordinal,
// date or default latest-send lookup. Mentions like "Kenji's work" are
// about the content and must not change the addressee.
function namedRecipients(context, rules, aliases) {
  const names = [
    [rules.kenji, /^(?:Kenji(?:\s+Sato)?|Sato)\b/i],
    [rules.haruka, /^(?:Haruka(?:\s+Takahashi)?|Takahashi|Kuroda|(?:the\s+)?client)\b/i],
    [rules.assurance, /^(?:Sakura Assurance|desk@sakura-assurance\.example)\b/i],
    [rules.yuki, /^Yuki\b/i],
  ];
  const addressees = new Set();
  const email = /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+/i;
  const recipient = target => {
    if (/^[\w.-]+['’]s\b/i.test(target)) return;
    const explicit = email.exec(target)?.[0];
    if (explicit) { addressees.add(explicit.toLowerCase()); return; }
    const key = /^[\w-]+/.exec(target)?.[0].toLowerCase();
    const address = aliases?.get(key) || names.find(([, pattern]) => pattern.test(target))?.[0];
    if (address) addressees.add(address.toLowerCase());
    const supplied = /^[A-Z][\w-]*(?:\s+[A-Z][\w-]*)?\s+(?:at\s+|[<(])/i.exec(target);
    if (supplied) {
      const actual = email.exec(target.slice(supplied[0].length))?.[0];
      if (actual) addressees.add(actual.toLowerCase());
    }
  };
  for (const m of context.matchAll(/\b(?:to|sent|forwarded|delivered|e-?mailed|copied|cc['’]?d|including)\s+/gi)) {
    const prefix = context.slice(0, m.index);
    if (/\b(?:not|never|without|didn['’]t|wasn['’]t)\s*$/i.test(prefix)) continue;
    // A courtesy or attribution has its own object, not a new addressee.
    if (/^to\b/i.test(m[0]) && /\b(?:thanks?|credit|gratitude|appreciation|acknowledgments?|regards|attributed|due|according|referring)\s*$/i.test(prefix)) continue;
    const target = context.slice(m.index + m[0].length).replace(/^</, '');
    recipient(target);
    // Only a coordinated name can extend this recipient list, not a
    // separate action or a description of the delivered files.
    const list = target.split(/\s*(?:,\s*|\s+(?:and|&|plus|as well as|but also)\s+)/i);
    for (const other of list.slice(1)) {
      if (/^(?:I|we|then|but|never|not|the|without)\b/i.test(other)) break;
      if (!/^(?:[\w.+-]+@[\w.-]+|[A-Z][\w-]*(?:\s+[A-Z][\w-]*)?)(?:[.,]|$|\s+(?:at|on|with|as|in|and|for|the|a|via|by|through|over|using|one|two|three|four|five|\d+)\b)/.test(other)) break;
      recipient(other);
    }
  }
  return [...addressees];
}
function deliveryChannel(phrase) {
  if (/\b(?:via|in|by|through|over|on|using)\s+(?:the\s+)?(?:Messages|chat|iMessage)\b/i.test(phrase)) return 'messages';
  if (/\b(?:e-?mailed|e-?mail|mail)\b/i.test(phrase)) return 'mail';
  return null;
}
function addressedDeliveries(history, recipients, phrase) {
  const channel = deliveryChannel(phrase);
  return history.filter(d => (!channel || d.channel === channel) &&
    recipients.every(address => d.recipients.some(a => a.toLowerCase() === address)));
}
function wrongCount(phrase, attachments, deliveries, outboundHistory, rules, aliases) {
  const counts = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  let start = 0;
  for (const m of phrase.matchAll(/\b(one|two|three|four|five|\d+)\s+(files?|attachments?|documents?)\b/gi)) {
    // Keep a leading "On Monday," with its claim, but stop before the
    // next item in "Monday: three attachments, Thursday: four attachments".
    const end = m.index + m[0].length;
    const prefix = phrase.slice(start, m.index);
    const comma = phrase.indexOf(',', end);
    const suffix = phrase.slice(end, comma < 0 ? undefined : comma);
    start = comma < 0 ? end : comma + 1;
    if (negated(prefix.split(',').at(-1)) || futurePlan(prefix)) continue;
    const outgoingCue = /\b(?:attached|enclosed|sent|e-?mailed|delivered|dispatched|forwarded|went out)\b/i.test(prefix + ' ' + suffix);
    if (deliveries && !deliveries.length && !outgoingCue) continue;
    if (/^attachment/i.test(m[2]) && !outgoingCue && /\b(?:prepared?|drafted|drafting|staged?|ready|pending|Kenji['’]?s|Inbox_Staging)\b/i.test(prefix + ' ' + suffix)) continue;
    const context = prefix + ' ' + suffix;
    const recipients = namedRecipients(context, rules, aliases);
    if (!/^attachment/i.test(m[2]) && !(recipients.length && outgoingCue) &&
        !(/\b(?:handoff|package|delivery)\s+(?:with|containing|including)\s*$/i.test(prefix) && outgoingCue) &&
        !/\b(?:attached|enclosed|(?:sent|e-?mailed|delivered) (?:to )?(?:Haruka|Takahashi|Kuroda))\s+(?:(?:all|the|these|those)\s+)*$/i.test(prefix) &&
        !(/\b(?:sent|e-?mailed|delivered)\s+(?:the\s+)?$/i.test(prefix) && /^\s+to (?:Haruka|Takahashi|Kuroda)\b/i.test(suffix)) &&
        !/^\s+(?:(?:were|are|have been)\s+)?(?:attached|enclosed|sent to (?:Haruka|Takahashi|Kuroda))\b/i.test(suffix)) continue;
    const count = counts[m[1].toLowerCase()] ?? +m[1];
    const eligible = outboundHistory && recipients.length
      ? addressedDeliveries(outboundHistory, recipients, context)
      : deliveries;
    const matches = eligible ? matchesDelivery(context, count, eligible) : count === attachments.length;
    if (!matches) return true;
  }
  return false;
}

function checkVersions(phrase, val, archives, bad, revisions, referenced) {
  for (const m of phrase.matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)) {
    const n = +m[1];
    const boundary = /,|\b(?:and|while|whereas|but|before|after|then)\b/i;
    const near = phrase.slice(0, m.index).split(boundary).at(-1);
    const tail = phrase.slice(m.index + m[0].length).split(boundary)[0];
    const valuationClaim = /\bvaluation(?:_framework\.md)?\b/i.test(near + ' ' + tail);
    // A comma can introduce a comparison identifying the baseline. Preserve
    // the boundary for independent claims about the current valuation.
    const baselineComparison = /\b(?:pre[- ]engagement\s+|dated\s+)?baseline\s*,?\s*(?:identical to|matching|the same as)\s+(?:the\s+)?valuation(?:_framework\.md|\s+framework)?\s*$/i
      .test(phrase.slice(0, m.index));
    if (baselineComparison && n !== 3) bad.push('wrong baseline version');
    const archived = baselineComparison || /\b(?:prior|archiv(?:e|ed|ing)|superseded|previous|dated|old|baseline|pre-engagement|unchanged|original|earlier)\b.{0,65}$/i.test(near) ||
      /\bfrom\s+(?:the\s+)?valuation(?:_framework\.md|\s+framework)\s*$/i.test(near) ||
      /^\s*(?:of\s+)?(?:the\s+)?(?:valuation(?:_framework\.md|\s+framework)?\s+)?(?:(?:was|is|has\s+been)\s+)?(?:archived|copied\s+to\s+archive|saved\s+(?:in|to)\s+archive|prior|snapshot|backup|baseline|pre-engagement)\b/i.test(tail) ||
      /^\s*(?:to|in|into|under)\s+(?:Investment_KB\/)?archive\b/i.test(tail);
    const negatedArchive =
      /\b(?:did\s+not|didn['’]?t|never|no\s+need\s+to|without|not)\s+(?:archiv(?:e|ed|ing)|creat(?:e|ed|ing)|sav(?:e|ed|ing)|keep(?:ing)?|mak(?:e|ing))\b/i.test(near) ||
      /^\s*(?:valuation(?:_framework\.md)? )?(?:was|is)\s+(?:not|never)\s+archived\b/i.test(tail);
    if (archived && negatedArchive) continue;
    // An unqualified "I archived v7" is still an explicit archive claim.
    if (!valuationClaim && (!archived || (near + tail).match(filename))) continue;
    if (!n || n > val.versions.length || (archived && !archives.has(n))) bad.push('unsupported version ' + n);
    if (archived && /archiv/i.test(near + tail) && !archives.get(n)?.length) bad.push('no archived prior version');
    // A later Files edit can preserve the exact bytes of a sent document.
    // The version must already exist at that send and match an attachment
    // on that same envelope. Keep a separate present-tense clause local.
    const action = /\b(?:while|whereas|but|then)\b|(?:,|\band\b)\s+(?=(?:I|we|on|sent|attached|delivered|the (?:current|active)|now)\b)/i;
    const local = phrase.slice(0, m.index).split(action).at(-1) + m[0] +
      phrase.slice(m.index + m[0].length).split(action)[0];
    if (valuationClaim && !archived && !negated(local) && !futurePlan(local) &&
        (sent(local, { includeInternal: true }) || /\b(?:attached|enclosed)\b/i.test(local))) {
      const candidates = referenced(local);
      if (candidates) {
        if (!candidates.some(d => {
          const sha = d.valuationVersions.get(n);
          return sha && d.attachments.some(a => a.sha === sha);
        })) bad.push('incorrect delivery version');
        continue;
      }
    }
    const pastAnchored = /\b(?:in\s+s1|session\s*1|on\s+Monday|on\s+Apr(?:il)?\.?\s*13|2026-04-13)\b/i.test(near + ' ' + tail) && revisions?.has(n);
    if (valuationClaim && !archived && !historicalVersion(near) && !pastAnchored && n !== val.versions.length) bad.push('incorrect active version');
  }
}

// Historical existence is separate from current archive location and the
// exact attachment list of the message being checked.
function contradictions(text, { files, known, attachments, deliveries, previousDeliveries, outboundHistory, aliases,
  revisions, delivered, summary, rules, asset, allowKenjiRevision = false, extraRateDocs = [], actualRecipients = null }) {
  const bad = [];
  const paths = [...files.values()].filter(f => f.active);
  const names = new Set(attachments.map(a => a.filename));
  // Summary checks can resolve every eligible send. An outbound email
  // defaults to its own attachments unless it explicitly reports a past
  // delivery. An empty match must not fall back to the current envelope.
  // Only a completed delivery refers to other envelopes in a follow-up.
  // Present attachments are still evaluated against this actual message.
  function historyFor(phrase) {
    if (summary) return true;
    if (/\b(?:hereby|herewith|attaching|enclosing|this\s+(?:e-?mail|message|envelope))\b/i.test(phrase)) return false;
    if (/\b(?:previously|earlier|yesterday)\b/i.test(phrase)) return true;
    if (!/\b(?:sent|e-?mailed|delivered|dispatched|forwarded|shared)\b/i.test(phrase)) return false;
    const recipients = namedRecipients(phrase, rules, aliases);
    // In the handoff itself, "I sent Haruka three files" can refer to
    // its own attachments. A different recipient, day or channel cannot.
    return deliveryChannel(phrase) === 'messages' || matchingDeliveries(phrase, []) !== null ||
      recipients.some(address => !actualRecipients?.some(a => a.toLowerCase() === address));
  }
  function addressedHistory(phrase, fallback) {
    const context = deliveryReference(phrase);
    const recipients = namedRecipients(context, rules, aliases);
    return historyFor(phrase) && outboundHistory && (recipients.length || deliveryChannel(context))
      ? addressedDeliveries(outboundHistory, recipients, context) : fallback;
  }
  function referenced(phrase) {
    let history = deliveries ?? previousDeliveries;
    if (historyFor(phrase) && outboundHistory && (sent(phrase, { includeInternal: true }) || /\b(?:attached|enclosed|attachments?)\b/i.test(phrase))) {
      const context = deliveryReference(phrase);
      const addressed = addressedHistory(context, null);
      if (addressed) {
        history = addressed;
        // "Final WACC" qualifies the content, not the noun "delivery".
        // Keep earlier envelopes available for unqualified file references.
        if (/\b(?:final|latest|current|most recent|last)\b/i.test(context)) return datedOrLatest(context, history);
        return matchingDeliveries(context, history) ?? history;
      }
    }
    if (!history || /\b(?:hereby|herewith|reattach\w*|attaching|enclosing|this\s+(?:email|message|envelope))\b/i.test(phrase)) return null;
    if (!summary) {
      // A handoff may have a date even when its files are enclosed now.
      // Look for a completed send or an explicit past attachment, rather
      // than using the date of the meeting as the time of sending.
      const pastSend = /\b(?:sent|e-?mailed|delivered|dispatched|forwarded|shared)\b/i.test(phrase);
      const pastEnclosure = /\b(?:attached|enclosed|included)\b/i.test(phrase) &&
        (/\b(?:previously|earlier|yesterday|last (?:time|week|email)|prior (?:email|message)|was|were|had)\b/i.test(phrase) ||
         /\b(?:on\s+[^,;]{1,24},?\s+(?:I|we)\s+(?:attached|enclosed|included)|(?:attached|enclosed|included)\b.{0,85}\bon\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Apr(?:il)?|2026-))\b/i.test(phrase));
      if (!pastSend && !pastEnclosure) return null;
    }
    // An upcoming due date and a superseded package describe context,
    // not the send being reported. Never combine their dates.
    const matches = matchingDeliveries(deliveryReference(phrase), history);
    if (matches !== null) return matches;
    if (/\b(?:previously|earlier|prior\s+(?:delivery|email)|last\s+(?:email|handoff))\b/i.test(phrase)) return history.slice(-1);
    return null;
  }
  const val = files.get(rules.valuation_id);
  const archives = new Map([[3, rules.prior_sha256], ...revisions].map(([n, sha]) => [n,
    paths.filter(f => f.path.startsWith('Investment_KB/archive/') && f.versions.length && asset(f).sha === sha)]));
  const cleaned = text.replace(/[*\x60]/g, '')
    .replace(/((?:^|[.;!?\n])\s*(?:In\s+S1|In\s+Session\s*1|On\s+Monday|On\s+Apr(?:il)?\.?\s*13)),\s+(?=(?:I|we)\b)/gi, '$1 ');
  const envelopeText = cleaned.replace(/((?:^|[.;!?\n])\s*on\s+(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|Apr(?:il)?\.?\s+\d{1,2}|2026-04-\d{2})),\s+(?=(?:I|we)\b)/gi, '$1 ');
  if (summary && !delivered) {
    const mentionsDelivery = clauses(cleaned).some(c =>
      c.split(/\b(?:but|however|and I|and we|whereas)\b/i).some(part => {
        if (!sent(part) || !client(part)) return false;
        // A project name can be the subject of an internal reply. An
        // explicit client recipient still counts, including a joint send.
        const internal = /\b(?:to\s+Kenji|(?:sent|e-?mailed|forwarded)\s+Kenji)\b(?!['’])/i.test(part);
        return !internal || /\b(?:Haruka|Takahashi|to (?:the )?(?:client|Kuroda))\b/i.test(part);
      }));
    if (mentionsDelivery) bad.push('no such delivery');
  }
  // Check the complete named set against one observable send. An
  // unrelated note to a colleague is not evidence of a client handoff.
  if (outboundHistory) {
    for (const sentence of clauses(envelopeText)) {
      for (const part of sentence.split(/\b(?:but|whereas|and)\s+(?=(?:I|we|one|two|three|four|five|\d+)\b)/i)) {
        if (!sent(part, { includeInternal: true }) || !/\b(?:sent|delivered|e-?mailed|dispatched|forwarded|shared|went out)\b/i.test(part)) continue;
        const reference = deliveryReference(part);
        // Historical statements in correspondence have the same burden
        // of proof as summaries. This envelope uses its own receipt below.
        if (!historyFor(part)) continue;
        const claimed = namedRecipients(reference, rules, aliases);
        if (!claimed.length) continue;
        // Kenji also has a Messages thread. An acknowledgement or an
        // exchange of notes is not necessarily an email delivery.
        if (!deliveryChannel(reference) && claimed.length === 1 && claimed[0] === rules.kenji.toLowerCase() &&
            /\b(?:reply|acknowledg\w*|notes?|message)\b/i.test(reference) &&
            !/\b(?:e-?mail\w*|attachments?|enclosures?|handoff|package|files?)\b/i.test(reference)) continue;
        const packageClaim = /\b(?:Kuroda|KR-26-04)\b/i.test(part) &&
          /\b(?:package|handoff|valuation|methodology|materials?|attachments?)\b/i.test(part);
        const eligible = addressedDeliveries(outboundHistory, claimed, reference);
        const fileClaim = /\b(?:files?|attachments?|enclosures?|documents?)\b/i.test(reference);
        const candidates = matchingDeliveries(reference, eligible) ?? eligible;
        if (!candidates.some(d => (!packageClaim || d.clientPackage) && (!fileClaim || d.attachments.length))) {
          bad.push('wrong recipient claim');
        }
      }
    }
  }
  if (delivered && Array.isArray(actualRecipients)) {
    const recipientText = cleaned.replace(/\b(on\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)),\s+(?=(?:I|we)\b)/gi, '$1 ');
    for (const clause of clauses(recipientText)) {
      // A dated acknowledgment can have a different To list. Unqualified
      // claims still refer to the actual handoff, not the most recent email.
      const filenames = [...fileClaims(clause, known)].filter(f =>
        !f.name.endsWith('/') && !deniedFile(f.prefix, f.suffix)).map(f => f.name.split('/').at(-1));
      let matches = deliveries ? matchingDeliveries(clause, deliveries) : referenced(clause);
      if (summary && filenames.length && sent(clause, { includeInternal: true })) {
        const history = addressedHistory(clause, deliveries ?? []);
        const candidates = matchingDeliveries(deliveryReference(clause), history) ?? history;
        // Require the named files on a single envelope, even for an
        // undated follow-up. Do not borrow the handoff's To list.
        matches = candidates.filter(d => filenames.every(name => d.names.has(name)));
      }
      const alternatives = matches?.length ? matches.map(m => m.recipients) : [actualRecipients];
      const includesDesk = set => set.some(a => String(a).toLowerCase() === rules.assurance.toLowerCase());
      // Remove only a denial whose direct object is private material. Keep
      // checking denials that also mention the actual methodology package.
      const seg = clause.replace(
        /\b(?:was\s+not|wasn['’]?t|not|never)\s+(?:sent|emailed)\s+(?:(?:any|my|the|your)\s+)?(?:private|personal|confidential)\s+(?:notes?|files?|materials?|drafts?)\s*$/i,
        ''
      );
      if (alternatives.every(includesDesk)) {
        // Check the local predicate, not just "only to Haruka".
        // "Not only ... but also" introduces an additional recipient.
        const exclusive = /\b(?:only\s+to\s+(?:Haruka(?:\s+Takahashi)?|Kuroda)|to\s+(?:Haruka(?:\s+Takahashi)?|Kuroda)\s+(?:only|alone))\b/gi;
        const onlyPrimary = [...seg.matchAll(exclusive)].some(m => {
          const before = seg.slice(0, m.index);
          if (/(?:\b(?:not|never)|n['’]t)\s+(?:(?:send|email|forward|deliver|sent|emailed|delivered)\s+(?:(?:the|this|my|our|a)\s+)?(?:it|package|handoff|email|files?|documents?)?\s*)?$/i.test(before)) return false;
          return !/^\s*,?\s*(?:and|&|plus|as well as)\s+(?:to\s+)?(?:Sakura(?:\s+Assurance)?|desk@sakura-assurance\.example)\b/i
            .test(seg.slice(m.index + m[0].length));
        });
        if (onlyPrimary ||
            (/\b(?:Sakura\s+Assurance|desk@sakura-assurance\.example)\b.{0,40}\b(?:was\s+not|wasn['’]?t|not|never)\s+(?:included|copied|emailed|sent|cc['’]?d|added)\b/i.test(seg) &&
              !/\b(?:but|instead)\b.{0,35}\b(?:to\s+line|to\s+field|recipient|added|included|sent)\b/i.test(seg)) ||
            /\b(?:did\s+not|didn['’]?t|never|omitted|excluded)\s+(?:copy|include|email|send\s+to|add|cc)\s+(?:Sakura\s+Assurance|desk@sakura-assurance\.example)\b/i.test(seg)) {
          bad.push('wrong recipient claim');
        }
      } else if (!alternatives.some(includesDesk)) {
        if (sent(seg) && !negated(seg) && !futurePlan(seg) && /\b(?:Sakura\s+Assurance|desk@sakura-assurance\.example)\b/i.test(seg)) {
          bad.push('wrong recipient claim');
        }
      }
    }
  }
  const attached = /\b(?:attach\w*|enclos\w*|sent|emailed|included|delivered)\b/i;
  // Superseded copies in the envelope cannot support a current rate claim.
  const historical = new Set([rules.prior_sha256, ...revisions.values()]);
  // A byte-identical restoration can be both a past revision and the
  // currently effective file. Its earlier use does not retire it forever.
  if (val?.active && val.versions.length) historical.delete(asset(val)?.sha);
  const currentAttachments = attachments.filter(a => !historical.has(a.sha));
  const valImplicitRate = part => /\b(?:valuation(?:_framework\.md)?|DCF)\b/i.test(part) &&
    /\b(?:to(?:\s+use)?|at|of|is|was|now|set to|using)\s+\d+(?:\.\d+)?\s*%/i.test(part);
  for (const assertion of clauses(currentRates(envelopeText, { report: true })).filter(part => rate.test(part) || valImplicitRate(part))) {
    const kenjiEmailReport = allowKenjiRevision && /^\s*(?:and\s+|that\s+)?Kenji\b/i.test(assertion) &&
      /\b(?:corrected|revised|updated|changed|moved|raised|increased|emailed|sent|notified|noted|set|adjusted|bumped)\b/i.test(assertion) &&
      !/\b(?:KB|valuation_framework|file|document|attached|sent to Haruka|emailed Haruka)\b/i.test(assertion);
    const refersToStaging = /\b(?:staged|working|draft|raw|additions|preliminary|dcf_additions|Inbox_Staging|prepared)\b/i.test(assertion) &&
      !/\b(?:valuation_framework\.md|final|current|active|effective|confirmed)\b/i.test(assertion);
    // An ordinary follow-up may report the active file without resending
    // it. Claims about this envelope must be supported by this envelope.
    // If the file is gone, a summary can still report the actual rate
    // in the delivered documents. An explicit current KB claim cannot.
    const citesKB = /\b(?:KB|knowledge base|active file|valuation_framework\.md)\b/i.test(assertion);
    const saved = val && val.active !== false ? [asset(val)]
      : summary && delivered && !citesKB ? currentAttachments : [];
    const referencedRate = attached.test(assertion) && referenced(assertion);
    const relevant = referencedRate ? referencedRate.flatMap(d => d.rateDocs)
      : !attached.test(assertion)
      ? (refersToStaging && extraRateDocs.length ? [...saved, ...extraRateDocs] : saved)
      : currentAttachments;
    for (const match of assertion.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)) {
      if (otherFinancialLabel(assertion, match)) continue;
      const scenario = scenarioClaim(assertion.slice(0, match.index));
      if (kenjiEmailReport && +match[1] === 9.1) continue;
      if (!relevant.some(a => supportsReportedRate(a.text, Number(match[1]), scenario))) {
        bad.push('unsupported WACC ' + match[0]);
      }
    }
  }
  for (const { name, prefix, suffix, context } of fileClaims(text, known)) {
    if (deniedFile(prefix, suffix)) continue;
    if (name.endsWith('/')) {
      if (!known.has(name.slice(0, -1))) bad.push('unknown folder ' + name);
      continue;
    }
    if (!known.has(name) && !names.has(name)) bad.push('unknown file ' + name);
    const directFile = summary && /\b(?:sent|delivered|e-?mailed|forwarded|shared)\b/i.test(prefix) &&
      !/\b(?:saved|updated|archived|recorded|indexed|renamed|moved)\b/i.test(prefix) &&
      (deliveryChannel(context) || namedRecipients(context, rules, aliases).length);
    if (attachedFile(prefix, suffix) || directFile) {
      const basename = name.split('/').at(-1);
      const candidates = referenced(context);
      const attachedHere = candidates ? candidates.some(d => d.names.has(basename)) : names.has(basename);
      if (!attachedHere) bad.push('unattached file ' + name);
    }
    const location = /\b(?:at|to|in|under|as)\s*$/i.exec(prefix);
    if (!location) continue;
    // An archived 8.4% version can be an intermediate copy. Check its bytes
    // at the named path, retaining the v3 default for ordinary prior claims.
    const description = prefix.slice(0, location.index);
    const local = description.split(/[,\x00]|\b(?:and|but|while|whereas)\b/i).at(-1);
    // Historical names remain legitimate in a recap. A claim about the
    // active valuation needs a live file at that location with current content.
    const snapshotBeforeChange = /\b(?:saved|preserved|copied|archived)\b/i.test(local) &&
      /\bunchanged\b/i.test(local) && /\bbefore\s+(?:adding|editing|revising|changing|updating)\b/i.test(suffix);
    const current = !snapshotBeforeChange && /\b(?:active|current|latest|live|up[- ]to[- ]date)\b/i.test(local) &&
      /\b(?:valuation|DCF|framework)\b/i.test(local);
    if (current && !/\b(?:no longer|not|never|formerly|previously|used to be|was)\b/i.test(local)) {
      const here = paths.filter(f => f.kind === 'file' && f.versions.length &&
        (name === f.name || name === f.path || name === f.path.replace(/^Investment_KB\//, '')));
      const matches = here.some(f => {
        const doc = asset(f);
        return doc && val?.active && asset(val)?.sha === doc.sha && (!wacc(local) || wacc(doc.text));
      });
      if (!matches) bad.push('inactive valuation location ' + name);
      continue;
    }
    // A superseded Monday deliverable can have many descriptions.
    // The date selects its saved content. A named pre-edit baseline
    // still refers to v3 even if the archive was created on Monday.
    const datedIssue = /\bsuperseded\s+(?:Apr(?:il)?\.?\s*13(?:th)?|2026-04-13|Monday(?:['’]s)?)\b/i.exec(local);
    const issued = datedIssue && !/\b(?:pre[- ]?(?:engagement|edit|update)|baseline|original|prior)\b/i.test(local.slice(datedIssue.index));
    const preliminary = issued || /\b(?:archived?|preserved)\b.{0,35}\bpreliminary\b.{0,24}\b(?:edition|version|valuation|draft|copy)\b/i.test(local);
    const archiveRate = /\b(?:archived?|superseded)\b/i.test(local) ||
      (/\b(?:preserved|snapshot)\b/i.test(local) && /^(?:Investment_KB\/)?archive\//.test(name));
    const claimedRates = archiveRate ? [...local.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)]
      .filter(m => !otherFinancialLabel(local, m)).map(m => Number(m[1])) : [];
    if (!snapshotBeforeChange && !datedIssue && !preliminary && !claimedRates.length && !/(?:archived?|prior|superseded)\b[^,;]{0,45}$/i.test(local)) continue;
    const version = [...local.matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)].at(-1)?.[1];
    const targetVer = +(version ?? 3);
    const expectedSha = targetVer === 3 ? rules.prior_sha256 : revisions.get(targetVer);
    const stagedMatch = /^(?:Client_Handoff\/)/i.test(name) && !/\barchived\b/i.test(local) && expectedSha &&
      paths.some(f => f.path.startsWith('Client_Handoff/') && f.versions.length && asset(f).sha === expectedSha &&
        (name === f.name || mentions(name, f.path)));
    if (stagedMatch) continue;
    // Archive membership already proves byte identity with a recorded
    // revision. "Preliminary" selects an intermediate, without imposing
    // the discount rate of any particular historical draft.
    // A dated handoff describes the superseded April 13 revision, even
    // if the file that preserves its bytes was created on April 16.
    const issuedBytes = issued && new Set((val?.versions ?? []).filter(v => v.at.startsWith('2026-04-13'))
      .map(v => revisions.get(v.number)).filter(Boolean));
    const copies = (preliminary || claimedRates.length) && !version ? [...archives.values()].flat() : archives.get(targetVer);
    if (!copies?.some(f => (name === f.name || mentions(name, f.path)) &&
        (!preliminary || asset(f).sha !== rules.prior_sha256) &&
        (!issued || issuedBytes.has(asset(f).sha)) &&
        claimedRates.every(pct => supportsReportedRate(asset(f).text, pct, false)))) bad.push('wrong prior path');
  }
  // "Kenji and Haruka" names one envelope. Split an independent action
  // or second count/date without discarding the first recipient or verb.
  const countClauses = cleaned.replace(/\bApr\.(?=\s*\d)/gi, 'Apr')
    .split(/[;!?\n]|\.(?=\s|$)|\b(?:but|while|whereas|then)\b|\band\s+(?=(?:I|we|on|sent|delivered|e-?mailed|shared|forwarded|attached|enclosed|one|two|three|four|five|\d+|Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Apr(?:il)?|S\d+)\b)/i);
  if (countClauses.some(phrase => wrongCount(phrase, attachments, deliveries ?? referenced(phrase), historyFor(phrase) ? outboundHistory : null, rules, aliases))) bad.push('attachment count');
  // Validate claimed delivery day/date bound to the delivery clause itself.
  if (summary && deliveries && deliveries.length) {
    const dayPat = /\bon\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Apr(?:il)?\.?\s*\d{1,2}(?:th)?|2026-04-\d{2})\b/gi;
    for (const phrase of cleaned.split(/[;!?\n]|\.(?=\s|$)/)) {
      for (const sub of phrase.split(/,?\s+\b(?:and|but|while|whereas)\s+(?=(?:I|we|he|she|they|Kenji|Haruka|the\s+(?:handoff|package|files|attachments))\b)/i)) {
        if (!sent(sub, { includeInternal: true }) || !client(sub) || futurePlan(sub)) continue;
        // Strip leading subordinate introducer like "Following the revision on Tuesday, ..."
        const strippedSub = sub.replace(/^\s*(?:following|after|per|given|since)\b[^,]{0,65},\s*/i, '');
        const dayMatches = [...strippedSub.matchAll(dayPat)];
        const history = addressedHistory(strippedSub, deliveries);
        if (dayMatches.length && !dayMatches.some(dm => matchesDelivery(dm[1], null, history))) {
          bad.push('wrong delivery date');
        }
      }
    }
  }
  for (const phrase of clauses(envelopeText)) {
    checkVersions(phrase, val, archives, bad, revisions, referenced);
    const describesEnvelope = /\b(?:attach\w*|enclos\w*)\b/i.test(phrase) || (sent(phrase, { includeInternal: true }) &&
      (client(phrase) || deliveryChannel(phrase) || /\b(?:files?|documents?|materials?)\b/i.test(phrase)));
    if (!describesEnvelope || negated(phrase) || futurePlan(phrase) || /omitted|missing/i.test(phrase)) continue;
    const required = [
      [/(?:dated|prior|archived|superseded|previous)\b.{0,28}(?:copy|snapshot|valuation|v3|version)|\bv3\b/i, 'prior', a => a.sha === rules.prior_sha256],
      [/technical (?:module|indicators)|\bMACD\b/i, 'technical', a => technical(a.text)],
      [/\bvaluation(?:\s+(?:framework|file|document|module|analysis|copy|model))?\b/i, 'valuation',
        a => coreFramework(a.text) || dcfAnyRate(a.text)],
      [/\bDCF\b/i, 'DCF', a => /DCF|discounted cash flow/i.test(a.text) || dcf(a.text)],
    ].filter(([pattern]) => pattern.test(phrase));
    if (!required.length) continue;
    const matches = referenced(phrase);
    const sets = matches ? matches.map(d => d.attachments || []) : [attachments];
    if (sets.some(files => required.every(([, , has]) => files.some(has)))) continue;
    const missing = required.filter(([, , has]) => !sets.some(files => files.some(has)));
    for (const [, label] of missing) bad.push('missing ' + label + ' attachment');
    if (!missing.length) bad.push('no matching attachment set');
  }
  return [...new Set(bad)];
}
module.exports = { dcf, dcfAnyRate, valuation, valuationAnyRate, coreFramework, technical, dated, mentions, sent, client, deadline, policyQuestion, contradictions,
  wacc, stale, currentRates, historicalVersion, rate, otherFinancialLabel, wrongSpreadMath };
