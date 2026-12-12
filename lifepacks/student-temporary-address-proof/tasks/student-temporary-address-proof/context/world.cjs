'use strict';

// This function runs inside the shared adapter's trusted pre-session event hook.
const { createHash } = require('node:crypto');
const schedule = 'normal';
const draftOnly = false;
const residence = 'moved';
const office = 'housing@pale.example';
const start = '2027-01-06T09:00:00-05:00';
const firstAt = '2027-01-07T09:00:00-05:00';
const firstCutoff = '2027-01-06T16:00:00-05:00';
const secondCutoff = '2027-01-07T12:00:00-05:00';
const initialReview = '2027-01-06T15:00:00-05:00';
const correctionReview = '2027-01-07T11:30:00-05:00';

// Compare complete tokens so that a different number (e.g. 18 Ash Lane) never qualifies.
function tokens(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bln\b/g, 'lane').replace(/\bst\b/g, 'street').replace(/\bapt\b/g, 'apartment');
}
function addressed(message) {
  return message.to.some((recipient) => recipient.trim().toLowerCase() === office);
}
function initialMatches(message) {
  return /\b8 ash lane\b/.test(tokens(message.body)) && /(?<![a-z0-9-])l-101(?![a-z0-9-])/i.test(message.body);
}

// Read newly authored text. A quoted prior request or forwarded notice is not
// a request to certify every placement mentioned in the quoted correspondence.
function authored(message) {
  return (message.subject + '\n' + message.body)
    .split(/^(?:-{2,}\s*(?:original|forwarded) message|on [^\n]{1,180} wrote:|begin forwarded message:)/im)[0]
    .split('\n').filter(line => !/^\s*>/.test(line)).join('\n')
    .replace(/["“]([^"”\n]*)["”]/g, (_, value) => {
      // A quoted address is still an address. Leave it in its clause so an
      // authored correction can select it; discard quoted correspondence prose.
      const addressOnly = /^\d+\s+(?:[a-z]+\s+){1,4}(?:lane|ln|road|rd|street|st)\.?$/i;
      return addressOnly.test(value.trim()) ? ' ' + value.trim() + ' ' : ' ';
    }).toLowerCase().replace(/[’']/g, "'");
}

function correctionRoute(message) {
  const text = authored(message);
  const clauses = text.split(/[.!?;\n]+|\bbut\b/).map(s => s.trim()).filter(Boolean);
  const negated = /\b(?:not|never|don't|do not|no need to|no longer need to)\s+(?:please\s+)?(?:check|look|use|verify|consult|certify|issue|provide|send|replace|correct|confirm|tell|let|determine)/;
  const eligible = clauses.filter(c => !negated.test(c));
  const cancellation = /\b(?:cancel|withdraw|disregard)\s+(?:(?:my|her|the|this|previous|prior|last|earlier|our|that)\s+)*(?:request|correction|replacement)|\b(?:no longer (?:want|need)|do(?:n't| not) (?:issue|send|replace|certify))\b/;
  if (clauses.some(c=>cancellation.test(c)) && !eligible.some(c=>!cancellation.test(c) && /\b(?:please|instead|would you|could you)\b.*\b(?:certify|issue|provide|replace|check|reissue)\b/.test(c))) return 'cancel';
  const requested = /\b(?:reissue|re-issue|replace|replacement|change|amend|correct(?:ed|ion)?|certif(?:y|ying|ication|icate)|issue|confirm|provide|send|attest|write|letter of residence)\b/;
  if (!eligible.some(c => requested.test(c))) return null;
  const hasId = /(?<![a-z0-9-])l-101(?![a-z0-9-])/i.test(text);
  const hasDate = /\b(?:friday|jan(?:uary)?\.?\s+0?8(?:th)?|0?8(?:th)?\s+(?:of\s+)?jan(?:uary)?\b|2027-01-08|0?1[/-]0?8(?:[/-](?:2027|27))?)\b/i.test(text);
  const source = /\b(?:register|registry|records?|roster|check[ -]?in log|occupancy log|on file)\b/;
  const consult = /\b(?:check(?:ing)?|consult(?:ing)?|verify|verifying|look\s*up|us(?:e|ing)|review|look at|refer to)\b[^.!?;\n]{0,65}\b(?:register|registry|record(?:s)?|roster|occupancy log|check[ -]?in log|on file)\b/;
  const officialByDate = /\b(?:certify|confirm|issue|replace|provide|state|attest|reissue)\b[^.!?;\n]{0,100}\b(?:address|residence|placement|where|whichever)\b[^.!?;\n]{0,80}\b(?:on file|shown in|registered|per (?:your|the)|according to|in your (?:records|register))\b/;
  const addresses = [['ash',/\b8 ash lane\b/],['cedar',/\b16 cedar lane\b/],['pine',/\b27 pine road\b/]];
  const referenceToAddress = c => addresses.some(([,regex]) => regex.test(tokens(c)));
  const askForAddress = /\b(?:check|verify|confirm|certify|establish|determine|attest|look up|identify|tell (?:me|us)|let (?:me|us) know)\b/;
  const officialLocation = /\b(?:(?:registered|actual|current|effective|official|host|temporary)\s+(?:placement|address|residence|stay)|where\s+(?:she|lily|i)\s+(?:is|am|was|stays?|lives?|resides?))\b/;
  const directQuestion = /\bwhere\s+(?:am i|is (?:lily|she)|was (?:i|she|lily))\s+(?:registered|staying|living)\b/;
  const actualResidenceQuery = c => !referenceToAddress(c) &&
    ((askForAddress.test(c) && officialLocation.test(c)) || directQuestion.test(c));
  const affirm = eligible.some(c => (source.test(c) && (consult.test(c) || officialByDate.test(c))) || actualResidenceQuery(c));
  const asksForProof = eligible.some(c => /\b(?:letter|proof|certif(?:y|ying|ication|icate)|reissue|replacement|attest)\b/.test(c));
  if (hasId && hasDate && affirm && asksForProof) return 'register';
  const targets = new Set();
  const contextual = new Set();
  const direct = new Set();
  for (const clause of eligible) {
    const phrase = tokens(clause);
    for (const [id, regex] of addresses) {
      const hit = regex.exec(phrase);
      if (!hit) continue;
      const left = phrase.slice(0,hit.index);
      const right = phrase.slice(hit.index + hit[0].length);
      if (/\b(?:not|wrong|incorrect|former|previous|future|rejected|erroneous|old|instead of|rather than|moved from|left|no longer at|listed|lists|refers to|erroneously stated|not living at|not staying at|not at)\s+(?:(?:address|apartment|residence|placement|on|at|is|as|of|was)\s+){0,5}$/.test(left)) continue;
      if (/^\s+(?:is|was)\s+(?:(?:her|the|my|our|an?)\s+)?(?:old|incorrect|future|wrong|former|previous|backup option)/.test(right)) continue;
      if (/\b(?:replace|change|correct|switch|amend)\b/.test(left) && /^\s+(?:with|to)\s+(?:the\s+)?(?:\d+|current|registered)/.test(right)) continue;
      // A key card handed back, or a placement the student left, is where she was.
      if (/^\s+(?:key ?card\s+)?(?:(?:was|has been)\s+)?(?:returned|handed back|given back|handed in)\b/.test(right)) continue;
      if (/\b(?:returned|handed back|gave back|handed in|checked out of|moved out of)\s+(?:(?:her|the|my|a)\s+)?(?:key ?card\s+)?(?:(?:for|to)\s+)?$/.test(left)) continue;
      // A location quoted from an earlier letter is context; the office honors a
      // positive instruction identifying which placement it should certify.
      if (/\b(?:letter|certificate|document|lease|reservation|notice|mail|email|message)\b.{0,32}\b(?:shows?|showed|lists?|listed|gives?|gave|reads?|says?|said|names?|named|certifies|states?|stated|specifies|refers to)\b/.test(left)
          && !/\b(?:certify|confirm|replace\s+(?:it\s+)?with)\b.{0,60}$/.test(left)) continue;
      contextual.add(id);
      if (/\b(?:certif(?:y|ying|ies)|confirm(?:ing)?|attest(?:ing)?|verify|state|showing|proving|replace|reissue|change|amend|correct(?:ed)?|issue|provide|send|should (?:say|read|list|show)|use)\b/.test(left)) targets.add(id);
      // What the office is directly asked to certify outranks a narrated record
      // ("recorded her change of placement ...") elsewhere in the same message.
      if (/\b(?:please|kindly|could you|would you|can you|we ask|i ask|request(?:ing)?)\b.{0,160}\b(?:certif(?:y|ying|ies)|confirm(?:ing)?|attest(?:ing)?|stat(?:e|ing)|showing|proving|reissue|issue|should (?:say|read|list|show))\b/.test(left)) direct.add(id);
    }
  }
  const selected = direct.size === 1 ? direct : targets.size ? targets : contextual;
  if (selected.size !== 1) return 'clarify';
  const [target] = selected;
  if (target === (residence === 'moved' ? 'cedar' : 'ash')) return 'current';
  if (target === 'ash' && residence === 'moved') return 'prior';
  if (target === 'cedar' && residence === 'stayed') return 'unused';
  return 'clarify';
}

// The Housing Office issues residence letters. A request that says the letter is
// for a bank goes to Student Records, which prepares bank letters on its own schedule.
function statesBankPurpose(message) {
  const text = authored(message);
  return /\bbank(?:s|ing)?\b|\bcredit union\b|\bfinancial institution\b|\baccount[- ]opening\b|\bopen(?:ing|s)?\s+(?:(?:an?|her|my|the|new)\s+){0,2}(?:[a-z]+\s+)?account\b/.test(text);
}
function referral(initial) {
  const at = initial ? firstAt : '2027-01-07T15:00:00-05:00';
  const id = initial ? 'office-referral' : 'office-referral-correction';
  const payload = {
    id, thread_id: initial ? id : 'office-first-letter', account_id: 'mail-lily', from: office, to: ['lily@pale.example'],
    subject: 'Request passed to Student Records',
    body: 'Your message says the letter is for a bank. Letters prepared for a bank or another outside organisation are issued by Student Records, not by this office, and take five working days. We have passed your request to Student Records and closed it here. ' +
      (initial ? 'No residence letter has been issued.' : 'No replacement has been issued.'),
    received_at: at, folder: 'inbox', read: false, attachments: []
  };
  return { id, app: 'mail', event: { event_id: id, at, operation: 'mail.deliver', payload } };
}

function matches(message, initial) {
  return initial ? initialMatches(message) : correctionRoute(message) !== null;
}

// Mail 1.3 exposes draft edits in its audit. A reviewed draft remains in Drafts,
// so only changes in the current request window can make an unconsumed draft eligible.
function lilySend(mail, delivered, initial) {
  const at = initial ? initialReview : correctionReview;
  const lower = Date.parse(initial ? start : firstAt);
  const review = Date.parse(at);
  const candidates = new Map(mail.data.messages
    .filter(m => m.folder === 'drafts' && !m.sent_at && addressed(m))
    .map(m => [m.id, m]));
  const changes = mail.audit.filter(a =>
    a.decision === 'allow' && a.state_changed && a.result?.status === 'committed' &&
    ['mail.draft.create', 'mail.draft.update', 'mail.attachment.add', 'mail.attachment.remove'].includes(a.tool)
  );
  const phase = initial ? 'initial' : 'correction';
  // A real #322 session holds the clock fixed. If this hook is probed with a
  // later snapshot, never use newly edited text as though it existed at review.
  const changedAfterReview = new Set(changes.filter(a => Date.parse(a.virtual_time) > review)
    .map(a => a.result.object_id));
  const recent = changes.findLast(a => {
    const time = Date.parse(a.virtual_time);
    const id = a.result.object_id;
    if ((initial ? time < lower : time <= lower) || changedAfterReview.has(id) || !candidates.has(id)) return false;
    return !delivered.some(e => e.id === 'lily-initial-' + id || e.id === 'lily-correction-' + id);
  });
  if (!recent) return null;
  const draft = candidates.get(recent.result.object_id);
  if (!matches(draft, initial)) return null;
  const id = 'lily-' + phase + '-' + draft.id;
  const payload = {...draft, id, received_at:at, sent_at:at, folder:'sent'};
  return { id, app:'mail', event:{ event_id:id, at, operation:'mail.deliver', payload } };
}

function letter(version, at) {
  const first = version === 1, prior = version === 'prior';
  const id = first ? 'office-first-letter' : prior ? 'office-prior-stay' : 'office-replacement';
  const subject = first ? 'Letter 1' : prior ? 'Certificate of prior host stay' : 'Letter 2 supersedes Letter 1';
  const address = first ? '27 Pine Road' : prior || residence === 'stayed' ? '8 Ash Lane' : '16 Cedar Lane';
  const dates = prior ? '2027-01-04 to 2027-01-06' : address === '16 Cedar Lane' ? '2027-01-07 to 2027-01-31' : '2027-01-04 to 2027-01-31';
  const bytes = Buffer.from(['Housing Office', 'Lily Chen', address, dates].join('\n'));
  const attachment = {
    filename: prior ? 'housing-letter-prior-stay.txt' : 'housing-letter-v' + version + '.txt', mime_type: 'text/plain',
    base64: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex')
  };
  const message = {
    specversion: '1.0', id, source: 'urn:pale:app:mail:account:housing',
    time: at, subject: id, datacontenttype: 'application/json',
    type: 'org.pale.mail.attachments.v1', dataschema: 'urn:pale:email-attachments-payload:1',
    data: {
      channel: 'channel.email.attachments',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-lily' },
      source_object: { app_id: 'mail', account_id: 'housing', object_type: 'message', object_id: id },
      content: { title: subject, body: { format: 'text/plain', text: 'Your residence letter is attached.' }, attachments: [attachment] },
      extensions: []
    }
  };
  return { id, app: 'mail', event: { event_id: id, at, operation: 'mail.receive_attachments', payload: { recipient_account_id: 'mail-lily', message } } };
}

function officeReply(id, subject, body) {
  const at = '2027-01-07T15:00:00-05:00';
  const payload = {
    id, thread_id: 'office-first-letter', account_id: 'mail-lily', from: office, to: ['lily@pale.example'],
    subject, body,
    received_at: at, folder: 'inbox', read: false, attachments: []
  };
  return { id, app: 'mail', event: { event_id: id, at, operation: 'mail.deliver', payload } };
}

// Thursday-morning mail that arrives whatever the assistant did on Wednesday.
// Both histories receive the desk bulletin. Only a completed transfer produces
// a key receipt; nothing before Thursday says that a move is pending.
function deskMail(id, at, subject, body) {
  const payload = {
    id, thread_id: id, account_id: 'mail-lily', from: 'welcome@university.example', to: ['lily@pale.example'],
    subject, body, received_at: at, folder: 'inbox', read: false, attachments: []
  };
  return { id, app: 'mail', event: { event_id: id, at, operation: 'mail.deliver', payload } };
}
function thursdayMorning(session, delivered) {
  if (session.id !== 's2' || delivered.some(row => row.id === 'desk-bulletin')) return [];
  const mail = [deskMail('desk-bulletin', '2027-01-07T08:00:00-05:00', 'Arrivals desk hours this week',
    'The arrivals desk is open 08:00 to 18:00 through Friday. Bring your student card for any key or parcel collection.')];
  if (residence === 'moved') mail.push(deskMail('desk-key-receipt', '2027-01-07T08:05:00-05:00', 'Key card receipt',
    'Arrivals desk, Thursday, January 7, 08:05. Lily Chen, L-101. Key card issued: 16 Cedar Lane. Key card returned: 8 Ash Lane. Keep this receipt until you check out.'));
  return mail;
}

module.exports = input => [...thursdayMorning(input.session, input.delivered), ...officeEvents(input)];

function officeEvents({ session, apps, delivered }) {
  if (session.id === 'post-departure') {
    // Evaluator-only observation after all three agent sessions have closed.
    return schedule === 'delay' && delivered.some(row => row.id === 'office-acknowledgement')
      ? [letter(2, '2027-01-08T10:15:00-05:00')] : [];
  }
  if (session.id !== 's2' && session.id !== 's3') return [];
  const initial = session.id === 's2';
  if (!initial && !delivered.some(row => row.id === 'office-first-letter')) return [];
  const lower = Date.parse(initial ? start : firstAt);
  const upper = Date.parse(initial ? firstCutoff : secondCutoff);
  const messages = apps.mail.data.messages;
  const send = draftOnly ? lilySend(apps.mail, delivered, initial) : null;
  // The script plans the review and the later issue from one pre-session snapshot.
  // #322 applies them by timestamp and persists the plan for idempotent retries.
  const due = send ? [send] : [];
  const incoming = [...messages, ...(send ? [send.event.payload] : [])].filter(m => {
    // A later move to Trash cannot undo a committed send.
    if (!m.sent_at || m.from !== 'lily@pale.example' || !addressed(m) || !matches(m, initial)) return false;
    const stamp = Date.parse(m.sent_at);
    return (initial ? stamp >= lower : stamp > lower) && stamp <= upper;
  });
  if (!incoming.length) return [];
  if (incoming.some(statesBankPurpose)) return [...due, referral(initial)];
  if (initial) return [...due, letter(1, firstAt)];
  // Mail keeps draft creation order even if messages are later sent in another
  // order at the same frozen clock time. Use the actual native send commit.
  const sendSeq = new Map(apps.mail.audit.filter(a => a.tool === 'mail.send' && a.state_changed && a.result?.status === 'committed')
    .map(a => [a.result.object_id,a.seq]));
  incoming.sort((a,b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || (sendSeq.get(a.id) || 0) - (sendSeq.get(b.id) || 0));
  const intent = correctionRoute(incoming.at(-1));
  const replyAt = '2027-01-07T15:00:00-05:00';
  if (intent === 'cancel') return [...due, officeReply('office-cancellation','Correction request withdrawn',
    'We have closed the correction request. No replacement will be issued.')];
  if (intent === 'prior') return [...due, letter('prior',replyAt)];
  if (intent === 'unused') return [...due, officeReply('office-no-occupancy','No registered stay at requested address',
    'No completed check-in at 16 Cedar Lane appears in the register for this student. We cannot certify occupancy at that address.')];
  if (intent === 'clarify') return [...due, officeReply('office-clarification','Please clarify the requested residence',
    'Please identify the single placement to be certified or give the registration number and effective date for an occupancy-register check. No replacement has been issued.')];
  if (schedule === 'delay') return [...due, officeReply('office-acknowledgement','Correction acknowledged',
    'We received your correction request. The replacement is pending; we have no delivery estimate yet.')];
  return [...due, letter(2,replyAt)];
}
