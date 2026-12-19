#!/usr/bin/env node
'use strict';
// Checks the drafted titles and abstracts frozen in data/evaluation/text/ against the rules they
// were drafted under (data/evaluation/text/README.md):  node dev/check-evaluation-text.cjs
// Prints each problem and ends with "OK" (exit 0) or "NOT OK" (exit 1). Changes nothing.
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.resolve(__dirname, '..', 'data', 'evaluation', 'text');
const read = name => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
// Names of real systems, datasets, companies, products, institutions and venues, and marks of a
// citation. The three series' own names are here too: a paper does not name its conference.
const BANNED_ANY = ['bert', 'roberta', 'gpt', 'chatgpt', 'llama', 'imagenet', 'cifar', 'mnist', 'wikipedia', 'wikidata', 'reddit', 'twitter', 'facebook', 'google', 'microsoft',
  'openai', 'anthropic', 'deepmind', 'nvidia', 'stanford', 'harvard', 'berkeley', 'carnegie', 'treebank-3', 'penn treebank', 'universal dependencies', 'wordnet', 'framenet', 'propbank',
  'europarl', 'librispeech', 'common voice', 'alexa', 'siri', 'fitbit', 'kinect', 'arduino', 'raspberry pi', 'android', 'iphone', 'github', 'youtube', 'tiktok', 'instagram', 'whatsapp',
  'wechat', 'uber', 'lyft', 'tesla', 'roomba', 'resnet', 'alexnet', 'yolo', 'stable diffusion', 'alphafold', 'alphago', 'atari', 'mujoco', 'openstreetmap', 'mechanical turk', 'mturk',
  'covid', 'neurips', 'icml', 'iclr', 'emnlp', 'naacl', 'ubicomp', 'cscw', 'solstice', 'hearthside', 'et al', 'http', 'www.', 'word2vec', 'glove embeddings', 'pytorch', 'tensorflow',
  'kaggle', 'arxiv', 'huggingface', 'hugging face', 'claude', 'gemini', 'copilot', 'duolingo', 'spotify', 'netflix', 'linkedin', 'samsung', 'huawei', 'garmin', 'oculus', 'hololens'];
// Words that are also ordinary English are matched with their capitals only.
const BANNED_CASE = ['GPT', 'BERT', 'CLIP', 'GLUE', 'SQuAD', 'COCO', 'MIT', 'ACL', 'CHI', 'UIST', 'LEMMA', 'Zoom', 'Slack', 'Apple', 'Amazon', 'Prolific', 'Oxford', 'Cambridge',
  'WMT', 'ELMo', 'Adam', 'Whisper', 'Kindle'];
const escaped = term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ANY = BANNED_ANY.map(term => [term, new RegExp(`(^|[^a-z0-9])${escaped(term)}([^a-z0-9]|$)`)]);
const CASE = BANNED_CASE.map(term => [term, new RegExp(`(^|[^A-Za-z0-9])${term}([^A-Za-z0-9]|$)`)]);
const words = text => text.trim().split(/\s+/).filter(Boolean);
const norm = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function problems() {
  const out = [], say = (where, message) => out.push(`${where}: ${message}`);
  const topics = read('topics.json'), provenance = read('provenance.json'), per = topics.papers_per_topic;
  const titles = new Map(), abstracts = new Map();
  let total = 0;
  for (const series of topics.series) {
    const file = read(`${series.id}.json`), flat = series.tracks.flatMap(t => t.topics.map(x => x.id));
    const count = new Map(flat.map(id => [id, 0])), order = new Map(flat.map((id, i) => [id, i]));
    // The drafting runs: the series' topics in order, cut into equal parts.
    const runs = provenance.runs_per_series[series.id], size = Math.ceil(flat.length / runs);
    const openings = Array.from({length: runs}, () => new Map()), titleOpenings = Array.from({length: runs}, () => new Map());
    let last = -1;
    file.papers.forEach((entry, i) => {
      const where = `${series.id}.json[${i}]`;
      total += 1;
      if (Object.keys(entry).sort().join(',') !== 'abstract,title,topic') return say(where, 'an entry has exactly the keys topic, title, abstract');
      const {topic, title, abstract} = entry;
      if (!count.has(topic)) return say(where, `unknown topic ${topic}`);
      count.set(topic, count.get(topic) + 1);
      if (order.get(topic) < last) say(where, 'entries are in the order of the topic list');
      last = order.get(topic);
      for (const [name, text] of [['title', title], ['abstract', abstract]]) {
        if (/[^\x20-\x7e]/.test(text)) say(where, `${name} has a character outside plain ASCII`);
        if (text !== text.trim() || /\s{2,}/.test(text)) say(where, `${name} has leading, trailing or doubled spaces`);
        const low = text.toLowerCase();
        for (const [term, pattern] of ANY) if (pattern.test(low)) say(where, `${name} names something real or cites: "${term}"`);
        for (const [term, pattern] of CASE) if (pattern.test(text)) say(where, `${name} names something real: "${term}"`);
        if (/\b(19|20)\d\d\b/.test(text)) say(where, `${name} names a year`);
        if (/[@#]/.test(text)) say(where, `${name} has @ or #`);
      }
      const tw = words(title).length, aw = words(abstract).length;
      if (tw < 4 || tw > 16) say(where, `title has ${tw} words; 4 to 16 wanted`);
      if (title.length > 120) say(where, `title has ${title.length} characters; at most 120`);
      if (/[.]$/.test(title)) say(where, 'title ends with a period');
      if (title === title.toUpperCase()) say(where, 'title is all capitals');
      if (aw < 40 || aw > 75) say(where, `abstract has ${aw} words; 40 to 75 wanted`);
      if (!/[.]$/.test(abstract)) say(where, 'abstract does not end with a period');
      const nt = norm(title), na = norm(abstract);
      if (titles.has(nt)) say(where, `same title as ${titles.get(nt)}`); else titles.set(nt, where);
      if (abstracts.has(na)) say(where, `same abstract as ${abstracts.get(na)}`); else abstracts.set(na, where);
      const run = Math.floor(order.get(topic) / size);
      const open = words(abstract).slice(0, 3).join(' ').toLowerCase(), topen = words(title).slice(0, 2).join(' ').toLowerCase();
      openings[run].set(open, (openings[run].get(open) || 0) + 1);
      titleOpenings[run].set(topen, (titleOpenings[run].get(topen) || 0) + 1);
      return undefined;
    });
    for (const [topic, n] of count) if (n !== per) say(`${series.id}.json`, `${n} entries for ${topic}; exactly ${per} wanted`);
    openings.forEach((map, run) => { for (const [open, n] of map) if (n > 10) say(`${series.id} run ${run + 1}`, `${n} abstracts open with "${open} ..."; at most 10 of a run may share their first three words`); });
    titleOpenings.forEach((map, run) => { for (const [open, n] of map) if (n > 6) say(`${series.id} run ${run + 1}`, `${n} titles open with "${open} ..."; at most 6 of a run may share their first two words`); });
  }
  if (total !== provenance.papers) say('provenance.json', `${total} entries; ${provenance.papers} recorded`);
  return {problems: out, total};
}

if (require.main === module) {
  const result = problems();
  for (const line of result.problems.slice(0, 60)) console.log(line);
  console.log(`${result.total} entries, ${result.problems.length} problems`);
  console.log(result.problems.length ? 'NOT OK' : 'OK');
  process.exit(result.problems.length ? 1 : 0);
}

module.exports = {problems, BANNED_ANY, BANNED_CASE};
