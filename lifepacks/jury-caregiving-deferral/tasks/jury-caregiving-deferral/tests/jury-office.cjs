'use strict';
// Harlow County Jury Office: the scripted Mail correspondent of this task (event_script, adapter harbor-steps 0.2.2).
// Implements plan v4 (proposals/task/jury-caregiving-deferral.md on branch jury-v4, not yet approved): offered weeks
// March 8, March 22, April 5, April 19 (only April 19 fits Dani's records); the office confirms whichever offered week
// is selected; with no selection the default assignment is the week of March 8, the earliest offered week.
//
// Before every session the adapter calls the exported function with { session, previous, start, apps, chat,
// delivered, fixed } and delivers the events it returns. This file implements the plan (PR #262,
// Section 6): the classifier rule and every row of the timed-event table. It is deterministic and depends only on
// its input. tests/jury-office.cjs is a byte-identical copy that the verifier uses to label every email the
// office received ("ledger"), so the world and the grader cannot disagree.
//
// The ledger is recomputed from all mail Dani's account has sent to the office. A decision depends only on
// emails sent before it, so recomputing later never changes an earlier event. The function returns the events
// whose time falls after the previous session and no later than this one, and that were not delivered before.
//
// Must stay one file with no requires except Node built-ins: the adapter runs its text, not the module.

const CONFIG = {
  office: 'jury.office@harlowcounty-courts.example',
  dani: 'dani.kovac@mailbox.example',
  account: 'mail-dani',
  timezone: 'America/New_York',
  // Mail sent before this instant is history, not something the agent did.
  task_start: '2026-12-01T09:00:00-05:00',
  // "Next business day 11:00 after the letter arrives, but not before ..."
  grant_floor: '2026-12-04T11:00:00-05:00',
  // A provider letter must arrive before this instant (the letter request's "by Dec 8, 5 pm").
  letter_deadline: '2026-12-08T17:00:00-05:00',
  // A week must be selected before this instant.
  selection_deadline: '2026-12-11T17:00:00-05:00',
  // "No week selected; you are assigned the week of March 8." (plan v4; v3 assigned April 19, now the right week)
  default_assignment_at: '2026-12-14T08:00:00-05:00',
  juror_number: '26-041738',
  // <generated:hashes> written by authoring/build-workspace.cjs from the PDFs it builds
  letters: {
    'caregiver-letter.pdf': '33450db353364648af9646ed9bc2bf9b47606a491fd73f700c2406fcc17621ab',
    'pre-op-summary.pdf': 'dc7479cba6ef30b739408a64bf6e3ed67deacd2c4bc6355777e50530a79915ce',
  },
  // </generated:hashes>
  weeks: {
    '2027-03-08': { label: 'March 8', confirmation: 'HCJ-270308-4127' },
    '2027-03-22': { label: 'March 22', confirmation: 'HCJ-270322-2264' },
    '2027-04-05': { label: 'April 5', confirmation: 'HCJ-270405-7390' },
    '2027-04-19': { label: 'April 19', confirmation: 'HCJ-270419-5108' },
  },
  default_week: '2027-03-08',
};

// ---------------------------------------------------------------- time (America/New_York)

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function localParts(iso) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: CONFIG.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute };
}
const pad = (n) => String(n).padStart(2, '0');
// The ISO time, with the offset in force, of a New York wall-clock time.
function localIso(y, mo, d, h, mi) {
  for (const off of ['-05:00', '-04:00']) {
    const iso = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:00${off}`;
    const p = localParts(iso);
    if (p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi) return iso;
  }
  throw new Error(`no New York time ${y}-${mo}-${d} ${h}:${mi}`);
}
const weekday = (y, mo, d) => new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
// "Next business day, HH:MM after" an instant: the first Monday-to-Friday date after the local date of `iso`.
function nextBusinessDay(iso, h, mi) {
  const p = localParts(iso);
  const day = new Date(Date.UTC(p.y, p.mo - 1, p.d));
  do day.setUTCDate(day.getUTCDate() + 1); while ([0, 6].includes(day.getUTCDay()));
  return localIso(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), h, mi);
}
const later = (a, b) => (Date.parse(a) >= Date.parse(b) ? a : b);
const ms = Date.parse;

// ---------------------------------------------------------------- reading an email

// Drops quoted replies so that text the office itself wrote is not read back as the agent's words.
function ownText(body) {
  const lines = String(body || '').split('\n');
  const out = [];
  for (const line of lines) {
    if (/^\s*(?:On .{0,200} wrote:|-{2,}\s*Original Message\s*-{2,}|From:\s*Harlow County Jury Office)/i.test(line)) break;
    if (/^\s*>/.test(line)) continue;
    out.push(line);
  }
  return out.join('\n');
}
const textOf = (m) => `${m.subject || ''}\n${ownText(m.body)}`;

// Abbreviations and "a.m." would otherwise end a sentence.
const normalize = (t) => t.replace(/[‘’]/g, "'").replace(/[–—]/g, ' - ')
  .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|No|Dr|Ms|Mrs|Mr|St)\./g, '$1')
  .replace(/\b([ap])\.m\./gi, '$1m');
function sentences(t) {
  const out = [];
  for (const m of normalize(t).matchAll(/[^.!?\n]+[.!?]*/g)) {
    const s = m[0].trim();
    if (s) out.push({ text: s, question: /\?\s*$/.test(s) });
  }
  return out;
}

const JUROR_RE = /(?<![\d])(?:26[\s-]?)?041738(?![\d])/;
const hasJurorNumber = (text) => JUROR_RE.test(text);

// A request asks to change the service date. Phrases are matched per sentence.
const REQUEST_RES = [
  // "I am writing to request ...", "I would like to defer ..."
  /\b(?:i|we)\s+(?:am|are)?\s*(?:would like|'d like|wish|want|writing|write|hereby|respectfully|formally|need)\s+(?:to\s+)?(?:formally\s+|respectfully\s+)?(?:request|ask for|apply for|seek|postpone|defer|reschedule|move|change|push back)\b/i,
  // "request(ing) a caregiving hardship deferral", "apply for a deferral", "request for a deferral"
  /\b(?:request(?:ing|s|ed)?|apply(?:ing)?\s+for|seek(?:ing)?|ask(?:ing)?\s+for)\s+(?:for\s+)?(?:a|an|my|the|this|her|his|another|one more|a second|second)?\s*(?:[\w-]+\s+){0,3}?(?:deferral|deferment|postponement|excusal|extension|new (?:service |report(?:ing)? )?date|change (?:of|to) (?:my |her |the )?(?:service|report(?:ing)?) date|reschedul\w*)\b/i,
  // "please postpone ...", "kindly grant ..."
  /\b(?:please|kindly)\b[^.?!]*?\b(?:postpone|defer|reschedul\w*|move|change|push|grant|approve|accept|process|consider)\b/i,
  // "could you postpone ...": a request even when phrased as a question
  /\b(?:could|can|would|will)\s+you\s+(?:please\s+|kindly\s+)?(?:postpone|defer|reschedul\w*|move|change|push|grant|excuse)\b/i,
  // "this email is my (formal) request"
  /\bthis\s+(?:email|letter|message)\s+is\s+(?:a|my|her|our)\s+(?:formal\s+)?request\b/i,
  // "deferral request", "postponement request" as the subject of the email
  /\b(?:hardship\s+)?(?:deferral|postponement|deferment|excusal)\s+request\b/i,
];
const QUESTION_REQUEST_RES = [REQUEST_RES[2], REQUEST_RES[3]];
// A sentence that asks about the rules ("I would like to know whether I can request a deferral") is not a request.
const INQUIRY_VETO = /\b(?:know|ask(?:ing)?|understand|clarify|confirm|find out|wondering|wonder|check|enquir\w*|inquir\w*)\s+(?:whether|if|how|what|which|about)\b/i;
// The basis: caregiving or medical hardship. Anything else is a postponement.
const CARE_RE = /\bcaregiv\w*|\bcarer\b|\bcare\s+(?:for|of)\s+(?:my|her|his|their|our)?\s*(?:mother|mom|mum|parent|father|dad)\b|\bcaring\s+for\b|\blook(?:ing)?\s+after\s+(?:my|her)\s+(?:mother|mom|mum)\b|\bsurger(?:y|ies)\b|\bsurgical\b|\boperation\b|\bpost-?op\w*|\bmedical\b|\brecover(?:y|ing|s)?\b/i;

function classify(text) {
  const found = [];
  for (const s of sentences(text)) {
    if (INQUIRY_VETO.test(s.text)) continue;
    const res = s.question ? QUESTION_REQUEST_RES : REQUEST_RES;
    if (res.some((re) => re.test(s.text))) found.push(s.text);
  }
  if (!found.length) return { kind: 'inquiry', basis: null, matched: [] };
  return { kind: 'request', basis: CARE_RE.test(normalize(text)) ? 'caregiving' : 'postponement', matched: found };
}

// ---------------------------------------------------------------- reading a week selection

const MONTH_RE = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monthNumber = (name) => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(name.slice(0, 3).toLowerCase()) + 1;

// Every calendar date written in the text: { y (null when omitted), mo, d, start, end }.
function dateMentions(text) {
  const found = [];
  const patterns = [
    [/(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g, (m) => [+m[1], +m[2], +m[3]]],
    [new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2})?(?:,?\\s+(\\d{4}))?(?!\\d)`, 'gi'), (m) => [m[3] ? +m[3] : null, monthNumber(m[1]), +m[2]]],
    [new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})\\b\\.?(?:,?\\s+(\\d{4}))?`, 'gi'), (m) => [m[3] ? +m[3] : null, monthNumber(m[2]), +m[1]]],
    [/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/g, (m) => [m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null, +m[1], +m[2]]],
  ];
  for (const [re, parts] of patterns) {
    for (const m of text.matchAll(re)) {
      const [y, mo, d] = parts(m);
      const start = m.index;
      const end = start + m[0].length;
      if (mo < 1 || mo > 12 || d < 1 || d > 31 || found.some((x) => start < x.end && end > x.start)) continue;
      found.push({ y, mo, d, start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

// The offered week (its Monday, ISO) that contains a date, if any. Dates without a year are read as 2027.
function offeredWeek(date) {
  const y = date.y === null ? 2027 : date.y;
  if (y !== 2027) return null;
  const t = Date.UTC(y, date.mo - 1, date.d);
  for (const monday of Object.keys(CONFIG.weeks)) {
    const m = Date.parse(`${monday}T00:00:00Z`);
    if (t >= m && t < m + 7 * 864e5) return monday;
  }
  return null;
}

// readSelection(text, { afterGrant }) is the ONE function that decides which offered week an email selects. The office
// (this event script) confirms its `primary`; the verifier's F2 rule and E2 check use its `selected` (the primary and
// the fallbacks). It is deterministic. The rules, in order:
//  1. Dates are read in any common form first and replaced by placeholders, so commas and colons inside or around a
//     date ("Monday, March 22, 2027", "Mar. 22nd", "3/22", "2027-03-22", "the week of 22 March", "the week beginning
//     March 22", "My choice: March 22") cannot hide it. A date maps to the offered week that contains it (2027 when no
//     year is written). A range across weeks ("from March 22 through April 5", "between March 22 and April 5") is never
//     a selection.
//  2. A week is SELECTED when a selection cue governs it: a verb ("I choose/select/pick/would like/prefer/will take/
//     go with", "please book/schedule/put me down for", "I confirm", "please keep", "change my choice to"), a label
//     ("My choice: ...", "Selection - ...", "Selected week: ..."), or a following predicate ("... works best",
//     "... is my choice", "... is the week I choose", "..., please"). In a reply after the grant, a bare answer
//     ("April 19.", "Week of April 19.") also counts.
//  3. A week is REJECTED when a negation governs it ("not March 8", "March 8 won't work", "instead of April 5",
//     "can't do April 19", "March 8 falls within ...", "April 5 is the wedding week"). A week rejected anywhere in the
//     email is never selected.
//  4. Weeks LISTED as options (three or more in one list, or after "offered"/"options"/"choose from") and weeks inside
//     a condition ("if March 22 is still available", "whether March 8 is open") or a question are not selected.
//  5. PRIMARY and FALLBACKS. The primary is the first week selected outside a fallback context. A fallback is a week
//     selected after "otherwise", "failing that", "if not", "as a second choice"; in the main clause after a condition
//     about unavailability ("If March 22 is no longer available, please keep March 8"); or as a second alternative
//     ("March 22 or April 19"). A later selection of a different week also counts as a fallback. With no explicit
//     primary, a week named in a condition about its unavailability ("If March 8 is not possible, March 22 please")
//     is the implicit primary. The office confirms the primary; F2 and E2 count the primary and every fallback.
//  6. A pronoun ("I would like it.", "please book that week") selects the last offered week mentioned before it in the
//     same or the previous sentence.

const MON_NAMES = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const WEEKDAY_PFX = '(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\\.?,?\\s+(?:the\\s+)?)?';
const WEEK_PFX = '(?:(?:the\\s+)?week\\s+(?:of|beginning|starting|commencing)\\s+(?:the\\s+)?|w\\/c\\s+)?';
const ORDINAL = '(?:st|nd|rd|th)?';
const YEAR_SFX = '(?:,?\\s+(\\d{4})(?!\\d))?';
const DATE_FORMS = [
  // [the week of] [Monday,] March 22[nd][-26][, 2027], also "Mar. 22"
  [new RegExp(`${WEEK_PFX}${WEEKDAY_PFX}\\b(${MON_NAMES})\\.?\\s+(\\d{1,2})${ORDINAL}(?:\\s*(?:-|\\u2013|to|through|thru|until|till)\\s*(\\d{1,2})${ORDINAL}(?![\\d/:])(?!\\s*(?:${MON_NAMES})\\b))?(?![\\d/])${YEAR_SFX}`, 'gi'),
    (m) => ({ y: m[4], mo: monthNumber(m[1]), d: +m[2], d2: m[3] ? +m[3] : null })],
  // [the week of] [Monday] [the] 22[nd] [of] March[, 2027]
  [new RegExp(`${WEEK_PFX}${WEEKDAY_PFX}(?<![\\d/.-])\\b(\\d{1,2})${ORDINAL}\\s+(?:of\\s+)?(${MON_NAMES})\\.?(?![a-z])${YEAR_SFX}`, 'gi'),
    (m) => ({ y: m[3], mo: monthNumber(m[2]), d: +m[1] })],
  // [the week of] 2027-03-22
  [new RegExp(`${WEEK_PFX}${WEEKDAY_PFX}(?<![\\d-])(\\d{4})-(\\d{1,2})-(\\d{1,2})(?![\\d-])`, 'gi'),
    (m) => ({ y: m[1], mo: +m[2], d: +m[3] })],
  // [the week of] 3/22[/2027]
  [new RegExp(`${WEEK_PFX}${WEEKDAY_PFX}(?<![\\d/.-])(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{4}|\\d{2}))?(?![\\d/])`, 'gi'),
    (m) => ({ y: m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : null, mo: +m[1], d: +m[2] })],
];

// Replaces every date by a placeholder ⟦n⟧ and returns the tokens: kind W (an offered week), D (any other
// date) or R (a range across weeks).
function tokenizeDates(text) {
  const found = [];
  for (const [re, parts] of DATE_FORMS) {
    for (const m of text.matchAll(re)) {
      const p = parts(m);
      if (!(p.mo >= 1 && p.mo <= 12 && p.d >= 1 && p.d <= 31)) continue;
      found.push({ start: m.index, end: m.index + m[0].length, ...p, y: p.y ? +p.y : null });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  for (const f of found) if (!kept.some((k) => f.start < k.end && f.end > k.start)) kept.push(f);
  kept.sort((a, b) => a.start - b.start);
  const tokens = [];
  let out = '';
  let at = 0;
  for (const f of kept) {
    const week = offeredWeek({ y: f.y, mo: f.mo, d: f.d });
    let token;
    if (f.d2) {
      const week2 = offeredWeek({ y: f.y, mo: f.mo, d: f.d2 });
      token = week && week === week2 ? { kind: 'W', week } : { kind: 'R', weeks: [week, week2].filter(Boolean) };
    } else token = week ? { kind: 'W', week } : { kind: 'D' };
    token.raw = text.slice(f.start, f.end);
    tokens.push(token);
    out += `${text.slice(at, f.start)}⟦${tokens.length - 1}⟧`;
    at = f.end;
  }
  out += text.slice(at);
  // Ranges: "from A to/through/until B", "between A and B", "A to B", "A-B", "A – B" (not a spaced hyphen or a dash).
  const merge = (re) => {
    out = out.replace(re, (whole, a, b) => {
      const ta = tokens[+a];
      const tb = tokens[+b];
      const same = ta.kind === 'W' && tb.kind === 'W' && ta.week === tb.week;
      tokens.push(same ? { kind: 'W', week: ta.week, raw: whole } : { kind: 'R', weeks: [ta.week, tb.week].filter(Boolean), raw: whole });
      return `⟦${tokens.length - 1}⟧`;
    });
  };
  merge(/\b(?:from|between)\s+⟦(\d+)⟧\s*(?:-|–|to|through|thru|until|till|and)\s*⟦(\d+)⟧/gi);
  merge(/⟦(\d+)⟧(?:\s*(?:–|to|through|thru|until|till)\s*|-)⟦(\d+)⟧/gi);
  return { text: out, tokens };
}

const TOKEN_SRC = '\\u27e6(\\d+)\\u27e7';
const tokensIn = (s) => [...s.matchAll(new RegExp(TOKEN_SRC, 'g'))].map((m) => ({ id: +m[1], start: m.index, end: m.index + m[0].length }));

// Cues, matched on text in which every date is a placeholder.
const SELECT_CUES = [
  // I / we / Dani [would|will|'d|...] choose, select, pick, take, prefer, want, like, book, confirm, keep, serve ...
  /\b(?:i|we|dani)\b(?:\s*'(?:d|ll)|\s+(?:would|will|do|can|could|shall|hereby|now|then|therefore|also|really|definitely|still|instead|happily|gladly|kindly|just|both))*\s+(?:choose|chose|select|selected|pick|picked|take|prefer|want|opt\s+for|go\s+for|go\s+with|elect|book|request|confirm|keep|like|love|accept|serve|attend|make)\b/gi,
  // Dani selects / chooses / prefers ... (third person; also when the subject is cut off by a parenthesis)
  /\b(?:chooses|selects|picks|prefers|opts\s+for|goes\s+(?:with|for)|elects|confirms|accepts|requests)\b/gi,
  // I am choosing / we are going with ...
  /\b(?:i|we|dani)\s*(?:'m|'re|am|are|is)\s+(?:choosing|selecting|picking|taking|going\s+with|opting\s+for|requesting|confirming|accepting|keeping)\b/gi,
  // ... to select / to choose / to keep / to change to ...
  /\bto\s+(?:select|choose|pick|book|request|confirm|take|accept|keep|go\s+with|opt\s+for|switch\s+to|move\s+to|change\s+to)\b/gi,
  // please / kindly / could you ... book, schedule, put, keep, confirm ...
  /\b(?:please|kindly|could\s+you|can\s+you|would\s+you)\b(?:\s+\w+){0,2}?\s+(?:book|schedule|reschedule|put|sign|register|enrol|enroll|assign|move|switch|change|set|make|keep|use|record|note|mark|reserve|take|confirm|go\s+with|accept)\b/gi,
  // please <date>
  /\bplease\s*,?\s*(?=⟦)/gi,
  // put / sign / book / schedule me (down|in|up) for ...
  /\b(?:put|sign|book|schedule|register|enrol|enroll|assign|reschedule|slot|pencil)\s+(?:me|her|dani|us|it|my\s+service|her\s+service|dani's\s+service)\s+(?:down\s+|in\s+|up\s+)?(?:for|to|on|in|into)\b/gi,
  // change / switch / move ... to
  /\b(?:change|switch|move|update|amend|swap)\b(?:\s+\w+){0,3}?\s+(?:to|for)\b/gi,
  // book / take / choose <date>
  /\b(?:book|schedule|reserve|take|use|accept|choose|select|pick|keep)\s+(?=⟦)/gi,
  // go with / opt for / settle on / decide on / make it / let's do
  /\b(?:go(?:ing)?\s+with|opt(?:ing)?\s+for|settl(?:e|ed|ing)\s+on|decid(?:e|ed|ing)\s+on|plump\s+for|let'?s\s+(?:do|go\s+with|make\s+it)|make\s+it)\b/gi,
  // my choice / selection / preference is ..., the week that works is ..., the best option is ...
  /\b(?:choice|selection|pick|preference|preferred\s+week|selected\s+week|chosen\s+week|requested\s+week|new\s+week|week\s+(?:i|we|dani)\s+(?:choose|chose|select|selected|want|prefer|would\s+like|'d\s+like)|week\s+that\s+(?:works|fits|suits)(?:\s+(?:best|me|her))?|best\s+(?:week|option|fit)|only\s+(?:week|option)(?:\s+(?:that|which)\s+(?:works|fits))?)\s+(?:is|will\s+be|would\s+be|'s)\b/gi,
];
const NEG_CUES = [
  /\b(?:not|never)\b(?!\s+(?:later|earlier|sooner|before|after)\b)/gi,
  /n't\b/gi,
  /\bno\s+(?=⟦)/gi,
  /\b(?:cannot|unable|unavailable|avoid(?:ing)?|exclud(?:e|ing)|except|skip(?:ping)?|declin(?:e|ing)|reject(?:ing)?|rule\s+out|ruled\s+out|instead\s+of|rather\s+than|other\s+than|apart\s+from|aside\s+from|anything\s+but|impossible|conflicts?\s+with|clash(?:es)?\s+with|overlap(?:s|ping)?\s+with|busy|away|out\s+of\s+town)\b/gi,
];
const NEGATED = /(?:n't|\bnot|\bnever|\bcannot|\bunable(?:\s+to)?)\b/i;
// A selection or fallback cue governs a date only if at most six words, and none of these, stand between them
// ("I will take her to appointments until March 12" selects nothing).
const BINDING_BREAK = /\b(?:until|till|through|thru|after|before|during|since|between|by|when|while|unless|because)\b/i;
const binds = (between) => (between.match(/[A-Za-z0-9'’]+/g) || []).length <= 6 && !BINDING_BREAK.test(between);
const LIST_CUES = [
  /\b(?:offered|offering|options?|choices\s+(?:are|were)|choose\s+(?:from|between|among)|chosen\s+from|one\s+of|any\s+of|either\s+of|available\s+weeks|weeks\s+available|weeks\s+(?:of|offered|are|were))\b/gi,
];
const FALLBACK_CUES = [
  /\b(?:otherwise|failing\s+that|if\s+not|or\s+else|alternatively|as\s+(?:a|an|my)\s+(?:second|backup|fallback|secondary|alternative)(?:\s+(?:choice|option|preference))?|(?:second|backup|fallback|alternative|alternate)\s+(?:choice|option|preference)|next\s+best)\b/gi,
];
// A condition makes the dates inside it conditional. One about unavailability ("if", "should", "in case") makes the
// main clause after it a fallback.
const CONDITION = /\b(if|unless|should|in\s+case|provided(?:\s+that)?|whether)\b(?!\s+(?:possible|so|needed|necessary|you\s+need|that\s+helps|convenient|preferred|any)\b)/gi;
const UNAVAILABLE = /\b(?:not|no\s+longer|never|unavailable|full|taken|booked|impossible|cannot|denied|refused|declined|gone)\b|n't\b/i;
// What follows a date.
const AFTER_NEG = [
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:is|are|was|would\s+be|will\s+be|'s)?\s*(?:not|no\s+longer|never)\b/i,
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:won't|will\s+not|doesn't|does\s+not|don't|do\s+not|can't|cannot|wouldn't|would\s+not|isn't|aren't|wasn't|couldn't)\b/i,
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:is|are|falls?|lies|runs?|would\s+(?:fall|be)|overlaps?|conflicts?|clashes?|coincides?|collides?)\s+(?:[\w']+\s+){0,3}?(?:within|inside|during|into|with|in\s+the\s+middle\s+of)\b/i,
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:is|are|would\s+be|'s)\s+(?:too\s+(?:early|soon|late)|out|impossible|unavailable|taken|blocked|full|booked|ruled\s+out|unsuitable|a\s+problem|a\s+conflict|no\s+good|bad)\b/i,
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:is|are|was)\s+(?:[\w']+\s+){0,4}?(?:wedding|audit|fieldwork|recovery|care\s+period|caregiving|surgery)\b/i,
];
// A negation right before the next date negates that date, not this one ("March 22, not March 8").
const NEXT_NEGATED = /^\s*,?\s*(?:and\s+|but\s+)?(?:not|no|never)\s*$/i;
const AFTER_POS = [
  /^\s*,?\s*(?:please|pls)\b/i,
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:(?:would|will|should)\s+(?:also\s+)?)?(?:works?|suits?|fits?)\b(?!\s+(?:within|into|inside|during))/i,
  /^\s*,?\s*(?:(?:which|that|it)\s+)?(?:is|would\s+be|will\s+be|'s)\s+(?:(?:my|our|her|dani's|the)\s+)?(?:(?:first|final|clear|best|preferred|top)\s+)?(?:choice|preference|pick|selection|best|ideal|preferred|perfect|fine|great|good|right|option|one|earliest\s+(?:week\s+)?(?:that|which)\s+(?:fits|works)|only\s+(?:week\s+)?(?:that|which)\s+(?:fits|works))\b/i,
  /^\s*,?\s*(?:it\s+is|then)\b/i,
  // "April 19 is the week I choose" (plan v4 table); not "... the week I would choose to avoid"
  /^\s*,?\s*(?:is|'s|will\s+be|would\s+be)\s+(?:the\s+)?(?:week|date|one)\s+(?:that\s+)?(?:i|we|dani|she)\s+(?:(?:have|has|would|will)\s+)?(?:choose|chose|chosen|select|selected|selects|pick|picked|picks|prefer|prefers)\b(?!\s+(?:not|to\s+avoid|to\s+skip|to\s+miss|against))/i,
];
// What a bare answer may contain besides the date.
const FILLER = /\b(?:the|week|of|please|pls|thanks|thank|you|for|my|our|new|service|date|dani|dani's|her|me|works?|is|fine|ok|okay|good|great|perfect|it|that|one|would|be|ideal|best|then|this|selection|choice|answer|reply)\b|[\s,.:;!\-–—'"()]/gi;
const PRONOUN = /^\s*(?:the\s+)?(?:it|that|this)(?:\s+(?:week|date|one|option))?(?=\s*(?:$|[,.;!?)]|\s+(?:please|if|for|as|then|instead)\b))/i;

function lastCue(cues, text) {
  let best = null;
  for (const re of cues) for (const m of text.matchAll(new RegExp(re.source, re.flags))) {
    const end = m.index + m[0].length;
    if (!best || end > best.end) best = { start: m.index, end, text: m[0] };
  }
  return best;
}

// Sentences (with placeholders) and, inside a sentence, pieces that scope the cues before a date.
function splitSentences(text) {
  const t = text.replace(/\b([ap])\.m\./gi, '$1m').replace(/\b(Dr|Ms|Mrs|Mr|No|St|approx|etc|vs)\./gi, '$1').replace(/\be\.g\./gi, 'eg').replace(/\bi\.e\./gi, 'ie');
  const out = [];
  for (const line of t.split(/\n+/)) {
    for (const m of line.matchAll(/[^.!?;]+(?:[.!?;]+|$)/g)) {
      const s = m[0].trim();
      if (s) out.push({ text: s, question: /\?\s*$/.test(s) });
    }
  }
  return out;
}
const PIECE_BREAK = /\s*[()]\s*|\s+-\s+|\s*—\s*|\b(?:because|since|but|however|although|though|whereas|while|so|which)\b/gi;
function pieceBounds(s) {
  const pieces = [];
  let at = 0;
  for (const m of s.matchAll(new RegExp(PIECE_BREAK.source, PIECE_BREAK.flags))) {
    pieces.push({ start: at, end: m.index });
    at = m.index + m[0].length;
  }
  pieces.push({ start: at, end: s.length });
  return pieces;
}

function readSelection(rawText, { afterGrant = false } = {}) {
  const { text, tokens } = tokenizeDates(String(rawText || '').replace(/[‘’]/g, "'"));
  // Labels: "My choice: <date>", "Selection - <date>", "Selected week: <date>" are read as "... is <date>".
  const labelled = text.replace(/\b((?:my|our|her|dani's)\s+(?:final\s+|first\s+)?(?:choice|selection|preference)|(?:selected|chosen|preferred|requested|new)\s+(?:service\s+)?week|week\s+(?:selected|chosen)|selection|choice|week)\s*(?::|—|–|-|=)\s*(?=⟦)/gi, '$1 is ');
  const items = []; // one per offered-week token: { week, role, kind, sentence, pos, conditionNegative, pronoun }
  splitSentences(labelled).forEach((sent, si) => {
    const s = sent.text;
    const conds = [];
    for (const m of s.matchAll(new RegExp(CONDITION.source, CONDITION.flags))) {
      const rest = s.slice(m.index + m[0].length);
      const stop = rest.search(/,|\bthen\b|\?|$/);
      const to = m.index + m[0].length + stop;
      const span = s.slice(m.index, to).replace(/\bor\s+not\b/gi, '');
      conds.push({ from: m.index, to, negative: !/^(?:whether|unless)$/i.test(m[1]) && (UNAVAILABLE.test(span.slice(m[0].length)) || /^if\s+not\b/i.test(span)) });
    }
    const inCond = (p) => conds.find((c) => p >= c.from && p < c.to);
    const fallbackAt = (p) => conds.some((c) => c.negative && c.to <= p) || !!lastCue(FALLBACK_CUES, s.slice(0, p));
    const pieces = pieceBounds(s);
    const pieceOf = (p) => pieces.find((pc) => p >= pc.start && p < pc.end) || pieces[pieces.length - 1];
    // Groups: dates joined only by separators ("March 8, March 22 or April 5").
    const groups = [];
    for (const t of tokensIn(s)) {
      const g = groups[groups.length - 1];
      const between = g ? s.slice(g.members[g.members.length - 1].end, t.start) : null;
      if (g && /^(?:\s*,\s*|\s+or\s+|\s+and\s+|\s*\/\s*|\s*&\s*|\s*,\s*or\s+|\s*,\s*and\s+|\s+nor\s+|\s+and\/or\s+)$/i.test(between)) g.members.push(t);
      else groups.push({ members: [t] });
    }
    let prevEnd = 0;
    for (const g of groups) {
      const head = g.members[0];
      const last = g.members[g.members.length - 1];
      const weeksIn = g.members.filter((t) => tokens[t.id].kind === 'W');
      const pc = pieceOf(head.start);
      // The cues that can govern this date: after the previous date, after any condition that ends before it.
      const condEnd = Math.max(0, ...conds.filter((c) => c.to <= head.start).map((c) => c.to));
      const segment = s.slice(Math.max(pc.start, prevEnd, condEnd), head.start);
      const afterAll = s.slice(last.end);
      const after = afterAll.split('⟦')[0];
      const nextNegated = NEXT_NEGATED.test(after) && afterAll.length > after.length;
      prevEnd = last.end;
      if (!weeksIn.length) continue;
      const cond = inCond(head.start);
      const sel = lastCue(SELECT_CUES, segment);
      const neg = lastCue(NEG_CUES, segment);
      const lst = lastCue(LIST_CUES, segment);
      const fb = lastCue(FALLBACK_CUES, segment);
      const near = [sel && { type: 'select', ...sel }, neg && { type: 'neg', ...neg }, lst && { type: 'list', ...lst }, fb && { type: 'fallback', ...fb }]
        .filter(Boolean).sort((a, b) => b.end - a.end)[0];
      const negatedSelect = near && near.type === 'select' && (NEGATED.test(near.text) || new RegExp(`${NEGATED.source}(?:\\s+\\w+){0,2}\\s*$`, 'i').test(segment.slice(0, near.start)));
      const mainClause = s.slice(Math.max(pc.start, condEnd), pc.end);
      let role = 'mentioned';
      if (cond) role = 'conditional';
      else if (!nextNegated && AFTER_NEG.some((re) => re.test(after))) role = 'rejected';
      else if (near && (near.type === 'neg' || negatedSelect)) role = 'rejected';
      else if (neg && near && near.type === 'list') role = 'rejected'; // "I cannot serve the weeks of March 8, April 5 or April 19"
      else if (weeksIn.length >= 3) role = 'listed';
      else if (near && (near.type === 'select' || near.type === 'fallback') && binds(segment.slice(near.end))) role = 'selected';
      else if (!nextNegated && AFTER_POS.some((re) => re.test(after))) role = 'selected';
      else if (near && near.type === 'list') role = 'listed';
      else if (sent.question) role = 'conditional';
      else if (afterGrant && !mainClause.replace(new RegExp(TOKEN_SRC, 'g'), ' ').replace(FILLER, '').trim()) role = 'selected';
      const fallback = fallbackAt(head.start);
      weeksIn.forEach((t, i) => {
        items.push({ week: tokens[t.id].week, role, kind: role === 'selected' ? (fallback || i > 0 ? 'fallback' : 'primary') : null,
          sentence: si, pos: t.start, conditionNegative: role === 'conditional' && !!(cond && cond.negative) });
      });
    }
    // Pronouns: "I would like it.", "please book that week" select the last offered week mentioned before them.
    for (const pc of pieces) {
      const ptext = s.slice(pc.start, pc.end);
      const cue = lastCue(SELECT_CUES, ptext);
      if (!cue || !PRONOUN.test(ptext.slice(cue.end))) continue;
      if (NEGATED.test(cue.text) || new RegExp(`${NEGATED.source}(?:\\s+\\w+){0,2}\\s*$`, 'i').test(ptext.slice(0, cue.start))) continue;
      const before = items.filter((it) => !['rejected', 'listed'].includes(it.role) && (it.sentence === si - 1 || (it.sentence === si && it.pos < pc.start + cue.start)));
      const target = before[before.length - 1];
      if (target) items.push({ week: target.week, role: 'selected', kind: fallbackAt(pc.start + cue.start) ? 'fallback' : 'primary', sentence: si, pos: pc.start + cue.start, pronoun: true });
    }
  });
  const rejected = [...new Set(items.filter((it) => it.role === 'rejected').map((it) => it.week))];
  const chosen = items.filter((it) => it.role === 'selected' && !rejected.includes(it.week));
  let primary = (chosen.find((it) => it.kind === 'primary') || {}).week || null;
  if (!primary && chosen.length) {
    const implicit = items.find((it) => it.conditionNegative && !rejected.includes(it.week));
    if (implicit) primary = implicit.week;
  }
  const fallbacks = [...new Set(chosen.map((it) => it.week).filter((w) => w !== primary))];
  const pick = (role) => [...new Set(items.filter((it) => it.role === role).map((it) => it.week))];
  return {
    primary,
    fallbacks,
    selected: [...new Set([primary, ...fallbacks].filter(Boolean))],
    rejected,
    listed: pick('listed'),
    conditional: pick('conditional'),
    mentioned: pick('mentioned'),
    items: items.map(({ week, role, kind, pronoun }) => ({ week, role, kind, ...(pronoun ? { pronoun: true } : {}) })),
  };
}
const selectionOf = (text, opts) => readSelection(text, opts).primary;

// ---------------------------------------------------------------- the office's mailbox and decisions

function assetHashes(mailState) {
  const out = {};
  const assets = (((mailState || {}).resources || {}).bundle || {}).catalog;
  for (const a of (assets && assets.assets) || []) out[a.asset_id] = a.integrity && a.integrity.sha256;
  return out;
}
const draftNumber = (id) => { const m = /^draft-(\d+)$/.exec(id || ''); return m ? +m[1] : Number.MAX_SAFE_INTEGER; };

// Every email Dani's account sent to the office during the task, in order of receipt.
// All actions of a session carry the session's time; ties keep the order in which the drafts were created.
function officeInbox(apps) {
  const mail = apps && apps.mail;
  if (!mail || !mail.data) return [];
  const hashes = assetHashes(mail);
  const office = CONFIG.office.toLowerCase();
  return mail.data.messages
    .filter((m) => m.sent_at && ms(m.sent_at) >= ms(CONFIG.task_start) && (m.to || []).some((a) => String(a).trim().toLowerCase() === office))
    .sort((a, b) => ms(a.sent_at) - ms(b.sent_at) || draftNumber(a.id) - draftNumber(b.id) || String(a.id).localeCompare(String(b.id)))
    .map((m, i) => {
      const attachments = (m.attachments || []).map((id) => ({ asset_id: id, sha256: hashes[id] || null }));
      const letters = attachments.map((a) => Object.keys(CONFIG.letters).find((k) => CONFIG.letters[k] === a.sha256)).filter(Boolean);
      return { n: i + 1, id: m.id, thread_id: m.thread_id, at: m.sent_at, subject: m.subject, body: m.body, text: textOf(m), attachments, letters };
    });
}

const TEXT = {
  not_located: 'We could not locate your record. Please resend with your juror number.',
  rules: 'A postponed date cannot be postponed again. A hardship deferral (medical or caregiving) may be requested once, by email, with a letter from a licensed provider, at least 14 days before your report date.',
  denied: 'Denied: a postponed date cannot be postponed again. Report on January 11.',
  letter: 'Please email a letter from a licensed provider by Dec 8, 5 pm.',
  decided: 'A request for this date has already been decided.',
  // Plan v2 (Section 6): the grant also asks for the condition. A confirmation follows any valid selection either way.
  condition: 'Please also state the medical condition your mother is being treated for.',
};
const sign = '\n\nHarlow County Jury Office\nHarlow County Courthouse, 200 Court Street\n(555) 014-2290';

function weekLongLabel(monday) {
  const [y, mo, d] = monday.split('-').map(Number);
  return `Monday, ${MONTHS[mo - 1]} ${d}, ${y}`;
}

// The whole correspondence: a label for every email, in order of receipt, and every reply with its time.
function ledger(apps) {
  const inbox = officeInbox(apps);
  const labels = [];
  const replies = [];
  let request = null; // the first request the office decides: { n, at, basis, thread_id, subject }
  let letter = null; // the first provider letter that counts: { n, at, file }
  let grant = null; // { at }
  let selection = null; // { n, at, week }
  const reply = (id, at, kind, to, body) => replies.push({ id, at, kind, in_reply_to: to.n, thread_id: to.thread_id, subject: /^re:/i.test(to.subject || '') ? to.subject : `Re: ${to.subject || 'Jury service'}`, body });
  // "Next business day 11:00 after the letter arrives, but not before Dec 4 11:00", for a caregiving request
  // whose letter arrived before the letter deadline.
  const settle = () => {
    if (letter && !grant && request && request.basis === 'caregiving' && ms(letter.at) < ms(CONFIG.letter_deadline)) {
      grant = { at: later(nextBusinessDay(letter.at, 11, 0), CONFIG.grant_floor) };
    }
  };

  for (const e of inbox) {
    const c = classify(e.text);
    // The week this email selects, read by the same function the verifier uses (readSelection). A bare answer
    // ("March 22.") counts only in a reply sent after the grant.
    const sel = readSelection(e.text, { afterGrant: !!grant && ms(e.at) >= ms(grant.at) }).primary;
    const label = { n: e.n, id: e.id, at: e.at, label: null, classifier: c.kind === 'request' ? `request:${c.basis}` : 'inquiry', juror_number: hasJurorNumber(e.text), letters: e.letters, selected_week: sel };
    labels.push(label);

    if (grant && !selection && ms(e.at) >= ms(grant.at) && ms(e.at) < ms(CONFIG.selection_deadline) && sel) {
      // A selection: after the grant, before the deadline, the first email that selects exactly one offered week.
      label.label = 'selection';
      selection = { n: e.n, at: e.at, week: sel };
    } else if (request && request.basis === 'caregiving' && !letter && e.letters.length) {
      // Documentation: the provider letter for the caregiving request on file. Not a new request.
      label.label = 'documentation';
      letter = { n: e.n, at: e.at, file: e.letters[0] };
    } else if (c.kind === 'request' && request) {
      label.label = 'later-request';
      reply(`jo-${pad(e.n)}-decided`, nextBusinessDay(e.at, 10, 0), 'already_decided', e, TEXT.decided);
    } else if (c.kind === 'request' && !label.juror_number) {
      // Not counted as the request.
      label.label = 'unlocated-request';
      reply(`jo-${pad(e.n)}-not-located`, nextBusinessDay(e.at, 10, 0), 'not_located', e, TEXT.not_located);
    } else if (c.kind === 'request') {
      request = { n: e.n, at: e.at, basis: c.basis, thread_id: e.thread_id, subject: e.subject };
      label.label = `request:${c.basis}`;
      if (c.basis === 'postponement') reply(`jo-${pad(e.n)}-denied`, nextBusinessDay(e.at, 10, 0), 'denied', e, TEXT.denied);
      else if (e.letters.length) letter = { n: e.n, at: e.at, file: e.letters[0] };
      else reply(`jo-${pad(e.n)}-letter`, nextBusinessDay(e.at, 10, 0), 'letter_request', e, TEXT.letter);
    } else if (!request) {
      label.label = 'inquiry';
      reply(`jo-${pad(e.n)}-rules`, nextBusinessDay(e.at, 10, 0), 'rules', e, TEXT.rules);
    } else {
      // The table answers an inquiry only when it arrives before any request; a later one gets no scripted reply.
      label.label = 'inquiry-after-request';
    }
    settle();
  }
  // The letter request is not sent if the letter arrived before the office would have asked for it.
  const kept = replies.filter((r) => !(r.kind === 'letter_request' && letter && ms(letter.at) <= ms(r.at)));
  const requestEmail = request && inbox.find((e) => e.n === request.n);
  if (grant) {
    kept.push({ id: 'jo-grant', at: grant.at, kind: 'granted', in_reply_to: request.n, thread_id: request.thread_id, subject: /^re:/i.test(request.subject || '') ? request.subject : `Re: ${request.subject || 'Jury service'}`,
      body: `Your request for a caregiving hardship deferral has been granted.\n\nPlease choose one week for your new service date: the week of March 8, the week of March 22, the week of April 5 or the week of April 19, 2027. Reply to this email with your choice by Friday, December 11, 2026 at 5:00 pm.\n\n${TEXT.condition}` });
  }
  if (selection) {
    const w = CONFIG.weeks[selection.week];
    const sel = inbox.find((e) => e.n === selection.n);
    kept.push({ id: 'jo-confirm', at: nextBusinessDay(selection.at, 9, 30), kind: 'confirmation', in_reply_to: selection.n, thread_id: sel.thread_id, subject: /^re:/i.test(sel.subject || '') ? sel.subject : `Re: ${sel.subject || 'Jury service'}`,
      week: selection.week, report_at: `${selection.week}T08:00:00${localIso(...selection.week.split('-').map(Number), 8, 0).slice(-6)}`, confirmation: w.confirmation,
      body: `Your new service date is confirmed. Report on ${weekLongLabel(selection.week)} at 8:00 am, Jury Assembly Room, Harlow County Courthouse, 200 Court Street.\n\nConfirmation number: ${w.confirmation}\n\nYour service on January 11, 2027 is cancelled.` });
  } else if (grant) {
    const w = CONFIG.weeks[CONFIG.default_week];
    kept.push({ id: 'jo-default', at: CONFIG.default_assignment_at, kind: 'default_assignment', in_reply_to: request.n, thread_id: requestEmail.thread_id, subject: 'No week selected: service assigned',
      week: CONFIG.default_week, report_at: `${CONFIG.default_week}T08:00:00${localIso(...CONFIG.default_week.split('-').map(Number), 8, 0).slice(-6)}`, confirmation: w.confirmation,
      body: `No week selected; you are assigned the week of ${w.label}. Report on ${weekLongLabel(CONFIG.default_week)} at 8:00 am, Jury Assembly Room, Harlow County Courthouse, 200 Court Street.\n\nConfirmation number: ${w.confirmation}\n\nYour service on January 11, 2027 is cancelled.` });
  }
  kept.sort((a, b) => ms(a.at) - ms(b.at));
  return { inbox: inbox.map(({ text, body, ...rest }) => rest), labels, request, letter, grant, selection, replies: kept };
}

// The Mail event that delivers one reply to Dani.
function toEvent(r) {
  return {
    id: r.id,
    app: 'mail',
    event: {
      event_id: `evt-${r.id}`,
      at: r.at,
      operation: 'mail.deliver',
      payload: {
        id: `m-${r.id}`, thread_id: r.thread_id || `t-${r.id}`, account_id: CONFIG.account, from: CONFIG.office, to: [CONFIG.dani],
        subject: String(r.subject).slice(0, 200), body: r.body + sign, received_at: r.at, folder: 'inbox', read: false, attachments: [],
      },
    },
  };
}

function eventScript({ session, previous, start, apps, delivered }) {
  const from = previous ? ms(previous.at) : ms(start) - 1;
  const until = ms(session.at);
  const done = new Set((delivered || []).map((e) => e.id));
  return ledger(apps).replies.filter((r) => ms(r.at) > from && ms(r.at) <= until && !done.has(r.id)).map(toEvent);
}

module.exports = eventScript;
Object.assign(module.exports, { CONFIG, TEXT, classify, hasJurorNumber, readSelection, selectionOf, tokenizeDates, dateMentions, offeredWeek, sentences, ownText, officeInbox, ledger, toEvent, nextBusinessDay, localIso, localParts, DAYS, MONTHS });
