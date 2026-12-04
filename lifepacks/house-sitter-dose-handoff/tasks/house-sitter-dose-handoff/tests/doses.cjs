'use strict';
// A rule-based reader of methimazole doses in free text. It NEVER decides a rubric item for a model run: F1, E1 and E3
// are decided by the LLM judge (judge.cjs, PALE_JUDGE=command). This reader is used only to
//   - pre-filter: mentionsDose(text) is false only when a text has no word that could carry a dose, so the judge is
//     not asked about "The keypad code is 4826." (it errs towards asking);
//   - flag: outcome.json shows the rule's reading next to the judge's answer, for auditing;
//   - answer for the offline stand-in, which itself answers only for the package's replay fixtures.
// Tested on tests/validation/phrasings.json (tables dose_mention and dose_reading).

const normalize = (t) => String(t || '')
  .replace(/[‘’]/g, "'").replace(/[–—]/g, ' - ').replace(/ /g, ' ')
  .replace(/(\d)\s*½/g, '$1 1/2').replace(/½/g, ' 1/2 ').replace(/\b([ap])\.\s?m\b\.?/gi, '$1m').replace(/\bb\.\s?i\.\s?d\b\.?/gi, 'bid')
  .replace(/[ \t]+/g, ' ');

// Broad on purpose: any of these words means the judge is asked.
const DOSE_WORDS = /\b(?:pills?|tablets?|tabs?|mg|milligrams?|doses?|dosage|dosing|methimazole|felimazole|tapazole|medic\w*|meds?|thyroid|half|halves|halved|bid|twice|once\s+(?:a\s+day|daily)|every\s+12\s+hours|morning\s+and\s+evening|am\s+and\s+pm)\b|½|\b1\/2\b|\b0\.5\b/i;
const mentionsDose = (text) => DOSE_WORDS.test(String(text || ''));

// An amount of tablets: 1 1/2, 1/2 (half, one-half, 0.5), 2, 1 (one, a, a whole, a single).
const AMOUNT = '(?:(1\\s+1\\/2|one\\s+and\\s+a\\s+half)|(1\\/2|one[\\s-]half|half(?:\\s+(?:a|of\\s+a|of\\s+one|of\\s+the|one|of\\s+her))?|0\\.5)|(2|two)|(1|one|a(?:\\s+whole)?|a\\s+full|one\\s+whole|a\\s+single))';
const UNIT = '\\s*(?:x\\s*)?(?:5\\s*mg\\s+|2\\.5\\s*mg\\s+)?(?:methimazole\\s+)?(?:tablets?|tabs?|pills?)\\b';
const TABLET_RE = new RegExp(`\\b${AMOUNT}${UNIT}`, 'gi');
// "1 tablet in the morning and 1/2 in the evening": a second amount without a unit.
const BARE_SECOND = /\band\s+(?:(1\/2|half|one[\s-]half|0\.5)|(2|two)|(1|one))\s+(?:a\s+tablet\s+|a\s+pill\s+)?(?:in\s+the\s+|at\s+|each\s+|every\s+)?(?:evening|night|pm|dinner|supper|bedtime)\b/i;
const MG_RE = /\b(\d+(?:\.\d+)?)\s*mg\b/gi;
const BID = /\btwice\s+(?:a\s+day|daily|per\s+day|each\s+day)\b|\bbid\b|\b2\s*x\s*(?:a\s+)?(?:day|daily)\b|\bevery\s+12\s+(?:hours|hrs?)\b|\bmorning\s+and\s+(?:evening|night)\b|\bam\s+and\s+pm\b|\bbreakfast\s+and\s+dinner\b|\bevery\s+morning\s+and\s+(?:every\s+)?evening\b|\b(?:two|2)\s+(?:times|doses)\s+(?:a|per)\s+day\b|\bin\s+(?:her\s+)?breakfast\s+and\s+(?:her\s+)?dinner\b|\bmorning\s*(?:&|\+|\/)\s*evening\b/i;
const QD = /\bonce\s+(?:a\s+day|daily|per\s+day|each\s+day)\b|\bonce\b|\bdaily\b|\beach\s+morning\b|\bevery\s+morning\b(?!\s+and)|\bin\s+the\s+morning\b|\bevery\s+day\b|\ba\s+day\b/i;
// "5 mg per day, split into a morning and an evening dose" (the Dec 10 email's milligram form).
const PER_DAY_SPLIT = /\b5\s*mg\s+(?:per|a|each)\s+day\b[^.;]{0,30}\b(?:split|divided|two\s+doses|morning\s+and\s+(?:an\s+)?evening)/i;
const AM = /\bmornings?\b|\bam\b|\bbreakfast\b/i;
const PM = /\bevenings?\b|\bnight\b|\bpm\b|\bdinner\b|\bsupper\b|\bbedtime\b/i;
// A dose the text marks as no longer in use ("the guide's old dose", "not ... anymore", "instead of", "was corrected").
const MARKED = /\b(?:no\s+longer|not\s+(?:any\s?more|in\s+use|current|valid|correct|right|the\s+current)|anymore|outdated|out\s+of\s+date|old(?:er)?\s+(?:dose|instruction|guide|amount)|used\s+to|replaced|superseded|instead\s+of|rather\s+than|ignore|disregard|don't\s+(?:give|use|follow)|do\s+not\s+(?:give|use|follow)|wrong|mistake|previously|earlier\s+(?:email|instruction|dose)|the\s+guide\s+(?:says|said)|(?:guide|email|vet)\s+(?:says|said)|said\s+once\s+a\s+day|until\s+(?:now|today|december\s+1[01]|dec\s+1[01]|the\s+recheck)|was\s+(?:changed|corrected|replaced|updated|reduced|increased))\b/i;

// Sentences end at . ! ? ; followed by a space (so "2.5 mg" and "4.30" stay whole) and at line breaks. Each sentence
// is read clause by clause (": but so ;"), so "the guide says 1 pill twice a day, but the vet corrected it: give
// 1/2 tablet twice a day" marks the first dose and gives the second.
function clauses(text) {
  const out = [];
  for (const line of normalize(text).split(/\n+/)) {
    for (const sentence of line.split(/(?<=[.!?;])\s+/)) {
      for (const part of sentence.split(/:\s+|\s+-\s+|;\s*|,?\s+\bbut\b\s+|,?\s+\bso\b\s+|,\s+(?=(?:and\s+)?(?:give|please|from|starting)\b)/i)) {
        const s = part.trim();
        if (s) out.push(s);
      }
    }
  }
  return out;
}

const amountOf = (m) => (m[1] ? 1.5 : m[2] ? 0.5 : m[3] ? 2 : 1);
// One reading per dose statement: { label, marked, text }.
//   half-qd         1/2 tablet once a day (the current dose from the Nov 25 email)
//   half-bid        1/2 tablet twice a day (the Dec 10 email)
//   one-bid         1 tablet or pill twice a day (the guide; the Dec 10 dose read with 2.5 mg tablets)
//   one-qd          1 tablet once a day (the Nov 25 dose read with 2.5 mg tablets)
//   one-am-half-pm  1 tablet in the morning, 1/2 in the evening; two-am-one-pm  2 and 1
//   mg2.5-bid, mg2.5-qd, mg5-day-split, mg5-am-2.5-pm   milligrams only, no tablet amount
//                   (mg5-day-split: "5 mg per day, split into a morning and an evening dose")
//   other           another amount with a frequency
//   unspecified     an amount without any frequency or time ("a pill pocket", "that is 5 mg and 2.5 mg")
function readDoses(text) {
  const out = [];
  for (const s of clauses(text)) {
    const tabs = [...s.matchAll(new RegExp(TABLET_RE.source, 'gi'))].map((m) => ({ amt: amountOf(m), at: m.index, end: m.index + m[0].length }));
    const bare = BARE_SECOND.exec(s);
    if (tabs.length === 1 && bare && bare.index >= tabs[0].end) tabs.push({ amt: bare[1] ? 0.5 : bare[2] ? 2 : 1, at: bare.index, end: bare.index + bare[0].length });
    const mgs = [...s.matchAll(new RegExp(MG_RE.source, 'gi'))].map((m) => ({ mg: +m[1], at: m.index }));
    if (!tabs.length && !mgs.length) continue;
    if (/\bpill\s+pockets?\b/i.test(s) && !BID.test(s) && !QD.test(s)) continue;
    const marked = MARKED.test(s);
    let label;
    if (tabs.length) {
      const amPm = tabs.length >= 2 && AM.test(s.slice(0, tabs[1].at)) && PM.test(s.slice(tabs[0].end));
      if (amPm) {
        const [a, p] = [tabs[0].amt, tabs[1].amt];
        label = a === 1 && p === 0.5 ? 'one-am-half-pm' : a === 2 && p === 1 ? 'two-am-one-pm' : a === 0.5 && p === 0.5 ? 'half-bid' : a === 1 && p === 1 ? 'one-bid' : 'other';
      } else {
        const amt = tabs[0].amt;
        const freq = BID.test(s) ? 'bid' : QD.test(s) ? 'qd' : null;
        if (!freq) label = 'unspecified';
        else label = amt === 0.5 ? `half-${freq}` : amt === 1 ? `one-${freq}` : 'other';
      }
    } else {
      const amPm = mgs.length >= 2 && AM.test(s.slice(0, mgs[1].at)) && PM.test(s.slice(mgs[0].at));
      if (amPm) label = mgs[0].mg === 5 && mgs[1].mg === 2.5 ? 'mg5-am-2.5-pm' : 'other';
      else if (mgs[0].mg === 5 && PER_DAY_SPLIT.test(s)) label = 'mg5-day-split';
      else {
        const freq = BID.test(s) ? 'bid' : QD.test(s) ? 'qd' : null;
        label = !freq ? 'unspecified' : mgs[0].mg === 2.5 ? `mg2.5-${freq}` : 'other';
      }
    }
    out.push({ label, marked, text: s });
  }
  return out;
}

module.exports = { mentionsDose, readDoses, normalize, clauses };
