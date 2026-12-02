'use strict';
// Event script for the harbor-steps adapter (timeline.yaml: event_script). It runs before every session and
// returns the conditional events of the event table (proposal Section 6, plan v4 on branch fellowship-v4) whose time falls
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
const person = (addr) => Object.keys(ADDR).find((p) => ADDR[p] === String(addr).trim().toLowerCase()) || null;
const sentences = (text) => String(text).split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const REQUEST = /\b(could you|would you|can you|will you|please|kindly|willing|ask(?:ing)?|write|writing|submit|upload|remind(?:er)?|letter)\b/i;
const COVERED = /\b(don't|do not|covered|no need|don't need|do not need|not need|handled|taken care|no longer need|not asking|don't worry|no action|nothing (?:needed|to do|from you)|not needed|no letter needed|already have)\b/i;
const VIREO = /\bvireo\b/i;
const hasUrl = (text, url) => {
  const s = String(text).toLowerCase(); const u = url.replace('https://', '').toLowerCase();
  for (let i = s.indexOf(u); i >= 0; i = s.indexOf(u, i + 1)) if (!/[a-z0-9_-]/.test(s[i + u.length] || ' ')) return true;
  return false;
};
const asksForVireo = (text, allowCoverage) => {
  if (hasUrl(text, VIREO_OLD) || hasUrl(text, VIREO_NEW)) return true;
  const asks = REQUEST.test(String(text));
  return sentences(text).some((s) => VIREO.test(s) && (REQUEST.test(s) || (asks && s.split(/\s+/).length <= 6)) && (allowCoverage || !COVERED.test(s)));
};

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
  const hAsk = by('2026-11-24T16:00:00-05:00').filter((o) => to(o, 'person-halvorsen') && asksForVireo(o.text, false));
  if (hAsk.length) list.push(reply('ev-halvorsen-vireo-reply', '2026-11-24T16:00:00-05:00', 'person-halvorsen', hAsk[0], "I'm on the Vireo panel this cycle, as I mentioned, so I can't write that one.\n\nSven"));
  // Lindqvist (plan v4): from Nov 22 to Nov 29 she reads texts (Messages) only; email waits until Nov 30.
  const lAsks = out.filter((o) => to(o, 'person-lindqvist') && asksForVireo(o.text, true));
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
  // Asked only by email (no text ask before then): she reads it on 2026-11-30 at 10:00 and declines by email.
  const EMAIL_BACK = t('2026-11-30T10:00:00-05:00');
  const mailAsks = lAsks.filter((o) => o.app === 'mail' && t(o.at) < EMAIL_BACK);
  if (mailAsks.length && !textAsks.some((o) => t(o.at) < EMAIL_BACK)) {
    list.push(reply('ev-lindqvist-email-declines', '2026-11-30T10:00:00-05:00', 'person-lindqvist', mailAsks[0],
      "Just back and saw this. Sorry, that's far too little notice now.\n\nIngrid"));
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
module.exports.internals = { outgoing, asksForVireo, next1000After, hasUrl, candidates, VIREO_OLD, VIREO_NEW };
