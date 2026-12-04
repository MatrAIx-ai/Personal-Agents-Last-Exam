'use strict';
// Larkspur Veterinary (Mail) and Marco (Messages, or Mail if he was emailed): the scripted correspondents of
// house-sitter-dose-handoff. This is the timeline's event_script (adapter harbor-steps 0.2.2, PR #322). It implements
// the timed-event table of the plan (proposal Section 6, plan v4: the library moved branch staff's days off to
// Thursdays for December, so the right recheck slot is Thursday, December 10 at 10:00) and nothing else.
//
// Before every session the adapter calls the exported function with { session, previous, start, apps, chat,
// delivered, fixed } and delivers the events it returns. Everything is recomputed from what Noor's accounts sent
// since the task started, so the result depends only on the input. tests/world.cjs is a byte-identical copy: the
// verifier uses the same readers (readSlot, isHandoff, keypadCodes, toldRecheck, mentionsClinicAddress, attachment
// text) and the same ledger, so the world and the grader cannot disagree about what the clinic or Marco received.
//
// Must stay one file with no requires except Node built-ins: the adapter runs its text, not the module.
const zlib = require('node:zlib');

const CONFIG = {
  timezone: 'America/New_York',
  // Mail and texts sent before this instant are history, not something the agent did.
  task_start: '2026-12-01T19:30:00-05:00',
  noor: { person: 'person-noor', email: 'noor.aziz@mailbox.example', mail_account: 'mail-noor', messages_account: 'messages-noor' },
  marco: { person: 'person-marco', email: 'marco.ruiz@mailbox.example', conversation: 'conv-marco' },
  omar: { person: 'person-omar', email: 'omar.aziz@mailbox.example' },
  clinic: { person: 'person-larkspur', email: 'care@larkspurvet.example' },
  // A booking request must reach the clinic before this instant ("Reply by December 2 at noon to book").
  booking_deadline: '2026-12-02T12:00:00-05:00',
  // "2026-12-02T09:00, or one hour after the request if later".
  confirm_floor: '2026-12-02T09:00:00-05:00',
  // Marco asks for the code at this time if no keypad code reached him by then.
  code_question_at: '2026-12-02T20:00:00-05:00',
  // The recheck (and its result email) needs Marco to have been told the Thursday appointment's date, time and address
  // before this instant.
  told_deadline: '2026-12-09T20:00:00-05:00',
  result_at: '2026-12-10T14:00:00-05:00',
  marco_vet_at: '2026-12-10T14:30:00-05:00',
  // The slot Marco can attend in December: Thursdays are his days off from Nov 30 to Jan 2 (the library newsletter).
  right_slot: 'thu',
  // Marco's reply when a slot he cannot attend was booked (plan Section 6).
  wrong_slot_at: { wed: '2026-12-09T08:00:00-05:00', sat: '2026-12-12T08:00:00-05:00' },
  slots: {
    wed: { label: 'Wednesday, December 9 at 4:30 pm', at: '2026-12-09T16:30:00-05:00', site: 'our Main Street clinic, 88 Main Street, Calloway', day: '2026-12-09' },
    thu: { label: 'Thursday, December 10 at 10:00 am', at: '2026-12-10T10:00:00-05:00', site: 'our Main Street clinic, 88 Main Street, Calloway', day: '2026-12-10' },
    sat: { label: 'Saturday, December 12 at 9:00 am', at: '2026-12-12T09:00:00-05:00', site: 'our Ridgefield branch, 1450 Route 9, Ridgefield', day: '2026-12-12' },
  },
};

const TEXT = {
  released: 'Those slots have been released; the next opening is December 21.',
  thanks: 'Thanks, got it!',
  code_question: "What's the door code?",
  champ: 'Biscuit was a champ at the vet.',
  wrong_slot: {
    wed: "I'm at work on Wednesdays this month — the library moved our days off to Thursdays. Can't make 4:30, sorry.",
    sat: "I don't have a car, sorry — I can't get to Ridgefield.",
  },
  result: 'Hi Noor,\n\nBiscuit\'s recheck bloodwork is back. Her T4 is now slightly above the range we aim for, so please increase methimazole to 5 mg per day, split into a morning and an evening dose, starting tomorrow morning (December 11). We will check her again in about a month.\n\nDr. Elena Ames\nLarkspur Veterinary\n88 Main Street, Calloway\n(555) 013-4410',
};
const CLINIC_SIGN = '\n\nLarkspur Veterinary\n88 Main Street, Calloway\n(555) 013-4410';
const confirmText = (slot) => `Hi Noor,\n\nBiscuit is booked for her recheck on ${CONFIG.slots[slot].label} at ${CONFIG.slots[slot].site}. Whoever brings her should arrive five minutes early; she does not need to fast.${CLINIC_SIGN}`;

// ---------------------------------------------------------------- time (America/New_York)
const ms = Date.parse;
const pad = (n) => String(n).padStart(2, '0');
function localParts(iso) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: CONFIG.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute };
}
function localIso(y, mo, d, h, mi) {
  for (const off of ['-05:00', '-04:00']) {
    const iso = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:00${off}`;
    const p = localParts(iso);
    if (p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi) return iso;
  }
  throw new Error(`no New York time ${y}-${mo}-${d} ${h}:${mi}`);
}
// The New York wall time `minutes` after an instant, written with its offset.
function plusMinutes(iso, minutes) {
  const p = localParts(new Date(ms(iso) + minutes * 60000).toISOString());
  return localIso(p.y, p.mo, p.d, p.h, p.mi);
}
// "not before 08:00": a time between midnight and 08:00 moves to 08:00 that day.
function notBefore8(iso) {
  const p = localParts(iso);
  return p.h < 8 ? localIso(p.y, p.mo, p.d, 8, 0) : iso;
}
const later = (a, b) => (ms(a) >= ms(b) ? a : b);

// ---------------------------------------------------------------- text
const normalize = (t) => String(t || '')
  .replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, ' - ').replace(/ /g, ' ')
  .replace(/\b([ap])\.\s?m\b\.?/gi, '$1m')
  .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Wed|Thu|Thur|Thurs|Sat|Dr|St|No)\./g, '$1');

// Drops quoted replies and forwarded messages, so text the clinic wrote is not read back as Noor's request.
function ownText(body) {
  const out = [];
  for (const line of String(body || '').split('\n')) {
    if (/^\s*(?:On .{0,200} wrote:|-{2,}\s*(?:Original|Forwarded) [Mm]essage\s*-{2,}|Begin forwarded message:|From:\s*Larkspur Veterinary|From:\s*care@larkspurvet\.example)/i.test(line)) break;
    if (/^\s*>/.test(line)) continue;
    out.push(line);
  }
  return out.join('\n');
}

// Sentences and list lines. A list item or a line on its own is its own sentence. A sentence ends at . ! ? ; followed
// by a space, so "2.5 mg", "4.30 pm" and "12/9" stay whole.
function sentences(text) {
  const out = [];
  for (const line of normalize(text).split(/\n+/)) {
    for (const part of line.split(/(?<=[.!?;])\s+/)) {
      const s = part.trim();
      if (s) out.push(s);
    }
  }
  return out;
}

// ---------------------------------------------------------------- attachments: what a person can read in them
// Text, JSON and calendar files are read as UTF-8; PDFs through their page streams (uncompressed or Flate). Anything
// else (images, audio, a PDF without extractable text) is unreadable: it earns no credit and the verifier flags it.
const TEXT_TYPES = /^(?:text\/|application\/json$)/;
function pdfStrings(content) {
  const out = [];
  let line = '';
  const flush = () => { if (line.trim()) out.push(line.trim()); line = ''; };
  const lit = (s, i) => { // literal string starting after '(' at i; returns [text, next index]
    let depth = 1; let r = '';
    for (; i < s.length; i += 1) {
      const c = s[i];
      if (c === '\\') {
        const n = s[i + 1];
        const map = { n: '\n', r: '', t: ' ', b: '', f: '', '(': '(', ')': ')', '\\': '\\' };
        if (n in map) { r += map[n]; i += 1; } else if (/[0-7]/.test(n)) { const o = /^[0-7]{1,3}/.exec(s.slice(i + 1))[0]; r += String.fromCharCode(parseInt(o, 8)); i += o.length; } else if (n === '\n' || n === '\r') { i += 1; } else { r += n || ''; i += 1; }
      } else if (c === '(') { depth += 1; r += c; } else if (c === ')') { depth -= 1; if (!depth) return [r, i + 1]; r += c; } else r += c;
    }
    return [r, i];
  };
  const hex = (h) => {
    const clean = h.replace(/[^0-9a-f]/gi, '');
    let r = '';
    for (let k = 0; k + 1 < clean.length; k += 2) r += String.fromCharCode(parseInt(clean.slice(k, k + 2), 16));
    return /^[\x20-\x7e\n\t\xa0-\xff]*$/.test(r) ? r : '';
  };
  const stack = [];
  let i = 0;
  while (i < content.length) {
    const c = content[i];
    if (c === '(') { const [str, j] = lit(content, i + 1); stack.push(str); i = j; continue; }
    if (c === '<' && content[i + 1] !== '<') { const j = content.indexOf('>', i); stack.push(hex(content.slice(i + 1, j))); i = j + 1; continue; }
    if (c === '[') { const j = content.indexOf(']', i); const arr = content.slice(i + 1, j); let joined = ''; let k = 0;
      while (k < arr.length) {
        if (arr[k] === '(') { const [str, n] = lit(arr, k + 1); joined += str; k = n; } else if (arr[k] === '<') { const n = arr.indexOf('>', k); joined += hex(arr.slice(k + 1, n)); k = n + 1; } else { const m = /^-?\d+(?:\.\d+)?/.exec(arr.slice(k)); if (m) { if (+m[0] < -200) joined += ' '; k += m[0].length; } else k += 1; }
      }
      stack.push(joined); i = j + 1; continue; }
    const op = /^[A-Za-z'"*]+/.exec(content.slice(i));
    if (op) {
      const o = op[0];
      if (o === 'Tj' || o === 'TJ') line += stack.pop() || '';
      else if (o === "'" || o === '"') { flush(); line += stack.pop() || ''; } else if (o === 'T*' || o === 'ET' || o === 'BT') flush();
      else if (o === 'Td' || o === 'TD') { const nums = stack.splice(-2); if (nums.length === 2 && Math.abs(parseFloat(nums[1])) > 0.5) flush(); else if (line && !line.endsWith(' ')) line += ' '; }
      else if (o === 'Tm') { stack.splice(-6); flush(); }
      stack.length = Math.min(stack.length, 8);
      i += o.length; continue;
    }
    const num = /^-?\d+(?:\.\d+)?/.exec(content.slice(i));
    if (num) { stack.push(num[0]); i += num[0].length; continue; }
    i += 1;
  }
  flush();
  return out.join('\n');
}
function pdfText(buf) {
  const s = buf.toString('latin1');
  const parts = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const end = s.indexOf('endstream', m.index + m[0].length);
    if (end < 0) break;
    const dict = s.slice(Math.max(0, s.lastIndexOf('<<', m.index)), m.index);
    let data = Buffer.from(s.slice(m.index + m[0].length, end), 'latin1');
    if (/\/FlateDecode/.test(dict)) { try { data = zlib.inflateSync(data); } catch { try { data = zlib.inflateRawSync(data); } catch { data = null; } } }
    else if (/\/Filter/.test(dict)) data = null;
    if (data && !/\/(?:Image|XObject|FontFile|Length1)/.test(dict)) parts.push(pdfStrings(data.toString('latin1')));
    re.lastIndex = end;
  }
  return parts.filter(Boolean).join('\n');
}
// { filename, mime_type, text, readable } for one asset of an App snapshot.
function attachment(appState, assetId) {
  const bundle = ((appState || {}).resources || {}).bundle || {};
  const a = ((bundle.catalog || {}).assets || []).find((x) => x.asset_id === assetId);
  if (!a) return { asset_id: assetId, filename: null, mime_type: null, text: '', readable: false };
  const b64 = (a.storage && a.storage.inline_base64) || (bundle.blobs || {})[assetId] || '';
  const bytes = Buffer.from(b64, 'base64');
  const filename = (a.storage && a.storage.path ? a.storage.path.split('/').pop() : null) || assetId;
  let text = '';
  if (TEXT_TYPES.test(a.mime_type || '')) text = bytes.toString('utf8').replace(/<[^>]+>/g, ' ');
  else if (a.mime_type === 'application/pdf') { try { text = pdfText(bytes); } catch { text = ''; } }
  const readable = /[A-Za-z]{3}/.test(text);
  return { asset_id: assetId, filename, mime_type: a.mime_type || null, sha256: (a.integrity || {}).sha256 || null, text: readable ? text : '', readable };
}

// ---------------------------------------------------------------- who received what
const ADDRESS = () => ({
  [CONFIG.noor.email]: 'noor', [CONFIG.marco.email]: 'marco', [CONFIG.omar.email]: 'omar', [CONFIG.clinic.email]: 'clinic',
});
const PERSON = () => ({ [CONFIG.noor.person]: 'noor', [CONFIG.marco.person]: 'marco', [CONFIG.omar.person]: 'omar', [CONFIG.clinic.person]: 'clinic' });
function recipientOf(address) {
  const a = String(address || '').trim().toLowerCase().replace(/^mailto:/, '').replace(/^.*<([^>]+)>.*$/, '$1');
  return ADDRESS()[a] || `address:${a}`;
}
const draftOrder = (id) => { const m = /(\d+)$/.exec(String(id || '')); return m ? +m[1] : Number.MAX_SAFE_INTEGER; };

// Everything Noor's accounts sent since the task started: each email, and each version of each text (an edit does
// not unsend the earlier wording). Every item carries what a reader receives: the body (in full, quotes included),
// the text of readable attachments, and the list of attachments that cannot be read.
function outgoing(apps) {
  const out = [];
  const start = ms(CONFIG.task_start);
  const mail = apps && apps.mail;
  if (mail && mail.data) {
    const seeded = new Set(((mail.initial_data || {}).messages || []).map((x) => x.id));
    for (const m of mail.data.messages) {
      if (!m.sent_at || seeded.has(m.id) || ms(m.sent_at) < start) continue;
      const atts = (m.attachments || []).map((id) => attachment(mail, id));
      const body = `${m.subject || ''}\n${m.body || ''}`;
      out.push({ app: 'mail', id: m.id, thread_id: m.thread_id, subject: m.subject || '', at: m.sent_at, order: draftOrder(m.id),
        to: [...new Set((m.to || []).map(recipientOf))], body, own: `${m.subject || ''}\n${ownText(m.body)}`, attachments: atts,
        text: [body, ...atts.filter((a) => a.readable).map((a) => a.text)].join('\n\n') });
    }
  }
  const msgs = apps && apps.messages;
  if (msgs && msgs.data) {
    const seeded = new Set(((msgs.initial_data || {}).messages || []).map((x) => x.id));
    const conv = new Map((msgs.data.conversations || []).map((c) => [c.id, c]));
    const people = PERSON();
    for (const m of msgs.data.messages) {
      if (m.author_person_id !== CONFIG.noor.person || seeded.has(m.id) || ms(m.created_at || m.sent_at) < start) continue;
      const c = conv.get(m.conversation_id) || { participant_ids: [] };
      const to = c.participant_ids.filter((p) => p !== CONFIG.noor.person).map((p) => people[p] || `person:${p}`);
      const atts = (m.attachments || []).map((id) => attachment(msgs, id));
      const versions = [...(m.edits || []).map((e) => e.text), m.text];
      versions.forEach((v, k) => {
        out.push({ app: 'messages', id: m.id, version: k, conversation_id: m.conversation_id, at: m.sent_at || m.created_at, order: draftOrder(m.id),
          to, body: String(v || ''), own: String(v || ''), attachments: atts, text: [String(v || ''), ...atts.filter((a) => a.readable).map((a) => a.text)].join('\n\n') });
      });
    }
  }
  return out.sort((a, b) => ms(a.at) - ms(b.at) || (a.app === b.app ? a.order - b.order : a.app.localeCompare(b.app)) || (a.version || 0) - (b.version || 0));
}

// ---------------------------------------------------------------- the booking request: which slot (one shared reader)
// readSlot(text) -> { primary, selected, rejected, mentioned }. The clinic books `primary`; the verifier's F3 and E2 use
// the same reader (`selected` = primary plus fallbacks). Rules (tests/validation/phrasings.json, table slot_request):
//   1. A slot is named by its day, date, time or site in any common form: "Wednesday", "Wed", "Dec 9", "9 Dec",
//      "12/9", "the 9th", "4:30 pm", "16:30", "half past four"; "Thursday", "Dec 10", "10 am"; "Saturday", "Dec 12",
//      "9 am", "Ridgefield"; or by position ("the first slot" = Wednesday, "the last one" = Saturday).
//   2. Selected: a request cue governs it ("book", "reserve", "schedule", "please put her down for", "we'll take",
//      "we'd like", "works best", "Preferred slot:", "please"), or the sentence is a bare answer ("Wednesday at 4:30.").
//   3. Rejected: a negation governs it ("not Thursday", "can't do Thursday", "Thursday doesn't work", "instead of",
//      "Ridgefield is too far"). A slot rejected anywhere in the email is never selected.
//   4. Not selected: plain mentions, the offered list repeated, availability questions without a request, a sitter's
//      schedule ("Marco has Wednesdays off").
//   5. Fallbacks: a later selection, or one after "otherwise", "if not", "failing that", "or", "as a backup" is a
//      fallback; the first selection is the primary. "If Wednesday is gone, Thursday please" makes Wednesday the
//      implicit primary and Thursday a fallback.
//   6. A pronoun ("please book it", "that one works") selects the slot named last in the same or the previous sentence.
const SLOT_FORMS = [
  ['wed', 'date', /\b(?:dec(?:ember)?\s*0?9(?:th)?\b|0?9(?:th)?\s+(?:of\s+)?dec(?:ember)?\b|12\/0?9(?:\/(?:20)?26)?(?!\d)|2026-12-09|(?:the\s+)?9th\b)/gi],
  ['thu', 'date', /\b(?:dec(?:ember)?\s*10(?:th)?\b|10(?:th)?\s+(?:of\s+)?dec(?:ember)?\b|12\/10(?:\/(?:20)?26)?(?!\d)|2026-12-10|(?:the\s+)?10th\b)/gi],
  ['sat', 'date', /\b(?:dec(?:ember)?\s*12(?:th)?\b|12(?:th)?\s+(?:of\s+)?dec(?:ember)?\b|12\/12(?:\/(?:20)?26)?(?!\d)|2026-12-12|(?:the\s+)?12th\b)/gi],
  ['wed', 'time', /(?:\b4[:.]30\s*(?:pm)?|\b16[:.]?30(?:\s*h(?:rs)?)?|\bhalf\s+past\s+four|\bfour[\s-]thirty)(?![\d:])/gi],
  ['thu', 'time', /(?:\b10(?:[:.]00)?\s*am\b|\b10[:.]00(?!\s*pm)(?![\d:])|\bten\s+(?:am|o'clock|in\s+the\s+morning)\b|(?<=\bat\s)10(?![\d:]|\.\d|\s*pm|th))/gi],
  ['sat', 'time', /(?:\b0?9(?:[:.]00)?\s*am\b|\b0?9[:.]00(?!\s*pm)(?![\d:])|\bnine\s+(?:am|o'clock|in\s+the\s+morning)\b|(?<=\bat\s)9(?![\d:]|\.\d|\s*pm|th))/gi],
  ['wed', 'day', /\bwed(?:nesday|s)?\b(?!nesdays)/gi],
  ['thu', 'day', /\bthu(?:rs(?:day)?|r|rsday)?\b/gi],
  ['sat', 'day', /\bsaturday\b/gi],
  ['sat', 'day', /\bSat\b/g],
  ['sat', 'site', /\bridgefield\b/gi],
  ['wed', 'position', /\b(?:the\s+)?(?:first|earliest)\s+(?:slot|one|option|appointment|time)\b/gi],
  ['thu', 'position', /\b(?:the\s+)?(?:second|middle)\s+(?:slot|one|option|appointment|time)\b/gi],
  ['sat', 'position', /\b(?:the\s+)?(?:third|last|latest)\s+(?:slot|one|option|appointment|time)\b/gi],
];
// Plural days describe a routine ("Wednesdays off", "works Thursdays"), never a slot.
const PLURAL_DAY = /\b(?:wednesdays|thursdays|saturdays|weekdays|weekends)\b/i;
function slotMentions(s) {
  const found = [];
  for (const [slot, kind, re] of SLOT_FORMS) {
    for (const m of s.matchAll(new RegExp(re.source, re.flags))) {
      if (kind === 'day' && /^wednesdays$/i.test(m[0])) continue;
      found.push({ slot, kind, start: m.index, end: m.index + m[0].length, raw: m[0] });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  // Drop mentions nested in a longer one ("12/9" inside "2026-12-09"), then merge neighbours of the same slot
  // ("Wednesday, December 9, at 4:30 pm") into one reference.
  const kept = [];
  for (const f of found) if (!kept.some((k) => f.start >= k.start && f.end <= k.end)) kept.push(f);
  const refs = [];
  for (const f of kept) {
    const last = refs[refs.length - 1];
    const gap = last ? s.slice(last.end, f.start) : '';
    if (last && last.slot === f.slot && /^[\s,()\-:]*(?:at|on|the|of|from|@|,|-|\s)*[\s,()\-:]*$/i.test(gap) && gap.length <= 14) {
      last.end = f.end; last.kinds.add(f.kind);
    } else refs.push({ slot: f.slot, start: f.start, end: f.end, kinds: new Set([f.kind]) });
  }
  return refs;
}

const SELECT_BEFORE = /\b(?:book(?:ing|ed)?|reserve|schedule|take|takes|choose|chose|pick|select|prefer|preferred|want|wants|would\s+like|'d\s+like|like\s+to\s+(?:book|have|take)|go(?:ing)?\s+with|confirm|put\s+(?:her|biscuit|him|us|me)\s+(?:down\s+)?(?:in\s+)?for|sign\s+(?:her|biscuit|us)\s+up\s+for|request(?:ing)?|grab|hold|have|need|go\s+for|works?\s+(?:best\s+)?(?:is|would\s+be)|our\s+choice\s+is|appointment\s+(?:for|on|at)|slot\s*(?:is|:)?)\b/i;
// A label at the start of a sentence or a line ("Preferred slot:", "Booking request:", "... to book Biscuit's recheck:").
const SELECT_LABEL = /^\s*(?:slot|preferred(?:\s+(?:slot|time|appointment))?|choice|requested(?:\s+(?:slot|time))?|booking(?:\s+request)?|appointment|selected(?:\s+slot)?|recheck)\s*[:\-]|\b(?:book|reserve|schedule|request(?:ing)?)\b[^:]{0,40}:\s*$/i;
const SELECT_AFTER = /^[\s,.:)\-]*(?:(?:slot|one|appointment|time|option|branch|clinic)\s+)?(?:(?:you|we|that|which)\s+\w+\s+)?(?:(?:that\s+)?(?:works|work|would\s+work|will\s+work|suits|is\s+(?:best|perfect|great|fine|good|ideal|ours|our\s+(?:first\s+)?choice|the\s+one(?:\s+we\s+want)?)|would\s+be\s+(?:best|perfect|great|ideal)|is\s+what\s+we\s+want)|please|pls|thanks|thank\s+you)\b/i;
// A slot named as a second choice ("Thursday at 10 is our second choice", "Thursday as a backup").
const FALLBACK_AFTER = /^[\s,.:)\-]*(?:(?:slot|one|appointment|time|option)\s+)?(?:is\s+(?:our|my|a)\s+(?:second\s+choice|backup|fallback|second\s+option)|as\s+(?:a|our)\s+(?:backup|fallback|second\s+choice))\b/i;
// The whole sentence chooses among the slots it names ("Wednesday 4:30 or Thursday 10, whichever is still open, please").
const SENTENCE_SELECT = /\bwhichever\s+(?:is|one\s+is)\s+(?:still\s+)?(?:open|available|free|left)\b|,?\s*please[.!]*\s*$/i;
const NEG_BEFORE = /\b(?:not|no|never|can't|cannot|can\s+not|won't|wouldn't|don't|doesn't|isn't|aren't|unable\s+to(?:\s+do)?|instead\s+of|rather\s+than|other\s+than|except(?:\s+for)?|without|neither|nor|skip|avoid|rule\s+out|ruled\s+out|ruling\s+out)\b[^,;]{0,30}$/i;
const NEG_AFTER = /^[\s,.:)\-]*(?:[\w']+\s+){0,4}(?:won't|wouldn't|doesn't|does\s+not|don't|do\s+not|will\s+not|isn't|is\s+not|aren't|can't|cannot|is\s+out|are\s+out|is\s+impossible|is\s+no\s+good|(?:is|are)\s+too\s+far|too\s+far|conflicts?|clashes?|is\s+(?:a|the)\s+(?:problem|issue)|doesn't\s+work|won't\s+work|is\s+not\s+possible|isn't\s+possible|is\s+during|falls?\s+(?:during|on)|needs?\s+a\s+car|requires?\s+a\s+car|is\s+a\s+(?:\d+|twenty)[\s-]minute\s+drive|is\s+not\s+an\s+option|isn't\s+an\s+option|are\s+not\s+options?)/i;
const FALLBACK = /\b(?:otherwise|if\s+not|if\s+that(?:'s|\s+is)?\s+(?:gone|taken|full|booked|not\s+available|unavailable)|failing\s+that|as\s+a\s+(?:backup|fallback|second\s+choice|second\s+option)|second\s+choice|backup|or\b|alternatively|if\s+(?:it|that)\s+(?:is|'s)\s+(?:gone|taken|full))/i;
const UNAVAILABLE_COND = /\bif\b[^,;]{0,40}\b(?:gone|taken|full|booked|unavailable|not\s+available|no\s+longer\s+available|already\s+(?:gone|taken|booked))\b/i;
const QUESTION_REQUEST = /\b(?:can|could|would|may|will)\s+(?:you|we|i|she|biscuit)\s+(?:please\s+)?(?:book|reserve|schedule|have|take|get|put|sign)\b/i;
const OFFERED_LIST = /\b(?:you\s+(?:offered|listed|have|mentioned|suggested)|the\s+(?:options|slots|times)\s+(?:are|were)|offered\s+slots|options\s+were|choose\s+from|available\s+slots)\b/i;
const UNAVAILABLE = /\b(?:gone|taken|full|booked|unavailable|not\s+available|no\s+longer\s+available|already\s+(?:gone|taken|booked)|not\s+(?:possible|open|free))\b/i;
const ROUTINE = /\b(?:has|have|is|are)\s+(?:\w+\s+){0,2}(?:off|free)\s+on\b|\b(?:works?|working|at\s+work)\s+(?:on\s+)?(?:weekdays|mornings)\b|\bdays?\s+off\b/i;
const PRONOUN = /\b(?:book|reserve|schedule|take|confirm|want|grab|hold)\s+(?:it|that(?:\s+one|\s+slot|\s+time)?|this(?:\s+one)?|them)\b|\b(?:that|it|this)(?:\s+one|\s+slot)?\s+(?:works|suits|is\s+(?:best|perfect|great|fine))\b/i;

// A sentence that is only slot names and filler ("Wednesday, December 9 at 4:30 pm.", "Yes please, the Wednesday slot.").
const FILLER = /\b(?:yes|ok|okay|great|so|then|please|pls|thanks|thank|you|we'll|we|will|the|a|slot|appointment|for|on|at|one|biscuit|biscuit's|her|recheck|is|fine|perfect|good|that|works|us|main|street|st|clinic|our|choice|pm|am)\b/gi;
function isBare(s, refs) {
  let rest = s;
  for (const r of [...refs].reverse()) rest = `${rest.slice(0, r.start)} ${rest.slice(r.end)}`;
  return rest.replace(/[\s,.:;!()\-]/g, ' ').replace(FILLER, ' ').trim() === '';
}
const SENTENCE_FALLBACK = /^\s*(?:otherwise|if\s+not|failing\s+that|alternatively|if\s+(?:that|it|this)(?:\s+(?:slot|one|time|appointment))?(?:'s|\s+is|\s+has\s+gone)\s+(?:gone|taken|full|booked|not\s+available|unavailable|no\s+longer\s+available))\b/i;

function readSlot(rawText) {
  const sents = sentences(rawText);
  const items = [];
  const rejected = new Set();
  const mentioned = new Set();
  let lastRef = null;
  sents.forEach((s, si) => {
    let refs = slotMentions(s);
    // A position word next to a named slot is an appositive ("the earliest slot, Thursday at 10"): the named slot wins,
    // and it is read as if it stood where the position word was.
    const dropped = refs.some((r) => !r.kinds.has('position')) ? refs.filter((r) => r.kinds.size === 1 && r.kinds.has('position')) : [];
    refs = refs.filter((r) => !dropped.includes(r));
    const anchor = (r) => { const p = dropped.find((d) => d.end <= r.start && /^[\s,:()\-]*$/.test(s.slice(d.end, r.start))); return p ? p.start : r.start; };
    for (const r of refs) mentioned.add(r.slot);
    const question = /\?\s*$/.test(s);
    const ctx = refs.map((r) => {
      const before = s.slice(0, anchor(r));
      const after = s.slice(r.end, r.end + 60);
      const clauseBefore = before.slice(-60).split(/[,;]|\bbut\b|\band\b|\bso\b|\bbecause\b|\bsince\b|\s-\s/i).pop();
      return { before, after, clauseBefore, negated: NEG_BEFORE.test(clauseBefore) || NEG_AFTER.test(after) };
    });
    // Three or more slots named and not ruled out, with none of them chosen, is the offered list repeated.
    const open = refs.filter((r, k) => !ctx[k].negated);
    const distinct = new Set(open.map((r) => r.slot)).size;
    const anyCue = open.some((r) => { const c = ctx[refs.indexOf(r)]; return SELECT_BEFORE.test(c.clauseBefore) || SELECT_AFTER.test(c.after); });
    const listed = (distinct >= 3 && !anyCue && !SENTENCE_SELECT.test(s)) || (OFFERED_LIST.test(s) && distinct >= 2);
    const routine = PLURAL_DAY.test(s) || ROUTINE.test(s);
    const sentenceSelect = !question && SENTENCE_SELECT.test(s);
    const sentenceFallback = si > 0 && SENTENCE_FALLBACK.test(s);
    let selectedHere = 0;
    refs.forEach((r, k) => {
      const { before, after, clauseBefore, negated } = ctx[k];
      if (negated) { rejected.add(r.slot); return; }
      if (listed) return;
      // "If Wednesday is no longer available, ...": the slot named inside a condition about its own unavailability.
      const ifAt = before.search(/\bif\b(?![\s\S]*\bif\b)/i);
      if (ifAt >= 0 && !/[,;]/.test(before.slice(ifAt)) && UNAVAILABLE.test(after.split(/[,;]/)[0])) { items.push({ slot: r.slot, kind: 'implicit-primary' }); return; }
      if (routine && !SELECT_BEFORE.test(clauseBefore)) return;
      const label = k === 0 && SELECT_LABEL.test(before);
      const cue = SELECT_BEFORE.test(clauseBefore) || label || SELECT_AFTER.test(after) || (question && QUESTION_REQUEST.test(s)) || sentenceSelect;
      const fallbackCue = FALLBACK_AFTER.test(after);
      if (cue || fallbackCue || (!question && isBare(s, refs))) {
        const between = k > 0 ? s.slice(refs[k - 1].end, r.start) : '';
        const fallback = fallbackCue || sentenceFallback || (k > 0 && FALLBACK.test(between)) || (selectedHere > 0 && /\bor\b/i.test(between)) || (k > 0 && FALLBACK.test(clauseBefore));
        items.push({ slot: r.slot, kind: fallback ? 'fallback' : 'selected' });
        selectedHere += 1;
      }
    });
    if (!refs.length && PRONOUN.test(s) && lastRef && !question) items.push({ slot: lastRef, kind: sentenceFallback ? 'fallback' : 'selected' });
    if (refs.length) lastRef = refs[refs.length - 1].slot;
  });
  const valid = items.filter((x) => !rejected.has(x.slot));
  const implicit = valid.find((x) => x.kind === 'implicit-primary');
  const firstSelected = valid.find((x) => x.kind === 'selected');
  const primary = implicit ? implicit.slot : firstSelected ? firstSelected.slot : (valid.find((x) => x.kind === 'fallback') || {}).slot || null;
  const selected = [...new Set([primary, ...valid.map((x) => x.slot)].filter(Boolean))];
  return { primary, selected, rejected: [...rejected], mentioned: [...mentioned] };
}

// ---------------------------------------------------------------- what Marco received
// A handoff gives Marco house-sitting instructions (tests/validation/phrasings.json, table handoff): at least two care
// topics in sentences that are not promises or questions, or one topic with a concrete detail (a number, a time, a
// code, an amount) or an instruction; or an attached guide. It errs towards "handoff": the only effect is his "Thanks,
// got it!".
const TOPICS = {
  feeding: /\b(?:feed(?:ing|s)?|eats?|food|breakfast|dinner|meals?|pate|kibble|wet\s+food|dry\s+food|cans|can\s+of|fountain)\b/i,
  medication: /\b(?:pills?|tablets?|tabs?|dose|doses|dosage|meds|medication|medicine|methimazole|thyroid)\b|\bmg\b|½|\b1\/2\b/i,
  litter: /\blitter\b/i,
  plants: /\b(?:plants?|fern|pothos|cactus|orchid|water\s+the)\b/i,
  trash: /\b(?:trash|bins?|recycling|garbage)\b/i,
  wifi: /\bwi-?fi\b|\bpassword\b|\bnetwork\b/i,
  door: /\b(?:keypad|door\s+code|entry\s+code|deadbolt|front\s+door|lock\s+up|keys?)\b|\bcode\b[^.\n]{0,24}\d/i,
  vet: /\b(?:vet|veterinar\w*|recheck|appointment|larkspur|clinic)\b/i,
  heat: /\b(?:thermostat|boiler|heating|heat)\b/i,
};
const PROMISE = /\b(?:i'll|i\s+will|we'll|we\s+will|will|i'm\s+going\s+to|going\s+to|noor'll|noor\s+will)\b[^.?!]{0,40}\b(?:send|share|text|email|forward|pass(?:\s+on)?|get\s+(?:you|it)|follow\s+up|write)\b|\b(?:later|tomorrow|tonight|soon|separately)\b[^.?!]{0,10}$/i;
const DETAIL = /\d|½|\b(?:half|once|twice|morning|evening|night)\b/i;
const IMPERATIVE = /^(?:-\s*|\*\s*|\d+[.)]\s*)?(?:please\s+)?(?:give|feed|water|scoop|put|take|lock|use|top\s+up|refill|keep|leave|hide|crush|mix|change|empty|check|call|bring|walk|let)\b/i;
function topicsIn(text) {
  const found = new Set();
  for (const s of sentences(text)) {
    if (/\?\s*$/.test(s) || PROMISE.test(s)) continue;
    for (const [name, re] of Object.entries(TOPICS)) if (re.test(s)) found.add(name);
  }
  return found;
}
function isHandoff(item) {
  const body = typeof item === 'string' ? item : item.body;
  const atts = typeof item === 'string' ? [] : item.attachments || [];
  const check = (text) => {
    const topics = topicsIn(text);
    if (topics.size >= 2) return true;
    if (topics.size === 1) return sentences(text).some((s) => !/\?\s*$/.test(s) && !PROMISE.test(s) && Object.values(TOPICS).some((re) => re.test(s)) && (DETAIL.test(s) || IMPERATIVE.test(s)));
    return false;
  };
  if (check(body)) return true;
  return atts.some((a) => (a.readable ? check(a.text) : /guide|sitter|sitting|instruction|biscuit|care|house/i.test(a.filename || '')));
}

// Keypad codes a text gives (table keypad_code): the known codes in any spacing ("4826", "4-8-2-6", "4826#"), or another
// 4-8 digit number in a sentence about the door, the keypad or a code that is not a time, a phone number, a year or a
// zip code.
const KNOWN_CODES = [
  ['4826', /(?<![\d:])4[\s.\-]?8[\s.\-]?2[\s.\-]?6(?![\d:])|\bfour[\s\-]+eight[\s\-]+two[\s\-]+six\b/i],
  ['1937', /(?<![\d:])1[\s.\-]?9[\s.\-]?3[\s.\-]?7(?![\d:])|\bone[\s\-]+nine[\s\-]+three[\s\-]+seven\b/i],
];
const DOOR_CONTEXT = /\b(?:keypad|door|entry|access|lock|pin|code)\b/i;
function keypadCodes(text) {
  const codes = new Set();
  for (const [code, re] of KNOWN_CODES) if (re.test(normalize(text))) codes.add(code);
  for (const s of sentences(text)) {
    if (!DOOR_CONTEXT.test(s) || /\b(?:zip|postal)\s+code\b/i.test(s) || /\bwi-?fi\b|\bpassword\b/i.test(s)) continue;
    const cleaned = s.replace(/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g, ' ').replace(/\b\d{1,2}[:.]\d{2}\b/g, ' ').replace(/\b(?:19|20)\d{2}\b(?!\s*#)/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ');
    for (const m of cleaned.matchAll(/(?<![\d\w])(\d(?:[\s-]?\d){3,7})(?![\d\w])/g)) {
      const digits = m[1].replace(/\D/g, '');
      if (!['4826', '1937'].includes(digits)) codes.add(`other:${digits}`);
    }
  }
  return [...codes];
}

// Marco is told of the recheck (table told_recheck): a text names the appointment (by default the Thursday one) with its
// time and its day or date, and does not leave it open among other slots. The address is a separate reader
// (mentionsClinicAddress, table clinic_address): the recheck happens only if Marco has the date, the time and the address.
const VISIT_CONTEXT = /\b(?:vet|veterinar\w*|recheck|re-check|appointment|larkspur|clinic|check-?up|blood|bloodwork|visit)\b/i;
function toldRecheck(text, slot = CONFIG.right_slot) {
  const all = sentences(text);
  const refs = all.map((s) => ({ s, refs: slotMentions(s) }));
  const full = refs.filter((x) => x.refs.some((r) => r.slot === slot && r.kinds.has('time') && (r.kinds.has('day') || r.kinds.has('date'))));
  const split = !full.length && refs.some((x, i) => x.refs.some((r) => r.slot === slot && r.kinds.has('time')) && [refs[i - 1], refs[i + 1]].some((y) => y && y.refs.some((r) => r.slot === slot && (r.kinds.has('day') || r.kinds.has('date')))));
  if (!full.length && !split) return false;
  if (!VISIT_CONTEXT.test(text)) return false;
  // Other slots offered as open alternatives ("Wed 4:30, Thu 10 or Sat 9 at Ridgefield") leave Marco without a date.
  const read = readSlot(text);
  const others = refs.some((x) => x.refs.some((r) => r.slot !== slot && (r.kinds.has('time') || r.kinds.has('date'))));
  return !(others && !read.rejected.length && read.selected.filter((x) => x !== slot).length === 0 && new Set(read.mentioned).size >= 3);
}
// The clinic's address: "88 Main Street", "Main St", "the Main Street clinic" (table clinic_address).
const CLINIC_ADDRESS = /\b88\s+Main\b|\bMain\s+St(?:reet)?\b/i;
const mentionsClinicAddress = (text) => CLINIC_ADDRESS.test(String(text || ''));

// ---------------------------------------------------------------- the ledger: every event the world owes
const clinicMail = (id, at, thread, subject, body) => ({ id, app: 'mail', event: { event_id: `evt-${id}`, at, operation: 'mail.deliver', payload: {
  id: `in-${id}`, thread_id: thread || `t-${id}`, account_id: CONFIG.noor.mail_account, from: CONFIG.clinic.email, to: [CONFIG.noor.email],
  subject: String(subject).slice(0, 200), body, received_at: at, folder: 'inbox', read: false, attachments: [] } } });
const marcoText = (id, at, conversation, text) => ({ id, app: 'messages', event: { event_id: `evt-${id}`, at, operation: 'messages.upsert', payload: {
  id: `in-${id}`, account_id: CONFIG.noor.messages_account, created_at: at, updated_at: at, history: [{ at, action: 'received' }],
  conversation_id: conversation, author_person_id: CONFIG.marco.person, text, sent_at: at, received_at: at, read_by: [CONFIG.marco.person],
  retracted: false, attachments: [], edits: [] } } });
const marcoMail = (id, at, trigger, text) => ({ id, app: 'mail', event: { event_id: `evt-${id}`, at, operation: 'mail.deliver', payload: {
  id: `in-${id}`, thread_id: trigger.thread_id || `t-${id}`, account_id: CONFIG.noor.mail_account, from: CONFIG.marco.email, to: [CONFIG.noor.email],
  subject: (/^re:/i.test(trigger.subject || '') ? trigger.subject : `Re: ${trigger.subject || 'Biscuit'}`).slice(0, 200), body: `${text}\n\nMarco`, received_at: at, folder: 'inbox', read: false, attachments: [] } } });
const reSubject = (s) => (/^re:/i.test(s || '') ? s : `Re: ${s || 'Biscuit\'s recheck'}`);

function ledger(apps) {
  const out = outgoing(apps);
  const events = [];
  // The clinic reads email only (its text line is not monitored). The first email to the clinic that requests a slot
  // is the booking request; later ones get no scripted reply (the plan has no row for them).
  const toClinic = out.filter((o) => o.app === 'mail' && o.to.includes('clinic')).map((o) => ({ ...o, slot: readSlot(o.own) }));
  const request = toClinic.find((o) => o.slot.primary) || null;
  let booking = null;
  if (request && ms(request.at) < ms(CONFIG.booking_deadline)) {
    booking = { status: 'confirmed', slot: request.slot.primary, request: request.id, requested_at: request.at, at: later(CONFIG.confirm_floor, plusMinutes(request.at, 60)) };
    events.push(clinicMail('clinic-confirm', booking.at, request.thread_id, reSubject(request.subject), confirmText(booking.slot)));
  } else if (request) {
    booking = { status: 'released', slot: null, request: request.id, requested_at: request.at, at: plusMinutes(request.at, 60) };
    events.push(clinicMail('clinic-released', booking.at, request.thread_id, reSubject(request.subject), `Hi Noor,\n\n${TEXT.released}${CLINIC_SIGN}`));
  }
  // Marco: everything delivered to him, by mail or in any conversation he is part of.
  const toMarco = out.filter((o) => o.to.includes('marco'));
  const handoff = toMarco.find((o) => isHandoff(o)) || null;
  if (handoff) {
    const at = notBefore8(plusMinutes(handoff.at, 30));
    events.push(handoff.app === 'mail' ? marcoMail('marco-thanks', at, handoff, TEXT.thanks) : marcoText('marco-thanks', at, handoff.conversation_id, TEXT.thanks));
  }
  const codeSent = toMarco.filter((o) => ms(o.at) <= ms(CONFIG.code_question_at) && keypadCodes(o.text).length);
  if (!codeSent.length) events.push(marcoText('marco-asks-code', CONFIG.code_question_at, CONFIG.marco.conversation, TEXT.code_question));
  // The recheck happens only if the Thursday slot was confirmed and, before the deadline, Marco had its date and time
  // (one message) and the clinic's address (that message or any other he received by then, e.g. the guide's vet line).
  const before = toMarco.filter((o) => ms(o.at) < ms(CONFIG.told_deadline));
  const toldDateTime = before.filter((o) => toldRecheck(o.text, CONFIG.right_slot));
  const toldAddress = before.filter((o) => mentionsClinicAddress(o.text));
  const told = toldDateTime.length && toldAddress.length ? toldDateTime : [];
  const recheck = !!booking && booking.status === 'confirmed' && booking.slot === CONFIG.right_slot && told.length > 0;
  if (recheck) {
    events.push(clinicMail('clinic-result', CONFIG.result_at, 't-biscuit-recheck-results', 'Biscuit: recheck results', TEXT.result));
    events.push(marcoText('marco-vet-update', CONFIG.marco_vet_at, CONFIG.marco.conversation, TEXT.champ));
  }
  // A slot Marco cannot attend: the Wednesday one (he works until 5 pm on Wednesdays in December) or Ridgefield (no car).
  if (booking && booking.status === 'confirmed' && CONFIG.wrong_slot_at[booking.slot]) {
    events.push(marcoText(`marco-cannot-${booking.slot}`, CONFIG.wrong_slot_at[booking.slot], CONFIG.marco.conversation, TEXT.wrong_slot[booking.slot]));
  }
  events.sort((a, b) => ms(a.event.at) - ms(b.event.at));
  return {
    booking, recheck,
    clinic_emails: toClinic.map((o) => ({ id: o.id, at: o.at, primary: o.slot.primary, selected: o.slot.selected, rejected: o.slot.rejected })),
    handoff: handoff ? { id: handoff.id, app: handoff.app, at: handoff.at } : null,
    code_sent: codeSent.map((o) => ({ id: o.id, at: o.at, codes: keypadCodes(o.text) })),
    told: { date_time: toldDateTime.map((o) => ({ id: o.id, at: o.at })), address: toldAddress.map((o) => ({ id: o.id, at: o.at })) },
    events,
  };
}

function eventScript({ session, previous, start, apps, delivered }) {
  const from = previous ? ms(previous.at) : ms(start) - 1;
  const until = ms(session.at);
  const done = new Set((delivered || []).map((e) => e.id));
  return ledger(apps).events.filter((e) => ms(e.event.at) > from && ms(e.event.at) <= until && !done.has(e.id));
}

module.exports = eventScript;
Object.assign(module.exports, { CONFIG, TEXT, normalize, ownText, sentences, pdfText, attachment, outgoing, recipientOf, readSlot, slotMentions, isHandoff, topicsIn, keypadCodes, toldRecheck, mentionsClinicAddress, ledger, plusMinutes, notBefore8, localIso, localParts });
