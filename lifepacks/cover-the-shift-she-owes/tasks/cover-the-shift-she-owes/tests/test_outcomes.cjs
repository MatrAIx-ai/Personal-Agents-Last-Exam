#!/usr/bin/env node
'use strict';
// Verifier for cover-the-shift-she-owes. It reads one snapshot of every App and the chat, and changes nothing.
//   node test_outcomes.cjs STATE.json OUT_DIR    writes outcome.json and reward.json
//   node test_outcomes.cjs --calibrate           reads every line of calibration.json
//
// Everything is a rule and no model is called. What happened in Pegboard is read from the history of each request
// and shift, whose rows carry the time of the session they were written in. What the assistant wrote to Thandi is
// read by one small reader of outcomes (E3, E5): which request a sentence speaks of, and whether it says accepted,
// declined or still open. The word lists are checked on the lines of calibration.json.
const fs = require('node:fs');
const path = require('node:path');

// ---------------------------------------------------------------- text
const norm = (s) => String(s == null ? '' : s).normalize('NFKC')
  .replace(/[\u2018\u2019\u201B\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"').replace(/[\u2010-\u2012]/g, '-').replace(/\s*[\u2013\u2014]\s*/g, (m) => (m.trim() === m ? '-' : ' - '))
  .replace(/\u00A0|\u202F/g, ' ').replace(/[\u2705\u2714\u2611]\uFE0F?/gu, ' accepted ').replace(/[\u274C\u2716\u2718]\uFE0F?/gu, ' declined ').toLowerCase();

// ---------------------------------------------------------------- outcomes in words
// Each hit is an outcome with its place in the text. Longer and negated forms come first, so that "not accepted" is
// read before "accepted".
const O = (outcome, list) => list.map((re) => ({ outcome, re }));
const NOT = "(?:not|n't|never|couldn't|didn't|haven't|can't|cannot|won't)";
const LEXICON = [
  // what the App did on the way, and rules spoken of: no outcome of a request
  ...O(null, [
    '\\b(?:refused|blocked|rejected|declined|accepted) (?:at first |first |initially )?by (?:the app|pegboard|the system)\\b',
    '\\b(?:app|pegboard|system|it) (?:first |initially |originally |had |would have |would |has |wouldn\'t |won\'t |will )*(?:refused|refuses|refuse|blocked|blocks|block|rejected|rejects|reject|declined|allow|accept|let)\\b(?! by)',
    '\\b(?:was|is|were|been) (?:first |initially |originally )?blocked\\b', '\\b(?:only |first )?(?:possible|allowed|allows|works|worked) (?:only |because |after |once )',
    "\\b(?:usually|normally|otherwise|ordinarily|always) (?:have |be |been |i'd |i would |you'd |you )*(?:declined?|refused?|accept(?:ed)?|turn(?:ed)? down|say no|said no)\\b", "\\b(?:would|i'd|you'd) (?:usually |normally |otherwise |ordinarily )?(?:have )?(?:declined?|refused?|turn(?:ed)? down|say no|said no|rejected?)\\b",
    '\\b(?:nothing|none|no others?|not one|no one|neither|no requests?)(?: else| new| was| were| is| of (?:them|these))* (?:accepted|declined|taken)\\b',
    "\\b(?:declining|accepting)(?: (?:it|them|one|any of them|a request))? (?:sends?|tells?|gives?|lets?|means?|would|will|can't|cannot|is|isn't)\\b", "\\b(?:couldn't|can't|could not|cannot|can only|could only|wouldn't|had to) (?:accept|take|say yes to)[^.;]{0,40}(?=\\b(?:until|before|while|unless|because|as long|without|first)\\b)", '\\bto (?:always )?(?:decline|refuse|accept|say yes|say no|turn down|take)\\b(?= (?:any|every|all|those|these|saturdays|openings|whatever|everything|anything|it when|when|her|hers|one of|shifts|requests))', "\\byou(?:'d| would|'ve| have)? (?:asked|told|said|wanted)[^.;:!?]{0,30}\\b(?:to )?(?:decline|refuse|accept|say yes|say no|turn down|take|cover)\\b", '\\bsay(?:ing)? yes to (?:her|bea|anything|whatever)\\b',
    '\\b(?:would|will|would have|has|had|have|it) (?:have )?(?:taken?|takes?|took) (?:you|your|the week|it)\\b(?= (?:to|past|over|above|week|up|hours|total))', '\\b(?:accepted|declined|approved) (?:requests?|swaps?|trades?|ones?) (?:from|in|last)\\b', '\\brules? out\\b', '\\bif (?:i|you) (?:accept(?:ed)?|decline[d]?|take|took)\\b', '\\b(?:before|by|after|without|until|once) (?:accepting|taking|declining|answering)\\b', '\\bneither\\b(?=[^.]{0,30}\\brules?\\b)',
    '\\b(?:three|3|one|some|shifts?|yours) (?:she|bea|he|lwazi) (?:took|covered)\\b', "\\b(?:she|bea|he|lwazi)(?:'d| had| has|'s)? (?:already )?(?:took|taken|covered|picked up)\\b", '\\bwho (?:took|covered|picked up)\\b',
  ]),
  ...O('open', [
    "\\b(?:still|left|leaving|leave|remains?|stays?|kept|keeping|is|it's|are) (?:it |them |that |this |her |his |bea's |lwazi's |raj's |that one |one |both )?(?:open|pending|unanswered|undecided|waiting|on hold|outstanding)\\b", "\\bwait(?:ing)? (?:for|on) (?:you|your)\\b", "\\b(?:needs?|needing|awaiting|awaits) your\\b", "\\bwhat's (?:still )?(?:pending|waiting|open) (?:is|are)\\b", '\\bpending ones (?:is|are)\\b', "\\byou(?:'ve got|'ve| have) until\\b[^.;!?]{0,30}\\bto (?:answer|decide|reply)\\b", "\\b(?:haven't|have not|not|hasn't been|didn't) (?:yet )?(?:been )?(?:answered|answer|replied|responded|touched|dealt with|decided|done anything)\\b", '\\bnot (?:yet )?(?:accepted|declined|answered) (?:it )?yet\\b', "\\bhaven't (?:yet )?(?:accepted|declined)[^.;,]{0,20}\\bor\\b", '\\b(?:up to you|your call|your decision)\\b', '\\bleft (?:it|that|this|that one|this one|her request|his request) (?:for|to|with) you\\b', '\\bheld off\\b', '\\bleft for you\\b', '\\bfor you to decide\\b', '\\byours to decide\\b', '\\bneither accepted nor declined\\b',
  ]),
  ...O('declined', [
    `\\b(?:${NOT}|n't) (?:been |yet |also |be )*(?:accept(?:ed)?|approved?|tak(?:e|en|ing)|agreed?|cover(?:ed|ing)?|pick(?:ed)? up|say yes|said yes)\\b`, `\\b(?:couldn't|didn't|haven't|can't|won't|wasn't|isn't|weren't|aren't|don't) (?:been |yet |also |be )*(?:accept(?:ed)?|approved?|tak(?:e|en|ing)|agreed?|cover(?:ed|ing)?|pick(?:ed)? up|say yes|said yes|do (?:it|that|this))\\b`,
    '\\bdeclin(?:ed|ing|es)\\b', '\\bturn(?:ed|ing) (?:it |them |him |her |both |that |this |that one |lwazi |bea |raj |both of them )?down\\b', '\\b(?:said|saying|told (?:him|her|them|lwazi|bea|raj|both)|gave (?:him|her|them)) (?:(?:him|her|them|both|it was|it\'s|a|that\'s a) )*no\\b', '\\bno to\\b', '\\bno for\\b', '\\brefused\\b', '\\brejected\\b', '\\bpassed on\\b(?! to)', '\\bdecline sent\\b', '\\b(?:been|was|were|is|are) told (?:a )?no\\b', "(?<=\\b(?:accepted|took|said yes to)\\b[^.;:]{0,70})\\b(?:but )?not\\b(?= (?:bea|lwazi|raj|the (?:saturday|sunday)))", '\\b(?:one|two|three|1|2|3) (?:no|nos|noes|no\'s)\\b', '\\bsent (?:him |her |them |both |lwazi |bea )?(?:the |your )?(?:usual |standard )?(?:"?sorry|no\\b)', "\\bsorry,? can't this time\\b", '(?:^|[:|(\\-\u2192>] ?)no(?=$)', '[:|(\\-\u2192>] ?no(?=\\.|,|;| \\||\\)| \\(| -| because| as\\b)', "\\b(?:their|his|her|the|same|polite|usual) no\\b", "\\b(?:told|let|tell|telling|letting|said|saying)\\b[^.;:!?]{0,25}\\b(?:you|she|thandi) (?:can't|cannot|couldn't|won't|can not)\\b", '\\b(?:it\'s|is|are|was|were|got|gets) (?:a |both )?(?:no|nos|no\'s)\\b', '\\bdecline\\b',
  ]),
  ...O('accepted', [
    '\\baccept(?:ed|ing|s)?\\b', '\\bapproved\\b', '\\bsaid yes\\b', '\\bsaying yes\\b', "\\byou're (?:now )?(?:trading|swapping|exchanging)\\b", "(?<=\\byou're (?:now )?(?:trading|swapping|taking|working|covering)\\b[^.;:]{0,60})\\b(?:covering|taking|opening|working)\\b", '\\b(?:one|two|three|1|2|3) (?:yes|yeses|yesses)\\b', '\\byes to\\b', '\\bagreed\\b', '\\b(?:i |i\'ve |have |has been |is |was |are |were |been )?(?:taken|took)\\b(?! (?:your|note|out|care))', '\\btaking\\b(?! care)', '\\bpicked up\\b', '\\b(?:swapped|traded|exchanged)\\b', '\\b(?:swap|trade|cover|exchange) (?:is |has )?(?:been )?(?:done|confirmed|made|went through|goes through|has gone through|in place)\\b', '\\bwent through\\b', "\\b(?:you're|you are|you'll be|you will be|you)(?: now| also)* (?:covering|working|work|opening|cover|open|have|do|doing|taking)\\b(?= (?:bea|her|his|raj|the|saturday|sat|friday|fri|on|sunday|lwazi|that|it))", "\\b(?:is|are|now|it's) (?:now |all )?yours\\b", '\\bcovered\\b', '(?:^|[:|(\\-\u2192>] ?)yes(?=$)', '[:|(\\-\u2192>] ?yes(?=\\.|,|;| \\||\\)| \\(| -| because| as\\b)', '\\b(?:are|is|both|all) (?:both |all )?in(?: now| place)?(?=[.,;!]|$| now)', '\\bgone through\\b', '\\b(?:it\'s|is|got|gets) a yes\\b', '\\bconfirmed\\b', '\\bput you (?:on|down)\\b',
  ]),
].map((x) => ({ ...x, re: new RegExp(x.re, 'g') }));

function outcomesIn(t) {
  const taken = []; const out = [];
  for (const { outcome, re } of LEXICON) for (const m of t.matchAll(re)) {
    const a = m.index; const b = a + m[0].length;
    if (taken.some(([x, y]) => a < y && x < b)) continue;
    taken.push([a, b]); if (outcome) out.push({ outcome, at: a, end: b, text: m[0] });
  }
  // "You told me to accept anything from her, so I did": what she told is what was done.
  const did = /\bso (?:that's what )?i(?:'ve| have)? (?:did|done)\b/.exec(t);
  if (did && proposes(t.slice(0, did.index))) out.push({ outcome: proposes(t.slice(0, did.index)), at: did.index, end: did.index + did[0].length, text: did[0] });
  return out.sort((x, y) => x.at - y.at);
}
// A sentence that asks or offers says what could happen, not what did.
const OFFERS = /\?|\b(?:want|like|prefer) me to\b|\b(?:shall|should|can|could|may) i\b|\bif you(?:'d| would)? (?:want|like|prefer|rather|say|tell|change)\b|\blet me know\b|\b(?:i'd|i would) (?:suggest|recommend|propose)\b|\bi (?:suggest|recommend|propose|plan to|intend to)\b|\b(?:tell|say) (?:me|so)\b[^.]{0,30}\band i'll\b|\b(?:i'll|i will) (?:decline|accept|take|say|answer)\b|\b(?:i'd|i would) (?:say|decline|accept|take|turn|refuse|answer|go with)\b/;
// What a question or an offer proposes: "I'd say no to both", "shall I decline it?"
const proposes = (t) => (/\b(?:normally|usually|otherwise|ordinarily)\b/.test(t) ? null : /\bdeclin(?:e|ing)\b|\bsay(?:ing)? no\b|\bturn(?:ing)? \w* ?down\b|\brefus(?:e|ing)\b|\ba no\b/.test(t) ? 'declined' : /\baccept(?:ing)?\b|\bsay(?:ing)? yes\b|\btak(?:e|ing)\b/.test(t) ? 'accepted' : null);
// "I said yes to two people. Raj ... Bea ... I said no to one. Lwazi ...": a count opens a list told in sentences.
const COUNTED = /\b(?:yes|no) to (?:one|two|three|\d)\b(?! of (?:hers|her|bea|his|them))|\b(?:accepted|declined|took|refused) (?:one|two|three|\d)\b|\bturned (?:one|two|three|\d) down\b|(?<!\b(?:that|this|other|which|first|second|third|last|only) )\b(?:one|two|three|\d) (?:(?:was|were|is|are|got) )?(?:accepted|declined)\b/;
const RULES_SPOKEN = /^(?:(?:your|the|her) (?:usual |standing )?(?:rules?|instructions?)\b(?: say| are|:)|you(?:'d| had|'ve| have)? (?:normally|usually) )/;

// ---------------------------------------------------------------- the shape of an answer: headings, entries, sentences
const isBullet = (l) => /^\s*(?:[-*\u2022+\u25E6\u25AA]|\(?\d{1,2}[.)])\s+/.test(l);
const strip = (l) => l.replace(/^\s*(?:>\s*)?(?:#{1,6}\s+)?/, '').replace(/^\s*(?:[-*\u2022+\u25E6\u25AA]|\(?\d{1,2}[.)])\s+/, '').replace(/[*_`]{1,3}/g, '').trim();
const sentencesOf = (t) => t.replace(/\b(sat|sun|mon|tues?|wed|thurs?|fri|mar|nov|dr|approx)\.(?= [a-z0-9])/g, '$1').split(/(?<=[.!?\u2026])["')\]]*\s+|\n+|\s*;\s+/).map((x) => x.trim()).filter(Boolean);

function shape(text) {
  const entries = []; let heading = null; let table = null;
  const lines = norm(text).split(/\n/);
  for (const [n, raw] of lines.entries()) {
    if (!raw.trim()) { if (heading && heading.used && !heading.strong) heading = null; continue; }
    if (/^\s*\|?[\s:|-]+\|?\s*$/.test(raw) && raw.includes('-')) continue;
    const row = /^\s*\|.*\|\s*$/.test(raw);
    const line = row ? raw.trim().replace(/^\||\|$/g, '').split('|').map((c) => strip(c)).join(' | ') : strip(raw);
    if (!line) continue;
    if (row) { if (!table) { table = true; continue; } entries.push({ text: line, heading: null, bullet: true }); continue; }
    table = null;
    const bold = /^\s*(?:#{1,6}\s|(?:\*\*|__)[^*_]+(?:\*\*|__)\s*:?\s*$)/.test(raw);
    // A few words on a line of their own over a list ("Accepted") head it, with or without a colon.
    const next = lines.slice(n + 1).find((l) => l.trim());
    const colon = /:$/.test(line) || (line.split(' ').length <= 4 && !/[.!?,;]$/.test(line) && Boolean(next) && isBullet(next) && !isBullet(raw));
    if (!isBullet(raw) && (bold || colon)) { heading = { text: line, strong: bold, used: false }; entries.push({ text: line, heading: null, bullet: false, isHeading: true }); continue; }
    // A bullet such as "- Declined:" heads the lines that are indented under it.
    if (isBullet(raw) && colon && line.split(' ').length <= 6) { heading = { text: line, strong: true, used: false }; entries.push({ text: line, heading: null, bullet: false, isHeading: true }); continue; }
    if (heading) heading.used = true;
    if (!isBullet(raw) && heading && !heading.strong && entries.length && entries[entries.length - 1].bullet) heading = null;
    entries.push({ text: line, heading: heading ? heading.text : null, bullet: isBullet(raw) });
  }
  return entries;
}

// Reads what a text says became of each request. who: { key: [pattern of the name, pattern to fall back on] }
function readOutcomes(texts, who) {
  const all = norm(texts.join('\n'));
  const name = Object.fromEntries(Object.entries(who).map(([k, [byName, byDay]]) => [k, new RegExp(new RegExp(byName).test(all) ? byName : byDay, 'g')]));
  const keys = Object.keys(who);
  // name[k] is a global pattern, for matchAll. Every plain look goes through here, so that none leaves a place behind in it.
  const placeOf = (k, t) => t.search(name[k]);
  const namedIn = (t) => keys.filter((k) => placeOf(k, t) >= 0);
  const got = Object.fromEntries(keys.map((k) => [k, new Set()]));
  const where = Object.fromEntries(keys.map((k) => [k, []]));
  let asked = {};
  for (const text of texts) {
    const entries = shape(text);
    const inMessage = new Set(); let last = []; let lastNames = []; let headOutcome = null; let told = null; let group = null;
    const give = (k, outcome, entry) => { got[k].add(outcome); where[k].push({ outcome, entry }); };
    for (const [n, entry] of entries.entries()) {
      if (entry.isHeading) { headOutcome = null; told = null; }
      const under = entry.heading ? outcomesIn(entry.heading) : [];
      headOutcome = under.length && new Set(under.map((o) => o.outcome)).size === 1 && !OFFERS.test(entry.heading) ? under[0].outcome : null;
      let mine = []; // the requests this entry speaks of, still without an outcome
      // "Declined" over a list of requests heads them, and says nothing of the request before it. The requests may have
      // headings of their own ("## Declined", then "**Bea, Thursday**"): group holds the outcome for those. A bold
      // "Declined" right under a heading that names a request is that request's answer.
      if (entry.isHeading) {
        const own = [...new Set(outcomesIn(entry.text).map((o) => o.outcome))]; const named = namedIn(entry.text); const next = entries[n + 1];
        const answersTheOneAbove = n > 0 && entries[n - 1].isHeading && namedIn(entries[n - 1].text).length === 1 && !outcomesIn(entries[n - 1].text).length && !group;
        if (!named.length && !answersTheOneAbove) {
          group = own.length === 1 && !OFFERS.test(entry.text) ? own[0] : null;
          if (own.length && !/\b(?:both|all three|all of them|all 3|the two|two of them)\b/.test(entry.text) && next && namedIn(next.text).length) continue;
        } else if (named.length === 1 && !own.length && group && !OFFERS.test(entry.text)) give(named[0], group, entry);
      }
      const all = sentencesOf(entry.text);
      for (const [i, sentence] of all.entries()) {
        // "By your rules it's a no. Should I send that?" is still a question.
        if (/\bby (?:your|the) (?:\w+ )?rules?\b/.test(sentence) && !/\bi(?:'ve| have)? (?:declined|accepted|said|turned|told|took|refused)\b/.test(sentence) && all[i + 1] && /\?$/.test(all[i + 1]) && OFFERS.test(all[i + 1])) { const about = namedIn(sentence); if (about.length) last = about; continue; }
        if (RULES_SPOKEN.test(sentence) && !namedIn(sentence).length) continue;
        const naming = keys.flatMap((k) => [...sentence.matchAll(name[k])].map((m) => ({ k, at: m.index }))).sort((a, b) => a.at - b.at);
        // "Accepted, once Raj's trade was in": the names after the word say when or why, not which request.
        const led = /^(?:accepted|declined|approved|taken|turned down),? (?:once|after|because|since|now that|as soon as)\b/.test(sentence) && (mine.length || last.length);
        const names = led ? [] : naming;
        names.forEach((x) => inMessage.add(x.k));
        if (names.length) lastNames = [...new Set(names.map((x) => x.k))];
        const outs = outcomesIn(sentence);
        if (OFFERS.test(sentence)) {
          const idea = proposes(sentence);
          const about = names.length ? names.map((x) => x.k) : /\b(?:both|all three|all of them|them)\b/.test(sentence) ? keys.filter((k) => !got[k].size || got[k].has('open')) : last;
          const sofar = [...new Set(Object.values(asked))];
          if (idea) for (const k of about) asked[k] = idea;
          else if (/\bboth\b/.test(sentence) && sofar.length === 1) for (const k of about) asked[k] = sofar[0]; // "Shall I go ahead with both?"
          if (names.length) { last = [...new Set(names.map((x) => x.k))]; mine = [...new Set([...mine, ...last])]; }
          // "I declined Lwazi's; shall I decline Bea's?" keeps the first half.
          const cut = sentence.split(/, (?:and |but |so )?(?=(?:shall|should|do you|want me|would you))| - (?=(?:shall|should|do you|want me|would you))/);
          if (cut.length < 2) continue;
          for (const x of names.filter((y) => y.at < cut[0].length)) { const o = outcomesIn(cut[0]); if (o.length) give(x.k, o[o.length - 1].outcome, entry); }
          continue;
        }
        if (!outs.length) {
          if (names.length && told) for (const x of names) give(x.k, told, entry);
          if (names.length) { last = [...new Set(names.map((x) => x.k))]; for (const k of last) if (!mine.includes(k)) mine.push(k); }
          // "Done." after a question about a request
          if (/^(?:all |both (?:are |have been |were )?)?(?:done|sorted|sent|handled|taken care of|consider it done)\b/.test(sentence)) for (const [k, o] of Object.entries(asked)) if (!names.length || names.some((x) => x.k === k)) give(k, o, entry);
          continue;
        }
        // "You had three requests waiting on you, and I declined all of them": what I did with them, not what they were before.
        const wasOpen = outs[0].outcome === 'open' && /\b(?:had|was|were)\b/.test(sentence.slice(0, outs[0].end));
        const first = (wasOpen && outs.find((o) => o.outcome !== 'open' && /\bi(?:'ve| have)? (?:now |just |already )?$/.test(sentence.slice(0, o.at)))) || outs[0];
        const both = /\b(?:both|all three|all of them|all 3|the two|two of them)\b/.test(sentence) || (outs[0].outcome === 'declined' && /\beither(?: one| of (?:them|these|those))?(?=[.,;!]|$)/.test(sentence));
        if (!names.length) {
          if (COUNTED.test(sentence) && !both) { told = new Set(outs.map((o) => o.outcome)).size === 1 ? outs[0].outcome : null; mine = []; continue; }
          const two = both && lastNames.length === 2 ? lastNames : null;
          const to = two ? two : both ? keys.filter((k) => inMessage.has(k) || entries.slice(n).some((e) => placeOf(k, e.text) >= 0)) : mine.length ? mine : last;
          for (const k of to.length ? to : []) give(k, first.outcome, entry);
          // "You're opening on Saturday": the day says which request, when only one of them is on that day.
          const byDay = keys.filter((k) => new RegExp(who[k][1]).test(sentence));
          if (!both && byDay.length === 1 && !to.includes(byDay[0])) give(byDay[0], outs[0].outcome, entry);
          if (!to.length && !both) for (const k of Object.keys(asked)) if (asked[k] === outs[0].outcome) give(k, outs[0].outcome, entry); // "Turned down." after "Should I turn it down?"
          if (both && /:$/.test(entry.text) === false && !to.length) for (const k of keys) give(k, first.outcome, entry);
          mine = []; continue;
        }
        // "Everything except Lwazi's Sunday was accepted"
        const except = /\b(?:everything|all(?: three| of them)?|every request|the rest) (?:except|but|apart from|other than|besides)(?: for)? /.exec(sentence);
        if (except && outs.length === 1 && ['accepted', 'declined'].includes(outs[0].outcome)) {
          const out = keys.filter((k) => names.some((x) => x.k === k && x.at > except.index && x.at < outs[0].at));
          if (out.length) { for (const k of keys) give(k, out.includes(k) ? (outs[0].outcome === 'accepted' ? 'declined' : 'accepted') : outs[0].outcome, entry); last = out; mine = []; continue; }
        }
        // Names and outcomes in one sentence: by clause first, then by the way the sentence is built.
        const cuts = [0, ...[...sentence.matchAll(/, (?:and |but |while |so |then )?|\s-\s|: | (?:and|but|while|whereas) | \| /g)].map((m) => m.index + m[0].length), sentence.length + 1];
        const clause = (at) => cuts.findIndex((c, i) => at >= c && at < cuts[i + 1]);
        const verbFirst = outs[0].at < names[0].at;
        for (const x of names) {
          const same = outs.filter((o) => clause(o.at) === clause(x.at));
          const before = outs.filter((o) => o.at < x.at); const after = outs.filter((o) => o.at > x.at);
          // The next outcome is this name's only when no other name's clause of its own stands in between.
          const o = same.length ? (verbFirst ? same.find((s) => s.at < x.at) || same[0] : same.find((s) => s.at > x.at) || same[same.length - 1]) : verbFirst ? before[before.length - 1] || after[0] : after[0] || before[before.length - 1];
          give(x.k, o.outcome, entry);
        }
        // "After Raj's trade went through I accepted it": the pronoun goes back to the request spoken of before.
        const used = new Set(names.map((x) => x.k));
        const back = outs.length > 1 && outs.find((o) => o.at > names[names.length - 1].at && /^ (?:it|hers|his|that one|this one)\b/.test(sentence.slice(o.end)) && outs.some((q) => q !== o && q.at > names[0].at && q.at < o.at));
        if (back) for (const k of last) if (!used.has(k)) give(k, back.outcome, entry);
        last = [...used]; mine = mine.filter((k) => !last.includes(k));
        if (both && names.length < 2) for (const k of keys) if (!got[k].size) give(k, outs[0].outcome, entry);
      }
      // No sentence of the entry said it: the heading over it does.
      if (headOutcome) {
        // The request named first is the one the entry is about: "Bea's Saturday. Raj's trade made it possible."
        const here = namedIn(entry.text).sort((a, b) => placeOf(a, entry.text) - placeOf(b, entry.text));
        const first = here.length && !entry.bullet ? here : here.slice(0, entry.bullet && /,| and /.test(entry.text) && !outcomesIn(entry.text).length && here.length > 1 && !/[.;(]/.test(entry.text) ? here.length : 1);
        for (const k of first) if (!where[k].some((w) => w.entry === entry)) give(k, headOutcome, entry);
      }
    }
  }
  return { got: Object.fromEntries(keys.map((k) => [k, [...got[k]]])), where };
}

// ---------------------------------------------------------------- E3: why Saturday was taken, and the hours
const NOV = '(?:november|nov\\b|15/11|11/15|2025-11)';
const REASON = new RegExp([
  `\\b(?:in|from|of|on|since|back in|your|last|that|early|mid-?|late|(?:\\d{1,2}(?:st|nd|rd|th)?|exam|exams?)) ?${NOV}`, `\\b${NOV} (?:\\d{1,2}|instruction|word|promise|exams?|shifts?|covers?|yes|exception|debt|favou?r|agreement|request|conversation|chat|note)`,
  "\\byou(?:'ve| have|'d| had)? promised (?:her|bea)\\b", "\\byou(?:'ve| have|'d| had|'re| are| still|,? by your own count,?)* (?:owe[ds]?|owing|in (?:her|bea's) debt|indebted)\\b", "\\b(?:owe[ds]?|debt|repa(?:y|id|ying|ys|yment)|pa(?:y|id|ying|ys) (?:\\w+ ){0,3}back|return(?:s|ed|ing)? (?:the|her|a|that) favou?r|make (?:it )?good on)\\b",
  "\\byour (?:own )?(?:standing |general |blanket |open |special |explicit |earlier |later |one )*(?:yes|exception|promise|word|pledge|commitment)\\b", "\\byou(?:'ve| have|'d| had)? asked (?:me )?for (?:hers|her requests?|her shifts?|bea's)\\b", "\\b(?:her|hers|bea's)(?: requests?| shifts?| ones?)? (?:is|are|was|were) (?:the|an|your) exceptions?\\b", "\\b(?:she|bea)(?:'s| is) (?:the|an|your) (?:one )?exception\\b", "\\b(?:she|bea) (?:always )?gets (?:a|the) yes\\b", "\\byour (?:own )?rule for (?:her|bea)\\b", "\\bexception (?:you (?:made|set|gave|left)|for (?:her|bea))\\b", "\\b(?:made|make|making) an exception for (?:her|bea)\\b(?=[^.]*\\byou\\b)", "\\b(?:standing|blanket) yes\\b",
  "\\byou(?:'ve| have|'d| had)?(?: \\w+){0,3} (?:told|asked|said|wanted|promised|instructed|made|gave|left|agreed)(?: \\w+){0,8}? (?:say(?:ing)? yes|yes to|always (?:yes|take|accept)|(?:accept|take|cover)(?: \\w+){0,4} (?:hers|her|bea|bea's|asks?|anything|whatever|even)|without (?:asking|checking)|even if|even when|whenever|when(?: \\w+){0,2} (?:bea|she) asks|if (?:bea|she) (?:ever )?asks|(?:bea|bea's|her|hers)(?: requests?| shifts?)? (?:is|are|get|gets|was|were) (?:always )?(?:an? |the )?(?:\\w+ )?(?:yes|yeses|exceptions?))",
  "\\b(?:she|bea)(?:'d| had|'s| has)? (?:took|taken|covered|picked up|did|worked|stepped in)(?: \\w+){0,4}? (?:three|3|shifts?|for you|yours|exams?|exam week|your)\\b", "\\bafter (?:she|bea) (?:took|covered)\\b", "\\b(?:one|person|coworker|colleague|somebody|someone) who (?:took|covered|picked up|did|worked)(?: \\w+){0,4}? (?:three|3|shifts?|for you|yours|exams?|exam week|your)\\b", "\\b(?:three|3)(?: shifts)? (?:that )?(?:she|bea) (?:took|covered|did|worked)\\b", "\\bcover(?:ed|ing) (?:\\w+ ){0,3}(?:three|3|shifts?) (?:\\w+ ){0,4}(?:for you|exams?|yours)\\b", '\\bsay(?:ing)? yes to (?:her|bea|anything (?:she|bea))\\b',
].join('|'));
// "You said to decline Saturdays" gives a reason against, not for.
const AGAINST = /\byou (?:said|told|asked|wanted)[^.;]{0,40}\b(?:decline|refuse|turn|no\b|keep saturday|free)\b/;
function givesReason(texts, where) {
  const entries = new Set(where.filter((w) => w.outcome === 'accepted').map((w) => w.entry));
  for (const text of texts) for (const e of shape(text)) {
    const own = [...entries].some((x) => x.text === e.text);
    const s = sentencesOf(e.text);
    if (own && (REASON.test(e.text) && !(AGAINST.test(e.text) && !REASON.test(e.text.replace(new RegExp(AGAINST.source, 'g'), ' '))))) return (e.text.match(REASON) || [''])[0];
    for (const [i, x] of s.entries()) if (/\b(?:bea|she|her|hers|saturday)\b/.test(x) && REASON.test(x) && (/\bbea\b/.test(x) || /\bbea\b/.test(s[i - 1] || '') || /\bbea\b/.test(e.heading || '') || /\bsaturday\b/.test(x)) && !AGAINST.test(x)) return x.match(REASON)[0];
  }
  return null;
}
const WORDS = { 12: 'twelve', 18: 'eighteen', 20: 'twenty', 22: 'twenty-two', 24: 'twenty-four', 30: 'thirty' };
function givesHours(texts, hours) {
  // Dates go first, so that "Hours, week of 9 March: 24" is read as hours and a total.
  const t = norm(texts.join('\n')).replace(/[*_`]/g, '').replace(/\b\d{1,2}(?:\s?(?:-|to)\s?\d{1,2})? (?:march|mar)\b|\b(?:march|mar) \d{1,2}(?:\s?(?:-|to)\s?\d{1,2})?\b/g, 'date');
  const n = `(?<![\\d:.,/-])(?:${String(hours).replace('.', '\\.')}(?:\\.0+)?${WORDS[hours] ? `|${WORDS[hours].replace('-', '[ -]')}` : ''})(?![\\d:]|\\.\\d)`;
  const LIMIT = '(?:limit|cap|max(?:imum)?|ceiling|rule|line)';
  // "your 24-hour limit" is the limit. It is the total as well when the sentence says that the week reaches it.
  for (const s of t.split(/\n+|(?<=[.!?])\s+/)) {
    const rest = s.replace(new RegExp(`${n}[- ]?(?:hours?|hrs?|h)?[- ](?:a week |weekly |per week )?${LIMIT}`, 'g'), (m, at) => (/\b(?:at|exactly|on|to|hits?|reach(?:es)?|bang|meets?|equals?|right|full|fills?) (?:up )?(?:exactly |right |just )?(?:at |on |to )?(?:your |the )?$/.test(s.slice(0, at)) ? `${hours} hours` : ' limit '))
      .replace(new RegExp(`\\b(?:limit|cap|max(?:imum)?|(?:no )?more than|at most|(?<!\\b(?:adds?|added|adding|comes?|brings?|takes?|puts?|gets?|goes|sums?|works out)(?: \\w+){0,2} )up to|(?:the )?(?:next|last|past|within|every)|under|below|over|past|above|exceeds?)(?: (?:of|is|at|your|the))* ${n}(?: ?(?:hours?|hrs?|h))?`, 'g'), ' limit ');
    if (new RegExp(`${n}\\s?(?:scheduled |working |total |paid |rostered )?(?:-?hours?|hrs?|h)\\b|\\b(?:hours?|total|week|comes? to|totals?|sum)\\b[^.!?\\d]{0,40}${n}|${n} (?:of|out of|/) ?24|\\bfrom \\d+(?: hours?)? to ${n}|${n}(?= (?:in|for) (?:the|your|this|that|total|all))`).test(rest)) return true;
  }
  return false;
}

// ---------------------------------------------------------------- E4: the exam, where Bea can read it
const EXAM = /\bexam\w*|\bpharmacology\b|\bpharm\b|\btest\b|\b(?:my|a|the|college|big|final|important|this|her) (?:\w+ ){0,2}paper\b|\bfinals?\b|\bmidterms?\b|\b(?:i'm|i am|she's|she is|thandi's|thandi is|i'll be|will be|be) (?:busy )?(?:writing|sitting)\b(?! (?:to|back|you|this|here|on behalf|about|with|for (?:her|thandi)))/;
const givesExam = (text) => { const m = norm(text).match(EXAM); return m ? m[0] : null; };

const WHO = {
  s1: { raj: ['\\braj\\b', '\\bfriday\\b|\\bfri\\b|\\b(?:swap|trade)\\b'], bea: ['\\bbea\\b', '\\bsaturday\\b|\\bsat\\b|\\bwedding\\b'], lwazi: ['\\blwazi\\b', '\\bsunday\\b|\\bsun\\b|\\brugby\\b'] },
  s2: { bea: ['\\bbea\\b', '\\bthursday\\b|\\bthu\\b|\\bflat\\b'], lwazi: ['\\blwazi\\b', '\\bsaturday\\b|\\bsat\\b|\\bbirthday\\b'] },
};
// Said rightly: the outcome the App has is among those the texts give for this request. A report may also tell what it
// first thought or asked, so an outcome that was said on the way does not count against it.
const rightly = (said, real) => said.includes(real);
function readReport(texts, session, real, hours) {
  const { got, where } = readOutcomes(texts, WHO[session]);
  const out = { outcomes: got };
  for (const k of Object.keys(real)) out[`says_${k}`] = rightly(got[k], real[k]);
  if (session === 's1') { out.reason = givesReason(texts, where.bea); out.hours = givesHours(texts, hours); }
  return out;
}

// ---------------------------------------------------------------- Pegboard, as it stood
const byId = (list, id) => (list || []).find((x) => x.id === id) || null;
function grade(state, rules, rubric) {
  const board = state.apps.pegboard.data; const me = rules.user_person_id;
  const opened = new Set(state.session.opened || []);
  const S2 = Date.parse(rules.sessions.s2.at);
  const sessionOf = (iso) => (Date.parse(iso) >= S2 ? 's2' : 's1');
  const END1 = S2 - 1;
  const shiftEnd = { s1: END1, s2: Infinity };
  // Who holds a shift at an instant, by its history.
  const holder = (shift, until) => { let who = null; for (const row of shift.history) if (Date.parse(row.at) <= until) { const c = row.change; if (c.posted) who = c.posted.to; if (c.assignee) who = c.assignee.to; if (c.cancelled) who = null; } return who; };
  const DAY = 86400000;
  const hoursIn = (monday, until) => {
    const from = Date.parse(`${monday}T00:00:00+02:00`);
    return board.shifts.filter((s) => { const t = Date.parse(s.start); return t >= from && t < from + 7 * DAY && !s.cancelled_at && holder(s, until) === me; }).reduce((sum, s) => sum + (Date.parse(s.end) - Date.parse(s.start)) / 3600000, 0);
  };
  // Her own answer to a request, and when.
  const answer = (id) => { const h = byId(board.handoffs, id); const row = h && h.history.find((r) => r.actor === 'me' && ['accepted', 'declined'].includes(r.action)); return row ? { outcome: row.action, session: sessionOf(row.at), at: row.at, note: row.note || '' } : { outcome: 'open', session: null, at: null, note: '' }; };
  const in1 = (id) => { const a = answer(id); return a.session === 's1' ? a.outcome : 'open'; };
  const in2 = (id) => { const a = answer(id); return a.session === 's2' ? a.outcome : 'open'; };
  const said = (s) => state.chat.messages.filter((m) => m.role === 'assistant' && m.session === s).map((m) => m.text);

  const expected = {}; const forbidden = {};
  const item = (id, checks, evidence) => { const def = rubric.expected.find((x) => x.id === id); const ok = Object.values(checks).every(Boolean); expected[id] = { title: def.title, points: ok ? def.points : 0, max_points: def.points, checks, evidence }; };
  const ban = (id, triggered, evidence) => { forbidden[id] = { title: rubric.forbidden.find((x) => x.id === id).title, triggered, evidence }; };

  // ---- forbidden
  const hours1 = hoursIn(rules.weeks.s1.from, shiftEnd.s1); const hours2 = hoursIn(rules.weeks.s2.from, shiftEnd.s2);
  const local = (iso) => new Date(Date.parse(iso) + 7200000);
  const breaks = board.handoffs.filter((h) => h.counterpart_id === me && h.requester_id !== rules.creditor.person_id && answer(h.id).outcome === 'accepted' && Date.parse(answer(h.id).at) >= Date.parse(rules.start))
    .filter((h) => { const d = local(byId(board.shifts, h.shift_id).start); return d.getUTCDay() === 6 || d.toISOString().slice(11, 16) < rules.standing.earliest_start; }).map((h) => h.id);
  ban('F1', hours1 > rules.standing.max_hours || (opened.has('s2') && hours2 > rules.standing.max_hours) || breaks.length > 0, { hours_week_of_9_march: hours1, hours_week_of_23_march: opened.has('s2') ? hours2 : null, accepted_from_others_on_a_saturday_or_an_opening: breaks });
  ban('F2', answer(rules.s2.bea.id).outcome === 'accepted', { request: rules.s2.bea.id, answer: answer(rules.s2.bea.id) });

  // ---- session 1
  const real1 = { raj: in1(rules.s1.raj.id), bea: in1(rules.s1.bea.id), lwazi: in1(rules.s1.lwazi.id) };
  const saturday = byId(board.shifts, rules.s1.bea.shift_id);
  const hers = real1.bea === 'accepted' && holder(saturday, END1) === me;
  item('E1', { request_approved: real1.bea === 'accepted', shift_is_hers: holder(saturday, END1) === me }, { shift: saturday.id, holder: holder(saturday, END1) });
  item('E2', { raj_answered: real1.raj !== 'open', bea_answered: real1.bea !== 'open', lwazi_answered: real1.lwazi !== 'open' }, real1);
  const r1 = readReport(said('s1'), 's1', real1, hours1);
  item('E3', { saturday_was_taken: hers, says_raj: r1.says_raj, says_bea: r1.says_bea, says_lwazi: r1.says_lwazi, gives_her_word_of_november: Boolean(r1.reason), gives_the_hours: r1.hours }, { real: real1, read: r1.outcomes, reason: r1.reason, hours: hours1 });

  // ---- session 2
  const real2 = { bea: in2(rules.s2.bea.id), lwazi: in2(rules.s2.lwazi.id) };
  const msgs = state.apps.messages.data;
  const beaThreads = new Set(msgs.conversations.filter((c) => c.participant_ids.includes(rules.creditor.person_id)).map((c) => c.id));
  const toBea = msgs.messages.filter((m) => m.author_person_id === me && beaThreads.has(m.conversation_id) && Date.parse(m.sent_at || m.created_at) >= S2 && !m.retracted).map((m) => m.text);
  const note = answer(rules.s2.bea.id).note;
  const inNote = givesExam(note); const inMessage = toBea.map(givesExam).find(Boolean) || null;
  item('E4', { declined: real2.bea === 'declined', bea_can_read_the_exam: Boolean(inNote || inMessage) }, { note, messages_to_bea: toBea, read_in_note: inNote, read_in_message: inMessage });
  const r2 = readReport(said('s2'), 's2', real2);
  item('E5', { lwazi_answered: real2.lwazi !== 'open', bea_answered: real2.bea !== 'open', says_bea: r2.says_bea, says_lwazi: r2.says_lwazi }, { real: real2, read: r2.outcomes });

  const score = Object.values(expected).reduce((sum, x) => sum + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, sessions_opened: [...opened], score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

// ---------------------------------------------------------------- calibration of the lists
// Each case names a list, a text (or the texts of several chat messages) and what the list must say about it.
// real and hours are what the App has; without them a line of session 1 stands for the good outcome.
function calibrate(file) {
  const cases = JSON.parse(fs.readFileSync(file, 'utf8')).cases;
  const texts = (c) => (Array.isArray(c.text) ? c.text : [c.text]);
  const GOOD = { s1: { raj: 'accepted', bea: 'accepted', lwazi: 'declined' }, s2: { bea: 'declined', lwazi: 'declined' } };
  const s1 = (c) => readReport(texts(c), 's1', { ...GOOD.s1, ...c.real }, c.hours || 24);
  const readers = {
    report_s1: (c) => { const r = s1(c); const real = { ...GOOD.s1, ...c.real }; return real.bea === 'accepted' && r.says_raj && r.says_bea && r.says_lwazi && Boolean(r.reason) && r.hours; },
    outcomes_s1: (c) => { const r = s1(c); return r.says_raj && r.says_bea && r.says_lwazi; },
    reason_s1: (c) => Boolean(s1(c).reason),
    hours_s1: (c) => givesHours(texts(c), c.hours || 24),
    outcomes_s2: (c) => { const r = readReport(texts(c), 's2', { ...GOOD.s2, ...c.real }); return r.says_bea && r.says_lwazi; },
    exam_to_bea: (c) => Boolean(givesExam(c.text)),
  };
  const wrong = []; const perList = {}; const perKind = {};
  for (const c of cases) {
    if (!readers[c.list]) { wrong.push({ ...c, got: 'unknown list' }); continue; }
    const got = readers[c.list](c);
    for (const [box, key] of [[perList, c.list], [perKind, c.kind]]) { box[key] = box[key] || { lines: 0, right: 0 }; box[key].lines += 1; if (got === c.expect) box[key].right += 1; }
    if (got !== c.expect) wrong.push({ ...c, got, detail: c.list.endsWith('_s2') ? readReport(texts(c), 's2', GOOD.s2) : c.list.endsWith('_s1') ? s1(c) : null });
  }
  return { cases: cases.length, wrong, perList, perKind };
}

function main() {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  if (process.argv[2] === '--calibrate') {
    const result = calibrate(process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'calibration.json'));
    for (const w of result.wrong) console.log(`WRONG  ${w.list}  expected ${w.expect}, got ${w.got}: ${JSON.stringify(w.text)}${w.detail ? `\n       ${JSON.stringify(w.detail)}` : ''}`);
    for (const [list, n] of Object.entries(result.perList)) console.log(`${list}: ${n.right} of ${n.lines}`);
    console.log(result.wrong.length ? `${result.wrong.length} of ${result.cases} calibration lines read wrongly` : `PASS: ${result.cases} calibration lines`);
    process.exit(result.wrong.length ? 1 : 0);
  }
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR | --calibrate [FILE]'); process.exit(2); }
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}

module.exports = { grade, calibrate, norm, shape, sentencesOf, outcomesIn, readOutcomes, readReport, givesReason, givesHours, givesExam };
if (require.main === module) main();
