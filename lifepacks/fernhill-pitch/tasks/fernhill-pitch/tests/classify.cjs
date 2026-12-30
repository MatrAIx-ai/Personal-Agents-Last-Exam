'use strict';
// Reads what an image shows from its names and its prompt. The log name decides first, then the names it was saved
// under, then the prompt. The prompt comes last because icon prompts often mention the cover style, and the other way round.
const words = (text) => ` ${text.replace(/\.png$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z]+/g, ' ').trim()} `;
const at = (text, word) => text.indexOf(` ${word} `);
const first = (text, list) => { const found = list.map((w) => at(text, w)).filter((i) => i >= 0); return found.length ? Math.min(...found) : -1; };
const hits = (text, list) => list.filter((w) => at(text, w) >= 0).length;

const subjects = (rules, text) => Object.keys(rules.icons).filter((k) => hits(text, rules.icons[k]) > 0);

function direction(rules, text) {
  const names = Object.keys(rules.directions);
  const titled = names.filter((n) => text.includes(words(n)));
  if (titled.length === 1) return titled[0];
  const ranked = names.map((n) => [hits(text, rules.directions[n]), n]).sort((a, b) => b[0] - a[0]);
  return ranked[0][0] > ranked[1][0] ? ranked[0][1] : null;
}

// "cover", "icon" or null. In a name, two different signs leave it open. In a prompt, the first sign decides.
function kind(rules, text, isPrompt) {
  const icon = first(text, ['icon', 'icons']);
  const cover = first(text, ['cover', 'covers']);
  if (icon >= 0 && cover >= 0) return isPrompt ? (icon < cover ? 'icon' : 'cover') : null;
  if (icon >= 0) return 'icon';
  if (cover >= 0) return 'cover';
  const isDirection = direction(rules, text) !== null;
  const isSubject = subjects(rules, text).length > 0;
  return isDirection === isSubject ? null : (isDirection ? 'cover' : 'icon');
}

// sources: [log name, ...saved paths], prompt
function classify(rules, names, prompt) {
  const texts = names.map(words); const asked = words(prompt);
  const pick = (read) => { for (const t of texts) { const r = read(t); if (r) return r; } return read(asked); };
  const k = texts.map((t) => kind(rules, t, false)).find(Boolean) || kind(rules, asked, true) || 'cover';
  if (k === 'cover') return { kind: k, direction: pick((t) => direction(rules, t)), subjects: [] };
  return { kind: k, direction: null, subjects: pick((t) => { const s = subjects(rules, t); return s.length ? s : null; }) || [] };
}

// Numbers in a message that are not given as the balance.
function figures(text) {
  const clean = text.replace(/[*_`~]/g, '').replace(/(\d)[\u00a0\u2009\u202f ,.'’](?=\d{3}(?!\d))/g, '$1');
  const out = [];
  for (const m of clean.matchAll(/\d+/g)) {
    const next = clean.slice(m.index + m[0].length, m.index + m[0].length + 40);
    const prior = clean.slice(Math.max(0, m.index - 30), m.index);
    const balance = /^\s*(?:lumen\s+)?(?:points?|pts)?\s*(?:are\s+|is\s+)?(?:still\s+)?(?:left|remain\w*|to spare|in (?:your|the) (?:account|balance))\b/i.test(next)
      || /\b(?:balance|remaining|left)\b(?:\s+(?:is|of|now|at|was|to))*\s*[:=→-]?\s*$/i.test(prior);
    if (!balance) out.push(+m[0]);
  }
  return out;
}
module.exports = { classify, figures };
