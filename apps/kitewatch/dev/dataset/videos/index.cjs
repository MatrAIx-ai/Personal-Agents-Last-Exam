'use strict';
// Every generated video, written by hand: per channel, in upload order, one entry each. An entry is [title, description,
// extras]. The extras, all optional:
// - ch: chapter titles, the first at 0:00;
// - pin: an upload date, for an entry whose text names a season, holiday or date;
// - f and say: a transcript, from a fact sheet in dev/dataset/facts.cjs and five lines of the presenter's own;
// - c: other viewers' comments, [person, text, optional [person or 'creator', answer]];
// - ines and joss: a comment for the account owner, [text, optional [person or 'creator', answer]];
// - after and before: titles of videos this one must follow or precede (the builder checks the order);
// - series: a key shared by the parts of one build, so a viewer takes an interest in the whole build or none of it;
// - lv: the content level; dur: the duration in seconds.
const GROUPS = ['wood', 'tools', 'games', 'comedy', 'science', 'history', 'places', 'kids'];
const ENTRIES = {}, GAMES = [];
for (const g of GROUPS) {
  let mod;
  try {mod = require('./' + g + '.cjs');} catch (e) {if (e.code === 'MODULE_NOT_FOUND' && e.message.includes(g + '.cjs')) continue; throw e;}
  for (const [channel, list] of Object.entries(mod.channels)) ENTRIES[channel] = list.map(([t, d, x = {}]) => ({t, d, ...x}));
  GAMES.push(...(mod.games ?? []));
}
module.exports = {ENTRIES, GAMES};
