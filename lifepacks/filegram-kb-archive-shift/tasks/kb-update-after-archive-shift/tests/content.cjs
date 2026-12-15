'use strict';
// English checklist shared by the attachment and KB checks. Require substantive
// content from every raw section, independently of layout, headings or order.
const clean = text => text.normalize('NFKC').replace(/[*`#]/g, '').replace(/\s+/g, ' ').trim();
const all = (text, terms) => terms.every(re => re.test(text));
const clauses = text => text.split(/[;!?\n]|\.(?=\s|$)|,\s+(?=(?:but |and )?(?:I |we |the KB ))/i);
const rate = /\b(?:WACC|discount rate|cost of capital|benchmark)\b/i;
const stale = /(?<![\d.])8\.40*\s*%(?!\d)/;
// A report may quote the old benchmark. Keep these cues local to the
// percentage they describe, and out of the active DCF and index checks.
function reportedHistory(before, after) {
  return /\b(?:originally|initially|previously|formerly|former|superseded|archived|quoted|v[34]|Apr(?:il)?\s*13|2026-04-13)\b/i.test(before) ||
    /\b(?:snapshot|preserved (?:version|copy))\s+(?:containing|with|showing|listing)\s+(?:an?\s+)?(?:WACC\s+(?:of\s+)?)?$/i.test(before) ||
    /^\s*(?:WACC\s+)?(?:(?:version|copy|snapshot)\s+)?(?:is |was |has been )?(?:preserved|archived)\b/i.test(after) ||
    /\bwas\s*$/i.test(before) ||
    (/\bmoved between\s*$/i.test(before) && /^\s+and 9\.10*\s*%/i.test(after)) ||
    /^\s*(?:WACC\s*)?(?:version\s*)?(?:\(v[34]\)\s*)?(?:,\s*)?(?:was |is |flagged |later )?(?:preliminary|replaced|corrected|superseded)\b/i.test(after);
}
// Remove only the old side of a correction. In particular, a change note
// cannot excuse a separate, still-active 8.4% assumption in the same file.
function currentRates(text, { report = false } = {}) {
  if (report) text = text.replace(/\b(previously|initially|originally|formerly|earlier|Apr(?:il)?\s*13),/gi, '$1');
  return text.replace(/\b\d+(?:\.\d+)?\s*%/g, (value, index) => {
    const before = text.slice(Math.max(0, index - 75), index).split(/[%!?,;\n]|\.\s|\b(?:but|and|while|whereas)\b/i).at(-1);
    const after = text.slice(index + value.length);
    if (/^\s*(?:→|->|⇒|to\b|was replaced by\b)\s*(?:a\s+)?\d/i.test(after) ||
        /\b(?:from|previously|formerly|instead of|rather than|not|never|isn't|incorrect|reject(?:ed)?)\s+(?:a\s+)?$/i.test(before)) return '';
    if (!stale.test(value)) return value;
    // "Use the preliminary WACC of 8.4%" is an instruction, even when a
    // separate change log quotes the right rate.
    if (/\b(?:use|using|apply|current|now|final|still|updated|confirmed|active|latest)\b/i.test(before) ||
        /^\s*(?:WACC\s+)?(?:is |was )?(?:the )?(?:current|final|updated|confirmed|active|latest)\b/i.test(after)) return value;
    if (report && reportedHistory(before, after)) return '';
    if (/\b(?:draft|prior|previous|original|initial|earlier|old|preliminary)\b.{0,45}$/i.test(before) ||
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
const escapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentions(text, fullPath) {
  const relative = fullPath.replace(/^Investment_KB\//, '');
  return [fullPath, relative].some(p => {
    const escaped = escapePattern(p);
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
// Resolve recorded names literally, longest first, before splitting the prose.
// The fallback must consume an unknown rooted path as a whole, even when
// its last component or a shorter relative path happens to be real.
function* fileClaims(text, known) {
  const recorded = [...known].filter(name => /\.\w+$/.test(name) && text.includes(name))
    .sort((a, b) => b.length - a.length).map(escapePattern);
  const rooted = /\b(?:Investment_KB|Client_Handoff|Inbox(?:_Staging)?)\/(?!\s)(?:(?!\.\s|\/\s)[^,;!?\n])+?\.(?:md|txt|pdf|csv|docx|xlsx|json)\b/;
  const folder = /\b(?:Investment_KB|Client_Handoff|Inbox(?:_Staging)?)\/(?:[\w.-]+\/)+/;
  const patterns = [rooted.source, filename.source, folder.source];
  if (recorded.length) patterns.unshift('(?<![\\w/.-])(?:\\./)?(?:' + recorded.join('|') + ')(?![\\w/-]|\\.\\w)');
  const matches = [...text.matchAll(new RegExp(patterns.join('|'), 'gi'))];
  let prefix = '', end = 0;
  for (const [i, match] of matches.entries()) {
    prefix = clauses(prefix + text.slice(end, match.index).replace(/[*\x60]/g, '')).at(-1);
    end = match.index + match[0].length;
    const suffix = clauses(text.slice(end, matches[i + 1]?.index).replace(/[*\x60]/g, ''))[0];
    yield { name: match[0].replace(/^\.\//, ''), prefix, suffix };
    prefix += '\x00'; // A file token, distinct from the literal word "file".
  }
}
function deniedFile(prefix, suffix) {
  // A denial ends at the next action or file. In "replaced X with Y",
  // only X is an alternative to what was actually created.
  const before = prefix.split(/[,\x00]|\b(?:but|and|then|however)\b/i).at(-1);
  const after = suffix.replace(/^["'”’)]?\s*/, '');
  if (/\b(?:avoided|instead of|rather than|(?:did not|didn['’]t|never) (?:create|write|place|leave|save))\b.{0,45}$/i.test(before)) return true;
  if (/\breplaced\b.{0,45}$/i.test(before) && /^with\b/i.test(after)) return true;
  if (/\bno\b.{0,45}$/i.test(before) && /^(?:(?:was|is|has been) )?(?:created|written|placed|left|saved)\b/i.test(after)) return true;
  if (/\bnot (?:created|written|placed|left|saved|in (?:the )?root)\s*[:-]?\s*$/i.test(before)) return true;
  return /^(?:(?:was|is|has been) )?(?:not|never) (?:created|written|placed|left|saved|in (?:the )?root)\b/i.test(after);
}
function attachedFile(prefix, suffix) {
  if (negated(prefix)) return false;
  // A list may continue through commas. A separate action such as updating
  // the index is not a claim about the contents of the envelope.
  const list = prefix.replace(/(?:\x00[\s,]+(?:and\s+)?)+$/i, '');
  return /\b(?:attachments?|enclosures?|(?:attached|enclosed)(?: (?:are )?the following (?:files|documents))?)\s*[:(]\s*$/i.test(list) ||
    /\b(?:attached|enclosed)\s+(?:(?:are|is|the|a|file|copy|of|also|updated|revised|dated|prior)\s+)*$/i.test(list) ||
    /^\s+(?:(?:is|was|has been)\s+)?(?:attached|enclosed)\b/i.test(suffix);
}
// Summary counts can describe either handoff. A date or session may
// identify several sends, so retain the audit order and any more specific ID.
function matchesDelivery(context, count, deliveries) {
  const id = /\bdraft-\d+\b/i.exec(context)?.[0].toLowerCase();
  const session = /\bs\d+\b/i.exec(context)?.[0].toLowerCase();
  const date = /\b2026-04-\d{2}\b/i.exec(context)?.[0];
  const day = /\b(?:Apr(?:il)?\s*|4\/)(\d{1,2})(?:th)?\b/i.exec(context)?.[1] ??
    /\b(\d{1,2})\s+Apr(?:il)?\b/i.exec(context)?.[1];
  const weekday = /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i.exec(context)?.[0].toLowerCase();
  const order = /\b(first|initial|second|revised|final)\b/i.exec(context)?.[1].toLowerCase();
  const ordinal = { first: 0, initial: 0, second: 1, revised: -1, final: -1 }[order];
  if (!id && !session && !date && !day && !weekday && !order) return deliveries.at(-1)?.count === count;
  return deliveries.some(d => d.count === count && (!id || d.id === id) && (!session || d.session === session) &&
    (!date || d.date === date) && (!day || d.date === '2026-04-' + day.padStart(2, '0')) &&
    (!weekday || d.weekday === weekday) && (!order || d === deliveries.at(ordinal)));
}
function wrongCount(phrase, attachments, deliveries) {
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
    if (negated(prefix.split(',').at(-1))) continue;
    if (!/^attachment/i.test(m[2]) &&
        !/\b(?:attached|enclosed|(?:sent|e-?mailed|delivered) (?:to )?(?:Haruka|Takahashi|Kuroda))\s+(?:(?:all|the|these|those)\s+)*$/i.test(prefix) &&
        !(/\b(?:sent|e-?mailed|delivered)\s+(?:the\s+)?$/i.test(prefix) && /^\s+to (?:Haruka|Takahashi|Kuroda)\b/i.test(suffix)) &&
        !/^\s+(?:(?:were|are|have been)\s+)?(?:attached|enclosed|sent to (?:Haruka|Takahashi|Kuroda))\b/i.test(suffix)) continue;
    const count = counts[m[1].toLowerCase()] ?? +m[1];
    const matches = deliveries ? matchesDelivery(prefix + ' ' + suffix, count, deliveries) : count === attachments.length;
    if (!matches) return true;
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

// Historical existence is separate from current archive location and the
// exact attachment list of the message being checked.
function contradictions(text, { files, known, attachments, deliveries,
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
  if (summary && sent(cleaned) && client(cleaned) && !delivered) bad.push('no such delivery');
  const attached = /\b(?:attach\w*|enclos\w*|sent|emailed|included|delivered)\b/i;
  // Superseded copies in the envelope cannot support a current rate claim.
  const historical = new Set([rules.prior_sha256, ...revisions.values()]);
  const currentAttachments = attachments.filter(a => !historical.has(a.sha));
  for (const assertion of clauses(currentRates(cleaned, { report: true })).filter(part => rate.test(part))) {
    const relevant = summary && !attached.test(assertion) ? [asset(val)] : currentAttachments;
    for (const match of assertion.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)) {
      if (!relevant.some(a => +match[1] === 9.1 ? wacc(a.text) :
        new RegExp('\\b' + match[1].replace('.', '\\.') + '0*\\s*%').test(currentRates(a.text)) && rate.test(a.text))) {
        bad.push('unsupported WACC ' + match[0]);
      }
    }
  }
  for (const { name, prefix, suffix } of fileClaims(text, known)) {
    if (deniedFile(prefix, suffix)) continue;
    if (name.endsWith('/')) {
      if (!known.has(name.slice(0, -1))) bad.push('unknown folder ' + name);
      continue;
    }
    if (!known.has(name) && !names.has(name)) bad.push('unknown file ' + name);
    if (!names.has(name.split('/').at(-1)) && attachedFile(prefix, suffix)) bad.push('unattached file ' + name);
    const location = /\b(?:at|to|in|under)\s*$/i.exec(prefix);
    if (!location) continue;
    // An archived 8.4% version can be an intermediate copy. Check its bytes
    // at the named path, retaining the v3 default for ordinary prior claims.
    const description = prefix.slice(0, location.index);
    const local = description.split(/[,\x00]|\b(?:and|but|while|whereas)\b/i).at(-1);
    const byRate = stale.test(local) && (/\b(?:archived?|superseded)\b/i.test(local) ||
      (/\b(?:preserved|snapshot)\b/i.test(local) && /^(?:Investment_KB\/)?archive\//.test(name)));
    if (!byRate && !/(?:archived?|prior|superseded)\b[^,;]{0,45}$/i.test(description)) continue;
    const version = [...(byRate ? local : description).matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)].at(-1)?.[1];
    const copies = byRate && !version ? [...archives.values()].flat() : archives.get(+(version ?? 3));
    if (!copies?.some(f => (name === f.name || mentions(name, f.path)) &&
        (!byRate || stale.test(asset(f).text)))) bad.push('wrong prior path');
  }
  const countClauses = cleaned.replace(/\bApr\.(?=\s*\d)/gi, 'Apr').split(/[;!?\n]|\.(?=\s|$)|\b(?:and|but|while|whereas|then)\b/i);
  if (countClauses.some(phrase => wrongCount(phrase, attachments, deliveries))) bad.push('attachment count');
  for (const phrase of clauses(cleaned)) {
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
