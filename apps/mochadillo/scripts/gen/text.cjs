'use strict';
// Text briefs and the text bank. Every free-text field of the dataset (item and store descriptions, offer titles and
// descriptions, calendar notes, closure reasons, report notes, eGift messages) has one brief keyed by its record ID and
// field. The bank (data/text/bank.json) holds one text per brief; the generator only reads it, so replacing the bank
// (provisional text now, drafted text later) never changes a record ID, figure or date.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {rng} = require('./rng.cjs');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const words = s => String(s).split(/\s+/).filter(Boolean).length;
const STYLE = 'Plain American English for a coffee-chain app, short sentences, no headings or markdown, no emoji. Use only the facts given ' +
  '(names, figures, dates, times) and never invent prices, dates or rules. Fictional chain Mochadillo in the fictional Alder Springs metro; ' +
  'no real companies, brands, products, people, places or quoted third-party text; links and emails only on .example.';

function createText(dir, {write = false} = {}) {
  const bankFile = path.join(dir, 'bank.json');
  const bank = fs.existsSync(bankFile) ? JSON.parse(fs.readFileSync(bankFile, 'utf8')) : {schema:'mochadillo.text-bank.v1', entries:{}};
  const briefs = new Map(), stats = {briefs:0, from_bank:0, provisional_added:0, stale:[], missing:[], too_long:[], words:0, target_words:[0, 0]};

  // spec: {record_id, field, kind, words:[min, max], max_chars, about, facts}; provisional(r) -> text (used only to fill the bank).
  function brief(id, spec, provisional) {
    if (briefs.has(id)) throw new Error('Duplicate text brief ' + id);
    const b = {brief_id:id, record_id:spec.record_id, field:spec.field, kind:spec.kind, words:spec.words, max_chars:spec.max_chars || null, about:spec.about,
      facts:spec.facts || {}};
    b.brief_sha256 = sha(JSON.stringify({kind:b.kind, field:b.field, words:b.words, max_chars:b.max_chars, about:b.about, facts:b.facts}));
    briefs.set(id, b);
    stats.briefs++;
    stats.target_words[0] += b.words[0]; stats.target_words[1] += b.words[1];
    let e = bank.entries[id];
    const fits = t => typeof t === 'string' && t.trim() !== '' && (!b.max_chars || t.length <= b.max_chars);
    if (e && e.source === 'provisional' && e.brief_sha256 !== b.brief_sha256 && write) e = null;
    if (e && !fits(e.text)) {stats.too_long.push(id); e = null;}
    if (!e) {
      const text = provisional(rng('text|' + id));
      if (!fits(text)) throw new Error('Provisional text for ' + id + ' does not fit its brief: ' + JSON.stringify(text));
      if (write) {bank.entries[id] = {text, source:'provisional', brief_sha256:b.brief_sha256}; stats.provisional_added++;}
      else stats.missing.push(id);
      stats.words += words(text);
      return text;
    }
    if (e.brief_sha256 !== b.brief_sha256) stats.stale.push(id);
    stats.from_bank++;
    stats.words += words(e.text);
    return e.text;
  }
  // The bank as save() writes it: the entries of this run's briefs, in brief ID order.
  function bankText() {
    const ids = [...briefs.keys()].sort();
    const entries = {};
    for (const id of ids) if (bank.entries[id]) entries[id] = bank.entries[id];
    const out = {schema:'mochadillo.text-bank.v1', note:'One text per brief of data/text/briefs.json, keyed by brief ID. source: provisional (template text from scripts/generate-dataset.cjs), drafted or authored.',
      entries};
    return JSON.stringify(out, null, 1) + '\n';
  }
  function save() {
    fs.writeFileSync(bankFile, bankText());
  }
  function briefsFile() {
    const list = [...briefs.values()].sort((a, b) => (a.brief_id < b.brief_id ? -1 : 1));
    return {schema:'mochadillo.text-briefs.v1', generated_by:'apps/mochadillo/scripts/generate-dataset.cjs', style:STYLE,
      target_words:{min:stats.target_words[0], max:stats.target_words[1]}, count:list.length, briefs:list};
  }
  return {brief, save, bankText, briefsFile, stats, bank};
}

module.exports = {createText, words, STYLE};
