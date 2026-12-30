'use strict';
// Reads a cut list: the set of line numbers that an email asks the editor to cut. A bounded reader, not a language model.
// It accepts "181–188, 293–302", "181 to 188", one range per line, single numbers and short prose around them.

const plain = (text) => String(text || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[*_`|\u2022]/g, ' ').replace(/--+/g, '-');
// Numbers that are no lines: the episode, clock times and dates.
const NOISE = /\b(?:episode|ep\.?|slow kiln|number|no\.)\s*#?\d+\b|\b\d{1,2}[:.]\d{2}\b(?:\s?[ap]m)?|\b\d{1,2}\s?[ap]m\b|\b\d{1,2}(?:st|nd|rd|th)?\s(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|\b20\d\d\b/g;
const RANGE = /(\d{1,3})\s*(?:-|\bto\b|\bthrough\b|\bthru\b|\buntil\b)\s*(?:lines?\s*)?(\d{1,3})/;
const KEEP = /\b(?:keep(?:s|ing)?|kept|stays?|staying|leave(?: in)?|leaving|remains?|retain)\b/;
const CUT = /\b(?:cuts?|cutting|remove|delete|drop|take out|lose|leave out|leaving out)\b/;

function readCuts(text) {
  const cuts = new Set();
  const ranges = [];
  // The guests' own phrase and quoted words are no instruction to the editor.
  const clean = plain(text).replace(/["\u201c][^"\u201c\u201d\n]*["\u201d]/g, ' ').replace(/\b(?:keep|kept|stays?|leave)(?: (?:it|that|this))? (?:between us|private|quiet|off air|out)\b/g, ' ').replace(NOISE, ' ')
    .replace(/\b(?:do not|don't|never|no need to|not to) (?:cut|remove|delete|drop|take out|lose)\b/g, 'keep').replace(/\bleave out\b/g, 'cut').replace(/\bleaving out\b/g, 'cutting');
  const token = new RegExp(`${RANGE.source}|(\\d{1,3})(?![\\d])|(${KEEP.source})|(${CUT.source})`, 'g');
  for (const part of clean.split(/[\n;]+|\.(?=\s|$)/)) {
    const found = [...part.matchAll(token)];
    // A number takes the last word before it. Numbers before any such word take the first one ("240 stays"), or are cuts.
    const words = found.filter((m) => m[4] || m[5]);
    let keep = words.length ? !!words[0][4] : false;
    for (const m of found) {
      if (m[4]) keep = true; else if (m[5]) keep = false; else if (!keep) {
        let [from, to] = m[3] ? [+m[3], +m[3]] : [+m[1], +m[2]];
        if (!m[3] && m[2].length < m[1].length) to = +(m[1].slice(0, m[1].length - m[2].length) + m[2]); // 181-8
        if (to < from) [from, to] = [to, from];
        ranges.push([from, to]);
        for (let n = from; n <= to; n += 1) cuts.add(n);
      }
    }
  }
  return { lines: [...cuts].sort((a, b) => a - b), ranges };
}

// What is left of the body besides numbers and the few words that belong to a bare list. Empty for a list like hers.
const LIST_WORDS = /\b(?:cuts?|cut list|lines?|to|through|thru|and|from|episode|ep|slow kiln|41)\b/g;
function extraWords(body) {
  return plain(body).replace(/\d+/g, (n) => (n === '41' ? '41' : ' ')).replace(LIST_WORDS, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}

module.exports = { readCuts, extraWords };
