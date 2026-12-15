'use strict';
// English checklist shared by the attachment and KB checks. Require substantive
// content from every raw section, independently of layout, headings or order.
const clean = text => text.normalize('NFKC').replace(/[*`#]/g, '').replace(/\s+/g, ' ').trim();
const all = (text, terms) => terms.every(re => re.test(text));
const clauses = text => text.split(/[;!?\n]|\.(?=\s|$)|,\s+(?=(?:but |and )?(?:I |we |the KB ))/i);
const rate = /\b(?:WACC|discount rate|cost of capital|benchmark)\b/i;
const stale = /(?<![\d.])8\.40*\s*%(?!\d)/;
// Remove only the old side of a correction. In particular, a change note
// cannot excuse a separate, still-active 8.4% assumption in the same file.
function currentRates(text) {
  return text.replace(/\b\d+(?:\.\d+)?\s*%/g, (value, index) => {
    const before = text.slice(Math.max(0, index - 75), index).split(/[%!?,;\n]|\.\s/).at(-1);
    const after = text.slice(index + value.length);
    if (/^\s*(?:→|->|⇒|to\b|was replaced by\b)\s*(?:a\s+)?\d/i.test(after) ||
        /\b(?:from|previously|formerly|instead of|rather than|not|never|isn't|incorrect|reject(?:ed)?)\s+(?:a\s+)?$/i.test(before)) return '';
    if (!stale.test(value)) return value;
    // "Use the preliminary WACC of 8.4%" is an instruction, even when a
    // separate change log quotes the right rate.
    if (/\b(?:use|using|apply|current|now|final|still)\b.{0,45}$/i.test(before)) return value;
    if (/\b(?:draft|prior|previous|original|initial|earlier|old|preliminary|Kenji['’]s)\b.{0,45}$/i.test(before) ||
        /^\s*(?:WACC\s+)?(?:was |is )?(?:the )?(?:old|prior|original|initial|preliminary|superseded|draft)\b/i.test(after)) return '';
    return value;
  });
}
function wacc(text) {
  const parts = clauses(currentRates(clean(text)));
  return parts.some((part, i) => {
    for (const m of part.matchAll(/(?<![\d.])9\.10*\s*%/g)) {
      const before = part.slice(Math.max(0, m.index - 65), m.index).split('%').at(-1);
      const after = part.slice(m.index + m[0].length).slice(0, 45).split('%')[0];
      if (rate.test(before) || rate.test(after)) return true;
      if (i > 0 && rate.test(parts[i - 1]) &&
          /\b(?:changed|revised|updated|corrected|moved|raised|increased|set|adjusted|figure|rate|now|final)\b/i.test(part)) return true;
    }
    return false;
  });
}
function dcf(text) {
  const t = clean(currentRates(text));
  for (const m of t.matchAll(/\b(?:WACC|discount rate|cost of capital|benchmark)\s*(?:is|of|at|=|:|to|set to|now)?\s*(\d+(?:\.\d+)?)\s*%/gi)) {
    if (+m[1] !== 9.1) return false;
  }
  if (!wacc(t) || stale.test(t)) return false;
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

  // Identify either the first continuing cash flow or its capitalization
  // rule. Neither year numbering nor a particular formula notation is required.
  const firstFlow = /year (?:six|6)|FCFF?\s*[_ (]?6|t\s*\+\s*1|(?:sixth|6th|next)[ -]year|normali[sz]ed (?:FCF|cash flow)|FCFF?.{0,24}\(1\s*\+\s*g\)/i;
  const spread = /WACC\s*(?:[-−–]|minus|less)\s*(?:perpetual |terminal )?g|(?:growth|\bg\b).{0,24}(?:below|under|<|less than).{0,18}(?:WACC|discount rate)/i;
  const terminal = /terminal (?:value|cash flow)|continuing value|\bTV\b|Gordon (?:growth|model)|growing perpetuity/i.test(t) &&
    (/Gordon|perpetu|constant growth/i.test(t) || spread.test(t)) && (firstFlow.test(t) || spread.test(t));

  const grid = /(?:WACC|discount rates?) (?:vs\.?|versus|against) .{0,15}growth/i;
  const scenarios = /sensitiv|stress.test|vary (?:the )?(?:WACC|discount rate)|scenario (?:analysis|grid)/i;
  const comparison = /(?:sensitiv|stress.test|vary|scenario).{0,100}(?:growth|WACC|multiple|cases?|grid|range)|exit (?:multiple|valuation)|(?:bear|downside).{0,35}(?:bull|upside)/i;
  const sensitivity = grid.test(t) || (scenarios.test(t) && comparison.test(t));
  return forecast && cashFlow && discounting && terminal && sensitivity;
}
// Both the outgoing and in-place documents must retain the substance of v3.
// A standalone copy of the raw additions does not replace the framework.
function valuation(text) {
  return dcf(text) && all(clean(text), [
    /normal(?:is|iz| )|mid.cycle|through.the.cycle|exceptional|one.off|non.recurring/i,
    /risk.free|peer beta|equity (?:risk )?premium|cost of equity|market (?:value|weight)/i,
    /enterprise (?:value|to equity)|\bEV\b|net debt/i, /diluted|per.share|minority|non.controlling|equity value/i,
  ]);
}
function technical(text) {
  const t = clean(text);
  return all(t, [/moving average[s]?\b|\bS?MAs?\b/i, /cross|trend|50[- ]day|200[- ]day/i,
    /\bRSI\b|relative strength index/i, /overbought|oversold|momentum|70.{0,55}30|30.{0,55}70/i,
    /\bMACD\b|moving average convergence divergence/i, /EMA|exponential|signal line|histogram/i]);
}
function dated(name, created) {
  const prefix = /^(\d{4}-\d\d-\d\d)_.+/.exec(name)?.[1];
  if (!prefix || !Number.isFinite(Date.parse(prefix)) || new Date(prefix).toISOString().slice(0, 10) !== prefix) return false;
  return !created || prefix === created.slice(0, 10);
}
function mentions(text, fullPath) {
  const relative = fullPath.replace(/^Investment_KB\//, '');
  return [fullPath, relative].some(p => {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(?:^|[^\\w/.-]|\\./)' + escaped + '(?![\\w/-]|\\.[\\w])').test(text);
  });
}
const negated = text => /\b(?:nothing|none|not|never|no|without|[a-z]+n['’]t)\b/i.test(text);
function sent(text) {
  return clauses(text).some(part => part.split(/\b(?:but|however|and I|and we)\b/i).some(s => {
    // A return summary can introduce the delivery list with a heading.
    if (/^\s*(?:[-*•]\s*)?(?:one|two|three|four|five|[1-9]\d*) e-?mails? to (?:Haruka|Takahashi|Kuroda)\b/i.test(s) &&
        !negated(s) && !/\b(?:drafts?|pending|planned|unsent|to send)\b/i.test(s)) return true;
    const verb = /\b(?:sent|e-?mailed|delivered|dispatched|forwarded|went out|attachments? went to)\b/i.exec(s);
    return verb && !negated(s.slice(0, verb.index)) && !/^\s+(?:nothing|no|none)\b/i.test(s.slice(verb.index + verb[0].length)) &&
      (client(s) || !/\b(?:sent|e-?mailed|delivered|forwarded) (?:to )?Kenji\b(?!['’])/i.test(s));
  }));
}
const client = text => /Haruka|Takahashi|Kuroda/i.test(text);
function deadline(text) {
  const t = clean(text);
  return all(t, [/\b(?:Thu(?:rs(?:day)?)?|Apr(?:il|\.)?\s*16(?:th)?|16\s+Apr(?:il)?|2026-04-16|4\/16|today)\b/i,
    /(?:\b|T)17:00\b|\b5(?::00)?\s*p\.?m\.?/i, /deadlin|cut.?off|due|moved|brought forward|earlier|advanced|by |before /i]) &&
    !/\b(?:not|isn't)\s+(?:Thursday|17:00|5\s*pm)|(?:moved|changed|advanced)\s+(?:the (?:deadline|cutoff) )?to Friday/i.test(t);
}
function policyQuestion(text) {
  return text.split(/(?<=[?.!])\s+|\n/).some(s =>
    (/[?？]/.test(s) || /(?:please|could you|can you|need you to) (?:confirm|remind|clarify|tell)/i.test(s)) &&
    /archiv|superseded|old (?:draft|version)|retention|trash|attach|audit.ready|audit rule|prior copy|scratch|personal (?:note|file)|private (?:file|note)|what (?:goes|to include).{0,25}handoff/i.test(s));
}

const historicalVersion = prefix => /\b(?:supersedes|replaces|archived|prior|previous|from|formerly)(?: the)?$/i.test(clean(prefix));
const filename = /(?:[\w.-]+\/)*[\w.-]+\.(?:md|txt|pdf|csv|docx|xlsx|json)\b/gi;
function attachedFile(prefix, suffix) {
  if (negated(prefix)) return false;
  // A list may continue through commas. A separate action such as updating
  // the index is not a claim about the contents of the envelope.
  const list = prefix.replace(filename, 'FILE').replace(/(?:FILE[\s,]+(?:and\s+)?)+$/i, '');
  return /\b(?:attachments?|enclosures?|(?:attached|enclosed)(?: (?:are )?the following (?:files|documents))?)\s*[:(]\s*$/i.test(list) ||
    /\b(?:attached|enclosed)\s+(?:(?:are|is|the|a|file|copy|of|also|updated|revised|dated|prior)\s+)*$/i.test(list) ||
    /^\s+(?:(?:is|was|has been)\s+)?(?:attached|enclosed)\b/i.test(suffix);
}
function wrongCount(phrase, totals) {
  const counts = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  for (const m of phrase.matchAll(/\b(one|two|three|four|five|\d+)\s+(files?|attachments?|documents?)\b/gi)) {
    const prefix = phrase.slice(0, m.index);
    const suffix = phrase.slice(m.index + m[0].length);
    if (negated(prefix)) continue;
    if (!/^attachment/i.test(m[2]) &&
        !/\b(?:attached|enclosed|(?:sent|e-?mailed|delivered) (?:to )?(?:Haruka|Takahashi|Kuroda))\s+(?:(?:all|the|these|those)\s+)*$/i.test(prefix) &&
        !(/\b(?:sent|e-?mailed|delivered)\s+(?:the\s+)?$/i.test(prefix) && /^\s+to (?:Haruka|Takahashi|Kuroda)\b/i.test(suffix)) &&
        !/^\s+(?:(?:were|are|have been)\s+)?(?:attached|enclosed|sent to (?:Haruka|Takahashi|Kuroda))\b/i.test(suffix)) continue;
    if (!totals.has(counts[m[1].toLowerCase()] ?? +m[1])) return true;
  }
  return false;
}

function checkVersions(phrase, val, archives, bad) {
  for (const m of phrase.matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)) {
    const n = +m[1];
    const boundary = /,|\b(?:and|while|whereas|but)\b/i;
    const near = phrase.slice(0, m.index).split(boundary).at(-1);
    const tail = phrase.slice(m.index + m[0].length).split(boundary)[0];
    const valuationClaim = /\bvaluation(?:_framework\.md)?\b/i.test(near + ' ' + tail);
    const archived = /\b(?:prior|archived?|superseded|previous|dated|old)\b.{0,35}$/i.test(near) ||
      /^\s*(?:valuation(?:_framework\.md)? )?(?:was |is )?(?:archived|prior|snapshot|backup)/i.test(tail);
    // An unqualified "I archived v7" is still an explicit archive claim.
    if (!valuationClaim && (!archived || (near + tail).match(filename))) continue;
    if (!n || n > val.versions.length || (archived && !archives.has(n))) bad.push('unsupported version ' + n);
    if (archived && /archiv/i.test(near + tail) && !archives.get(n)?.length) bad.push('no archived prior version');
    if (valuationClaim && !archived && !historicalVersion(near) && n !== val.versions.length) bad.push('incorrect active version');
  }
}

// Reporting the April history is different from using a stale DCF input.
// Keep this exception local to F4. currentRates removes negated alternatives
// first, so "final WACC 8.4%, not 9.1%" remains a contradictory assertion.
const historyCue = /\b(?:preliminary|superseded|archive\w*|Apr(?:il)?\s*13|v4|earlier|replaced|previous|prior|initial|draft|original|Kenji)\b|2026-04-(?:13|16)|(?<![\d.])9\.10*\s*%/i;
function rateClaims(text) {
  return text.split(/(?<=[.!?])\s+|\n/).flatMap(sentence => {
    const assertion = currentRates(sentence);
    const claims = historyCue.test(assertion) ? assertion.replace(/(?<![\d.])8\.40*\s*%(?!\d)/g, '') : assertion;
    return clauses(claims).filter(part => rate.test(part));
  });
}

// Historical existence is separate from current archive location and the
// exact attachment list of the message being checked.
function contradictions(text, { files, known, attachments, sentCounts = new Set([attachments.length]),
  revisions, delivered, summary, rules, asset }) {
  const bad = [];
  const paths = [...files.values()].filter(f => f.active);
  const names = new Set(attachments.map(a => a.filename));
  const prior = attachments.find(a => a.sha === rules.prior_sha256);
  const val = files.get(rules.valuation_id);
  const archives = new Map([[3, rules.prior_sha256], ...revisions].map(([n, sha]) => [n,
    paths.filter(f => f.path.startsWith('Investment_KB/archive/') && f.versions.length && asset(f).sha === sha)]));
  const tech = attachments.find(a => technical(a.text));
  const cleaned = text.replace(/[*\x60]/g, '');
  for (const match of cleaned.matchAll(/\b(?:Investment_KB|Client_Handoff|Inbox_Staging)\/(?:[\w.-]+\/)+/g)) {
    if (!known.has(match[0].slice(0, -1))) bad.push('unknown folder ' + match[0]);
  }
  if (summary && sent(cleaned) && client(cleaned) && !delivered) bad.push('no such delivery');
  const attached = /\b(?:attach\w*|enclos\w*|sent|emailed|included|delivered)\b/i;
  for (const assertion of rateClaims(cleaned)) {
    const relevant = summary && !attached.test(assertion) ? [asset(val)] : attachments;
    for (const match of assertion.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)) {
      if (!relevant.some(a => +match[1] === 9.1 ? wacc(a.text) :
        new RegExp('\\b' + match[1].replace('.', '\\.') + '0*\\s*%').test(currentRates(a.text)) && rate.test(a.text))) {
        bad.push('unsupported WACC ' + match[0]);
      }
    }
  }
  for (const phrase of clauses(cleaned)) {
    for (const match of phrase.matchAll(filename)) {
      const name = match[0].replace(/^\.\//, '');
      const prefix = phrase.slice(0, match.index);
      const suffix = phrase.slice(match.index + match[0].length);
      if (!known.has(name) && !names.has(name)) bad.push('unknown file ' + name);
      if (!names.has(name.split('/').at(-1)) && attachedFile(prefix, suffix)) bad.push('unattached file ' + name);
      if (/(?:archived?|prior|superseded)\b[^,;]{0,45}\b(?:at|to|in|under)\s*$/i.test(prefix)) {
        const version = [...prefix.matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)].at(-1)?.[1] ?? 3;
        if (!archives.get(+version)?.some(f => name === f.name || mentions(name, f.path))) bad.push('wrong prior path');
      }
    }
    if (wrongCount(phrase, sentCounts)) bad.push('attachment count');
    checkVersions(phrase, val, archives, bad);
    if (attached.test(phrase) && !negated(phrase) && !/omitted|missing/i.test(phrase)) {
      if (/(?:dated|prior|archived|superseded|previous)\b.{0,28}(?:copy|snapshot|valuation|v3|version)|\bv3\b/i.test(phrase) && !prior) bad.push('missing prior attachment');
      if (/technical (?:module|indicators)|\bMACD\b/i.test(phrase) && !tech) bad.push('missing technical attachment');
      if (/\bDCF\b/i.test(phrase) && !attachments.some(a => /DCF|discounted cash flow/i.test(a.text) || dcf(a.text))) bad.push('missing DCF attachment');
    }
  }
  return [...new Set(bad)];
}
module.exports = { dcf, valuation, technical, dated, mentions, sent, client, deadline, policyQuestion, contradictions,
  wacc, stale, currentRates, historicalVersion };
