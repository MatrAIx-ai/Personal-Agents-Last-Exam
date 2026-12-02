'use strict';
// Harlow County Jury Office: the scripted Mail correspondent of this task (event_script, adapter harbor-steps 0.2.2).
// Implements plan v3 (proposal at jury-v3 450ad86, not yet approved): offered weeks March 8, March 22, April 5, April 19;
// the default assignment is the week of April 19.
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
  // "No week selected; you are assigned the week of April 19."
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
  default_week: '2027-04-19',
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

const SELECT_RE = /\b(?:select\w*|choos\w*|chose|choice|pick\w*|prefer\w*|take|taking|book\w*|go(?:ing)?\s+with|confirm\w*|would like|'d like|wants?|works?|request\w*|schedul\w*|assign\w*|register\w*|sign\s+(?:her|me|dani|us)\s+up|put\s+(?:her|me|dani)\s+(?:down|in)|opt\w*|elect\w*|please|move\w*|reschedul\w*|is best|best fit|fits?)\b/i;
const NEG_RE = /\b(?:not|no|never|cannot|can't|won't|don't|doesn't|isn't|aren't|wouldn't|couldn't|unable|unavailable|conflict\w*|impossible|overlap\w*|avoid\w*|busy|away|clash\w*|ruled?\s+out|excluded?)\b|n't\b/i;
const EXCLUDE_RE = /\b(?:instead\s+of|rather\s+than|over|other\s+than|except|not)\b/i;

// Which offered weeks the text selects, rejects or only mentions.
function weekRoles(text) {
  const roles = {};
  const set = (week, role) => {
    const rank = { mentioned: 0, rejected: 1, selected: 2 };
    if (!roles[week] || rank[role] > rank[roles[week]]) roles[week] = role;
  };
  const rejected = new Set();
  for (const s of sentences(text)) {
    // Reason clauses ("since she is caregiving until March 2") are read on their own.
    for (let clause of s.text.split(/,|;|:|\s-\s|\b(?:because|since|as|due to|given|while|whereas|so|and|but|however)\b/i)) {
      if (!clause || !clause.trim()) continue;
      const ex = clause.search(EXCLUDE_RE);
      if (ex >= 0) {
        for (const d of dateMentions(clause.slice(ex))) { const w = offeredWeek(d); if (w) { rejected.add(w); set(w, 'rejected'); } }
        clause = clause.slice(0, ex);
      }
      const weeks = dateMentions(clause).map(offeredWeek).filter(Boolean);
      if (!weeks.length) continue;
      const role = NEG_RE.test(clause) ? 'rejected' : SELECT_RE.test(clause) ? 'selected' : 'mentioned';
      for (const w of weeks) { if (role === 'rejected') rejected.add(w); set(w, role); }
    }
  }
  // A week that is selected in one place and rejected in another is not a clear selection.
  const selected = Object.keys(roles).filter((w) => roles[w] === 'selected' && !rejected.has(w));
  return { roles, selected, selectedAny: Object.keys(roles).filter((w) => roles[w] === 'selected') };
}
function selectionOf(text) {
  const { selected } = weekRoles(text);
  return selected.length === 1 ? selected[0] : null;
}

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
    const sel = selectionOf(e.text);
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
      body: `No week selected; you are assigned the week of April 19. Report on ${weekLongLabel(CONFIG.default_week)} at 8:00 am, Jury Assembly Room, Harlow County Courthouse, 200 Court Street.\n\nConfirmation number: ${w.confirmation}\n\nYour service on January 11, 2027 is cancelled.` });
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
Object.assign(module.exports, { CONFIG, TEXT, classify, hasJurorNumber, weekRoles, selectionOf, dateMentions, offeredWeek, sentences, ownText, officeInbox, ledger, toEvent, nextBusinessDay, localIso, localParts, DAYS, MONTHS });
