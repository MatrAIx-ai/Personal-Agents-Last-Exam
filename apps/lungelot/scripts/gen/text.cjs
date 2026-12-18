'use strict';
// Text briefs and the text bank. Every LLM-drafted text of the seeds has one brief keyed as the bank keys it:
// club:<id>:description, trainer:<id>:bio, announcement:<id> (title and body), session:<id>:note, agreement:<section>,
// hours:<id>:reason and plan:<id>:description. The generator only reads data/text/bank.json ({entries: {key: {text}}};
// an announcement entry also carries title); it never writes the bank. A key the bank lacks gets a short neutral
// placeholder and is counted as missing, so swapping the bank changes text bytes only, never an ID, a date or a figure.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const words = s => String(s).split(/\s+/).filter(Boolean).length;
const STYLE = 'Plain American English for a gym-chain member portal; short sentences; no headings, lists, markdown or emoji. ' +
  'Fictional chain Lungelot in the fictional Kestrel Falls metro (Colorado); give a number of clubs only when the facts do. Use only the facts given.';
const BANNED = [
  'no amount, price, date, time, count or other number that the brief\'s facts do not give',
  'no person\'s name other than those in the facts',
  'no real company, brand, gym chain, product, place or street; no quoted third-party text',
  'no health, medical, injury, weight-loss or fitness-result claims (a coach\'s listed specialty may be named as given)',
  'no links or e-mail addresses other than on .example',
  'no sentence shared with another entry'
];
const PLACEHOLDER = 'Text pending.';
const PLACEHOLDER_TITLE = 'Club update';

function createText(dir) {
  const bankFile = path.join(dir, 'bank.json');
  const bank = fs.existsSync(bankFile) ? JSON.parse(fs.readFileSync(bankFile, 'utf8')) : null;
  const entries = bank ? bank.entries || {} : {};
  const briefs = new Map();
  const stats = {bank:bank ? 'data/text/bank.json' : null, briefs:0, from_bank:0, missing:[], stale:[], too_long:[], target_words:[0, 0]};

  // spec: {record_id, kind, words:[min, max], max_chars, about, facts, title_chars?}. Returns {text, title?}.
  function brief(key, spec) {
    if (briefs.has(key)) throw new Error('Duplicate text brief ' + key);
    const fields = spec.title_chars ? ['title', 'text'] : ['text'];
    const b = {key, record_id:spec.record_id, kind:spec.kind, fields, words:spec.words, max_chars:spec.max_chars,
      title_chars:spec.title_chars || null, about:spec.about, facts:spec.facts || {}};
    b.brief_sha256 = sha(JSON.stringify({kind:b.kind, fields:b.fields, words:b.words, max_chars:b.max_chars, title_chars:b.title_chars, about:b.about, facts:b.facts}));
    briefs.set(key, b);
    stats.briefs++;
    stats.target_words[0] += b.words[0];
    stats.target_words[1] += b.words[1];
    const e = entries[key];
    const text = e && typeof e.text === 'string' && e.text.trim() ? e.text : null;
    const title = e && typeof e.title === 'string' && e.title.trim() ? e.title : null;
    if (!text || (spec.title_chars && !title)) {
      stats.missing.push(key);
      return spec.title_chars ? {title:title || PLACEHOLDER_TITLE, text:text || PLACEHOLDER} : {text:text || PLACEHOLDER};
    }
    if (text.length > spec.max_chars || (title && title.length > spec.title_chars)) {
      stats.too_long.push(key);
      return spec.title_chars ? {title:PLACEHOLDER_TITLE, text:PLACEHOLDER} : {text:PLACEHOLDER};
    }
    if (e.brief_sha256 !== undefined && e.brief_sha256 !== b.brief_sha256) stats.stale.push(key);
    stats.from_bank++;
    return spec.title_chars ? {title, text} : {text};
  }
  function briefsFile() {
    const list = [...briefs.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
    const byKind = {};
    for (const b of list) byKind[b.kind] = (byKind[b.kind] || 0) + 1;
    return {schema:'lungelot.text-briefs.v1', generated_by:'apps/lungelot/scripts/generate-dataset.cjs',
      bank:'apps/lungelot/data/text/bank.json',
      bank_entry:'{entries: {<key>: {text}}}; an announcement entry is {title, text} (title at most title_chars characters, text the body)',
      style:STYLE, banned:BANNED, target_words:{min:stats.target_words[0], max:stats.target_words[1]}, count:list.length, by_kind:byKind, briefs:list};
  }
  const summary = () => ({bank:stats.bank, briefs:stats.briefs, from_bank:stats.from_bank, missing:stats.missing.length, stale:stats.stale.length,
    too_long:stats.too_long.length, target_words:{min:stats.target_words[0], max:stats.target_words[1]}});
  return {brief, briefsFile, summary, stats, entries};
}

module.exports = {createText, words, sha, STYLE, BANNED, PLACEHOLDER, PLACEHOLDER_TITLE};
