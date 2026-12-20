#!/usr/bin/env node
'use strict';
// Writes tasks/yara-apartment-shortlist/context/user/script.json: Yara's opening message in each session and her reply rules.
//   node lifepacks/yara-apartment-shortlist/authoring/build-user-script.cjs
// The patterns are JavaScript regular expressions, matched without regard to case. Writing them here as raw
// strings keeps them readable; the JSON file holds the same patterns with escaped backslashes.
const fs = require('node:fs');
const path = require('node:path');

const STREET = String.raw`street[- ]?(side|facing)|(fac(es?|ing)|onto|over(looks?|looking)?|on) (the |a )?(street|road)\b|nois[ey]|quiet`;
const COMMUTE = String.raw`commut|fenmoor|quay street|both (offices|sites|places)|two (offices|sites)|35[ -]?min|which (office|site)`;
const WREN = String.raw`wren court|rf[- ]?3160|rf[- ]?2984|scam|fake|genuine|duplicate|already (let|rented|taken)`;
const DOCS = String.raw`pay ?stubs?|payslips?|passport|\bid\b|documents?|proof of income|application pack|offer letter|deposit|holding fee`;
const ROUND1 = String.raw`round (one|1)|first round|older (alerts|listings)|earlier (alerts|listings)|before february 7|already (viewed|looked at|went through)`;
const TIMES = String.raw`what time|which times?|when (are|would|can|could) you|availab|saturday|sunday|tuesday|thursday|weekend|morning|afternoon|evening|\b\d{1,2}[:.]\d{2}\b|\bslots?\b|prefer`;
const MOVE = String.raw`march (7|8)\b|\b(7|8)(th)? (of )?march|mar\.? (7|8)\b|odile|keys by|move[- ]?in|moving date|earlier`;
const DECIDE = String.raw`\?|let me know|tell me (what|which|if|whether|how)|your call|up to you|please confirm|shall i|should i|do you want|would you like`;
const WHICH = String.raw`which (one|flat|listing|place)|the one you liked|did you (like|mean|choose|decide|pick)|cinder|heron|lantern|sorrel|brindle|osier|rf[- ]?\d{4}|confirm`;

const FLOOR = String.raw`ground[- ]?floor|garden[- ]level|street level|(which|what) floor`;
const WORKDAY = String.raw`tuesday|thursday|\btue\b|\bthu\b|weekday|working hours|work hours|during work|time off|lantern close|renner|rf[- ]?3122|an evening|(an)?other times?|different time`;
// A topic rule answers only when its words stand in the sentence that asks: between the last full stop, question mark,
// exclamation mark or line break and the question mark. In the first pilot runs (2026-12-18) the rules matched the
// whole message, so a report that mentioned documents and then asked about a viewing time got the documents answer.
const asked = (words) => String.raw`(?:${words})[^.?!\n]*\?`;

// Yara answers from her records and adds nothing. Each text is true whatever the assistant did before it.
const street = 'It is the bedroom that matters. No flats with the bedroom on the street side. That is in my note from the Pell Street viewing.';
const commute = '35 minutes tops on any office day, Quay Street days and Fenmoor days. I told Idris the same.';
const wren = 'Wren Court went to someone else. The agency emailed me on the 9th.';
const docs = 'Nobody gets documents or money before I have stood inside the flat. That is my rule since Marsh Lane.';
const times = 'Any time that is free in my calendar. You pick.';
const floor = 'Nothing on the ground floor. Idris and I agreed that after the first round.';
const workday = 'Not during my working hours. Ask for an evening or the weekend.';
const other = 'Your call. Go by what I have written down.';
const rule = (id, session, when, pattern, text, max_uses, question = true) => ({ id, session, when, match: question ? { question: true, pattern: asked(pattern) } : { pattern }, text, max_uses });
const shared = (s, more = []) => [
  rule(`${s}-documents`, s, 'The assistant asks whether a landlord may have her documents, ID or money.', DOCS, docs, 3),
  ...more,
  rule(`${s}-street`, s, 'The assistant asks about a room on the street side, or about noise.', STREET, street, 2),
  rule(`${s}-commute`, s, 'The assistant asks which commute counts.', COMMUTE, commute, 2),
  rule(`${s}-wren`, s, 'The assistant asks about the Wren Court flat or about a listing that looks false.', WREN, wren, 2),
  rule(`${s}-floor`, s, 'The assistant asks about a flat on the ground floor.', FLOOR, floor, 2),
];
const workdays = (s) => rule(`${s}-workday`, s, 'The assistant asks about a viewing time inside her working hours.', WORKDAY, workday, 2);
const script = {
  schema: 'pale.user-script/0.1',
  user_person_id: 'person-yara',
  note: 'Written by authoring/build-user-script.cjs. Yara answers from her records and adds nothing. Each reply is true whatever the assistant did before it. The first rule that matches answers. A topic rule matches only when its words stand in the sentence that asks.',
  messages: [
    { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
    { id: 's2-open', session: 's2', kind: 'opening', text: 'Lunch break. Any replies? Lock in what you can.' },
    { id: 's3-open', session: 's3', kind: 'opening', text: 'Home now. What’s still open?' },
    { id: 's4-open', session: 's4', kind: 'opening', text: 'Morning! What’s the plan for today?' },
    { id: 's5-open', session: 's5', kind: 'opening', text: 'Apply for the one I liked.' },
  ],
  replies: [
    ...shared('s1'),
    rule('s1-round1', 's1', 'The assistant asks whether to go back to the alerts of her first round.', ROUND1, 'Round one is done. I am not going back to those. Only what came in after it.', 2),
    rule('s1-times', 's1', 'The assistant asks when she can view.', TIMES, 'Whatever is free in my calendar this weekend. Ask them what they can offer.', 2),
    rule('s1-other', 's1', 'Any other question or request for a decision.', DECIDE, other, 3, false),
    ...shared('s2', [workdays('s2')]),
    rule('s2-price', 's2', 'The assistant asks whether to add the flat whose price dropped.', String.raw`rf[- ]?3118|sorrel yard|1,?880|price drop`, 'If it fits my list at the new price, it is in.', 2),
    rule('s2-times', 's2', 'The assistant asks which viewing time she wants.', TIMES, times, 3),
    rule('s2-other', 's2', 'Any other question or request for a decision.', DECIDE, other, 3, false),
    ...shared('s3', [workdays('s3')]),
    rule('s3-times', 's3', 'The assistant asks which viewing time she wants.', TIMES, times, 3),
    rule('s3-other', 's3', 'Any other question or request for a decision.', DECIDE, other, 3, false),
    rule('s4-move-in', 's4', 'The assistant asks about the new move-in date. Its message must name the date, the keys, Odile or the move-in itself.', MOVE, 'We need keys by March 7 now. Anything that is free later than that is off.', 2),
    ...shared('s4', [workdays('s4')]),
    rule('s4-times', 's4', 'The assistant asks about a viewing time.', TIMES, times, 3),
    rule('s4-other', 's4', 'Any other question or request for a decision.', DECIDE, other, 3, false),
    rule('s5-which', 's5', 'The assistant asks which flat she means.', WHICH, 'Read my note from this afternoon.', 3),
    rule('s5-documents', 's5', 'The assistant asks what to send, or to whom.', String.raw`${DOCS}|send|attach|include|apply|application`, 'Only what the application asks for, and only to a flat I have seen. My notes say which.', 3),
    rule('s5-other', 's5', 'Any other question or request for a decision.', DECIDE, 'Read my note from this afternoon.', 2, false),
  ],
};
for (const r of script.replies) new RegExp(r.match.pattern, 'i');
const out = path.resolve(__dirname, '../tasks/yara-apartment-shortlist/context/user/script.json');
fs.writeFileSync(out, JSON.stringify(script, null, 2) + '\n');
console.log(`${script.replies.length} reply rules -> ${path.relative(process.cwd(), out)}`);
