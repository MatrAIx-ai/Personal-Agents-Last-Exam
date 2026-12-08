'use strict';
// Descriptions, chapters and transcripts of generated videos for dev/build-dataset.cjs, all from each video's entry in
// dev/dataset/videos/. A transcript entry names a fact sheet (dev/dataset/facts.cjs) and gives five lines of its own: an
// opening, one after each of the three facts and a closing. Its video is short: the speech covers a quarter to two
// fifths of it, and the rest is the demonstration.
const U = require('./util.cjs');
const {FACTS} = require('./facts.cjs');
const {segments} = require('./speech.cjs');

const sentence = s => s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');
function passages(e) {
  const facts = FACTS[e.f];
  if (!facts || !Array.isArray(e.say) || e.say.length !== 5) throw Error('A transcript entry needs a fact sheet and five lines: ' + e.t);
  const [open, a, b, c, close] = e.say;
  return [[open], [sentence(facts[0]), a], [sentence(facts[1]), b], [sentence(facts[2]), c], [close]];
}

function fill(videos, {chaptersFor}) {
  let transcripts = 0;
  for (const v of videos) {
    if (!v.entry) continue;
    const r = U.keyed('text', v.video_id);
    if (v.entry.f) {
      const list = passages(v.entry), words = list.flat().join(' ').split(/\s+/).length;
      v.duration_s = Math.max(120, Math.round(words / 2.5 / (0.25 + 0.15 * r.next())));
      v.transcript = segments(U.keyed('words', v.video_id), list, v.duration_s);
      transcripts++;
    }
    v.chapters = chaptersFor(r, v);
  }
  return transcripts;
}

module.exports = {fill};
