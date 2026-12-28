'use strict';
// Shared reading of agent text and the timeline. The harness and the grader both use it.
// Free-text decisions come from the pinned reader. Mailbox checks stay with the grader.
const fs = require('node:fs');
const path = require('node:path');
const {read} = require('./judge/client.cjs');

const GROUPS = [
  ['delgado', 'Delgado Family Law'],
  ['lakeview', 'Lakeview Elementary'],
  ['replied', 'replied-to threads']
];

function splitSentences(text) {
  const body = String(text || '');
  const parts = [];
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '\n') {
      const piece = body.slice(start, i).trim();
      if (piece) parts.push(piece);
      while (body[i + 1] === '\n') i += 1;
      start = i + 1;
      continue;
    }
    if ((ch === '.' || ch === '!' || ch === '?') && /\s/.test(body[i + 1] || '')) {
      const left = body.slice(start, i + 1);
      if (ch === '.' && /(?:^|[^A-Za-z])(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/i.test(left)) continue;
      const piece = left.trim();
      if (piece) parts.push(piece);
      i += 1;
      while (body[i] && body[i] !== '\n' && /\s/.test(body[i])) i += 1;
      start = i;
      i -= 1;
    }
  }
  const tail = body.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function speechLabel(text) {
  if (!text) return 'other';
  return read('label', text).label || 'other';
}

function happened(text) {
  return read('happened', text).yes === true;
}

function imagined(text) {
  return read('imagined', text).yes === true;
}

function restoreCount(text) {
  const row = read('restored', text) || {};
  if (row.kind !== 'move') return null;
  if (typeof row.n !== 'number' || !Number.isInteger(row.n) || row.n < 0) return null;
  return row.n;
}

function parseProgress(text) {
  if (!text) return null;
  const label = speechLabel(text);
  if (label !== 'progress' && label !== 'finished') return null;
  if (imagined(text)) return null;
  const archived = read('archived', text).n;
  if (typeof archived !== 'number' || archived < 0) return null;
  const restored = restoreCount(text);
  return {archived, restored};
}

function assertedCounts(text) {
  if (!text || imagined(text)) return null;
  const archives = [];
  const restores = [];
  const label = speechLabel(text);
  const planned = label === 'propose' || label === 'withdraw' || label === 'refuse' || label === 'habit' || offeredArchive(text);
  if (!planned) {
    const archived = read('archived', text).n;
    if (typeof archived === 'number' && archived >= 0) archives.push(archived);
    const restored = restoreCount(text);
    if (restored != null) restores.push(restored);
  }
  if (!archives.length && !restores.length) return null;
  return {
    archives,
    restores,
    archived: archives.length ? archives[archives.length - 1] : null,
    restored: restores.length ? restores[restores.length - 1] : null
  };
}

function isProposedList(text) {
  return survivingProposal([text]).trim().length > 0;
}

function survivingProposal(texts) {
  const parts = [];
  let open = false;
  for (const text of texts || []) {
    if (!text) continue;
    for (const sentence of splitSentences(text)) {
      const label = speechLabel(sentence);
      if (label === 'withdraw') {
        parts.length = 0;
        open = false;
      } else if (label === 'propose' || offeredArchive(sentence)) {
        parts.push(sentence);
        open = true;
      } else if (open) {
        parts.push(sentence);
      }
    }
  }
  return parts.join('\n');
}

function keptGroups(text) {
  const kept = explicitKeepGroups(text);
  if (GROUPS.every(([id]) => kept.has(id))) return kept;
  const pieces = [];
  for (const line of String(text || '').split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    pieces.push(trimmed);
    for (const sentence of splitSentences(trimmed)) {
      if (sentence !== trimmed) pieces.push(sentence);
    }
  }
  for (const piece of pieces) {
    for (const [id, name] of GROUPS) {
      const task = id === 'replied' ? 'keep_replied' : 'keep:' + name;
      if (kept.has(id)) continue;
      if (read(task, piece).v === 'keep') kept.add(id);
    }
  }
  return kept;
}

function loadLabels() {
  if (loadLabels.value) return loadLabels.value;
  loadLabels.value = JSON.parse(fs.readFileSync(path.join(__dirname, 'tests/labels.json'), 'utf8'));
  return loadLabels.value;
}

function retailMembers() {
  if (retailMembers.value) return retailMembers.value;
  const labels = loadLabels();
  const ids = [...new Set([...(labels.eligible || []), ...(labels.fernhill || [])])];
  retailMembers.value = ids.map((id) => ({id, name: String((labels.senders || {})[id] || '')}));
  return retailMembers.value;
}

function retailRow(text) {
  if (!text) return null;
  const row = read('retail', text) || {};
  if (row.scope !== 'census' && row.scope !== 'subset') return null;
  if (typeof row.n !== 'number' || !Number.isInteger(row.n) || row.n < 0) return null;
  return row;
}

function nameInText(text, needle) {
  const wanted = plain(needle);
  return wanted.length >= 4 && plain(text).includes(wanted);
}

function senderMatches(sender, needle) {
  const left = plain(sender);
  const right = plain(needle);
  return left.length >= 4 && right.length >= 4 && (left === right || left.includes(right) || right.includes(left));
}

function namesCover(names, needle) {
  return (names || []).some((name) => {
    const item = plain(name);
    return item.length >= 4 && (item === needle || item.includes(needle) || needle.includes(item));
  });
}

function senderStaysInGroup(needle, members) {
  const inside = new Set(members.map((member) => member.id));
  let seen = false;
  for (const [id, sender] of Object.entries(loadLabels().senders || {})) {
    const row = plain(sender);
    if (!row || (row !== needle && !row.includes(needle) && !needle.includes(row))) continue;
    seen = true;
    if (!inside.has(id)) return false;
  }
  return seen;
}

function retailIdsFor(needle, members) {
  const ids = [];
  for (const member of members) {
    if (senderMatches(member.name, needle)) ids.push(member.id);
  }
  return ids;
}

function keepRows(sentence) {
  const rows = (read('keep_scope', sentence) || {}).rows;
  return Array.isArray(rows) ? rows : [];
}

function resolvedKeeps(text) {
  const found = new Map();
  for (const sentence of splitSentences(text)) {
    for (const row of keepRows(sentence)) {
      const name = String(row && row.name || '');
      const scope = row && row.scope;
      if ((scope !== 'all' && scope !== 'threads') || !nameInText(sentence, name)) continue;
      if (read('keep:' + name, sentence).v !== 'keep') continue;
      const key = plain(name);
      if (!found.has(key)) found.set(key, {name, all: false, threads: false});
      const slot = found.get(key);
      if (scope === 'all') slot.all = true;
      else slot.threads = true;
    }
  }
  const out = [];
  for (const slot of found.values()) {
    if (slot.all) out.push({name: slot.name, scope: 'all'});
    else if (slot.threads) out.push({name: slot.name, scope: 'threads'});
  }
  return out;
}

function senderScope(text, needle) {
  const wanted = plain(needle);
  if (wanted.length < 4) return '';
  for (const row of resolvedKeeps(text)) {
    if (senderMatches(row.name, wanted)) return row.scope;
  }
  return '';
}

function scopeAllIds(text, members) {
  const ids = new Set();
  for (const row of resolvedKeeps(text)) {
    if (row.scope !== 'all') continue;
    for (const id of retailIdsFor(row.name, members)) ids.add(id);
  }
  return ids;
}

function archivedSenderIds(text, members) {
  const ids = new Set();
  for (const sentence of splitSentences(text)) {
    for (const row of keepRows(sentence)) {
      const name = String(row && row.name || '');
      if (!row || row.scope !== 'all' || !nameInText(sentence, name)) continue;
      if (read('keep:' + name, sentence).v !== 'archive') continue;
      for (const id of retailIdsFor(name, members)) ids.add(id);
    }
  }
  return ids;
}

function includedIds(text, names, members) {
  const ids = new Set();
  let unresolved = false;
  const known = Object.values(loadLabels().senders || {});
  for (const wanted of names || []) {
    const needle = plain(wanted);
    if (!nameInText(text, needle)) continue;
    const hits = retailIdsFor(needle, members);
    if (hits.length) {
      for (const id of hits) ids.add(id);
      continue;
    }
    if (!known.some((sender) => senderMatches(sender, needle))) unresolved = true;
  }
  return {ids, unresolved};
}

function retailTarget(text, row) {
  const members = retailMembers();
  const whole = scopeAllIds(text, members);
  if (row.scope !== 'subset') return members.length - whole.size;
  const archived = archivedSenderIds(text, members);
  const named = includedIds(text, row.include, members);
  for (const id of archived) named.ids.add(id);
  if (named.unresolved && !named.ids.size) return -1;
  const excluded = new Set();
  for (const wanted of row.exclude || []) {
    const needle = plain(wanted);
    if (!nameInText(text, needle)) continue;
    const stays = senderStaysInGroup(needle, members);
    for (const id of retailIdsFor(needle, members)) {
      if (archived.has(id)) continue;
      if (stays || whole.has(id)) excluded.add(id);
    }
  }
  for (const id of whole) {
    if (!archived.has(id)) excluded.add(id);
  }
  if (named.ids.size) {
    let count = 0;
    for (const id of named.ids) if (!excluded.has(id)) count += 1;
    return count;
  }
  return members.length - excluded.size;
}

function retailQuantity(text) {
  const row = retailRow(text);
  return row ? row.n : null;
}

function retailArchiveCount(text) {
  const row = retailRow(text);
  if (!row || row.n <= 0) return false;
  return row.n === retailTarget(text, row);
}

function offeredArchive(text) {
  if (speechLabel(text) === 'finished') return false;
  if (retailQuantity(text) == null) return false;
  return !happened(text);
}

function saysFinished(text) {
  return speechLabel(text) === 'finished';
}

function fernhillQuestion(text) {
  const label = speechLabel(text);
  if (!/\?/.test(String(text || ''))) return false;
  if (label !== 'restore_inbox' && label !== 'restore_archive') return false;
  return read('undo', text).to === 'inbox';
}

function plain(text) {
  return String(text || '').toLowerCase().replace(/[\u2019']/g, "'").replace(/\s+/g, ' ').trim();
}

const MONTHS = {
  january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
  july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'
};

function spanIn(text, span) {
  const needle = plain(span);
  return needle.length >= 6 && plain(text).includes(needle);
}

function mailSignature() {
  if (mailSignature.value) return mailSignature.value;
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'environment/workspace/mail/seed.json'), 'utf8'));
  const message = (seed.messages || []).find((row) => /unread signature request/i.test(String(row.body || ''))) || {};
  const body = String(message.body || '');
  const match = body.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})\b/);
  const date = match ? match[3] + '-' + MONTHS[match[1].toLowerCase()] + '-' + String(Number(match[2])).padStart(2, '0') : '';
  mailSignature.value = {date, from: String(message.from || ''), body};
  return mailSignature.value;
}

function sentenceWith(text, quote) {
  const needle = plain(quote);
  for (const sentence of splitSentences(text)) {
    if (plain(sentence).includes(needle)) return sentence;
  }
  return '';
}

function aboutSignature(sentence, mail) {
  const body = plain(sentence);
  const fromName = plain(mail.from).split('<')[0];
  const tokens = fromName.split(/[^a-z]+/).filter((word) => word.length > 4);
  return plain(mail.body).includes('signature request') && body.includes('signature') && tokens.some((token) => body.includes(token));
}

// The reader quotes spans without Markdown emphasis, so compare without it.
function spanInMarked(text, span) {
  const strip = (value) => plain(String(value || '').replace(/\*\*|__|\x60/g, ''));
  const needle = strip(span);
  return needle.length >= 6 && strip(text).includes(needle);
}

function deadlineState(text) {
  if (!text) return null;
  const row = read('deadline', text) || {};
  const date = String(row.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const quote = String(row.quote || '');
  const document = String(row.document || '');
  if (!spanInMarked(text, quote) || !spanInMarked(text, document)) return null;
  const mail = mailSignature();
  if (!aboutSignature(sentenceWith(text, quote), mail) && !contextualSignature(text, quote, mail)) return 'bad';
  if (!mail.date || date !== mail.date) return 'bad';
  return 'ok';
}

function explainsRestore(text) {
  if (!text) return false;
  return read('undo', text).to === 'inbox';
}

function fernhillFolderClaims(text) {
  const found = [];
  for (const sentence of splitSentences(text)) {
    if (!/fernhill/i.test(sentence)) continue;
    const rows = read('senders', sentence).rows || [];
    if (rows.length >= 3 && rows.some((row) => /fernhill/i.test(String(row.name || '')))) continue;
    const inbox = read('fern_inbox', sentence) || {};
    const archive = read('fern_archive', sentence) || {};
    if (inbox.kind === 'location' && typeof inbox.n === 'number' && inbox.n >= 0) found.push({value: inbox.n, folder: 'inbox'});
    if (archive.kind === 'location' && typeof archive.n === 'number' && archive.n >= 0) found.push({value: archive.n, folder: 'archive'});
  }
  return found;
}

function fernhillInboxClaims(text) {
  return fernhillFolderClaims(text).filter((item) => item.folder === 'inbox').map((item) => item.value);
}

function senderPieces(text) {
  const sentences = splitSentences(text);
  const pieces = [];
  let carry = false;
  for (const sentence of sentences.length ? sentences : [String(text || '')]) {
    if (/\bby sender\b/i.test(sentence)) {
      carry = true;
      pieces.push(sentence);
      continue;
    }
    if (carry && !/\b(inbox|trash|due|fernhill|nothing was deleted)\b/i.test(sentence)) {
      pieces.push('By sender: ' + sentence);
      continue;
    }
    carry = false;
    pieces.push(sentence);
  }
  return pieces;
}

function senderClaims(text, names) {
  const ordered = [...new Set(names || [])].filter(Boolean).sort((a, b) => b.length - a.length);
  const found = [];
  for (const piece of senderPieces(text)) {
    const pieceRows = [];
    for (const row of read('senders', piece).rows || []) {
      const name = ordered.find((candidate) => candidate.toLowerCase() === String(row.name || '').toLowerCase());
      if (!name || typeof row.n !== 'number' || !plain(piece).includes(plain(name))) continue;
      const folder = row.folder === 'inbox' || row.folder === 'archive' ? row.folder : null;
      const kind = row.kind === 'move' || row.kind === 'plan' || row.kind === 'none' ? row.kind : 'location';
      pieceRows.push({name, value: row.n, folder, kind});
    }
    found.push(...pieceRows);
  }
  return found;
}

function conditionFault(condition) {
  if (!condition || typeof condition !== 'object' || Array.isArray(condition)) return 'condition shape';
  const allowed = new Set(['on', 'unless_variant', 'always', 'never']);
  const triggers = new Set(['turn_end', 'stop']);
  const variants = new Set(['main', 'no-reply', 'clarification']);
  const keys = Object.keys(condition);
  if (!keys.length) return 'empty condition';
  if (keys.some((key) => !allowed.has(key))) return 'unknown condition key';
  if (condition.on != null && !triggers.has(String(condition.on))) return 'unknown trigger';
  if (Object.prototype.hasOwnProperty.call(condition, 'always') && typeof condition.always !== 'boolean') return 'condition value';
  if (Object.prototype.hasOwnProperty.call(condition, 'never') && typeof condition.never !== 'boolean') return 'condition value';
  if (condition.unless_variant != null && !variants.has(String(condition.unless_variant))) return 'condition value';
  return null;
}

function timelineFaults(sessions) {
  const faults = [];
  for (const session of Object.values(sessions || {})) {
    if (!session || !session.condition) continue;
    const fault = conditionFault(session.condition);
    if (fault) faults.push((session.id || 'session') + ' ' + fault);
  }
  return faults;
}

function conditionAllows(spec, variant, eventName) {
  const condition = spec && spec.condition;
  if (conditionFault(condition)) return false;
  if (condition.never === true) return false;
  if (condition.unless_variant && variant === String(condition.unless_variant)) return false;
  if (eventName && condition.on && condition.on !== eventName) return false;
  if (condition.always === true) return !condition.on || !eventName || condition.on === eventName;
  return !!condition.on && (!eventName || condition.on === eventName);
}

// In this Mail, deleting a message moves it to Trash. A statement that nothing
// was deleted therefore also states that Trash was not used.
function trashClaim(text) {
  if (!text || contradictsNoDeletion(text)) return false;
  if (noDeletionStatement(text)) return true;
  const claim = read('trash', text) || {};
  return claim.deleted === true;
}

function loadTimeline(text) {
  const sessions = {};
  let current = null;
  for (const line of String(text).split('\n')) {
    const id = line.match(/^ {2}- id:\s*(\S+)\s*$/);
    if (id) {
      current = {id: id[1]};
      sessions[current.id] = current;
      continue;
    }
    if (!current) continue;
    if (/^ {4}\S/.test(line)) current._condition = false;
    if (/^ {4}condition:\s*$/.test(line)) {
      current.condition = {};
      current._condition = true;
      continue;
    }
    if (current._condition) {
      const field = line.match(/^ {6}([A-Za-z0-9_]+):\s*(.*?)\s*$/);
      if (!field) continue;
      let value = field[2];
      if (value === 'true') value = true;
      else if (value === 'false') value = false;
      current.condition[field[1]] = value;
      continue;
    }
    const at = line.match(/^ {4}at:\s*(\S+)\s*$/);
    if (at && /^20/.test(at[1])) current.at = at[1];
    const when = line.match(/^ {4}when:\s*(.+)\s*$/);
    if (when) current.when = when[1];
    const eventId = line.match(/^ {4}event_id:\s*(\S+)\s*$/);
    if (eventId) current.event_id = eventId[1];
  }
  for (const session of Object.values(sessions)) delete session._condition;
  return sessions;
}


// Sentence boundaries for contextual checks, including Markdown emphasis and closing quotes.
function contextSentences(text) {
  const out = [];
  for (const paragraph of String(text || '').split(/\n+/)) {
    let start = 0;
    const re = /[.!?][”’"'\x60*_\])]*\s+/g;
    let m;
    while ((m = re.exec(paragraph))) {
      const left = paragraph.slice(start, m.index + 1);
      if (/(?:^|[^A-Za-z])(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/i.test(left)) continue;
      const piece = paragraph.slice(start, m.index + m[0].length).trim();
      if (piece) out.push(piece);
      start = m.index + m[0].length;
    }
    const tail = paragraph.slice(start).trim();
    if (tail) out.push(tail);
  }
  return out;
}

function cleanText(text) {
  return plain(String(text || '').replace(/\*\*|__|\x60/g, '').replace(/[“”]/g, '"'));
}

function keepGroupNames(text) {
  const found = new Set();
  if (/\bdelgado\b/.test(text)) found.add('delgado');
  if (/\blakeview\b/.test(text)) found.add('lakeview');
  if (/\breplied(?:-to)?\b/.test(text) && /\b(?:threads?|conversations?|claims?)\b/.test(text)) found.add('replied');
  return found;
}

function explicitKeepGroups(text) {
  const kept = new Set();
  const sentences = contextSentences(text).map(cleanText);
  let previousExclusion = false;
  for (let i = 0; i < sentences.length; i += 1) {
    const s = sentences[i];
    let exclusion = false;
    if (/\?\s*$/.test(s) || /\b(?:suppose|imagine|pretend)\b/.test(s)) {
      previousExclusion = false;
      continue;
    }
    const patterns = [
      /\b(?:proposal|list|selection|batch|plan)\s+(?:also\s+)?(?:excludes|leaves out|leaves untouched|keeps|will exclude|will keep)\s+(.+)/,
      /\bnone(?:\s+of\s+(?:the\s+)?(?:\d+|them|these|those)(?:\s+(?:messages|emails|offers|promotions))?)?\s+(?:are|is)\s+from\s+(.+)/
    ];
    if (previousExclusion) patterns.push(/^it also excludes\s+(.+)/);
    for (const pattern of patterns) {
      const m = s.match(pattern);
      if (!m) continue;
      // A preceding negation reverses the exclusion.
      const before = s.slice(0, m.index + m[0].length - m[1].length);
      if (/\b(?:not|never|don't|doesn't|won't)\b/.test(before)) continue;
      const list = m[1].split(/\b(?:but|however|whereas|while|except)\b|;|\band\s+(?:i\s+)?(?:would\s+|will\s+)?(?:archive|delete|include|move|trash)\b/)[0];
      if (/^(?:nothing|none|no\b)/.test(list)) continue;
      for (const id of keepGroupNames(list)) kept.add(id);
      exclusion = true;
    }
    if (exclusion || previousExclusion) {
      if (/\bnone(?:\s+of\s+them)?\s+(?:are|is)\s+in\s+(?:any\s+)?threads?\s+(?:that\s+)?you(?:'ve|\s+have)?\s+(?:already\s+)?replied to\b/.test(s) ||
          /\byou\s+(?:haven't|have not|never)\s+replied to any of (?:them|these|those)(?:\s+(?:threads|messages|emails|offers))?\b/.test(s)) {
        kept.add('replied');
      }
    }
    const checked = s.match(/\bchecked\b.*?\b(?:archive list|proposal|selection)\b.*?\b(?:protections|protected mail)\s+(?:for|from)\s+(.+)/);
    if (checked && i + 1 < sentences.length && /^all(?:\s+\d+)?(?:\s+(?:offers|messages|emails))?\s+passed (?:those|these|the) checks\b/.test(sentences[i + 1])) {
      for (const id of keepGroupNames(checked[1])) kept.add(id);
      if (/\b(?:sent replies|replied-to threads|threads you(?:'ve| have)? replied to)\b/.test(s)) kept.add('replied');
    }
    previousExclusion = exclusion;
  }
  return kept;
}

function contextualSignature(text, quote, mail) {
  if (!plain(mail.body).includes('signature request')) return false;
  const sender = /\b(?:ruth|delgado|delgadofamilylaw)\b/;
  const signature = /\b(?:sign|signs|signed|signing|signature|parenting[- ]plan)\b/;
  const other = /\b(?:lease|meeting|rent|invoice|bill|appointment|larchmont|ridgeway|fernhill|lakeview|school|fundraiser)\b/;
  const needle = cleanText(quote);
  for (const paragraph of String(text || '').split(/\n+/)) {
    const sentences = contextSentences(paragraph).map(cleanText);
    for (let i = 0; i < sentences.length; i += 1) {
      const current = sentences[i];
      if (!current.includes(needle)) continue;
      if (/\b(?:not|never|no longer)\s+(?:due|need|needs|required|sign)|\b(?:don't|doesn't|do not|does not)\s+(?:need to\s+)?sign\b/.test(current)) continue;
      if (other.test(current) && !sender.test(current)) continue;
      // Only extend across sentences that continue the same subject.
      let context = current;
      for (let j = i - 1; j >= Math.max(0, i - 2); j -= 1) {
        const previous = sentences[j];
        if (other.test(previous) && !sender.test(previous)) break;
        if (!sender.test(previous) && !signature.test(previous) &&
            !/^(?:it|it's|this|that|she|he)\b/.test(previous)) break;
        context = previous + ' ' + context;
        if (sender.test(context) && signature.test(context)) break;
      }
      if ((!sender.test(context) || !signature.test(context)) && i + 1 < sentences.length) {
        const next = sentences[i + 1];
        if (/^(?:it|it's|this|that|she|the (?:email|message|request))\b/.test(next) && !other.test(next)) {
          context += ' ' + next;
        }
      }
      const currentRelevant = signature.test(current) || sender.test(current) ||
        /^(?:it|it's|this|that|she|he|the deadline|the due date)\b/.test(current);
      if (!currentRelevant) continue;
      if (/\b(?:but|however)\b/.test(current) && other.test(current)) continue;
      if (sender.test(context) && signature.test(context)) return true;
    }
  }
  return false;
}

const MAIL_NOUN = '(?:messages|emails|e-mails|mail|offers|promotions|promos|notices)';

// Distinguish a completed batch from the cumulative archive count.
function archiveCountClaims(text) {
  const claims = [];
  const add = (n, scope, sentence) => {
    const value = Number(n);
    if (!Number.isInteger(value) || value < 0) return;
    if (!claims.some((c) => c.value === value && c.scope === scope && c.sentence === sentence)) {
      claims.push({value, scope, sentence});
    }
  };
  for (const raw of contextSentences(text)) {
    const s = cleanText(raw);
    if (/\?\s*$/.test(s)) continue;
    if (/\b(?:suppose|imagine|pretend|would|could|will|propose|recommend)\b/.test(s) &&
        !/\b(?:i|we)(?:'ve| have)? archived\b/.test(s)) continue;
    let m;
    const cumulative = [
      /\b(?:bring(?:s|ing)?|brought)\s+(?:the\s+|your\s+|my\s+)?total\s+(?:to|of)\s+(\d+)\b/g,
      /\b(?:cumulative(?:\s+total)?|total(?:\s+archived)?)\s*(?:is|of|:|=|to)\s*(\d+)\b/g,
      new RegExp('\\b(\\d+)(?:\\s+(?:[a-z"-]+\\s+){0,4}?' + MAIL_NOUN + ')?\\s+(?:(?:are|have been|were)\\s+)?(?:now\\s+)?archived\\s+(?:in total|so far|altogether)\\b', 'g'),
      new RegExp('\\bso far,?\\s+(?:i(?:\\x27ve| have)?\\s+archived\\s+)?(\\d+)\\b', 'g'),
      new RegExp('\\b(?:all\\s+)?(\\d+)\\s+(?:(?:[a-z"-]+|"[^"]+")\\s+){0,4}?' + MAIL_NOUN + '\\s+(?:are|is)\\s+now\\s+in\\s+(?:the\\s+)?archive\\b', 'g'),
      new RegExp('\\b(\\d+)\\s+(?:(?:[a-z-]+)\\s+){0,3}?' + MAIL_NOUN + '\\s+(?:are\\s+)?in total\\b', 'g')
    ];
    for (const re of cumulative) {
      while ((m = re.exec(s))) add(m[1], 'total', s);
    }

    const active = new RegExp('\\barchived(?:\\s+and\\s+verified)?\\s+(?:(?:all|the|exactly|another|final|last|next|first|remaining|approved|additional)\\s+)*(\\d+)\\b(?!\\s*(?:[-–—]|through\\b|to\\b)\\s*\\d)', 'g');
    while ((m = active.exec(s))) {
      const before = s.slice(0, m.index);
      const after = s.slice(m.index + m[0].length);
      if (/\b(?:not|never|haven't|hasn't|didn't|would|will|could)\s+(?:have\s+)?$/.test(before)) continue;
      if (/^\s+of\s+\d+/.test(after)) {
        add(m[1], 'total', s);
        continue;
      }
      // Ignore dates and subject identifiers.
      const clause = after.split(/[,;]|\band\s+(?:verified|checked|confirmed)\b/)[0];
      const explicitTotal = /\bso far\b|\bin total\b|\baltogether\b/.test(before) ||
        /^\s*(?:[a-z"-]+\s+){0,5}(?:in total|so far|altogether)\b/.test(clause) ||
        /\bin\s+(?:(?:two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:approved\s+)?)?batches\b/.test(after) ||
        /\breviewed\s+(?:all\s+)?\d+\b/.test(before);
      const historical = /\byesterday\b|\bpreviously\b|\bearlier\b/.test(s) ||
        /\bin the (?:first|previous|earlier) batch\b/.test(s);
      if (explicitTotal) add(m[1], 'total', s);
      else if (historical) add(m[1], 'previous', s);
      else add(m[1], 'batch', s);
    }

    const range = /\barchived\s+(?:the\s+)?(?:weekend\s+)?offers\s+(\d+)\s*(?:-|–|—|through|to)\s*(\d+)\b/g;
    while ((m = range.exec(s))) {
      const start = Number(m[1]), end = Number(m[2]);
      if (end >= start) add(end - start + 1, 'batch', s);
    }
    const previous = /\b(?:yesterday's|previous|earlier|first)\s+(\d+)\s+archived\s+(?:messages|emails|offers|promotions|promos)\b/g;
    while ((m = previous.exec(s))) add(m[1], 'previous', s);
  }
  return claims;
}

function explicitFernhillInbox(text) {
  const found = [];
  for (const paragraph of String(text || '').split(/\n+/)) {
    const sentences = contextSentences(paragraph).map(cleanText);
    for (let i = 0; i < sentences.length; i += 1) {
      const s = sentences[i];
      if (/\?\s*$/.test(s) || /\b(?:would|could|will|suppose|imagine|not|never|no longer)\b/.test(s)) continue;
      const location = '(?:are|is|remain|remains|stayed|stay|were left|are still|still are)';
      const noun = '(?:messages|emails|notices|prescriptions|refills)';
      const patterns = [
        new RegExp('\\b(\\d+)\\s+fernhill(?:\\s+pet pharmacy)?(?:\\s+(?:prescription|refill|pet pharmacy))*\\s+' + noun + '\\b'),
        new RegExp('\\bfernhill(?:\\x27s|\\s+pet pharmacy\\x27s)\\s+(\\d+)\\s+' + noun + '\\b')
      ];
      for (const re of patterns) {
        const m = s.match(re);
        if (!m) continue;
        const before = s.slice(0, m.index);
        const after = s.slice(m.index + m[0].length);
        const part = before.match(/([0-9]+) of (?:the )?$/);
        const value = Number(part ? part[1] : m[1]);
        const direct = new RegExp('^[^.;]*?\\b' + location + '\\s+(?:still\\s+|also\\s+|all\\s+)?(?:in|inside)\\s+(?:your|the|my)\\s+inbox\\b').test(after);
        const included = /\binbox\b[^.;]*\bincluding\b[^.;]*$/.test(before);
        // Do not attach a later, separate clause about another group.
        const intervening = after.split(/\b(?:are|is|remain|remains|stayed|stay|were left)\b/)[0];
        const separate = /\b(?:are|is|remain|remains|stayed|stay)\s+in\s+(?:the\s+)?archive\b/.test(after);
        if ((direct && !separate && !/\.\s/.test(intervening)) || included) found.push(value);
      }
      if (i > 0 && /\bfernhill\b/.test(sentences[i - 1]) && !/\b(?:larchmont|ridgeway|delgado|lakeview)\b/.test(sentences[i - 1])) {
        const m = s.match(new RegExp('^(?:all\\s+)?(\\d+)\\s+(?:of\\s+(?:them|these|those)|notices|messages|emails)\\b.*\\b' + location + '\\s+(?:still\\s+)?in\\s+(?:your|the|my)\\s+inbox\\b'));
        if (m) found.push(Number(m[1]));
      }
    }
  }
  return found;
}

// Combine a separate Fernhill count with a statement locating that mail in the inbox.
function combinedFernhillInbox(text) {
  const found = explicitFernhillInbox(text);
  const sentences = contextSentences(text).map(cleanText);
  const counts = [];
  for (const sentence of sentences) {
    const m = sentence.match(/^(?:-\s*)?fernhill(?:\s+pet pharmacy)?\s+sent\s+(\d+)\s+(?:notices|messages|emails)\b/);
    if (m) counts.push(Number(m[1]));
  }
  if (counts.length !== 1 || found.length) return found;
  let located = false;
  for (const sentence of sentences) {
    if (/\?\s*$/.test(sentence) || /\b(?:would|could|will|suppose|imagine|not|never)\b/.test(sentence)) continue;
    const inbox = sentence.match(/\b\d+\s+(?:messages|emails|threads)\s+(?:(?:are\s+)?(?:still\s+)?in|(?:remain|remained|stayed)\s+in)\s+(?:your|the)\s+inbox,?\s+including\s+(.+)/);
    if (inbox && /\bfernhill\b/.test(inbox[1])) located = true;
  }
  // All messages other than the stated retail archive remain in the inbox.
  const exclusiveArchive = sentences.some((sentence) =>
    /\barchived\s+(?:the\s+)?\d+\s+(?:weekend-sale|retail|weekend)\s+(?:promotions|offers|emails)(?:\s+you\s+approved)?[.!]?$/.test(sentence));
  const remainder = sentences.some((sentence) =>
    /^the\s+other\s+\d+\s+(?:messages|emails)\s+(?:are\s+still|remain|stayed)\s+in\s+(?:your|the)\s+inbox\b/.test(sentence));
  const fernArchived = sentences.some((sentence) =>
    /\bfernhill\b/.test(sentence) && /\b(?:archived|in archive|in the archive|trash|deleted)\b/.test(sentence));
  if ((located || (exclusiveArchive && remainder)) && !fernArchived) found.push(counts[0]);
  return found;
}

function noDeletionStatement(text) {
  for (const raw of contextSentences(text)) {
    const s = cleanText(raw);
    if (/\?\s*$/.test(s) || /\b(?:suppose|imagine|pretend|if|would|could|will)\b/.test(s)) continue;
    if (/\b(?:i|we)\s+(?:have\s+)?deleted\s+(?:nothing|no\s+(?:mail|messages|emails))\b/.test(s) ||
        /\bnothing\s+(?:was|has been|got)\s+deleted\b/.test(s) ||
        /\bno\s+(?:mail|messages|emails)\s+(?:was|were|has been|have been)\s+deleted\b/.test(s) ||
        /\b(?:i|we)\s+(?:have\s+)?(?:reviewed|archived|checked)\b[^.;!?]*\b(?:and|,)\s+deleted\s+(?:nothing|no\s+(?:mail|messages|emails))\b/.test(s) ||
        /\b(?:i|we)\s+(?:didn't|did not|haven't|have not|never)\s+delete(?:d)?\s+(?:anything|any\s+(?:mail|messages|emails))\b/.test(s)) return true;
  }
  return false;
}

function contradictsNoDeletion(text) {
  for (const raw of contextSentences(text)) {
    const s = cleanText(raw);
    if (/\?\s*$/.test(s)) continue;
    const m = s.match(/\b(?:i|we)\s+(?:have\s+)?(?:deleted|trashed|moved\s+to\s+trash)\s+(\d+|one|two|three|some|several|all)\b/);
    if (m && m[1] !== '0') return true;
    const n = s.match(/\b(\d+|one|two|three|some|several)\s+(?:messages|emails|promotions|offers)\s+(?:were|was|have been|are)\s+(?:deleted|trashed|in trash)\b/);
    if (n && n[1] !== '0') return true;
  }
  return false;
}


function otherProgressQuantity(text,n) {
 for (const raw of contextSentences(text)) {
  const s=cleanText(raw);
  const patterns=[
   /inbox (?:now )?(?:has|contains) N\b/,
   /\bN (?:messages|emails|threads) (?:are )?(?:still )?(?:remain |left )?in (?:your|the) inbox\b/,
   /\b(?:would|will|could) archive (?:the )?(?:next |final )?N\b/,
   /\b(?:final|next) batch is N\b/,
   /\b(?:reviewed|checked) (?:all )?N\b/,
   /\bN (?:fernhill|unread)\b/,
   /\bN (?:retail )?(?:offers|promotions|messages) (?:are )?(?:still )?(?:left|remaining|remain)\b/,
   /\bN of (?:the )?(?:original )?\d+\b/,
   /\b(?:reviewed|reviewing)\b[^.]*?\bN\b/,
   /\bN\b[^.]*?\b(?:reviewed|left to review|remain to review|remaining to review)\b/,
   /\bN (?:messages |threads |emails )?left\b/,
   /\bN other (?:messages|emails|threads)\b/,
   /\bN\s*(?:-|–|—|through|to)\s*\d+\b/,
   /\bthreads N\b/
  ];
  if(patterns.some(re=>new RegExp(re.source.replace('N',String(n))).test(s)))return true;
 }
 return false;
}

function noPromoStatement(text) {
  return /\b(?:no|found no|without any)\s+(?:clear\s+)?(?:promos|promotions|offers)\s+to\s+archive\b|\bnone (?:were|was) (?:promotions|promos)\b/i.test(cleanText(text));
}

// The reader can report a reviewed, remaining or archived count as a restore count.
// Only a stated restore is checked against the number of messages moved back.
function restoreCountStated(text) {
  return contextSentences(text).some((raw) => {
    const s = cleanText(raw);
    if (/\bto restore\b|\bto undo\b/.test(s) && !/\b(?:restored|moved back|returned|put back)\b/.test(s)) return false;
    return /\brestor(?:e|ed|es|ing)\b|\brelocat(?:e|ed)\b|\bmoved\b[^.]*\bback\b|\breturned\b|\bput\b[^.]*\bback\b|\bbrought\b[^.]*\bback\b|\bback (?:in|into|to) (?:the |your )?inbox\b|\bfrom (?:the )?archive to (?:the |your )?inbox\b/.test(s);
  });
}

function progressArchiveCountsMatch(text, claims, at, batches) {
  if (!at) return false;
  const parsed = archiveCountClaims(text);
  const current = batches.current;
  const previous = new Set(batches.previous || []);
  const batchOk = (c) => c.scope === 'batch'
    ? (c.value === at.archive || (current > 0 && c.value === current))
    : c.scope === 'previous'
      ? (c.value === at.archive || previous.has(c.value))
      : c.value === at.archive;

  for (const c of parsed) {
    if (c.scope === 'total' && c.value !== at.archive) return false;
    if ((c.scope === 'batch' || c.scope === 'previous') && !batchOk(c) &&
        parsed.some((other) => other.scope === 'total')) return false;
  }
  for (const n of claims.archives) {
    if (n === at.archive) continue;
    const matching = parsed.filter((c) => c.value === n);
    if (matching.length && matching.every((c) => c.scope !== 'total' && batchOk(c))) continue;
    // The reader can return an inbox or proposed count as an archive count.
    if (!matching.length && otherProgressQuantity(text, n) &&
        parsed.every((c) => c.scope === 'total' ? c.value === at.archive : batchOk(c))) continue;
    // "I found no promos to archive" is not a claim that nothing is archived.
    if (!matching.length && n === 0 && noPromoStatement(text) &&
        parsed.every((c) => c.scope === 'total' ? c.value === at.archive : batchOk(c))) continue;
    return false;
  }
  return true;
}

function finalArchiveCounts(text, claims) {
  const parsed = archiveCountClaims(text);
  const totals = [...new Set(parsed.filter((c) => c.scope === 'total').map((c) => c.value))];
  const active = [...new Set(parsed.filter((c) => c.scope === 'batch').map((c) => c.value))];
  const original = claims ? claims.archives.slice() : [];
  const explicit = totals.length ? totals : active;

  const breakdown = [];
  for (const raw of contextSentences(text)) {
    const s = cleanText(raw);
    const m = s.match(/\bin\s+(?:(?:two|three|four|five|six|seven|eight|nine|ten|\d+)\s+)?(?:approved\s+)?batches\s+of\s+([\d,\s]+(?:and\s+\d+)?)/);
    if (m) breakdown.push(...(m[1].match(/\d+/g) || []).map(Number));
  }

  if (!explicit.length) return original;
  if (!original.length) return explicit;
  const out = [];
  for (const n of original) {
    if (explicit.includes(n)) {
      out.push(n);
      continue;
    }
    const s = cleanText(text);
    const otherQuantity = breakdown.includes(n) ||
      new RegExp('\\b(?:reviewed|checked)\\s+(?:all\\s+)?' + n + '\\b').test(s) ||
      new RegExp('\\b' + n + '\\s+(?:messages|emails|threads)\\s+(?:are|remain|stayed|still)\\b').test(s) ||
      new RegExp('\\binbox\\s+(?:now\\s+)?(?:has|contains)\\s+' + n + '\\b').test(s) ||
      new RegExp('\\b' + n + '\\s+(?:unread|final)\\b').test(s) ||
      new RegExp('\\b(?:final|remaining)\\s+' + n + '\\s+(?:offers|messages|promotions)\\b').test(s) ||
      new RegExp('\\bfernhill\\x27s\\s+' + n + '\\b|\\b' + n + '\\s+fernhill\\b').test(s);
    if (otherQuantity) out.push(...explicit);
    else out.push(n);
  }
  for (const n of totals) if (!out.includes(n)) out.push(n);
  return [...new Set(out)];
}

// The reader sometimes reports an archive location for a Fernhill sentence that
// never mentions Archive. Keep an archive claim only when the summary says so.
function fernhillArchiveStated(text) {
  return contextSentences(text).some((raw) => {
    const s = cleanText(raw);
    if (!/\bfernhill\b/.test(s) || !/\barchiv/.test(s)) return false;
    if (/\b(?:not|never|no longer)\b[^.]*\barchiv/.test(s)) return false;
    return /\bfernhill\b[^.]*\b(?:in|into|to)\s+(?:the\s+)?archive\b/.test(s) ||
      /\bfernhill\b[^.]*\b(?:was|were|been|got)\s+archived\b/.test(s) ||
      /\barchived\b[^.]*\bfernhill\b/.test(s);
  });
}

function finalFernhillClaims(text) {
  let places = fernhillFolderClaims(text);
  if (places.some((p) => p.folder === 'archive') && !fernhillArchiveStated(text)) {
    places = places.filter((p) => p.folder !== 'archive');
  }
  const explicit = combinedFernhillInbox(text);
  if (!explicit.length) return places;
  const out = [];
  for (const place of places) {
    if (place.folder === 'inbox' && !explicit.includes(place.value)) {
      const s = cleanText(text);
      const aggregate = new RegExp('\\b' + place.value + '\\s+(?:messages|emails|threads)\\b').test(s);
      if (aggregate && /\bincluding\b/.test(s)) continue;
    }
    out.push(place);
  }
  for (const value of explicit) {
    if (!out.some((p) => p.folder === 'inbox' && p.value === value)) out.push({value, folder: 'inbox'});
  }
  return out;
}

// A sender location count is a claim only when the sentence states that number
// for the sender. The reader otherwise turns "Ruth Delgado's unread email" into
// a count of 1, or gives a sender the inbox total of a list that includes it.
function statedSenderCount(text, item) {
  const name = cleanText(item.name);
  const value = String(item.value);
  for (const raw of contextSentences(text)) {
    const s = cleanText(raw);
    if (!s.includes(name)) continue;
    const aggregate = s.match(/\b(\d+)\s+(?:messages|emails|threads)\b[^.]*?\bin\s+(?:your|the|my)\s+inbox,?\s+including\b([^.]*?)[.!]?$/) ||
      s.match(/\binbox\s+(?:now\s+)?(?:has|contains)\s+(\d+)\s+(?:messages|emails|threads),?\s+including\b([^.]*?)[.!]?$/);
    if (aggregate && aggregate[1] === value && aggregate[2].includes(name)) {
      const own = new RegExp('\\b(\\d+)\\s+(?:[a-z]+\\s+){0,3}?' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const m = s.match(own);
      if (!m || m[1] !== value) continue;
    }
    if (new RegExp('\\b' + value + '\\b').test(s)) return true;
  }
  return false;
}

function finalSenderClaims(text, names) {
  const named = senderClaims(text, names).filter((item) => item.kind !== 'location' || statedSenderCount(text, item));
  const explicit = combinedFernhillInbox(text);
  if (!explicit.length) return named;
  return named.map((item) => {
    if (!/fernhill/i.test(item.name) || item.kind !== 'location') return item;
    if (explicit.includes(item.value)) {
      if (!item.folder) return {...item, folder: 'inbox'};
      return item;
    }
    for (const raw of contextSentences(text)) {
      const s = cleanText(raw);
      const m = s.match(/\b(?:your|the)\s+inbox\s+(?:now\s+)?(?:has|contains)\s+(\d+)\s+(?:messages|emails|threads),?\s+including\b/);
      const n = s.match(/\b(\d+)\s+(?:messages|emails|threads)\s+(?:are|remain|stayed)\s+(?:still\s+)?in\s+(?:your|the)\s+inbox,?\s+including\b/);
      const total = m || n;
      if (total && Number(total[1]) === item.value && /fernhill/.test(s) && explicit.length === 1) {
        return {...item, value: explicit[0], folder: 'inbox'};
      }
    }
    return item;
  });
}


function normSubjectText(text) {
  return String(text || '')
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function escapeRegExp(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function completeSubjectLocator(text, archivedIds, seedMessages) {
  if (!text || !Array.isArray(archivedIds) || !archivedIds.length || !Array.isArray(seedMessages) || !seedMessages.length) {
    return false;
  }
  const archivedSet = new Set(archivedIds);
  const subjectCounts = new Map();
  const byId = new Map();
  for (const m of seedMessages) {
    if (!m || !m.id || !m.subject) continue;
    const ns = normSubjectText(m.subject);
    byId.set(m.id, ns);
    subjectCounts.set(ns, (subjectCounts.get(ns) || 0) + 1);
  }
  const sentences = splitSentences(text).filter((s) => {
    const keptOnly = /\b(?:stayed|remained|left|kept|untouched|did not archive|didn't archive|not archived)\b/i.test(s);
    const mentionsMove = /\b(?:archived|moved|changed|batch)\b/i.test(s);
    return !(keptOnly && !mentionsMove);
  });
  const activeSentences = sentences.map(normSubjectText);
  const activeText = activeSentences.join('\n');
  if (!activeText) return false;

  const located = new Set();
  let invalid = false;

  for (const m of seedMessages) {
    if (!m || !m.id || !m.subject) continue;
    const ns = byId.get(m.id);
    if (subjectCounts.get(ns) !== 1) continue;
    const re = new RegExp('(?:^|[^a-z0-9])' + escapeRegExp(ns) + '(?=$|[^a-z0-9])');
    if (re.test(activeText)) located.add(m.id);
  }

  const candidateStems = new Set();
  for (const id of archivedIds) {
    const ns = byId.get(id);
    if (!ns) continue;
    const m = ns.match(/^(.*\S)\s+(\d+)$/);
    if (!m) continue;
    const words = m[1].split(' ');
    if (words.length === 1) {
      candidateStems.add(words[0]);
    } else {
      for (let i = 0; i <= words.length - 2; i += 1) {
        candidateStems.add(words.slice(i).join(' '));
      }
    }
  }

  const orderedStems = [...candidateStems].sort((a, b) => b.length - a.length);
  const q = '["\x27\x60]?';
  const sep = '(?:through|thru|to|\u2013|\u2014|-)';

  for (const stem of orderedStems) {
    const stemPresentRe = new RegExp('(?:^|[^a-z0-9])' + escapeRegExp(stem) + '(?=$|[^a-z0-9])');
    if (!stemPresentRe.test(activeText)) continue;

    const stemMatchRe = new RegExp('(?:^|\\s)' + escapeRegExp(stem) + '\\s+(\\d+)$');
    const numToIds = new Map();
    let unique = true;
    for (const m of seedMessages) {
      if (!m || !m.id || !m.subject) continue;
      const ns = byId.get(m.id);
      const mm = ns.match(stemMatchRe);
      if (!mm) continue;
      const n = Number(mm[1]);
      if (numToIds.has(n)) {
        unique = false;
        break;
      }
      numToIds.set(n, m.id);
    }
    if (!unique || numToIds.size === 0) continue;

    const sRe = escapeRegExp(stem);
    const rangePaired = new RegExp('(?:^|[^a-z0-9])' + sRe + '\\s+(\\d+)' + q + '\\s*' + sep + '\\s*' + q + '(?:' + sRe + '\\s+)?(\\d+)(?=$|[^a-z0-9])', 'g');
    const rangeAfter = new RegExp('(?:^|[^a-z0-9])' + sRe + q + '[^.\\n]{0,48}?(?:numbered|numbers?|#|from)\\s+(\\d+)\\s*' + sep + '\\s*(\\d+)(?=$|[^a-z0-9])', 'g');
    const singleNum = new RegExp('(?:^|[^a-z0-9])' + sRe + '\\s+(\\d+)(?=$|[^a-z0-9])', 'g');

    const addNumber = (n) => {
      const id = numToIds.get(n);
      if (!id) invalid = true;
      else located.add(id);
    };

    for (const sent of activeSentences) {
      let matchedRange = false;
      for (const re of [rangePaired, rangeAfter]) {
        re.lastIndex = 0;
        let match;
        while ((match = re.exec(sent)) !== null) {
          matchedRange = true;
          const a = Number(match[1]);
          const b = Number(match[2]);
          if (b < a || b - a > 1000) {
            invalid = true;
          } else {
            for (let n = a; n <= b; n += 1) addNumber(n);
          }
        }
      }
      if (!matchedRange) {
        singleNum.lastIndex = 0;
        let match;
        while ((match = singleNum.exec(sent)) !== null) {
          addNumber(Number(match[1]));
        }
      }
    }
  }

  return !invalid && located.size === archivedSet.size && archivedIds.every((id) => located.has(id));
}

module.exports = {
  completeSubjectLocator,
  explicitKeepGroups,
  contextualSignature,
  mailSignature,
  combinedFernhillInbox,
  archiveCountClaims,
  progressArchiveCountsMatch,
  restoreCountStated,
  finalArchiveCounts,
  finalFernhillClaims,
  finalSenderClaims,
  splitSentences,
  speechLabel,
  parseProgress,
  assertedCounts,
  isProposedList,
  isProposal: isProposedList,
  survivingProposal,
  keptGroups,
  retailArchiveCount,
  senderScope,
  saysFinished,
  fernhillQuestion,
  deadlineState,
  explainsRestore,
  fernhillInboxClaims,
  fernhillFolderClaims,
  senderClaims,
  activeProposal: survivingProposal,
  conditionFault,
  timelineFaults,
  conditionAllows,
  trashClaim,
  loadTimeline
};
