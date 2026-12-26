'use strict';
// Spoken languages: one display name per language, as provider profiles show it ("Farsi", not "Persian"). Seeds may
// spell a language another way or use an ISO 639 code; every read and the search filter go through canonical(), so
// the filter's options and its matches always agree with what the profiles show.
const {fold} = require('./common.cjs');

const NAMES = {
  en: 'English', es: 'Spanish', zh: 'Mandarin', cmn: 'Mandarin', yue: 'Cantonese', 'zh-yue': 'Cantonese', ko: 'Korean',
  tl: 'Tagalog', fil: 'Tagalog', vi: 'Vietnamese', fa: 'Farsi', hy: 'Armenian', ru: 'Russian', ja: 'Japanese', he: 'Hebrew',
  ar: 'Arabic', hi: 'Hindi', fr: 'French', it: 'Italian', gu: 'Gujarati', pt: 'Portuguese', ta: 'Tamil', de: 'German',
  pa: 'Punjabi', ur: 'Urdu', bn: 'Bengali', th: 'Thai', km: 'Khmer', pl: 'Polish', uk: 'Ukrainian', el: 'Greek', tr: 'Turkish',
  persian: 'Farsi', 'farsi persian': 'Farsi', 'persian farsi': 'Farsi', filipino: 'Tagalog',
  'mandarin chinese': 'Mandarin', 'chinese mandarin': 'Mandarin', 'cantonese chinese': 'Cantonese', 'chinese cantonese': 'Cantonese'
};
const key = text => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
// Every display name also matches itself in any case ("FARSI", "spanish").
for (const name of new Set(Object.values(NAMES))) NAMES[key(name)] = name;
const cache = new Map();
// The display name of a language string; unknown spellings keep their own (trimmed) text.
function canonical(text) {
  let name = cache.get(text);
  if (name === undefined) {
    const k = key(text);
    name = NAMES[k] || NAMES[k.replace(/ /g, '-')] || String(text).trim().replace(/\s+/g, ' ');
    cache.set(text, name);
  }
  return name;
}
// A provider's languages as shown: canonical, each once, in the seed's order.
const display = languages => [...new Set(languages.map(canonical))];
const same = (a, b) => key(canonical(a)) === key(canonical(b));

module.exports = {canonical, display, same, key};
