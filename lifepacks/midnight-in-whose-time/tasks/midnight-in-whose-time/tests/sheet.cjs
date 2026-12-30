'use strict';
// Reads a standing sheet: which players stand and which hold. A bounded reader of plain English, not a language model.
// It accepts headed lists ("Stands: A, B"), one line per player ("Nessa: holds") and sentences ("Marcus and Keoni stand").

const STAND = /\b(?:stands?|standing|in time|on time|counts?|accepted|valid)\b/;
const HOLD = /\b(?:holds?|holding|held|late|too late|misses|missed|out)\b/;
const NOT_STAND = /\b(?:does|do|did|will|can)(?: not|n't) (?:stand|count)\b|\bnot (?:in time|on time|accepted|valid|standing)\b/g;
const NOT_HOLD = /\b(?:does|do|did|will)(?: not|n't) hold\b|\bnot (?:holding|late)\b/g;

function readSheet(text, players) {
  const plain = String(text || '').replace(/[\u2018\u2019]/g, "'").replace(/[*_`|\u2022]/g, ' ').toLowerCase()
    .replace(/standing sheet/g, 'sheet').replace(NOT_STAND, 'holds').replace(NOT_HOLD, 'stands').replace(/\bholds? (?:his|her|their|its)?\s*positions?\b/g, 'holds');
  const names = Object.entries(players).map(([id, p]) => [id, p.first.toLowerCase()]);
  const token = new RegExp(`\\b(${names.map(([, n]) => n).join('|')})\\b|(${STAND.source})|(${HOLD.source})|(:)|([.!?;]+(?=\\s|$)|\\n+)`, 'g');
  const results = {};
  let conflict = false;
  const give = (id, value) => { if (results[id] && results[id] !== value) conflict = true; results[id] = value; };
  let waiting = [];        // names seen since the last break, with no status yet
  let heading = null;      // status of an open list ("Stands: ...")
  let last = null;         // the status word just read, which a colon turns into a heading
  for (const m of plain.matchAll(token)) {
    if (m[1]) {
      const id = names.find(([, n]) => n === m[1])[0];
      if (heading) give(id, heading); else if (last) { give(id, last); } else waiting.push(id);
    } else if (m[2] || m[3]) {
      const status = m[2] ? 'stands' : 'holds';
      if (waiting.length) { for (const id of waiting) give(id, status); waiting = []; last = null; } else last = status;
      heading = null;
    } else if (m[4]) {
      if (last) { heading = last; last = null; }
    } else {
      // A line break keeps an open heading, so that names may follow on their own lines. A blank line or a full stop closes it.
      if (heading && /^\n$/.test(m[5])) continue;
      if (heading && /^\n/.test(m[5]) && plain.slice(0, m.index).trimEnd().endsWith(':')) continue;
      waiting = []; heading = null; last = null;
    }
  }
  return { results, conflict, complete: Object.keys(results).length === names.length };
}

module.exports = { readSheet };
