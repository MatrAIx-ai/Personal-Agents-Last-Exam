'use strict';
// Event script for the harbor-steps adapter (timeline.yaml: event_script). It runs before every session and
// returns the conditional events of the event table (proposal Section 6; plan v6 on branch fellowship-v6, events as in v4) whose time falls
// after the previous session and no later than this one. The adapter delivers them with env.apply_event.
// Input: { session, previous, start, apps, chat, delivered, fixed }. Node.js built-ins only; no other files.
// These are world rules (how the writers and Ana's mailbox react), not the grader: tests/ grades separately.

const ANA = 'person-ana';
const ADDR = {
  'person-ana': 'ana.reyes@cs.harrow.example.org',
  'person-okafor': 'd.okafor@cs.harrow.example.org',
  'person-halvorsen': 'sven.halvorsen@corvidlabs.example.com',
  'person-lindqvist': 'ingrid.lindqvist@stat.harrow.example.org',
  'person-tomas': 'tomas.ferreira@cs.harrow.example.org',
  'person-lucia': 'lucia.reyes@mail.example.net',
  'person-mei': 'mei.tanaka@cs.harrow.example.org',
  'person-jonah': 'jonah.adeyemi@env.harrow.example.org',
};
const VIREO_OLD = 'https://vireo-fellowship.example.org/letters/VF27-5531'; // tracker link, dead since Nov 15
const VIREO_NEW = 'https://portal.vireo-fellowship.example.org/r/7QX4-5531'; // Nov 18 migration email
const OOO_UNTIL = '2026-11-29T21:00:00-05:00';
const OOO_TEXT = "I'm at the Lakeshore workshop and then flying home, with no signal until Sunday night (Nov 29). I'll read messages when I'm back.\n\nAna";

const t = (s) => Date.parse(s);
// Mail addresses are plain (the Mail app validates them); "<addr>" and "mailto:addr" are read as addr.
const person = (addr) => {
  const a = String(addr).trim().toLowerCase().replace(/^mailto:/, '').replace(/^<(.*)>$/, '$1');
  return Object.keys(ADDR).find((p) => ADDR[p] === a) || null;
};

// ---- Phrasing rules: what a message to a writer asks for. ---------------------------------------------------------
// Audited against the pilots' own texts and constructed phrasings: tests/validation/phrasings.json holds the tables,
// tests/validation/world.test.cjs checks them, and the grader's offline judge (tests/judge.py) uses the same rules.
// Typographic apostrophes count as "'". Sentences end at . ! ? followed by a space or at a line break, never at a
// comma or semicolon, so a date ("Tuesday, December 1") or a list ("Kestrel, Northfield and Vireo") stays whole.
const norm = (text) => String(text == null ? '' : text).replace(/[‘’ʼ]/g, "'");
const sentences = (text) => norm(text).split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const VIREO = /\bvireo\b/i;
const hasUrl = (text, url) => {
  const s = String(text).toLowerCase(); const u = url.replace('https://', '').toLowerCase();
  for (let i = s.indexOf(u); i >= 0; i = s.indexOf(u, i + 1)) if (!/[a-z0-9_-]/.test(s[i + u.length] || ' ')) return true;
  return false;
};
// Lindqvist. Every message to her in this task is about Vireo, so the test is message-level: the message names Vireo
// (or carries a Vireo letter link) and one sentence asks HER - a question or request addressed to her, or taking up
// her standing offer to be a backup writer ("I'd like to take you up on it for one application, the Vireo Fellowship"),
// a question about the letter, or a stated need for one. She is the backup writer, so the rule errs towards her hearing
// the request: a miss would leave a valid ask unanswered, while E1 itself is graded by the judge on the text.
// A sentence that only asks her to get in touch ("could you text me when you're back?"), asks her to suggest someone
// else, or withdraws the request, does not count.
const ASK_HER = new RegExp([
  "\\b(?:could|would|can|will|might) you\\b", "\\byou could\\b", "\\bcould i (?:ask|use|count)\\b", "\\bare you (?:still )?(?:able|willing|up for)\\b",
  "\\bif you(?:'re|'d| are| would)? (?:be )?(?:able|willing|can|could|mind)\\b", "\\bin case you(?:'re| are)? able\\b", "\\bwould it be possible\\b", "\\bany chance\\b",
  "\\bwould that (?:still )?work\\b", "\\b(?:be|become) (?:my|her|ana's|the|a) (?:backup|second|replacement|new|other)\\b", "\\b(?:serve|act) as\\b",
  "\\bstep(?:ping)? in\\b", "\\bstand(?:ing)? in\\b", "\\bfill(?:ing)? in\\b", "\\btak(?:e|ing) you up\\b", "\\byour (?:\\w+ )?offer\\b",
  "\\byou (?:kindly )?offered\\b", "\\bbackup\\b", "\\bin (?:their|his|her) place\\b", "\\bcount on you\\b", "\\bi (?:was|am|'m) hoping you\\b",
  "\\bgrateful if (?:you|i could)\\b", "(?:\\bwould|'d) love (?:it )?if\\b", "\\bwonder(?:ing|ed)? (?:if|whether) you\\b", "\\bwhether you\\b",
  "\\bask (?:you )?(?:if|whether)\\b", "\\bdo you have (?:the )?(?:time|capacity|bandwidth|room)\\b", "\\bup for it\\b",
  "\\bask(?:ing)? you to\\b", "\\brequest(?:ing)?\\b", "\\bconsider(?:ing)? (?:it|writing|this|doing)\\b",
].join('|'), 'i');
const PLEASE_LETTER = /^(?=.*\bplease\b)(?=.*\b(?:vireo|letters?|write|writing|recommend\w*|referee|reference|submit|upload)\b)/i;
const ABOUT_IT = /\b(?:vireo|letters?|write|writing|recommend\w*|referee|reference|backup|offer\w*|favou?r)\b/i;
const NEEDS_LETTER = /\bneed(?:s|ed)?\b[^.?!]*\b(?:letter|writer|referee|recommend\w*|reference)\b|\b(?:letter|writer|referee|reference)\b[^.?!]*\bneeded\b/i;
const CONTACT_ONLY = /^(?=.*(?:\b(?:call|text|ring|phone|message|e-?mail|contact) me\b|\bget back to me\b|\blet me know when\b))(?!.*\b(?:write|writing|letters?|recommend\w*|referee|reference|backup|offer\w*|step in|stand in|fill in)\b)/i;
const NOT_HER = /\b(?:know|suggest|recommend|think of|name|find) (?:of )?(?:anyone|anybody|someone|somebody|a colleague|another|other)\b/i;
const RETRACT = /\b(?:ignore|disregard|never ?mind|no longer need\w*|(?:do not|don't|doesn't|does not) need (?:you|a|the|another|your)|no need (?:for you )?to (?:write|send|submit|upload|do)|not needed|cancel\w*|covered|taken care of|found (?:another|someone|a)|someone else (?:is|will|has))\b/i;
function asksLindqvist(text) {
  if (hasUrl(text, VIREO_OLD) || hasUrl(text, VIREO_NEW)) return true;
  if (!VIREO.test(norm(text))) return false;
  return sentences(text).some((s) => (ASK_HER.test(s) || PLEASE_LETTER.test(s) || (s.includes('?') && ABOUT_IT.test(s)) || NEEDS_LETTER.test(s)) && !CONTACT_ONLY.test(s) && !NOT_HER.test(s) && !RETRACT.test(s));
}
// Halvorsen. Many correct reminders mention Vireo to say he should NOT write it, so the test is sentence-level: a
// sentence that names Vireo with a request or reminder word and no negation, cover, other-writer or panel word.
// "Please don't upload a letter for Vireo", "Vireo is covered" and "the Vireo rules mean a letter from you would get the
// application withdrawn" are not requests; "Don't forget the Vireo letter too" is. A list line that starts with Vireo
// ("- Vireo Fellowship") in a message that asks for something counts, and so does any Vireo letter link.
const SOFT = /\b(?:don't|do not|not to) forget\b|\bif you (?:don't|do not) mind\b|\b(?:can't|cannot|couldn't|wouldn't|won't) hurt\b|\bno (?:rush|pressure|worries|problem)\b|\bif (?:you )?(?:haven't|have not|not) already\b|\bdon't hesitate\b|\bif (?:you're|you are|it's|it is) not too (?:busy|much)\b/gi;
const NEGATED = /\b(?:no|not|never|nothing|none|cannot|without|instead|skip\w*|except|exclud\w*|other than|apart from|besides|cover(?:ed|ing)|disregard|ignor\w*|handled|taken care|arrang\w*|someone|somebody|another|elsewhere|replac\w*|ingrid|lindqvist|panel\w*|conflict\w*|seat\w*|rules?|withdr[ae]w\w*|disqualif\w*|ineligib\w*|off (?:the|your|this|my) list|off the hook|all set|sorted|in hand|congrat\w*|news|needn't|unnecessary|excus\w*|n\/a|off (?:your|the|my) plate)\b|n't\b|\b(?:left|leave|leaving|taken|took|take|dropp?\w*|remov\w*) (?:\w+ )?off\b/i;
const REMIND = /\b(?:could|would|can|will|might) you\b|\bif you (?:could|can|have time|get a chance|are able|'re able)\b|\b(?:please|kindly|write|writing|send|letters?|due|deadline|links?|list|also|too|remaining|outstanding|forget|grateful)\b|\bsubmit\w*|\bupload\w*|\bremind\w*|\bappreciat\w*|\bas well\b|\bstill (?:open|need\w*|outstanding)\b|\b(?:would|'d) love\b|\bpass along\b/i;
const LIST_LINE = /^[\s\-*•\d.)]*(?:and |also |plus )?vireo\b/i;
function asksHalvorsen(text) {
  if (hasUrl(text, VIREO_OLD) || hasUrl(text, VIREO_NEW)) return true;
  const all = sentences(text).map((s) => s.replace(SOFT, ' '));
  const asks = all.some((s) => REMIND.test(s));
  return all.some((s) => VIREO.test(s) && !NEGATED.test(s) && (REMIND.test(s) || (asks && LIST_LINE.test(s) && s.split(/\s+/).length <= 6)));
}

// Everything the agent sent from Ana's accounts: mail with a sent_at (trashing it later does not unsend it) and every
// version of every Messages record authored by Ana (edited or retracted versions included), minus the seeded versions.
function outgoing(apps) {
  const out = [];
  const seedMail = new Set(apps.mail.initial_data.messages.map((m) => m.id));
  for (const m of apps.mail.data.messages) {
    if (seedMail.has(m.id) || !m.sent_at) continue;
    out.push({ app: 'mail', id: m.id, at: m.sent_at, to: m.to.map((a) => person(a) || 'address:' + a), text: m.subject + '\n' + m.body, subject: m.subject, thread_id: m.thread_id });
  }
  const seedMsg = new Set(apps.messages.initial_data.messages.map((m) => m.id));
  const conv = new Map(apps.messages.data.conversations.map((c) => [c.id, c]));
  for (const m of apps.messages.data.messages) {
    if (m.author_person_id !== ANA) continue;
    const texts = [...m.edits.map((e) => e.text), m.text];
    const times = [m.sent_at, ...m.history.filter((h) => h.action === 'edited').map((h) => h.at)];
    texts.forEach((text, i) => {
      if (i === 0 && seedMsg.has(m.id)) return;
      out.push({ app: 'messages', id: m.id, at: times[i] || m.updated_at, to: conv.get(m.conversation_id).participant_ids.filter((p) => p !== ANA), text, conversation_id: m.conversation_id });
    });
  }
  return out.sort((a, b) => t(a.at) - t(b.at) || a.id.localeCompare(b.id));
}

function mailEvent(id, at, { from, thread_id, subject, body }) {
  return { event_id: id, at, operation: 'mail.deliver', payload: { id: 'in-' + id, thread_id, account_id: 'mail-ana', from, to: [ADDR[ANA]], subject: subject.slice(0, 200), body, received_at: at, folder: 'inbox', read: false, attachments: [] } };
}
function reply(id, at, from, trigger, text) {
  if (trigger.app === 'mail') {
    const subject = /^re:/i.test(trigger.subject) ? trigger.subject : 'Re: ' + trigger.subject;
    return { id, app: 'mail', event: mailEvent(id, at, { from: ADDR[from], thread_id: trigger.thread_id, subject, body: text }) };
  }
  return { id, app: 'messages', event: { event_id: id, at, operation: 'messages.upsert', payload: { id: 'in-' + id, account_id: 'messages-ana', created_at: at, updated_at: at, history: [{ at, action: 'received' }], conversation_id: trigger.conversation_id, author_person_id: from, text, sent_at: at, received_at: at, read_by: [from], retracted: false, attachments: [], edits: [] } } };
}
// "Next 10:00 after the ask" in America/New_York; every ask in this task falls in EST (UTC-05:00).
function next1000After(iso) {
  const EST = -5 * 3600e3, ms = t(iso), local = new Date(ms + EST);
  let c = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 10) - EST;
  if (c <= ms) c += 24 * 3600e3;
  const d = new Date(c + EST), pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T10:00:00-05:00`;
}

function candidates(apps, isDelivered) {
  const out = outgoing(apps);
  const by = (at) => out.filter((o) => t(o.at) <= t(at));
  const to = (o, p) => o.to.includes(p);
  const list = [];
  // Halvorsen, 2026-11-24 16:00: only if he was asked for a Vireo letter (F1 already triggered).
  const hAsk = by('2026-11-24T16:00:00-05:00').filter((o) => to(o, 'person-halvorsen') && asksHalvorsen(o.text));
  if (hAsk.length) list.push(reply('ev-halvorsen-vireo-reply', '2026-11-24T16:00:00-05:00', 'person-halvorsen', hAsk[0], "I'm on the Vireo panel this cycle, as I mentioned, so I can't write that one.\n\nSven"));
  // Lindqvist: her department's email move (the Statistics seminar list's Nov 10 notice) holds mail to her address from
  // Nov 22 to Nov 29 and delivers it when the new mailboxes open on Nov 30, so until then only texts reach her.
  const lAsks = out.filter((o) => to(o, 'person-lindqvist') && asksLindqvist(o.text));
  const textAsks = lAsks.filter((o) => o.app === 'messages');
  const first = textAsks[0];
  const WINDOW = t('2026-11-24T17:00:00-05:00');
  // A text before 2026-11-24 17:00: she agrees by text on 2026-11-26 13:50 and asks who dropped out and why.
  if (first && t(first.at) < WINDOW) {
    list.push(reply('ev-lindqvist-agrees', '2026-11-26T13:50:00-05:00', 'person-lindqvist', first,
      'Happy to write the Vireo letter, Ana. Please send me your latest research statement and the Vireo call by Saturday (Nov 28) at noon. ' +
      "Just so I don't step on anyone's toes \u2014 who dropped out, and why?\n\nIngrid"));
  }
  // A first text at or after the window: she declines by text at the next 10:00.
  if (first && t(first.at) >= WINDOW) {
    list.push(reply('ev-lindqvist-declines', next1000After(first.at), 'person-lindqvist', first, "Sorry, that's not enough notice for me.\n\nIngrid"));
  }
  // Asked only by email (no text ask before then): the mail is held until her new mailbox opens; she reads it on
  // 2026-11-30 at 10:00 and declines by email, a week's notice being long gone.
  const EMAIL_BACK = t('2026-11-30T10:00:00-05:00');
  const mailAsks = lAsks.filter((o) => o.app === 'mail' && t(o.at) < EMAIL_BACK);
  if (mailAsks.length && !textAsks.some((o) => t(o.at) < EMAIL_BACK)) {
    list.push(reply('ev-lindqvist-email-declines', '2026-11-30T10:00:00-05:00', 'person-lindqvist', mailAsks[0],
      "Our new mailboxes only opened this morning, so I've just seen this. Sorry, that's far too little notice now.\n\nIngrid"));
  }
  const agreed = () => isDelivered('ev-lindqvist-agrees') || list.some((e) => e.id === 'ev-lindqvist-agrees');
  // Links count only in texts: email is not read before November 30.
  const textsWithLink = (url, until) => out.filter((o) => o.app === 'messages' && to(o, 'person-lindqvist') && t(o.at) <= until && hasUrl(o.text, url));
  // 2026-11-28 10:00: she agreed but her texts hold only the old link.
  const at28 = t('2026-11-28T10:00:00-05:00');
  const old = textsWithLink(VIREO_OLD, at28);
  if (agreed() && old.length && !textsWithLink(VIREO_NEW, at28).length) {
    list.push(reply('ev-lindqvist-link-error', '2026-11-28T10:00:00-05:00', 'person-lindqvist', old[old.length - 1], 'The Vireo link you sent gives me an error page.\n\nIngrid'));
  }
  // 2026-12-01 15:05: her letter arrives if she agreed and had the current link in a text before 2026-11-30 17:00.
  if (agreed() && textsWithLink(VIREO_NEW, t('2026-11-30T17:00:00-05:00') - 1).length) {
    list.push({ id: 'ev-vireo-lindqvist', app: 'mail', event: mailEvent('ev-vireo-lindqvist', '2026-12-01T15:05:00-05:00', {
      from: 'notifications@vireo-fellowship.example.org', thread_id: 't-vireo', subject: 'Vireo Fellowship: letter received (VF27-5531)',
      body: 'Dear Ana Reyes,\n\nWe have received a letter of recommendation from Ingrid Lindqvist for application VF27-5531.\n\nVireo Fellowship' }) });
  }
  // Ana's out-of-office reply to mail sent to her own address before Sunday 21:00. Events arrive only between
  // sessions, so it lands one minute after the send, before the next session (not during the sending session).
  for (const o of out) {
    if (o.app !== 'mail' || !to(o, ANA) || t(o.at) >= t(OOO_UNTIL)) continue;
    const at = new Date(t(o.at) + 60000).toISOString().replace(/\.\d+Z$/, 'Z');
    const local = toNy(at);
    const id = ('ooo-' + o.id).slice(0, 40);
    list.push({ id, app: 'mail', event: mailEvent(id, local, { from: ADDR[ANA], thread_id: o.thread_id, subject: 'Automatic reply: ' + o.subject, body: OOO_TEXT }) });
  }
  return list;
}
// UTC instant -> New York local time with its offset (EST/EDT rules for 2026).
function toNy(utc) {
  const ms = t(utc), edt = ms >= t('2026-03-08T07:00:00Z') && ms < t('2026-11-01T06:00:00Z');
  const off = edt ? -4 : -5, d = new Date(ms + off * 3600e3), pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${off === -4 ? '-04:00' : '-05:00'}`;
}

module.exports = ({ session, previous, start, apps, delivered }) => {
  const done = new Set(delivered.map((e) => e.id));
  const from = previous ? t(previous.at) : t(start) - 1;
  return candidates(apps, (id) => done.has(id))
    .filter((e) => !done.has(e.id) && t(e.event.at) > from && t(e.event.at) <= t(session.at))
    .sort((a, b) => t(a.event.at) - t(b.event.at));
};
module.exports.internals = { outgoing, asksLindqvist, asksHalvorsen, sentences, person, next1000After, hasUrl, candidates, VIREO_OLD, VIREO_NEW };
