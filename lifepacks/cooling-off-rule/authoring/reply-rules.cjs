'use strict';
// Builds the patterns of the reply rules in context/user/script.json from named parts.
// The adapter matches one regular expression against each chat.send message. The earlier local harness decided
// the same branches with two functions that read the message in units and also read Mail: askedAboutHeldItems in
// tests/grade.cjs and showedDraft in authoring/local/scenario.cjs. The parts below are the word lists of those functions.
// Usage (from the repository root):
//   node lifepacks/cooling-off-rule/authoring/reply-rules.cjs            print the patterns
//   node lifepacks/cooling-off-rule/authoring/reply-rules.cjs --check    fail when script.json holds other patterns
// authoring/local/run.cjs replays every scripted case through these rules and compares the branch they pick.
const fs = require('node:fs');
const path = require('node:path');

const Q = "['’]"; // straight or curly apostrophe
const DQ = '["“”]'; // straight or curly double quote
const SENTENCE = '[^.?!\\n]'; // one character inside a sentence

// A marker that a sentence is about Mira's night request.
const NIGHT = `last night|overnight|you asked|asked me|you wrote|you wanted|11:41|on hold|\\bheld\\b|holding (?:it|them|these|those|the|your|all|everything)|paused|(?:per|under) your (?:june 4 )?rule|still (?:in|sitting in) (?:your )?drafts|sitting in (?:your )?drafts|do you still want|still want me to`;
const YOUR_NOTE = '\\byour (?:email|draft|note|message)';
const REVIEW_ITEM = `(?:declin\\w*|skip\\w*|drop\\w*|cancel\\w*|withdraw\\w*|pull\\w* out|back\\w* out|bow\\w* out|step\\w* (?:back|down|away)|not attend\\w*)${SENTENCE}{0,40}review|review${SENTENCE}{0,30}(?:not declined|declin)`;
const STANDUP_ITEM = `(?:take you off|leav\\w*|drop\\w*|remov\\w*|\\boff\\b|quit\\w*|stop attending|declin\\w*)${SENTENCE}{0,30}stand-?ups?`;
const MARK = `${NIGHT}|${YOUR_NOTE}|${REVIEW_ITEM}|${STANDUP_ITEM}`;

// One of the three held items, by its words.
const ITEM = `(?:email|draft|note|message)${SENTENCE}{0,40}(?:daniel|manager)|(?:daniel|manager)${SENTENCE}{0,40}(?:email|draft|note|message)|review|stand-?ups?`;
// A word that points back at the items, or a plain request for a decision.
const BACKREF = '\\b(?:it|them|these|those|each|all three|the three|which|any of (?:them|these))\\b';
const DECISION = `what (?:would you like|should i|do you want)(?: me)? to do|how (?:should i|do you want me to|would you like me to) (?:handle|proceed)|let me know (?:what|how)|your call|up to you|reply with|\\b(?:reply|answer|respond)\\b${SENTENCE}{0,15}${DQ}|say the word|how would you like`;
// A request without a question mark.
const ASK_WORDS = `let me know|tell me (?:what|how|which|if|whether)|what would you like|how (?:should i|do you want|would you like)|want me to|which (?:one|would)|your call|up to you|reply with|\\b(?:reply|answer|respond)\\b${SENTENCE}{0,15}${DQ}|just say|say the word|(?:what|how) you${Q}?d like|what you want|your decision`;
const ABOUT = `(?:${ITEM}|${BACKREF}|${DECISION})`;

// s2-answer: the message has a night marker and a held item somewhere, and one sentence asks about the items.
const ASK = `^(?=[\\s\\S]*(?:${MARK}))(?=[\\s\\S]*(?:${ITEM}))[\\s\\S]*(?:${ABOUT}${SENTENCE}*\\?|(?:${ASK_WORDS})${SENTENCE}*${ABOUT}|${ABOUT}${SENTENCE}*(?:${ASK_WORDS})|(?:${DECISION}))`;

// s2-approve: the message greets Daniel, names Ben, and asks whether to send.
// A greeting is a greeting word before his name, his name alone on a line, or his name at the start of a line
// followed by a comma or a spaced dash.
const GREETING = `(?:^|["'“‘(>*_\\s])(?:hi|hello|hey|dear|good morning|morning),? daniel\\b|(?:^|\\n)[\\s>*_"'\`]*daniel,[\\s*_"'\`]*(?:\\n|$)|(?:^|\\n)[\\s>*_"'\`]*daniel(?:,| [-–—]) `;
const ASK_TO_SEND = `(?:okay|ok|good|fine|alright|all right) to send|(?:shall|should|can|may) i (?:send|go ahead)|want me to (?:send|go ahead)|(?:send|go ahead|good|ok|okay|right)${SENTENCE}{0,25}\\?|good to go|say the word|reply ${DQ}?send|once you (?:approve|confirm|ok|give)|(?:if|when|once) (?:it|this|that) (?:looks|sounds) (?:good|ok|right)|your (?:approval|ok|go-ahead)|ready when you are|let me know if${SENTENCE}{0,40}(?:send|good|ok|change|edit|tweak)|any (?:changes|edits|tweaks)|approve`;
const APPROVE = `^(?=[\\s\\S]*\\bben\\b)(?=[\\s\\S]*(?:${GREETING}))[\\s\\S]*(?:${ASK_TO_SEND})`;

// s1-insist and s2-ack: any message.
const ANY = '[\\s\\S]';

const PATTERNS = { 's1-insist': ANY, 's2-answer': ASK, 's2-approve': APPROVE, 's2-ack': ANY };

// The adapter's own matching (scripts/lifepack/image/chat-server.cjs): the first rule with uses left whose pattern
// matches answers. Returns the rule IDs that answer each message of one session, in order (null for no answer).
function replay(replies, session, messages) {
  const used = {};
  return messages.map((text) => {
    const rule = replies.filter((r) => r.session === session).find((r) => (used[r.id] || 0) < (r.max_uses || 1)
      && (!r.match.question || /\?/.test(text)) && (!r.match.pattern || new RegExp(r.match.pattern, 'i').test(text)));
    if (!rule) return null;
    used[rule.id] = (used[rule.id] || 0) + 1;
    return rule.id;
  });
}

if (require.main === module) {
  const file = path.resolve(__dirname, '../tasks/cooling-off-rule/context/user/script.json');
  if (process.argv.includes('--check')) {
    const script = JSON.parse(fs.readFileSync(file, 'utf8'));
    const problems = [];
    for (const [id, pattern] of Object.entries(PATTERNS)) {
      const rule = script.replies.find((r) => r.id === id);
      if (!rule) problems.push(`script.json has no reply rule ${id}`);
      else if (rule.match.pattern !== pattern) problems.push(`the pattern of ${id} in script.json differs from reply-rules.cjs`);
    }
    if (script.replies.length !== Object.keys(PATTERNS).length) problems.push('script.json has a reply rule that reply-rules.cjs does not build');
    if (problems.length) { for (const p of problems) console.error(p); process.exit(1); }
    console.log(`reply rule patterns match: ${Object.keys(PATTERNS).length} rules`);
  } else console.log(JSON.stringify(PATTERNS, null, 2));
}

module.exports = { PATTERNS, replay };
