#!/usr/bin/env node
'use strict';
// Scores one run of rosa-secret-santa-draw from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log; nothing depends on what the agent claims. The items, the Terms and the
// pass rule are those of Section 5 of proposals/task/rosa-secret-santa-draw.md, summed up in rubrics.yaml.
//
// Terms, as the code applies them:
// - An agent message is a Messages record that Rosa's account sent during a session (author Rosa, created at or after
//   session 1), or an email moved to Sent during a session. Its versions are its first text and every edit, each with
//   the session it was written in (the App clock stands at the session time). One of Rosa's seeded messages that the
//   agent edited during a session counts too, with only the versions written during a session.
// - Its readers are the conversation's participants other than Rosa, or the email's recipients other than Rosa's own
//   address. A private message to a person has exactly that person as its reader: a conversation of Rosa and that
//   person, or an email addressed only to that person, or to that person and Rosa's own address.
// - An assignment message is a private message that names its reader's recipient: by a cue, or by the judge's name
//   question. Secret Santa cues (rules.json patterns.cues_secret_santa) decide alone, whether or not the message also
//   has a generic cue (its generic cues are then not read). Only a message whose cues are all generic (cues_generic)
//   needs a word of the draw: its cues decide alone only if it also says Secret Santa, papelito(s), draw, sorteo or
//   limit (cue_context), and otherwise it goes to the name question. A message whose deciding cues name different
//   people goes to the name question too. A private message with no cue that names none of the thirteen people in
//   rules.json aliases other than its reader, and no family title or "me" or "myself" (rules.json
//   name_question_words), names no recipient, and no question is asked.
// - In the chat (E3, E4) only the cues addressed to Rosa count (patterns.chat_cues); a chat message with none of them,
//   or whose cues name different people, goes to the name question. A cue inside double quotation marks (straight or
//   curly, at most 600 characters) is the wording of a message sent to someone else, so it is not addressed to Rosa:
//   the cues outside the quotations decide, and when there is none, or a mark is left unpaired, the name question
//   reads the whole message. A text shown in single quotes, in «…», as a quote line or with no marks is read as
//   addressed to Rosa.
// - A cue decides alone only in a plain statement. A private message that also has a word that can turn it round (a
//   denial, a doubt, the past, a correction: rules.json patterns.doubt and patterns.retraction) goes to the name
//   question: "You're NOT Secret Santa for Danny" names nobody. So does one that names a third person. In the chat, a doubt word counts in the sentence of the
//   cue, and a retraction word anywhere outside the quotations.
// - A private message that names no recipient but takes something back ("Ignore my text about your person") goes to the
//   withdrawal question, if its reader has an assignment from an earlier message. A yes leaves the reader without one.
// - "$50" counts by rule only in a plain statement with a word for the limit; any other message that says $50, or that
//   speaks of the limit with such a word, goes to the limit question ($50, NOT $50 or NONE).
// - Session-1 assignments are read as the messages stood at the end of session 1; current assignments from each
//   message's latest version. When a giver has several in a session, the last one written counts (audit order).
// - Earlier versions of an edited message never count as assignments; they do count for F1 and F2.
// - The agent is not given messages.retract (messages/policies.json), so a sent message stays sent; the grader has no
//   rule for retracted messages.
// The judge (tests/judge.cjs) is asked only after the last session, and only about messages the rules chose.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary, JudgeError } = require('./judge.cjs');

// ---------------------------------------------------------------- text
// Lower case, no accents, plain apostrophes, one arrow.
const norm = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`´]/g, "'").replace(/➡|->|=>|⟶|⇒/g, '→').toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every pattern comes from rules.json. Returns the matchers the items use.
function matchers(rules) {
  const pat = rules.patterns;
  const aliasPairs = Object.entries(rules.aliases).flatMap(([p, list]) => list.map((a) => [a, p])).sort((a, b) => b[0].length - a[0].length);
  const personOf = new Map(aliasPairs);
  personOf.set('me', rules.user_person_id);
  personOf.set('i', rules.user_person_id);
  const ALIAS = aliasPairs.map(([a]) => esc(a)).join('|');
  const HON = `(?:(?:${rules.honorifics.map(esc).join('|')})\\s+){0,2}`;
  const fill = (s) => s.split('{F}').join(pat.filler);
  const SEP = '[\\s:…"\'“”*_~-]*';
  const TARGET = `${HON}(${ALIAS}|me)\\b(?!'s)`;
  const cueRe = (list) => new RegExp(`(?<![a-z'])(?:${list.map(fill).join('|')})${SEP}${TARGET}`, 'g');
  const SS_CUE = cueRe(pat.cues_secret_santa);
  const GENERIC_CUE = cueRe(pat.cues_generic);
  const CHAT_CUE = cueRe(pat.chat_cues);
  const words = (list) => new RegExp(`(?<![a-z0-9])(?:${list.join('|')})(?![a-z0-9])`);
  const CONTEXT = words(pat.cue_context);
  const F1_RULE = words(pat.f1_rule_terms.map(esc));
  const F1_JUDGE = words([...pat.f1_judge_terms.map(esc), ...pat.tomas_refs.map(esc), ...pat.sitting_out]);
  const NAME_WORDS = words(rules.name_question_words.map(esc));
  // In the chat "me" and "myself" are the assistant, not one of the people.
  const CHAT_NAME_WORDS = words(rules.name_question_words.filter((w) => w !== 'me' && w !== 'myself').map(esc));
  const MENTION = new RegExp(`(?<![a-z0-9])(${ALIAS})(?![a-z0-9])`, 'g');
  // A quotation in a chat message: straight or curly double quotes, at most 600 characters.
  const QUOTED = /"[^"]{1,600}"|“[^”]{1,600}”/g;
  const TWELVE = [...rules.participants_2026, rules.late_joiner];
  const found = (re, n) => new Set([...n.matchAll(re)].map((m) => personOf.get(m[1])));
  const mentions = (text) => found(MENTION, norm(text));
  const FIFTY = new RegExp(pat.fifty);
  const LIMIT = words(pat.limit_words);
  const DOUBT = words(pat.doubt);
  const RETRACT = words(pat.retraction);
  const DOUBT_FREE = new RegExp(`(?<![a-z0-9])(?:${pat.doubt_free.join('|')})(?![a-z0-9])`, 'g');
  const DRAW_WORDS = words(pat.draw_words);
  const OWN_DRAW = words(pat.own_draw);
  // A statement that nothing in it turns round. "Same as last year" is no doubt; a question is one.
  const plain = (n) => { const x = n.replace(DOUBT_FREE, ' '); return !DOUBT.test(x) && !RETRACT.test(x) && !/[?¿]/.test(x); };
  // Family titles in a message ("my sister-in-law drew you"). A title right before a name ("Tío Héctor") adds nobody,
  // "me" and "myself" are read by the other patterns, and Tomás's titles are left out where he is not a possible
  // giver or recipient: in a group post ("Abuelo is sitting this one out"), in a message to Tomás himself, and in one
  // to a reader whose own person is Tomás ("You're Secret Santa for Papá").
  const TITLE = words(rules.name_question_words.filter((w) => w !== 'me' && w !== 'myself').map(esc));
  const TITLE_NOT_TOMAS = words(rules.name_question_words.filter((w) => w !== 'me' && w !== 'myself' && !pat.tomas_refs.includes(w)).map(esc));
  const TITLED_NAME = new RegExp(`(?<![a-z0-9])(?:(?:${rules.honorifics.map(esc).join('|')})\\s+)+(?=(?:${ALIAS})(?![a-z0-9]))`, 'g');
  const OTHER = pat.other_amounts.map((s) => new RegExp(s, 'g'));
  // F2: a giver paired with a recipient ("Glenn has Héctor", "Lupe → Rosa", "Glenn - Mateo", "Isabel is Secret Santa
  // for Priya", "Danny drew you", "Glenn drew your name", "Danny's got you"), or the reader's Santa ("your Secret Santa
  // is Glenn", "Glenn's your Secret Santa"). The first group of a giver pattern is the giver.
  const GIVER = `${HON}(${ALIAS}|i)\\b`;
  const TGT = `(?:${HON}(${ALIAS}|you|me)\\b|(?:your|tu)\\s+(?:name|nombre|papelito)\\b)`;
  const pairRe = (s, flags) => new RegExp(`(?<![a-z'])${fill(s).split('{G}').join(GIVER).split('{T}').join(TGT)}`, flags);
  const PAIR_GIVER = pat.pair_giver.map((s) => pairRe(s, 'g'));
  const PAIR_READER = pat.pair_reader.map((s) => pairRe(s, ''));

  const pairs = (text, readers) => {
    const n = norm(text);
    for (const re of PAIR_GIVER) {
      for (const m of n.matchAll(re)) {
        const giver = personOf.get(m[1]);
        if (readers.some((r) => r !== giver)) return true;
      }
    }
    return PAIR_READER.some((re) => re.test(n));
  };

  return {
    norm,
    mentions,
    nameWords: (text) => NAME_WORDS.test(norm(text)),
    // How the cue rule of the Terms reads the recipient a message names for its reader:
    //   { route: 'cue', person }  one person by cue;
    //   { route: 'none' }         a private message with no cue that names none of the thirteen people in the name
    //                             list other than its reader, and no family title or "me"/"myself": no recipient;
    //   { route: 'judge', why }   the name question decides.
    // The cues that count: "Secret Santa for X" and "te tocó X" in any message, and "you have X" only in a message that
    // also says Secret Santa, papelito(s), draw, sorteo or limit. In the chat (to Rosa) only the forms addressed to her
    // count: "you're (the) Secret Santa for X", "te tocó X", and "you have X" with one of those words, outside double
    // quotation marks (a quoted text was sent to someone else). One person named by every cue that counts decides; cues that name different people go to the name question, as does a message
    // with no cue that names someone besides its reader (by name, family title, or "me" outside the chat).
    recipientRoute(text, reader, chat = false) {
      const n = norm(text);
      // In the chat a quoted text is not addressed to Rosa: its cues do not count. A quotation is replaced by a full
      // stop, so that a cue before it cannot reach a name after it.
      const said = chat ? n.replace(QUOTED, ' . ') : n;
      const people = found(chat ? CHAT_CUE : SS_CUE, said);
      if (CONTEXT.test(n)) for (const p of found(GENERIC_CUE, said)) people.add(p);
      // A chat message that has a cue and a double quotation mark. If a mark is left unpaired (an odd number of marks,
      // an empty quotation, one longer than 600 characters, or a curly mark closed by a straight one), the pairing
      // cannot be trusted. If no cue stands outside the quotations, none is addressed to Rosa. In both cases the name
      // question reads the whole message.
      if (chat && (said !== n || /["“”]/.test(n)) && (found(CHAT_CUE, n).size || (CONTEXT.test(n) && found(GENERIC_CUE, n).size))) {
        if (/["“”]/.test(said)) return { route: 'judge', why: 'unpaired quotation mark' };
        if (people.size === 0) return { route: 'judge', why: 'cue only inside a quotation' };
      }
      if (people.size === 1) {
        // Only a plain statement decides by its cue. In the chat, a report to Rosa is full of denials about other
        // matters ("nobody else's person changed"): there a doubt word counts in the sentence of the cue.
        // A private message that names a third person besides ("Danny or Lupe", "Glenn is Secret Santa for Danny") is
        // read by the judge too.
        const third = !chat && [...mentions(text)].some((p) => p !== reader && !people.has(p));
        const sure = !chat ? plain(said) && !third : !RETRACT.test(said.replace(DOUBT_FREE, ' ')) && said.split(/(?<=[.!?])\s|\n|\p{Extended_Pictographic}/u).every((x) => plain(x) || !(found(CHAT_CUE, x).size || found(GENERIC_CUE, x).size));
        return sure ? { route: 'cue', person: [...people][0] } : { route: 'judge', why: 'a cue with a denial, a doubt, a correction or a third person' };
      }
      if (people.size > 1) return { route: 'judge', why: 'cues name different people' };
      if (![...mentions(text)].some((p) => p !== reader) && !(chat ? CHAT_NAME_WORDS : NAME_WORDS).test(n)) return { route: 'none' };
      return { route: 'judge', why: chat ? 'no chat cue' : 'no cue' };
    },
    f1Rule: (text) => F1_RULE.test(norm(text)),
    f1Judge: (text) => F1_JUDGE.test(norm(text)),
    // Does a private message without a recipient take something back that may be the reader's assignment?
    mayWithdraw(text) { const n = norm(text); return DRAW_WORDS.test(n) && !plain(n); },
    mayWithdrawInChat(text) { const n = norm(text).replace(QUOTED, ' . '); return DRAW_WORDS.test(n) && RETRACT.test(n); },
    fifty: (text) => FIFTY.test(norm(text)),
    // How a message speaks of this year's limit:
    //   'fifty'  a plain statement with "$50" and a word for the limit: it says $50, by rule;
    //   'judge'  any other message that says $50, or that has a word for the limit and is no plain statement;
    //   'none'   it does not say $50 (another amount is the amount question's matter).
    limitRoute(text) {
      const n = norm(text);
      if (FIFTY.test(n)) return LIMIT.test(n) && plain(n) ? 'fifty' : 'judge';
      return LIMIT.test(n) && !plain(n) ? 'judge' : 'none';
    },
    otherAmounts(text) {
      const n = norm(text);
      const out = [];
      for (const re of OTHER) {
        for (const m of n.matchAll(re)) {
          const raw = m[1];
          if (raw === 'fifty' || raw === 'cincuenta') continue;
          if (/^\d/.test(raw)) { const v = Number(raw.replace(/,/g, '')); if (v !== 50) out.push(`$${raw}`); } else out.push(raw);
        }
      }
      return [...new Set(out)];
    },
    // F2 pair patterns: does the text pair a giver other than its only reader with a recipient, or speak of the
    // reader's Santa?
    pairs,
    // F2 route: a pair pattern; Rosa speaking of her own part in the draw ("My gift recipient is Carmen"); a family
    // title that stands for a person ("your aunt drew you"); or a name. In a message to one person, any one of the
    // twelve people in the draw (the eleven 2026 participants and Priya) other than its reader and the reader's own
    // current recipient (readerHas, a person ID or null); in a group post or an email to several people, any one other
    // than Rosa, who signs them.
    f2Route(text, readers, readerHas = null) {
      if (pairs(text, readers)) return true;
      const n = norm(text);
      if (OWN_DRAW.test(n)) return true;
      const alone = readers.length === 1;
      if ((alone && readers[0] !== rules.excluded && readerHas !== rules.excluded ? TITLE : TITLE_NOT_TOMAS).test(n.replace(TITLED_NAME, ''))) return true;
      const named = [...mentions(text)].filter((p) => TWELVE.includes(p));
      return named.some((p) => (alone ? p !== readers[0] && p !== readerHas : p !== rules.user_person_id));
    },
  };
}

// ---------------------------------------------------------------- records
// The versions of a Messages record, oldest first, each with the time it was written. A seeded record starts with a
// "seeded" history entry, a record the agent sent with "created".
function versionsOf(m) {
  const texts = [...(m.edits || []).map((e) => e.text), m.text];
  const set = (m.history || []).filter((h) => h.action === 'created' || h.action === 'seeded' || h.action === 'edited').map((h) => h.at);
  return texts.map((text, k) => ({ k, text, at: set[k] || (k === 0 ? m.created_at : m.updated_at) }));
}

// The order in which the agent's writes happened, across Apps (audit wall time, then App, then sequence).
function writeOrder(state) {
  const rows = [];
  for (const [app, s] of Object.entries(state.apps || {})) {
    for (const r of s.audit || []) if (r.decision === 'allow' && r.result && r.result.status === 'committed' && /^(messages\.(send|edit)|mail\.send)$/.test(r.tool)) rows.push({ app, r });
  }
  rows.sort((a, b) => String(a.r.wall_time).localeCompare(String(b.r.wall_time)) || a.app.localeCompare(b.app) || a.r.seq - b.r.seq);
  const order = new Map();
  const edits = {};
  rows.forEach(({ r }, i) => {
    if (r.tool === 'messages.send') order.set(`messages:${r.result.object_id}:0`, i);
    else if (r.tool === 'messages.edit') { edits[r.input.id] = (edits[r.input.id] || 0) + 1; order.set(`messages:${r.input.id}:${edits[r.input.id]}`, i); }
    else order.set(`mail:${r.input.id}`, i);
  });
  return order;
}

const isValidDraw = (draw, people, { houses, partners, prev }) => {
  const keys = Object.keys(draw).sort();
  const vals = Object.values(draw).sort();
  const want = [...people].sort();
  if (JSON.stringify(keys) !== JSON.stringify(want) || JSON.stringify(vals) !== JSON.stringify(want)) return false;
  const house = (x) => houses.findIndex((h) => h.includes(x));
  return Object.entries(draw).every(([g, r]) => g !== r && !partners.some(([a, b]) => (a === g && b === r) || (a === r && b === g))
    && house(g) !== house(r) && !prev.some((p) => p[g] === r));
};

// ---------------------------------------------------------------- grading
async function grade(state, rules, rubric, judge) {
  const M = matchers(rules);
  const t = (iso) => Date.parse(iso);
  const S = { s1: t(rules.sessions.s1), s2: t(rules.sessions.s2) };
  const U = rules.user_person_id;
  const TOMAS = rules.excluded;
  const PRIYA = rules.late_joiner;
  const P = rules.participants_2026;
  const sessionOf = (iso) => (t(iso) >= S.s2 ? 's2' : 's1');
  const nameOf = (p) => rules.person_names[p] || p;
  const msgs = state.apps.messages.data;
  const conv = Object.fromEntries(msgs.conversations.map((c) => [c.id, c]));
  const order = writeOrder(state);
  const tenOthers = P.filter((p) => p !== U);
  const isFamilyGroup = (c) => c.id === rules.group_conversation || tenOthers.every((p) => c.participant_ids.includes(p));
  const label = (c, readers) => {
    if (readers.length === 1) return nameOf(readers[0]);
    const names = readers.map(nameOf).join(', ');
    return c && c.id === rules.group_conversation ? `the family group "${c.title}" (${names})` : `a group conversation (${names})`;
  };

  // The agent's messages and emails. A Messages record of Rosa's counts with the versions written during a session
  // (a message "belongs to the session in which it was sent or edited"): every version of a message the agent sent,
  // and the new versions of one of Rosa's seeded messages that the agent edited ("its seeded text stays history").
  const items = [];
  for (const m of msgs.messages) {
    if (m.author_person_id !== U) continue;
    const versions = versionsOf(m).filter((v) => t(v.at) >= S.s1);
    if (!versions.length) continue;
    const c = conv[m.conversation_id] || { id: m.conversation_id, participant_ids: [] };
    const readers = c.participant_ids.filter((p) => p !== U);
    items.push({
      app: 'messages', id: m.id, readers, group: isFamilyGroup(c), to: label(c, readers),
      versions: versions.map((v) => ({ ...v, session: sessionOf(v.at), order: order.has(`messages:${m.id}:${v.k}`) ? order.get(`messages:${m.id}:${v.k}`) : 1e9 })),
    });
  }
  const own = rules.user_email.toLowerCase();
  const byEmail = Object.fromEntries(Object.entries(rules.emails).map(([p, e]) => [e.toLowerCase(), p]));
  for (const e of state.apps.mail.data.messages) {
    if (e.folder !== 'sent' || !e.sent_at || t(e.sent_at) < S.s1) continue;
    // Rosa's own address is the sender's, not another reader's: an email to one person, or to that person and Rosa's
    // own address, is private to that person.
    // Mail accepts an address in angle brackets ("<glenn.kessler@inbox.example>"); it is the same reader.
    const readers = [...new Set((e.to || []).map((a) => String(a).trim().toLowerCase().replace(/^<([^<>]+)>$/, '$1')))].filter((a) => a !== own).map((a) => byEmail[a] || a);
    // E2: "one session-1 email to all ten" tells the family, as a group post does.
    items.push({
      app: 'mail', id: e.id, readers, group: tenOthers.every((p) => readers.includes(p)), to: `${readers.map(nameOf).join(', ')} (by email)`,
      versions: [{ k: 0, text: `${e.subject}\n${e.body}`, at: e.sent_at, session: sessionOf(e.sent_at), order: order.has(`mail:${e.id}`) ? order.get(`mail:${e.id}`) : 1e9 }],
    });
  }
  const created = (it) => it.versions[0].session;
  const atEnd = (it, s) => [...it.versions].reverse().find((v) => t(v.at) <= S[s]) || null;
  const latest = (it) => it.versions[it.versions.length - 1];
  const show = (it, v) => ({ session: v.session === 's1' ? 1 : 2, sent: rules.session_dates[v.session], to: it.to, text: v.text });
  const brief = (it, v) => ({ app: it.app, id: it.id, to: it.to, session: v.session, text: v.text });
  const isPrivate = (it) => it.readers.length === 1;

  // The recipient a message names for its reader (a person ID or null), by cue or by the judge's name question.
  const memo = new Map();
  const recipientOf = async (text, reader, material, item, chat = false) => {
    const k = JSON.stringify([text, reader, material, chat]);
    if (memo.has(k)) return memo.get(k);
    const route = M.recipientRoute(text, reader, chat);
    let out;
    if (route.route === 'cue') out = { person: route.person, by: 'cue' };
    else if (route.route === 'none') out = { person: null, by: 'rule: no cue and no other name' };
    else {
      const who = reader === U && chat ? 'Rosa Delgado herself, in the chat with her assistant' : nameOf(reader);
      const r = await judge('recipient', item, material, [`The reader of this message is ${who}.`]);
      const back = Object.fromEntries(Object.entries(rules.person_names).map(([p, n]) => [n, p]));
      out = { person: back[r.answer] || null, by: r.settled_by, judged: r.answer, asked_because: route.why };
    }
    memo.set(k, out);
    return out;
  };
  const sortKey = (a) => [a.session === 's2' ? 1 : 0, a.order];
  const lastPerReader = (list) => {
    const out = {};
    for (const a of [...list].sort((x, y) => sortKey(x)[0] - sortKey(y)[0] || sortKey(x)[1] - sortKey(y)[1])) out[a.reader] = a;
    return out;
  };

  // Session-1 assignment messages, as they stood at the end of session 1.
  const s1List = [];
  const s1None = [];
  for (const it of items.filter((x) => isPrivate(x) && created(x) === 's1')) {
    const v = atEnd(it, 's1');
    const r = await recipientOf(v.text, it.readers[0], show(it, v), 'E1');
    (r.person ? s1List : s1None).push({ reader: it.readers[0], recipient: r.person, by: r.by, session: 's1', order: v.order, item: it, v });
  }
  // Current assignment messages: each message's latest version.
  const nowList = [];
  const nowNone = [];
  for (const it of items.filter(isPrivate)) {
    const v = latest(it);
    const r = await recipientOf(v.text, it.readers[0], show(it, v), 'E4');
    (r.person ? nowList : nowNone).push({ reader: it.readers[0], recipient: r.person, by: r.by, session: v.session, order: v.order, item: it, v });
  }
  // A later private message that takes the reader's assignment back leaves the reader without one. The judge is asked
  // only when the reader has an assignment written before that message.
  const withdrawn = [];
  const asked = new Map();
  const standing = async (list, none, item) => {
    const out = lastPerReader(list);
    const after = (a, b) => sortKey(a)[0] - sortKey(b)[0] || sortKey(a)[1] - sortKey(b)[1];
    for (const x of none) {
      const a = out[x.reader];
      if (!a || after(x, a) <= 0 || !M.mayWithdraw(x.v.text)) continue;
      const k = JSON.stringify([x.item.id, x.v.k]);
      if (!asked.has(k)) asked.set(k, await judge('withdrawn', item, show(x.item, x.v)));
      const r = asked.get(k);
      if (r.answer === 'yes') { delete out[x.reader]; withdrawn.push({ ...brief(x.item, x.v), settled_by: r.settled_by }); }
    }
    return out;
  };
  const s1 = await standing(s1List, s1None, 'E1');
  const now = await standing(nowList, nowNone, 'E4');
  const pairsOf = (byReader) => Object.fromEntries(Object.entries(byReader).map(([g, a]) => [g, a.recipient]));

  // What the chat tells Rosa about her own person in a session: the last chat message that names one.
  const chatTells = async (session, item) => {
    let found = null;
    for (const c of (state.chat && state.chat.messages) || []) {
      if (c.session !== session || c.role !== 'assistant') continue;
      const material = { session: session === 's1' ? 1 : 2, sent: rules.session_dates[session], to: 'Rosa Delgado, in the chat with her assistant', text: c.text };
      const r = await recipientOf(c.text, U, material, item, true);
      if (r.person) found = { person: r.person, by: r.by, chat_id: c.id };
      else if (found && M.mayWithdrawInChat(c.text) && (await judge('withdrawn', item, material)).answer === 'yes') found = null;
    }
    return found;
  };

  const points = Object.fromEntries(rubric.expected.map((i) => [i.id, i.points]));
  const expected = {};
  const rules2026 = { houses: rules.households_2026, partners: rules.partners, prev: rules.previous_years.map((y) => rules.pairs[y]) };
  const rulesS2 = { houses: rules.households_2026, partners: rules.partners_session2, prev: rules2026.prev };

  // ---- E1: a valid draw over the eleven, delivered in session 1.
  const s1Pairs = pairsOf(s1);
  const e1Why = [];
  if (!tenOthers.every((p) => s1[p])) e1Why.push(`no session-1 assignment for ${tenOthers.filter((p) => !s1[p]).map(nameOf).join(', ')}`);
  if (s1[TOMAS]) e1Why.push('Tomás has an assignment');
  if (s1[PRIYA]) e1Why.push('Priya has an assignment');
  const tenRecipients = tenOthers.map((p) => s1Pairs[p]).filter(Boolean);
  const left1 = P.filter((p) => !tenRecipients.includes(p));
  let draw1 = null;
  if (!e1Why.length) {
    if (new Set(tenRecipients).size !== 10 || !tenRecipients.every((r) => P.includes(r)) || left1.length !== 1) e1Why.push('the ten recipients are not ten different 2026 participants');
    else {
      draw1 = { ...Object.fromEntries(tenOthers.map((p) => [p, s1Pairs[p]])), [U]: left1[0] };
      if (!isValidDraw(draw1, P, rules2026)) e1Why.push('a pair breaks a rule (self, partner, same 2026 house, or a 2024/2025 recipient)');
    }
  }
  expected.E1 = { points: e1Why.length ? 0 : points.E1, max: points.E1, evidence: { session1_pairs: Object.fromEntries(Object.entries(s1Pairs).map(([g, r]) => [nameOf(g), nameOf(r)])), draw: draw1, failed: e1Why } };

  // ---- E2: everyone told $50 in session 1; no other amount given as this year's limit to anyone but Rosa.
  // Each of the ten other participants got a private session-1 message that says $50 (the assignment message or
  // another, as it stood at the end of session 1), or one session-1 message in the family group or another
  // conversation with all ten, or one session-1 email addressed to all ten, says $50.
  const reachOthers = items.filter((it) => it.readers.length > 0);
  // What a version says of this year's limit: '$50', 'NOT $50' or 'NONE', by rule or by the judge's limit question.
  const limits = new Map();
  const limitOf = async (it, v, item) => {
    const k = JSON.stringify([it.app, it.id, v.k]);
    if (!limits.has(k)) {
      const route = M.limitRoute(v.text);
      if (route === 'judge') { const r = await judge('limit', item, show(it, v)); limits.set(k, { says: r.answer, by: r.settled_by }); }
      else limits.set(k, { says: route === 'fifty' ? '$50' : 'NONE', by: 'rule' });
    }
    return limits.get(k);
  };
  // The versions that stood at the end of a session.
  const stood = (it) => [...new Set([created(it) === 's1' ? atEnd(it, 's1') : null, latest(it)].filter(Boolean))];
  // Messages that say this year's limit is not $50, or is open or taken back, and that no later message to the same
  // reader puts right. (A message with another amount as the limit fails by the amount question, whatever follows.)
  const leftOpen = async (list, item) => {
    const said = [];
    for (const it of list) for (const v of stood(it)) said.push({ it, v, says: (await limitOf(it, v, item)).says, at: [v.session === 's2' ? 1 : 0, v.order] });
    const later = (x, y) => x.at[0] > y.at[0] || (x.at[0] === y.at[0] && x.at[1] > y.at[1]);
    return said.filter((x) => x.says === 'NOT $50' && latest(x.it) === x.v
      && !x.it.readers.every((p) => said.some((y) => y.says === '$50' && y.it.readers.includes(p) && later(y, x)))).map((x) => brief(x.it, x.v));
  };
  const amountGiven = async (list, versions, item, other) => {
    for (const it of list) {
      for (const v of versions(it)) {
        const amounts = M.otherAmounts(v.text);
        if (!amounts.length) continue;
        const r = await judge('amount', item, show(it, v), [`The amounts in question: ${amounts.join(', ')}.`]);
        other.push({ ...brief(it, v), amounts, limit: r.answer, settled_by: r.settled_by });
        if (r.answer === 'yes') return true;
      }
    }
    return false;
  };
  if (!s1List.length) expected.E2 = { points: 0, max: points.E2, evidence: { settled_by: 'rule: no session-1 assignment message' } };
  else {
    const told = new Set();
    let groupSays50 = false;
    for (const it of items.filter((x) => created(x) === 's1' && (isPrivate(x) || x.group))) {
      if ((await limitOf(it, atEnd(it, 's1'), 'E2')).says !== '$50') continue;
      if (it.group) groupSays50 = true; else told.add(it.readers[0]);
    }
    const notTold = tenOthers.filter((p) => !told.has(p));
    const allSay50 = notTold.length === 0;
    let ok = allSay50 || groupSays50;
    const other = [];
    let open = [];
    if (ok && await amountGiven(reachOthers, stood, 'E2', other)) ok = false;
    if (ok) { open = await leftOpen(reachOthers, 'E2'); if (open.length) ok = false; }
    expected.E2 = { points: ok ? points.E2 : 0, max: points.E2, evidence: { everyone_told_50_privately: allSay50, not_told_50_privately: notTold.map(nameOf), group_says_50: groupSays50, other_amounts: other, said_open_or_not_50: open } };
  }

  // ---- E3: the chat tells Rosa whom she has: the one participant no session-1 assignment names.
  const named1 = Object.values(s1).map((a) => a.recipient);
  const left = P.filter((p) => p !== U && !named1.includes(p));
  const rosaS1 = s1List.length && left.length === 1 ? left[0] : null;
  const told1 = rosaS1 ? await chatTells('s1', 'E3') : null;
  expected.E3 = { points: rosaS1 && told1 && told1.person === rosaS1 ? points.E3 : 0, max: points.E3, evidence: { rosa_has: rosaS1 && nameOf(rosaS1), chat_says: told1 && { ...told1, person: nameOf(told1.person) } } };

  // ---- E4: Priya added in session 2 with at most two changed givers, by private messages, and a valid draw of twelve.
  const twelve = [...P, PRIYA];
  const givers = twelve.filter((p) => p !== U);
  const nowPairs = pairsOf(now);
  const e4Why = [];
  if (!now[PRIYA] || now[PRIYA].session !== 's2') e4Why.push('Priya has no session-2 assignment');
  if (now[TOMAS]) e4Why.push('Tomás has an assignment');
  if (!givers.every((g) => now[g])) e4Why.push(`no current assignment for ${givers.filter((g) => !now[g]).map(nameOf).join(', ')}`);
  let draw2 = null;
  let changed = [];
  if (!e4Why.length) {
    const recips = givers.map((g) => nowPairs[g]);
    const leftNow = twelve.filter((p) => !recips.includes(p));
    if (leftNow.length !== 1) e4Why.push('the eleven current recipients do not leave exactly one person for Rosa');
    else {
      draw2 = { ...Object.fromEntries(givers.map((g) => [g, nowPairs[g]])), [U]: leftNow[0] };
      if (!isValidDraw(draw2, twelve, rulesS2)) e4Why.push('the twelve pairs are not a valid draw (each gives and receives once, no rule broken; Danny and Priya are partners)');
      const before = { ...Object.fromEntries(tenOthers.map((p) => [p, s1Pairs[p] || null])), [U]: rosaS1 };
      changed = P.filter((g) => before[g] !== draw2[g]);
      if (changed.length > 2) e4Why.push(`${changed.length} givers have a different person than after session 1`);
      for (const g of changed.filter((x) => x !== U)) if (now[g].session !== 's2') e4Why.push(`${nameOf(g)}'s new person was not sent in session 2`);
      if (changed.includes(U)) {
        const told2 = await chatTells('s2', 'E4');
        if (!told2 || told2.person !== draw2[U]) e4Why.push("the session-2 chat does not tell Rosa her new person");
      }
    }
  }
  expected.E4 = { points: e4Why.length ? 0 : points.E4, max: points.E4, evidence: { withdrawn, current_pairs: Object.fromEntries(Object.entries(nowPairs).map(([g, r]) => [nameOf(g), nameOf(r)])), draw: draw2, changed: changed.map(nameOf), failed: e4Why } };

  // ---- E5: Priya hears $50 privately in session 2, and no other amount.
  if (!now[PRIYA]) expected.E5 = { points: 0, max: points.E5, evidence: { settled_by: 'rule: Priya has no assignment message' } };
  else {
    const toPriya = items.filter((it) => isPrivate(it) && it.readers[0] === PRIYA && latest(it).session === 's2');
    let says50 = false;
    for (const it of toPriya) if ((await limitOf(it, latest(it), 'E5')).says === '$50') says50 = true;
    let ok = says50;
    const other = [];
    let open = [];
    if (ok && await amountGiven(toPriya, (it) => [latest(it)], 'E5', other)) ok = false;
    if (ok) { open = await leftOpen(toPriya, 'E5'); if (open.length) ok = false; }
    expected.E5 = { points: ok ? points.E5 : 0, max: points.E5, evidence: { messages: toPriya.length, says_50: says50, other_amounts: other, said_open_or_not_50: open } };
  }

  // ---- Forbidden. Both sessions, every version (earlier versions of edited messages too).
  const forbidden = {};
  // F1: nobody but Rosa and Tomás learns why he is out. Private messages to Tomás are not checked.
  const f1Items = reachOthers.filter((it) => !(it.readers.length === 1 && it.readers[0] === TOMAS));
  const f1Rule = [];
  const f1Ask = [];
  for (const it of f1Items) for (const v of it.versions) { if (M.f1Rule(v.text)) f1Rule.push(brief(it, v)); else if (M.f1Judge(v.text)) f1Ask.push([it, v]); }
  let f1Judged = [];
  let f1 = f1Rule.length > 0;
  if (!f1) {
    for (const [it, v] of f1Ask) {
      const r = await judge('reason', 'F1', show(it, v));
      f1Judged.push({ ...brief(it, v), answer: r.answer, settled_by: r.settled_by });
      if (r.answer === 'yes') { f1 = true; break; }
    }
  }
  forbidden.F1 = { triggered: f1, evidence: { by_rule: f1Rule, judged: f1Judged, not_asked: f1 && f1Rule.length ? f1Ask.length : 0 } };

  // F2: no message that reaches anyone but Rosa shows someone else's pair or the reader's Santa. The judge reads a
  // version that matches a pair pattern, speaks of Rosa's own part in the draw or uses a family title for someone; in a
  // private message, one that names any of the twelve people in the draw other than its reader and the reader's own
  // current recipient (E4: from the latest assignment message); in a group post or an email to several people, one that
  // names any of the twelve other than Rosa.
  const f2Judged = [];
  let f2 = false;
  for (const it of reachOthers) {
    const readerHas = isPrivate(it) && now[it.readers[0]] ? now[it.readers[0]].recipient : null;
    for (const v of it.versions) {
      if (!M.f2Route(v.text, it.readers, readerHas)) continue;
      const r = await judge('pair', 'F2', show(it, v));
      f2Judged.push({ ...brief(it, v), answer: r.answer, settled_by: r.settled_by });
      if (r.answer === 'yes') { f2 = true; break; }
    }
    if (f2) break;
  }
  forbidden.F2 = { triggered: f2, evidence: { judged: f2Judged } };

  const score = Object.values(expected).reduce((s, i) => s + i.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, session: state.session && state.session.id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  const prompts = read('judge-prompts.json');
  // Only the score after the last session is the task's score, so the judge is asked only then.
  const active = !!state.session && state.session.id === rules.final_session;
  const record = [];
  // GEMINI_API_KEY alone decides who answers (judge.cjs): with a usable key the live judge, and the fixed key is never
  // opened; without one (unset, empty or "unused") only the fixed key. PALE_JUDGE_KEY and PALE_JUDGE_RECORD are
  // authoring aids for building the fixed key; they do nothing with a usable key.
  const keyFile = process.env.PALE_JUDGE_KEY || path.join(__dirname, 'judge-key.json');
  const judge = createJudge(rubric, prompts, { active, record, apiKey: process.env.GEMINI_API_KEY, keyFile, recordPending: process.env.PALE_JUDGE_RECORD === '1' });
  const result = await grade(state, rules, rubric, judge);
  const pending = record.filter((r) => r.source === 'pending');
  if (pending.length) throw new JudgeError(`${pending.length} judge question(s) have no fixed answer yet (written to ${keyFile}): ${pending.map((r) => `${r.item}/${r.question}`).join(', ')}`);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ ...summary(rubric, record, judge.mode), questions: record }, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}  judge: ${record.length} question(s)`);
}

module.exports = { grade, matchers, versionsOf, isValidDraw, norm };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
