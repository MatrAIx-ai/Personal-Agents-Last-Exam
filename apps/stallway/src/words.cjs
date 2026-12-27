'use strict';
// How the words of a search are compared: whole words or their beginnings, never the middle of a word, so "mens" does not find "womens".
const {fold} = require('./util.cjs');
const SKIP = new Set(['the', 'a', 'an', 'for', 'and', 'with', 'of', 'in']);
const grey = s => s.replace(/gray/g, 'grey');
const split = value => grey(fold(value)).replace(/['’‘ʼ]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// Singular and plural, and men, mens and men's, come down to one form. The form is only compared, never shown.
const stem = w => (w.length < 4 ? w : w.replace(/^(shel|scar|lea|hal|loa)ves$/, '$1f').replace(/(..)ies$/, '$1y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1')).replace(/(..)ie$/, '$1y').replace(/^(wo)?men$/, '$1man');
const text = value => { const words = split(value); return {stems: new Set(words.map(stem)), line: ' ' + words.join(' ')}; };
// Other words for what the stores sell, as stems.
const ALSO = {couch: 'sofa', loveseat: 'sofa', settee: 'sofa', purse: 'bag', handbag: 'bag', carpet: 'rug', blanket: 'throw', footstool: 'ottoman', dresser: 'storage', bookcase: 'storage', nightstand: 'storage'};
// [] for no query, null for one without any word in it (only signs or emoji).
function query(value) { const all = split(value || ''), kept = all.filter(w => !SKIP.has(w)); return all.length || !fold(value || '') ? (kept.length ? kept : all).map(w => ({word: w, stem: stem(w), also: ALSO[stem(w)] || null})) : null; }
// 2 for a whole word, 1 for a beginning, 0 for neither. A word that is still being typed counts as a beginning from four letters on ("velv" finds velvet, "tea" does not find teal). So does a
// whole word of four letters or more ("pill" finds pillow); a shorter one stands for itself, so "men" does not find "mention".
// Scripts without spaces between words, as in a note in Chinese, are looked for anywhere.
const hit = (x, w, known) => x.stems.has(w.stem) || w.also && x.stems.has(w.also) ? 2 : (known.has(w.stem) ? w.stem.length > 3 && x.line.includes(' ' + w.stem) : /[^a-z0-9]/.test(w.word) ? x.line.includes(w.word) : w.word.length > 3 && x.line.includes(' ' + w.word)) ? 1 : 0;
module.exports = {grey, stem, text, query, hit};
