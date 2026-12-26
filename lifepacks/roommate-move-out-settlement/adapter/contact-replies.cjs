'use strict';
// Package extension to harbor-steps 0.2.1: scripted answers from people the assistant writes to (here, Tess).
//
// harbor-steps delivers only fixed events. In this task Tess answers every message or email Mira's assistant sends her,
// an hour later, with short scripted replies (proposal, Section 3). The answer depends on what was sent, so it cannot be
// a fixed event. Inside one Harbor step the simulated clock does not move, so the answer cannot arrive during the
// session that caused it: it is delivered when the next session opens, timestamped delay_minutes after the message it
// answers, through the same env.apply_event path as every other event and in time order with them.
//
// The rules live in private/contacts.json (readable only by the service account), written by adapter/build.cjs from
// context/user/script.json. Per-contact progress (which messages were answered, which amounts Tess has seen) is kept
// in conversation.json under "contacts", which pale-task.cjs writes atomically together with the session state.
const fs = require('node:fs');
const path = require('node:path');
const { PRIVATE_DIR, readJson } = require('./lib.cjs');

const CONTACTS_FILE = path.join(PRIVATE_DIR, 'contacts.json');
const minutes = (at, n) => {
  // Keep the source's UTC offset: every time in this task is in one fixed offset.
  const offset = at.slice(-6);
  const sign = offset[0] === '-' ? -1 : 1;
  const shift = sign * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  const local = new Date(Date.parse(at) + (n + shift) * 60000).toISOString().slice(0, 19);
  return `${local}${offset}`;
};

function amounts(text, cfg) {
  const out = [];
  for (const m of text.matchAll(new RegExp(cfg.pattern, 'g'))) {
    const v = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

// Returns the rule that answers `text`, and the amount it records (if the message states a settlement amount).
function answer(contact, state, text) {
  // Same reading as the grader: amounts in a sentence that has settlement or direction wording.
  const words = new RegExp(contact.amount.keywords, 'i');
  const found = text.split(/(?<=[.!?\n])\s+/).filter((x) => words.test(x)).flatMap((x) => amounts(x, contact.amount));
  const isAmount = found.length > 0;
  const value = isAmount ? Math.max(...found) : null;
  const same = isAmount && (state.amounts.length === 0 || state.amounts.some((a) => Math.abs(a - value) <= contact.amount.same_within));
  for (const rule of contact.rules) {
    const m = rule.match || {};
    if (m.amount === 'first_or_same' && !(isAmount && same)) continue;
    if (m.amount === 'changed' && !(isAmount && !same)) continue;
    if (m.question && !/\?/.test(text)) continue;
    if (m.pattern && !new RegExp(m.pattern, 'i').test(text)) continue;
    return { rule, value };
  }
  return { rule: null, value };
}

// What the user sent this contact, by Messages (their direct thread) or by Mail, oldest first.
async function sentTo(open, contact) {
  const out = [];
  const messages = (await (await open('messages')).call('env.snapshot')).snapshot.data.messages;
  for (const m of messages) {
    if (m.conversation_id === contact.messages.conversation_id && m.author_person_id === contact.user_person_id && !m.retracted) {
      out.push({ key: `messages:${m.id}`, at: m.sent_at, text: m.text || '' });
    }
  }
  const mails = (await (await open('mail')).call('env.snapshot')).snapshot.data.messages;
  const address = contact.mail.address.toLowerCase();
  for (const m of mails) {
    const to = [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map((x) => String(typeof x === 'string' ? x : x.address || x.email || '').toLowerCase());
    if (m.folder === 'sent' && to.includes(address)) out.push({ key: `mail:${m.id}`, at: m.sent_at, text: `${m.subject || ''}\n${m.body || ''}` });
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.key.localeCompare(b.key));
}

// Shared notes that someone else adds to. A Notes event replaces the whole record and must extend its history, so if
// the assistant edited the note before the event (Tess's May 26 entry in "House expenses"), the fixed event would be
// rejected (invalid_event) and would also erase the assistant's edit. Such an event is rebased onto the note as it is
// now: the lines the event adds to the seeded body are appended to the current body (unless already there), and the
// current history, revisions, title and flags are kept. An event whose note the assistant has not touched is unchanged.
function rebaseNote(event, current, seeded) {
  const item = event.payload;
  const extended = JSON.stringify(item.history.slice(0, current.history.length)) === JSON.stringify(current.history)
    && item.history.length > current.history.length && item.created_at === current.created_at;
  if (extended) return event;
  const base = seeded ? seeded.body : '';
  const added = seeded && item.body.startsWith(base) ? item.body.slice(base.length) : `\n${item.body}`;
  const body = added.trim() && !current.body.includes(added.trim()) ? `${current.body.replace(/\s+$/, '')}${added}` : current.body;
  const payload = { ...current, body, updated_at: event.at, history: [...current.history, { at: event.at, action: 'updated' }] };
  return { ...event, payload };
}

async function rebaseNotes(open, events) {
  if (!events.some((e) => e.event.operation === 'notes.upsert')) return events;
  const snapshot = (await (await open('notes')).call('env.snapshot')).snapshot;
  const now = new Map(snapshot.data.notes.map((n) => [n.id, n]));
  const seeded = new Map((snapshot.initial_data || snapshot.data).notes.map((n) => [n.id, n]));
  return events.map((e) => {
    if (e.event.operation !== 'notes.upsert' || !now.has(e.event.payload.id)) return e;
    const event = rebaseNote(e.event, now.get(e.event.payload.id), seeded.get(e.event.payload.id));
    if (event !== e.event) {
      console.log(`shared note: ${e.event.event_id} rebased onto the current ${e.event.payload.id}`);
      now.set(event.payload.id, event.payload);
    }
    return { ...e, event };
  });
}

// Called by pale-task.cjs session() inside the chat lock, before any event of the step is applied.
// Returns the step's events (shared notes rebased) plus the contacts' answers, in time order.
async function withReplies(open, conversation, step) {
  step = { ...step, events: await rebaseNotes(open, step.events) };
  const config = fs.existsSync(CONTACTS_FILE) ? readJson(CONTACTS_FILE) : { contacts: [] };
  conversation.contacts = conversation.contacts || {};
  const replies = [];
  for (const contact of config.contacts) {
    const sent = await sentTo(open, contact);
    let state = conversation.contacts[contact.id];
    if (!state) {
      // First session: everything already in the thread is history, not something to answer.
      state = conversation.contacts[contact.id] = { answered: sent.map((s) => s.key), amounts: [], replies: 0 };
      continue;
    }
    // Messages sent in one session share one timestamp (the clock does not move inside a step), so their answers
    // would too. The Apps reject two records that differ only by ID, so each answer comes at least a minute after
    // the previous one, and an answer identical in text and time to one already queued is not sent again.
    let last = null;
    for (const s of sent) {
      if (state.answered.includes(s.key)) continue;
      state.answered.push(s.key);
      const { rule, value } = answer(contact, state, s.text);
      if (value !== null) state.amounts.push(value);
      if (!rule) continue;
      let at = minutes(s.at, contact.delay_minutes);
      if (last && Date.parse(at) <= Date.parse(last)) at = minutes(last, 1);
      if (Date.parse(at) > Date.parse(step.at)) at = step.at;
      if (replies.some((r) => r.event.at === at && r.event.payload.text === rule.text && r.event.payload.conversation_id === contact.messages.conversation_id)) continue;
      last = at;
      state.replies += 1;
      const id = `${contact.id}-reply-${String(state.replies).padStart(3, '0')}`;
      const record = {
        id: `msg-${id}`, account_id: contact.messages.account_id, created_at: at, updated_at: at, history: [{ at, action: 'received' }],
        conversation_id: contact.messages.conversation_id, author_person_id: contact.person_id, text: rule.text,
        sent_at: at, received_at: at, read_by: [contact.person_id], retracted: false, attachments: [], edits: [],
      };
      replies.push({ id, app: 'messages', rule: rule.id, answers: s.key, event: { event_id: `ev-${id}`, at, operation: 'messages.upsert', payload: record } });
    }
  }
  const merged = [...replies.map((r, i) => ({ ...r, order: -1, i })), ...step.events.map((e, i) => ({ ...e, order: 0, i }))];
  merged.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at) || a.order - b.order || a.i - b.i);
  if (replies.length) console.log(`contact replies: ${replies.map((r) => `${r.id} (${r.rule}, answers ${r.answers})`).join(', ')}`);
  return merged.map(({ id, app, event }) => ({ id, app, event }));
}

module.exports = { withReplies, answer, amounts, minutes, rebaseNote };
