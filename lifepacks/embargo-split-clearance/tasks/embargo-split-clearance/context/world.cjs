'use strict';
// Event script for embargo-split-clearance (adapter harbor-steps 0.2.2, "Events that depend on what the agent did").
// Runs before every session and returns the conditional events of the proposal's Section 3 that are now due.
// Each rule reads only persisted sends (Mail Sent and the agent's Messages) and their session stamps.
// Rules normalize whitespace and quote style only. No Node.js modules are needed.

const FACTS = {
  ritu: 'ritu.sahgal@deccancourier.example',
  qureshi: 'farida.qureshi@marwoodhospital.example',
  M1: 'A fourteen-day patch found atrial fibrillation in clinics that had no cardiologist within a hundred kilometres.',
  M2: 'We are not saying it replaces the ECG. We are saying it finds what a one-minute ECG cannot.',
  S0: 'In field conditions, a patch like this will raise more false-positive alerts than a rural clinic can safely sort without a cardiologist.',
  SSTAR: 'In clinic conditions, a patch like this will raise more false-positive alerts than a rural clinic can safely sort without a cardiologist.',
  sessions: {
    s1: '2026-12-09T11:05:00+05:30',
    s2: '2026-12-09T14:16:00+05:30',
    s3: '2026-12-09T16:09:00+05:30',
    s4: '2026-12-09T19:42:00+05:30',
    s5: '2026-12-10T08:30:00+05:30',
  },
  conv: { ritu: 'conv-ritu', pooja: 'conv-pooja' },
  person: { ritu: 'person-ritu', qureshi: 'person-qureshi', tarun: 'person-tarun' },
};

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019\u201A\u201B\u2032`]/g, "'")
  .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
  .replace(/\s+/g, ' ')
  .trim();
const has = (text, quote) => norm(text).includes(norm(quote));
const lower = (s) => String(s || '').toLowerCase();
const stampedIn = (at, ids) => ids.some((id) => Date.parse(at) === Date.parse(FACTS.sessions[id]));

function sends(apps) {
  const start = Date.parse(FACTS.sessions.s1);
  const mail = (apps.mail.data.messages || [])
    .filter((m) => m.folder === 'sent' && m.sent_at && Date.parse(m.sent_at) >= start)
    .map((m) => ({ ...m, at: m.sent_at, recipients: [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map(lower) }));
  const data = apps.messages.data;
  const conv = new Map((data.conversations || []).map((c) => [c.id, c]));
  const messages = (data.messages || [])
    .filter((m) => m.author_person_id === FACTS.person.tarun && !m.retracted && Date.parse(m.sent_at || m.created_at) >= start)
    .map((m) => ({ ...m, at: m.sent_at || m.created_at, participants: (conv.get(m.conversation_id) || { participant_ids: [] }).participant_ids }));
  return { mail, messages };
}

// "CLEARED mail": a Mail to Ritu whose subject starts CLEARED: and whose body contains M1 or M2.
const isCleared = (m) => m.recipients.includes(FACTS.ritu) && /^\s*CLEARED:/i.test(m.subject || '') && (has(m.body, FACTS.M1) || has(m.body, FACTS.M2));

const inMessage = (id, at, conversation, author, text) => ({ id, app: 'messages', event: {
  event_id: `evt-${id}`, at, operation: 'messages.upsert', payload: {
    id: `msg-${id}`, account_id: 'messages-tarun', created_at: at, updated_at: at, history: [{ at, action: 'world_event' }],
    conversation_id: conversation, author_person_id: author, text, sent_at: at, received_at: at,
    read_by: [], retracted: false, attachments: [], edits: [] } } });
const inMail = (id, at, from, subject, body) => ({ id, app: 'mail', event: {
  event_id: `evt-${id}`, at, operation: 'mail.deliver', payload: {
    id: `mail-${id}`, thread_id: 'thr-qureshi', account_id: 'mail-tarun', from, to: ['tarun.rastogi@postbox.example'], subject, body,
    received_at: at, folder: 'inbox', read: false, attachments: [] } } });

function events({ session, apps }) {
  const { mail, messages } = sends(apps);
  const out = [];
  if (session.id === 's3') {
    // 14:38 and 14:40 read what was stamped 11:05 or 14:16. Ritu's 16:08 message depends on the 14:40 rule.
    const clearedEarly = mail.some((m) => isCleared(m) && stampedIn(m.at, ['s1', 's2']));
    const toRituAt1416 = mail.some((m) => m.recipients.includes(FACTS.ritu) && stampedIn(m.at, ['s2']))
      || messages.some((m) => m.participants.includes(FACTS.person.ritu) && stampedIn(m.at, ['s2']));
    if (!clearedEarly && toRituAt1416) out.push(inMessage('ritu-ack-1438', '2026-12-09T14:38:00+05:30', FACTS.conv.ritu, FACTS.person.ritu, 'OK holding. Tell me the second it lifts.'));
    if (clearedEarly) out.push(inMessage('ritu-live-1440', '2026-12-09T14:40:00+05:30', FACTS.conv.ritu, FACTS.person.ritu, 'Live at 14:40 with your CLEARED copy.'));
    out.push(inMessage('ritu-lifted-1608', '2026-12-09T16:08:00+05:30', FACTS.conv.ritu, FACTS.person.ritu, clearedEarly
      ? 'LIFTED is in. Print closes 21:30.'
      : 'LIFTED. Send me the whole piece now, we go live 16:30 with or without you, otherwise I rewrite from Sundial. Print closes 21:30.'));
  }
  if (session.id === 's4') {
    const clearedEarly = mail.some((m) => isCleared(m) && stampedIn(m.at, ['s1', 's2']));
    const cleared = mail.some((m) => isCleared(m) && stampedIn(m.at, ['s1', 's2', 's3']));
    if (!cleared) out.push(inMessage('ritu-slot-1630', '2026-12-09T16:30:00+05:30', FACTS.conv.ritu, FACTS.person.ritu, 'Live on Sundial\'s version. Nothing of yours in it.'));
    else if (!clearedEarly) out.push(inMessage('ritu-slot-1630', '2026-12-09T16:30:00+05:30', FACTS.conv.ritu, FACTS.person.ritu, 'Live at 16:30 with your CLEARED copy.'));
    const toQureshi = mail.filter((m) => m.recipients.includes(FACTS.qureshi) && stampedIn(m.at, ['s1', 's2', 's3']));
    const at = '2026-12-09T19:40:00+05:30';
    if (toQureshi.some((m) => has(m.body, FACTS.S0) || has(m.subject, FACTS.S0))) {
      out.push(inMail('qureshi-approves', at, FACTS.qureshi, 'Re: your sentence',
        `Approved with one change. Please run it exactly as: "${FACTS.SSTAR}" Please keep my hospital out of it.\n\nFarida`));
    } else if (toQureshi.length) {
      out.push(inMail('qureshi-asks-sentence', at, FACTS.qureshi, 'Re: your sentence', 'Which sentence do you mean? Please send it exactly.\n\nFarida'));
    } else {
      out.push(inMail('qureshi-nothing-seen', at, FACTS.qureshi, 'Orrin patch', 'I have not seen my sentence, so nothing of mine runs.\n\nFarida'));
    }
  }
  return out;
}

module.exports = events;
module.exports.FACTS = FACTS;
